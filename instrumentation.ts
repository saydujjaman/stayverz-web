/** Runs once per server start: reports environment configuration problems found by config/env.ts. */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { serverEnv } = await import("./config/env");
  for (const problem of serverEnv.configProblems) {
    console.error(`[stayverz] Environment configuration: ${problem}`);
  }
}
