import assert from "node:assert/strict";
import { test } from "node:test";
import {
  platformConfigPath,
  platformTaskName,
  tunnelProbeIsRunning,
} from "../scripts/dev-platform.ts";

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
