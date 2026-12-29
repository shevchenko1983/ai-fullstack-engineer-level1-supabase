export type RuntimeConfig = {
  TELEGRAM_BOT_TOKEN: string | undefined;
  TELEGRAM_WEBHOOK_SECRET: string | undefined;
  PUBLIC_URL: string | undefined;
};

// LOCAL_* carries functions/.env merged with functions/.env.local (see
// [edge_runtime.secrets] in supabase/config.toml) and is not set in production.
const readVariable = (name: keyof RuntimeConfig): string | undefined =>
  Deno.env.get(`LOCAL_${name}`) || Deno.env.get(name);

export const config: RuntimeConfig = {
  TELEGRAM_BOT_TOKEN: readVariable("TELEGRAM_BOT_TOKEN"),
  TELEGRAM_WEBHOOK_SECRET: readVariable("TELEGRAM_WEBHOOK_SECRET"),
  PUBLIC_URL: readVariable("PUBLIC_URL"),
};

export const validateConfig = (
  settings: RuntimeConfig = config,
): RuntimeConfig => {
  const missing: string[] = [];
  if (!settings.TELEGRAM_BOT_TOKEN?.trim()) missing.push("TELEGRAM_BOT_TOKEN");
  if (!settings.TELEGRAM_WEBHOOK_SECRET?.trim()) {
    missing.push("TELEGRAM_WEBHOOK_SECRET");
  }
  if (!settings.PUBLIC_URL?.trim()) missing.push("PUBLIC_URL");

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`,
    );
  }

  let publicUrl: URL;
  try {
    publicUrl = new URL(settings.PUBLIC_URL?.trim() ?? "");
  } catch {
    throw new Error("PUBLIC_URL must be a valid HTTPS URL");
  }

  if (publicUrl.protocol !== "https:") {
    throw new Error("PUBLIC_URL must use HTTPS");
  }
  if (
    publicUrl.username ||
    publicUrl.password ||
    publicUrl.pathname !== "/" ||
    publicUrl.search ||
    publicUrl.hash
  ) {
    throw new Error(
      "PUBLIC_URL must be an HTTPS origin without credentials, path, query, or fragment",
    );
  }

  return settings;
};
