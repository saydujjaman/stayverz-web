import "server-only";

/*
 * The only module that reads configuration from process.env (instrumentation.ts
 * reads only the framework-set NEXT_RUNTIME). Every variable is listed in
 * .env.example and docs/backend/admin/ADMIN_ENVIRONMENT_VARIABLES.md.
 */

export type DataSource = "mock" | "api";

/** `disabled` means the auth configuration is invalid: nobody can sign in. */
export type AuthMode = "mock" | "api" | "disabled";

const isProduction = process.env.NODE_ENV === "production";

/** Sample data never serves a production build: there it is always the API (and sign-in is disabled if mock was asked for). */
function readDataSource(value: string | undefined): DataSource {
  if (isProduction) return "api";
  return value === "api" ? "api" : "mock";
}

interface AuthConfig {
  mode: AuthMode;
  problem: string | null;
}

/** Demo sign-in never runs on a production build, whatever the environment says. */
function readAuthConfig(value: string | undefined): AuthConfig {
  if (value === undefined || value === "") {
    return { mode: isProduction ? "api" : "mock", problem: null };
  }
  if (value === "api") return { mode: "api", problem: null };
  if (value === "mock") {
    if (!isProduction) return { mode: "mock", problem: null };
    return {
      mode: "disabled",
      problem:
        "Sign-in is disabled: STAYVERZ_API_MODE=mock is not allowed on a production build. Use STAYVERZ_API_MODE=api.",
    };
  }
  return {
    mode: "disabled",
    problem: `Sign-in is disabled: STAYVERZ_API_MODE must be "api" or "mock", not "${value}".`,
  };
}

/**
 * Fallback password for the development demo accounts, used only outside
 * production when STAYVERZ_DEMO_PASSWORD is unset. Not a real credential: demo
 * accounts exist only in the mock auth adapter.
 */
const DEVELOPMENT_DEMO_PASSWORD = "stayverz-demo";

function readDemoPassword(value: string | undefined): string | null {
  if (isProduction) return null;
  return value && value.length >= 8 ? value : DEVELOPMENT_DEMO_PASSWORD;
}

interface ApiBaseUrlConfig {
  value: string;
  problem: string | null;
}

/**
 * The API origin must be an absolute http(s) origin without a path (endpoint
 * paths already carry /api/v1). An invalid value is treated as unset, so API
 * calls fail with "not configured" instead of calling a wrong address.
 */
function readApiBaseUrl(value: string | undefined): ApiBaseUrlConfig {
  const raw = (value ?? "").trim();
  if (raw === "") return { value: "", problem: null };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { value: "", problem: `NEXT_PUBLIC_API_BASE_URL is not a valid URL: "${raw}".` };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { value: "", problem: "NEXT_PUBLIC_API_BASE_URL must start with https:// or http://." };
  }
  if (url.pathname.replace(/\/+$/, "") !== "" || url.search !== "" || url.hash !== "") {
    return {
      value: "",
      problem: "NEXT_PUBLIC_API_BASE_URL must be the API origin only (no path): endpoint paths already include /api/v1.",
    };
  }
  return { value: url.origin, problem: null };
}

/** STAYVERZ_API_MODE is the one switch: "mock" for sample data and demo sign-in, "api" for the backend. */
const authConfig = readAuthConfig(process.env.STAYVERZ_API_MODE);
const dataSource = readDataSource(process.env.STAYVERZ_API_MODE);
const apiBaseUrl = readApiBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL);

/** Development-only mock persistence: off when STAYVERZ_MOCK_PERSIST=off, and never during `next build`. */
const mockPersistence =
  process.env.STAYVERZ_MOCK_PERSIST !== "off" && process.env.NEXT_PHASE !== "phase-production-build";

/** Every configuration problem found, reported once at server start (instrumentation.ts). */
function collectProblems(): string[] {
  const problems: string[] = [];
  if (authConfig.problem) problems.push(authConfig.problem);
  if (apiBaseUrl.problem) problems.push(apiBaseUrl.problem);
  else if (dataSource === "api" && apiBaseUrl.value === "") {
    problems.push("NEXT_PUBLIC_API_BASE_URL is empty: every API request will fail with \"not configured\".");
  }
  return problems;
}

export const serverEnv = {
  apiBaseUrl: apiBaseUrl.value,
  dataSource,
  authMode: authConfig.mode,
  authConfigProblem: authConfig.problem,
  demoPassword: readDemoPassword(process.env.STAYVERZ_DEMO_PASSWORD),
  mockPersistence,
  configProblems: collectProblems(),
  isProduction,
  secureCookies: isProduction,
} satisfies {
  /** Validated API origin, or "" when unset or invalid. */
  apiBaseUrl: string;
  dataSource: DataSource;
  authMode: AuthMode;
  authConfigProblem: string | null;
  /** Shared password of the mock adapter's demo accounts; always null in production. */
  demoPassword: string | null;
  /** Whether mock adapters save changes to .mock-data/ (development only). */
  mockPersistence: boolean;
  configProblems: string[];
  isProduction: boolean;
  secureCookies: boolean;
};
