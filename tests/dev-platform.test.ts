import assert from "node:assert/strict";
import { test } from "node:test";
import { config } from "../supabase/src/config.ts";
import {
  platformConfigPath,
  platformTaskName,
  tunnelProbeIsRunning,
} from "../scripts/dev-platform.ts";
import { checkEnvFiles } from "../scripts/env-files.ts";

const rootConfig = JSON.parse(
  await Deno.readTextFile(new URL("../deno.json", import.meta.url)),
);
const platformConfigs = {
  windows: JSON.parse(
    await Deno.readTextFile(new URL("../deno.windows.json", import.meta.url)),
  ),
  linux: JSON.parse(
    await Deno.readTextFile(new URL("../deno.linux.json", import.meta.url)),
  ),
};
const gitignore = await Deno.readTextFile(
  new URL("../.gitignore", import.meta.url),
);

for (const os of ["windows", "linux"] as const) {
  test(`${os} selects its platform Deno config`, () => {
    assert.equal(platformConfigPath(os), `deno.${os}.json`);
  });
}

for (
  const operation of ["tunnel-probe", "tunnel-start", "tunnel-stop"] as const
) {
  test(`${operation} maps to the same task name on Windows and Linux`, () => {
    assert.equal(
      platformTaskName(operation),
      `platform:tunnel:${operation.replace("tunnel-", "")}`,
    );
  });
}

test("rejects unsupported operating systems before dispatch", () => {
  assert.throws(
    () => platformConfigPath("darwin"),
    /Unsupported platform.*darwin/,
  );
});

test("treats a nonzero tunnel probe as not running", () => {
  assert.equal(tunnelProbeIsRunning(0), true);
  assert.equal(tunnelProbeIsRunning(1), false);
});

test("platform configs expose the same internal task names", () => {
  const expectedTasks = [
    "platform:tunnel:probe",
    "platform:tunnel:start",
    "platform:tunnel:stop",
  ];
  assert.deepEqual(
    Object.keys(platformConfigs.windows.tasks).sort(),
    expectedTasks,
  );
  assert.deepEqual(
    Object.keys(platformConfigs.linux.tasks).sort(),
    expectedTasks,
  );
  assert.deepEqual(
    Object.keys(platformConfigs.windows.tasks).sort(),
    Object.keys(platformConfigs.linux.tasks).sort(),
  );
});

test("keeps internal platform tasks out of the root Deno task list", () => {
  assert.doesNotMatch(
    Object.keys(rootConfig.tasks).join("\n"),
    /windows|linux|platform:tunnel/,
  );
});

test("platform configs define native probe and stop commands", () => {
  const windowsProbe = platformConfigs.windows.tasks["platform:tunnel:probe"]
    .command;
  const windowsStop = platformConfigs.windows.tasks["platform:tunnel:stop"]
    .command;
  const linuxProbe = platformConfigs.linux.tasks["platform:tunnel:probe"]
    .command;
  assert.match(windowsProbe, /cloudflared\.exe/);
  assert.match(
    windowsProbe,
    /if \(Get-CimInstance Win32_Process \| Where-Object/,
  );
  assert.doesNotMatch(windowsProbe, /\$/);
  assert.doesNotMatch(windowsStop, /\$/);
  assert.match(windowsProbe, /tunnel --url http:\/\/127\.0\.0\.1:54321/);
  assert.match(linuxProbe, /pgrep/);
});

test("Linux tunnel probe matches cloudflared but not its own pgrep command", () => {
  const command = platformConfigs.linux.tasks["platform:tunnel:probe"].command;
  const pattern = command.match(/pgrep -f '([^']+)'/)?.[1];
  assert.ok(pattern);
  const matcher = new RegExp(pattern);
  assert.equal(matcher.test(`pgrep -f '${pattern}'`), false);
  assert.equal(
    matcher.test("cloudflared tunnel --url http://127.0.0.1:54321"),
    true,
  );
});

test("keeps platform-specific binaries out of the public dev:start launcher", () => {
  const command = rootConfig.tasks["dev:start"].command;
  assert.match(command, /--allow-run=deno(?:\s|$)/);
  assert.doesNotMatch(command, /powershell|\bsh\b|\bpgrep\b|\bpkill\b/);
});

test("uses Deno-only dispatcher for public tunnel stop", () => {
  const command = rootConfig.tasks["dev:tunnel:stop"].command;
  assert.match(command, /deno run --allow-run=deno/);
  assert.match(command, /scripts\/platform-task\.ts/);
});

test("preserves public start flags and dev:down stop dependency", () => {
  assert.match(rootConfig.tasks["dev:start"].description, /--restart/);
  assert.match(rootConfig.tasks["dev:start"].description, /--no-webhook/);
  assert.ok(
    rootConfig.tasks["dev:down"].dependencies.includes("dev:tunnel:stop"),
  );
});

test("loads env files before calling the shared internal Supabase task", () => {
  for (const taskName of ["dev:up", "dev:fn", "dev:fn:debug"]) {
    const command = rootConfig.tasks[taskName].command;
    assert.match(
      command,
      /deno task --env-file=supabase\/functions\/\.env --env-file=supabase\/functions\/\.env\.local internal:supabase/,
    );
  }
  assert.equal(rootConfig.tasks["internal:supabase"].command, "supabase");
  assert.match(rootConfig.tasks["dev:up"].command, /start -x gotrue,realtime/);
  assert.match(rootConfig.tasks["dev:fn"].command, /functions serve$/);
  assert.match(rootConfig.tasks["dev:fn:debug"].command, /--inspect-mode run$/);
});

test("ignores the base and override env files", () => {
  assert.match(gitignore, /^\.env\.\*$/m);
});

// functions/.env wins over equal names in [edge_runtime.secrets], so the merged
// task env reaches functions under LOCAL_* names.
test("maps every bot variable from the task env into the Edge Runtime", async () => {
  const supabaseConfig = await Deno.readTextFile(
    new URL("../supabase/config.toml", import.meta.url),
  );
  const secrets = supabaseConfig
    .split(/^\[edge_runtime\.secrets\]\r?$/m)[1]
    ?.split(/^\[/m)[0] ?? "";
  for (const name of Object.keys(config)) {
    assert.match(
      secrets,
      new RegExp(`^LOCAL_${name} = "env\\(${name}\\)"\\r?$`, "m"),
    );
  }
});

test("env check rejects files that Supabase CLI reads by itself", async () => {
  const present = (...files: string[]) => (file: string) =>
    Promise.resolve(files.includes(file));
  for (
    const file of [
      "supabase/.env",
      "supabase/.env.local",
      ".env",
      ".env.local",
    ]
  ) {
    await assert.rejects(
      checkEnvFiles(present("supabase/functions/.env", file)),
      new RegExp(`^Error: ${RegExp.escape(file)} can leak`),
    );
  }
  await assert.rejects(
    checkEnvFiles(present()),
    /supabase\/functions\/\.env not found: copy supabase\/functions\/\.env\.example/,
  );
  await checkEnvFiles(
    present("supabase/functions/.env", "supabase/functions/.env.local"),
  );
});

test("tasks that start functions check the env files first", () => {
  for (const taskName of ["dev:up", "dev:fn", "dev:fn:debug"]) {
    assert.deepEqual(rootConfig.tasks[taskName].dependencies, [
      "internal:env:check",
    ]);
  }
});
