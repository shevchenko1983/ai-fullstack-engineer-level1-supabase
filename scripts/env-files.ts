export const ENV_FILE = "supabase/functions/.env";

// Supabase CLI reads these files for every command, so "supabase secrets set"
// would upload the LOCAL_* variables from supabase/config.toml to production.
const FORBIDDEN_ENV_FILES = [
  "supabase/.env",
  "supabase/.env.local",
  ".env",
  ".env.local",
];

const fileExists = async (file: string): Promise<boolean> => {
  try {
    await Deno.stat(file);
    return true;
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return false;
    throw error;
  }
};

export const checkEnvFiles = async (
  exists: (file: string) => Promise<boolean> = fileExists,
): Promise<void> => {
  for (const file of FORBIDDEN_ENV_FILES) {
    if (await exists(file)) {
      throw new Error(
        `${file} can leak local secrets to production through "supabase secrets set": move its values to supabase/functions/.env (or .env.local) and remove it`,
      );
    }
  }
  if (!(await exists(ENV_FILE))) {
    throw new Error(
      `${ENV_FILE} not found: copy supabase/functions/.env.example to ${ENV_FILE} and fill in the values`,
    );
  }
};
