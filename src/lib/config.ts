import path from "node:path";

export type Config = {
  baseUrl: string;
  /** Brain URL a person's own client can reach. Docker-internal hostnames stay in baseUrl. */
  publicUrl: string;
  projectId: string;
  adminToken: string;
  sessionSecret: string;
  /** Account file. Holds logins, password hashes, and per-group tokens. */
  accountsPath: string;
  /** slug → pin for children-role principals */
  principalPins: Record<string, string>;
  /** How the person's client starts brain-mcp. cwd empty means npx from GitHub. */
  mcpCommand: string;
  mcpArgs: string[];
  mcpCwd: string;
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
  const publicUrl = (env.BRAIN_PUBLIC_URL || baseUrl).replace(/\/$/, "");
  const projectId = env.BRAIN_PROJECT_ID ?? "";
  const adminToken = env.BRAIN_ADMIN_TOKEN ?? "";
  const sessionSecret = env.SESSION_SECRET ?? "";

  if (!projectId) throw new Error("BRAIN_PROJECT_ID is required");
  if (!adminToken) throw new Error("BRAIN_ADMIN_TOKEN is required");
  if (sessionSecret.length < 16) throw new Error("SESSION_SECRET must be at least 16 characters");

  if (!baseUrl.startsWith("http://") && !baseUrl.startsWith("https://")) {
    throw new Error("BRAIN_BASE_URL must be an http(s) URL");
  }
  if (!publicUrl.startsWith("http://") && !publicUrl.startsWith("https://")) {
    throw new Error("BRAIN_PUBLIC_URL must be an http(s) URL");
  }

  const accountsPath = env.ACCOUNTS_PATH || path.join(process.cwd(), "data", "accounts.json");
  const mcpCwd = env.MCP_CWD ?? "";
  const mcp = mcpLaunch(env, mcpCwd);

  return {
    baseUrl,
    publicUrl,
    projectId,
    adminToken,
    sessionSecret,
    accountsPath,
    principalPins: parsePins(env),
    mcpCommand: mcp.command,
    mcpArgs: mcp.args,
    mcpCwd,
  };
}

function mcpLaunch(env: NodeJS.ProcessEnv, cwd: string): { command: string; args: string[] } {
  if (env.MCP_COMMAND) {
    return { command: env.MCP_COMMAND, args: (env.MCP_ARGS ?? "").split(/\s+/).filter(Boolean) };
  }
  if (cwd) return { command: "node", args: ["--import", "tsx", "src/index.ts"] };
  return { command: "npx", args: ["-y", "github:ladvoy/brain-mcp"] };
}

export function testConfig(overrides: Partial<Config> = {}): Config {
  return {
    baseUrl: "http://brain.test",
    publicUrl: "http://127.0.0.1:18081",
    projectId: "carter",
    mcpCommand: "node",
    mcpArgs: ["--import", "tsx", "src/index.ts"],
    mcpCwd: "/ladvoy/brain-mcp",
    adminToken: "adm",
    sessionSecret: "test-session-secret-32chars!!",
    accountsPath: "",
    principalPins: { rebecca: "1234" },
    ...overrides,
  };
}
