export type TunnelOperation =
  | "tunnel-probe"
  | "tunnel-start"
  | "tunnel-stop";

const operationNames: Record<TunnelOperation, string> = {
  "tunnel-probe": "probe",
  "tunnel-start": "start",
  "tunnel-stop": "stop",
};

const supportedPlatform = (os: string): os is "windows" | "linux" =>
  os === "windows" || os === "linux";

export const platformConfigPath = (os: string): string => {
  if (!supportedPlatform(os)) {
    throw new Error(`Unsupported platform: ${os}`);
  }
  return `deno.${os}.json`;
};

export const platformTaskName = (operation: TunnelOperation): string =>
  `platform:tunnel:${operationNames[operation]}`;

export const tunnelProbeIsRunning = (exitCode: number): boolean =>
  exitCode === 0;
