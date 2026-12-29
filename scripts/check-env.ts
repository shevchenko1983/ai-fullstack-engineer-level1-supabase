import { checkEnvFiles } from "./env-files.ts";

try {
  await checkEnvFiles();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  Deno.exit(1);
}
