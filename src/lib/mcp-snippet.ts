export type McpLaunch = {
  command: string;
  args: string[];
  cwd?: string;
};

export type McpServer = {
  name: string;
  command: string;
  args: string[];
  cwd?: string;
  env: Record<string, string>;
};

export const AGENTS = [
  { id: "universal", label: "Универсально" },
  { id: "cursor", label: "Cursor" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "claude", label: "Claude" },
  { id: "zcode", label: "ZCode" },
  { id: "hermes", label: "Hermes" },
  { id: "openclaw", label: "OpenClaw" },
  { id: "opencode", label: "OpenCode" },
  { id: "kimi", label: "Kimi" },
  { id: "minimax", label: "MiniMax" },
] as const;

export type AgentId = (typeof AGENTS)[number]["id"];

/** Ready server for one person. Admin token is omitted unless this person runs the group. */
export function mcpServer(input: {
  principal: string;
  projectId: string;
  baseUrl: string;
  contextToken: string;
  adminToken?: string;
  launch: McpLaunch;
}): McpServer {
  const env: Record<string, string> = {
    BRAIN_BASE_URL: input.baseUrl,
    BRAIN_PROJECT_ID: input.projectId,
    BRAIN_CONTEXT_TOKEN: input.contextToken,
    BRAIN_PRINCIPAL: input.principal,
  };
  if (input.adminToken) env.BRAIN_ADMIN_TOKEN = input.adminToken;
  return {
    name: `ladvoy-${input.principal}`,
    command: input.launch.command,
    args: input.launch.args,
    cwd: input.launch.cwd,
    env,
  };
}

/** Common stdio block. Cursor, Claude, Kimi and MiniMax paste this as-is. */
export function mcpSnippet(input: Parameters<typeof mcpServer>[0]): string {
  return agentFile("universal", mcpServer(input)).text;
}

export function agentFile(id: AgentId, server: McpServer): { filename: string; text: string } {
  if (id === "chatgpt") return { filename: `${server.name}.toml`, text: codexToml(server) };
  if (id === "hermes") return { filename: `${server.name}.yaml`, text: hermesYaml(server) };
  const body =
    id === "opencode" ? openCode(server) : id === "zcode" ? zcode(server) : id === "openclaw" ? openClaw(server) : stdio(server);
  return { filename: `${server.name}.json`, text: JSON.stringify(body, null, 2) };
}

function stdioEntry(server: McpServer): Record<string, unknown> {
  const entry: Record<string, unknown> = { command: server.command, args: server.args };
  if (server.cwd) entry.cwd = server.cwd;
  entry.env = server.env;
  return entry;
}

function stdio(server: McpServer): Record<string, unknown> {
  return { mcpServers: { [server.name]: stdioEntry(server) } };
}

function zcode(server: McpServer): Record<string, unknown> {
  return { mcp: { servers: { [server.name]: { type: "stdio", ...stdioEntry(server) } } } };
}

function openClaw(server: McpServer): Record<string, unknown> {
  return { mcp: { servers: { [server.name]: stdioEntry(server) } } };
}

function openCode(server: McpServer): Record<string, unknown> {
  const entry: Record<string, unknown> = {
    type: "local",
    command: [server.command, ...server.args],
  };
  if (server.cwd) entry.cwd = server.cwd;
  entry.environment = server.env;
  return { mcp: { servers: { [server.name]: entry } } };
}

function q(value: string): string {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function codexToml(server: McpServer): string {
  const lines = [
    `[mcp_servers.${server.name}]`,
    `command = ${q(server.command)}`,
    `args = [${server.args.map(q).join(", ")}]`,
  ];
  if (server.cwd) lines.push(`cwd = ${q(server.cwd)}`);
  lines.push("", `[mcp_servers.${server.name}.env]`);
  for (const [key, value] of Object.entries(server.env)) lines.push(`${key} = ${q(value)}`);
  return `${lines.join("\n")}\n`;
}

function hermesYaml(server: McpServer): string {
  const lines = ["mcp_servers:", `  ${server.name}:`, `    command: ${q(server.command)}`, "    args:"];
  for (const arg of server.args) lines.push(`      - ${q(arg)}`);
  if (server.cwd) lines.push(`    cwd: ${q(server.cwd)}`);
  lines.push("    env:");
  for (const [key, value] of Object.entries(server.env)) lines.push(`      ${key}: ${q(value)}`);
  return `${lines.join("\n")}\n`;
}
