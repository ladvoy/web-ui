export type McpLaunch = {
  command: string;
  args: string[];
  cwd?: string;
};

/** Ready MCP block for one person. Admin token is omitted unless this person runs the group. */
export function mcpSnippet(input: {
  principal: string;
  projectId: string;
  baseUrl: string;
  contextToken: string;
  adminToken?: string;
  launch: McpLaunch;
}): string {
  const env: Record<string, string> = {
    BRAIN_BASE_URL: input.baseUrl,
    BRAIN_PROJECT_ID: input.projectId,
    BRAIN_CONTEXT_TOKEN: input.contextToken,
    BRAIN_PRINCIPAL: input.principal,
  };
  if (input.adminToken) env.BRAIN_ADMIN_TOKEN = input.adminToken;
  const server: Record<string, unknown> = {
    command: input.launch.command,
    args: input.launch.args,
  };
  if (input.launch.cwd) server.cwd = input.launch.cwd;
  server.env = env;
  return JSON.stringify({ mcpServers: { [`ladvoy-${input.principal}`]: server } }, null, 2);
}
