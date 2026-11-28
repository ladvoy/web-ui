import { describe, expect, it } from "vitest";
import { agentFile } from "../../src/lib/mcp-snippet";
import { makeApp } from "../helpers/harness";

describe("client connection", () => {
  it("fills an admin snippet and keeps the admin token off a member", async () => {
    const { app } = makeApp();
    expect(app.clientSnippet().ok).toBe(false);

    await app.signIn("rose", "rose-secret");
    const admin = app.clientSnippet();
    expect(admin.ok).toBe(true);
    if (!admin.ok) return;
    const parsed = JSON.parse(admin.data.text) as {
      mcpServers: Record<string, { command: string; cwd?: string; env: Record<string, string> }>;
    };
    const server = parsed.mcpServers["ladvoy-rose"];
    expect(server).toBeTruthy();
    expect(server?.command).toBe("node");
    expect(server?.cwd).toBe("/ladvoy/brain-mcp");
    expect(server?.env.BRAIN_PROJECT_ID).toBe("carter");
    expect(server?.env.BRAIN_CONTEXT_TOKEN).toBe("ctx-carter");
    expect(server?.env.BRAIN_ADMIN_TOKEN).toBe("adm");
    expect(server?.env.BRAIN_PRINCIPAL).toBe("rose");
    expect(server?.env.BRAIN_BASE_URL).toBe("http://127.0.0.1:18081");
    expect(admin.data.text).not.toContain("REPLACE_");

    app.signOut();
    await app.signIn("jack", "jack-secret");
    const member = app.clientSnippet();
    expect(member.ok).toBe(true);
    if (!member.ok) return;
    expect(member.data.admin).toBe(false);
    expect(member.data.text).toContain("ladvoy-jack");
    expect(member.data.text).toContain("ctx-carter");
    expect(member.data.text).not.toContain("BRAIN_ADMIN_TOKEN");
    expect(member.data.text).not.toContain("adm");
    expect(admin.data.server.name).toBe("ladvoy-rose");
    expect(member.data.server.name).toBe("ladvoy-jack");
    expect(member.data.server.env.BRAIN_PRINCIPAL).toBe("jack");
    expect(member.data.server.env.BRAIN_PROJECT_ID).toBe(admin.data.server.env.BRAIN_PROJECT_ID);
    expect(member.data.server.env.BRAIN_PRINCIPAL).not.toBe(admin.data.server.env.BRAIN_PRINCIPAL);

    const jack = member.data.server;
    expect(agentFile("chatgpt", jack).text).toContain("[mcp_servers.ladvoy-jack]");
    expect(agentFile("chatgpt", jack).text).not.toContain("BRAIN_ADMIN_TOKEN");
    expect(agentFile("hermes", jack).text).toContain("mcp_servers:");
    expect(agentFile("opencode", jack).text).toContain('"environment"');
    expect(agentFile("opencode", jack).text).not.toContain('"env"');
    expect(agentFile("zcode", jack).text).toContain('"type": "stdio"');
    expect(agentFile("openclaw", jack).text).toContain('"mcp"');
    expect(agentFile("claude", jack).text).toContain('"mcpServers"');
  });
});
