import { cookies } from "next/headers";
import { AdminApp } from "./admin-app";
import { HttpBrainClient } from "./brain-client";
import { loadConfig } from "./config";
import { Directory } from "./directory";
import { SessionStore, sealPick, sealSession, unsealPick, unsealSession } from "./session";

const COOKIE = "ladvoy_session";
const PICK = "ladvoy_pick";

export async function getServerApp(): Promise<AdminApp> {
  const cfg = loadConfig();
  const brain = new HttpBrainClient(cfg);
  const directory = await Directory.open(cfg.accountsPath);
  const store = new SessionStore();
  const app = new AdminApp(cfg, brain, store, directory);
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (raw) {
    const data = unsealSession(raw, cfg.sessionSecret);
    if (data) store.set(data);
  }
  const pickRaw = jar.get(PICK)?.value;
  if (pickRaw) {
    const pick = unsealPick(pickRaw, cfg.sessionSecret);
    if (pick && pick.exp >= Date.now()) app.pick = pick;
  }
  return app;
}

export async function persistSession(app: AdminApp): Promise<void> {
  const cfg = app.cfg;
  const jar = await cookies();
  const data = app.session.get();
  if (!data) {
    jar.delete(COOKIE);
  } else {
    jar.set(COOKIE, sealSession(data, cfg.sessionSecret), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
    });
  }
  if (!app.pick) {
    jar.delete(PICK);
    return;
  }
  jar.set(PICK, sealPick(app.pick, cfg.sessionSecret), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 5,
  });
}
