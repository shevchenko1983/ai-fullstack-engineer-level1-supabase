import assert from "node:assert/strict";
import { test } from "node:test";

async function runEnvTask(
  baseText: string,
  overrideText: string | null,
  expectedToken: string,
): Promise<{ code: number; stderr: string }> {
  const dir = await Deno.makeTempDir();
  try {
    const baseFile = `${dir}/.env`;
    const overrideFile = `${dir}/.env.local`;
    const childFile = `${dir}/check-env.ts`;
    const configFile = `${dir}/deno.json`;
    await Deno.writeTextFile(baseFile, baseText);
    if (overrideText !== null) {
      await Deno.writeTextFile(overrideFile, overrideText);
    }
    await Deno.writeTextFile(
      childFile,
      `if (Deno.env.get("BASE_ONLY") !== "base-value" || Deno.env.get("TELEGRAM_BOT_TOKEN") !== ${
        JSON.stringify(expectedToken)
      }) Deno.exit(1);`,
    );
    await Deno.writeTextFile(
      configFile,
      JSON.stringify({
        tasks: {
          probe: {
            command:
              `deno task --env-file="${baseFile}" --env-file="${overrideFile}" internal:exec run --allow-env "${childFile}"`,
          },
          "internal:exec": {
            command: "deno",
          },
        },
      }),
    );

    const result = await new Deno.Command(Deno.execPath(), {
      args: [
        "task",
        "--config",
        configFile,
        "probe",
      ],
      stdout: "piped",
      stderr: "piped",
    }).output();
    return {
      code: result.code,
      stderr: new TextDecoder().decode(result.stderr),
    };
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
}

test("Deno task env files apply the later override and retain base-only values", async () => {
  const result = await runEnvTask(
    "BASE_ONLY=base-value\nTELEGRAM_BOT_TOKEN=base-token\n",
    "TELEGRAM_BOT_TOKEN=local-token\n",
    "local-token",
  );
  assert.equal(result.code, 0, result.stderr);
});

test("Deno task continues with the base env when the optional override is missing", async () => {
  const result = await runEnvTask(
    "BASE_ONLY=base-value\nTELEGRAM_BOT_TOKEN=base-token\n",
    null,
    "base-token",
  );
  assert.equal(result.code, 0, result.stderr);
});

test("Deno task env parsing strips unquoted comments and preserves quoted hashes", async () => {
  const result = await runEnvTask(
    "BASE_ONLY=base-value\nTELEGRAM_BOT_TOKEN=base-token\n",
    'TELEGRAM_BOT_TOKEN="local # token" # comment\n',
    "local # token",
  );
  assert.equal(result.code, 0, result.stderr);
});
