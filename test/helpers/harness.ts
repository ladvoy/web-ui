import { AdminApp } from "../../src/lib/admin-app";
import { testConfig, type Config } from "../../src/lib/config";
import { Directory } from "../../src/lib/directory";
import { SessionStore } from "../../src/lib/session";
import { StubBrainClient } from "../stubs/brain";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

export function makeApp(cfgOverrides: Partial<Config> = {}) {
  const cfg = testConfig(cfgOverrides);
  const brain = new StubBrainClient({ projectId: cfg.projectId, adminToken: cfg.adminToken });
  const session = new SessionStore();
  const directory = Directory.empty();
  directory.addGroup({
    slug: cfg.projectId,
    name: "Carter",
    adminToken: cfg.adminToken,
    contextToken: "ctx-carter",
  });
  directory.addAccount("rose", "Rose", "rose-secret");
  directory.addAccount("jack", "Jack", "jack-secret");
  directory.addAccount("rebecca", "Rebecca", "rebecca-secret");
  directory.addMembership({
    login: "rose",
    groupSlug: cfg.projectId,
    principalSlug: "rose",
    isAdmin: true,
    canInvite: true,
  });
  directory.addMembership({
    login: "jack",
    groupSlug: cfg.projectId,
    principalSlug: "jack",
    isAdmin: false,
    canInvite: false,
  });
  directory.addMembership({
    login: "rebecca",
    groupSlug: cfg.projectId,
    principalSlug: "rebecca",
    isAdmin: false,
    canInvite: false,
  });
  const app = new AdminApp(cfg, brain, session, directory);
  return { app, brain, session, cfg, directory };
}

/** SC-003: no durable fact store files under data/ */
export function assertNoFactStoreFiles(repoRoot = path.resolve(__dirname, "../..")): void {
  const dataDir = path.join(repoRoot, "data");
  if (!existsSync(dataDir)) return;
  const files = readdirSync(dataDir).filter((name) => name !== "accounts.json");
  if (files.length > 0) {
    throw new Error(`unexpected files in data/: ${files.join(", ")}`);
  }
}
