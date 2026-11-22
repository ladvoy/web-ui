import { AdminApp } from "../../src/lib/admin-app";
import { testConfig, type Config } from "../../src/lib/config";
import { SessionStore } from "../../src/lib/session";
import { StubBrainClient } from "../stubs/brain";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

export function makeApp(cfgOverrides: Partial<Config> = {}) {
  const cfg = testConfig(cfgOverrides);
  const brain = new StubBrainClient();
  const session = new SessionStore();
  const app = new AdminApp(cfg, brain, session);
  return { app, brain, session, cfg };
}

/** SC-003: no durable fact store files under data/ */
export function assertNoFactStoreFiles(repoRoot = path.resolve(__dirname, "../..")): void {
  const dataDir = path.join(repoRoot, "data");
  if (!existsSync(dataDir)) return;
  const files = readdirSync(dataDir);
  if (files.length > 0) {
    throw new Error(`unexpected files in data/: ${files.join(", ")}`);
  }
}
