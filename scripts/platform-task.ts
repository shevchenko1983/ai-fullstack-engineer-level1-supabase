import { platformConfigPath, platformTaskName } from "./dev-platform.ts";

const operation = Deno.args[0];
if (operation !== "tunnel-stop") {
  console.error("Usage: platform-task.ts tunnel-stop");
  Deno.exit(2);
}

try {
  const config = platformConfigPath(Deno.build.os);
  const taskName = platformTaskName("tunnel-stop");
  const child = new Deno.Command("deno", {
    args: ["task", "--config", config, taskName],
    stdout: "inherit",
    stderr: "inherit",
  }).spawn();
  Deno.exit((await child.status).code);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  Deno.exit(1);
}
