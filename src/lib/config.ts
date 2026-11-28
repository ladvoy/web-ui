import path from "node:path";

export type Config = {
  baseUrl: string;
  projectId: string;
  adminToken: string;
  sessionSecret: string;
  /** Account file. Holds logins, password hashes, and per-group tokens. */
  accountsPath: string;
  /** slug → pin for children-role principals */
  principalPins: Record<string, string>;
};

function parsePins(env: NodeJS.ProcessEnv): Record<string, string> {
  const pins: Record<string, string> = {};
  const prefix = "PRINCIPAL_PIN_";
  for (const [key, val] of Object.entries(env)) {
    if (!key.startsWith(prefix) || !val) continue;
    pins[key.slice(prefix.length).toLowerCase()] = val;
  }
  return pins;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const baseUrl = (env.BRAIN_BASE_URL ?? "http://127.0.0.1:8080").replace(/\/$/, "");
  const projectId = env.BRAIN_PROJECT_ID ?? "";
  const adminToken = env.BRAIN_ADMIN_TOKEN ?? "";
  const sessionSecret = env.SESSION_SECRET ?? "";

  if (!projectId) throw new Error("BRAIN_PROJECT_ID is required");
  if (!adminToken) throw new Error("BRAIN_ADMIN_TOKEN is required");
  if (sessionSecret.length < 16) throw new Error("SESSION_SECRET must be at least 16 characters");

  if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
    throw new Error("BRAIN_BASE_URL must be an http(s) URL");
  }

  const accountsPath = env.ACCOUNTS_PATH || path.join(process.cwd(), "data", "accounts.json");

  return {
    baseUrl,
    projectId,
    adminToken,
    sessionSecret,
    accountsPath,
    principalPins: parsePins(env),
  };
}

export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    baseUrl: "http://brain.test",
    projectId: "carter",
    adminToken: "adm",
    sessionSecret: "test-session-secret-32chars!!",
    accountsPath: "",
    principalPins: { rebecca: "1234" },
    ...overrides,
  };
}
