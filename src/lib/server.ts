import { cookies } from "next/headers";
import { AdminApp } from "./admin-app";
import { HttpBrainClient } from "./brain-client";
import { loadConfig } from "./config";
import { SessionStore, sealSession, unsealSession } from "./session";

const COOKIE = "ladvoy_session";

export async function getServerApp(): Promise<AdminApp> {
  const cfg = loadConfig();
  const brain = new HttpBrainClient(cfg);
  const store = new SessionStore();
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  if (raw) {
    const data = unsealSession(raw, cfg.sessionSecret);
    if (data) store.set(data);
  }
  return new AdminApp(cfg, brain, store);
}

export async function persistSession(app: AdminApp): Promise<void> {
  const cfg = app.cfg;
  const jar = await cookies();
  const data = app.session.get();
  if (!data) {
    jar.delete(COOKIE);
    return;
  }
  jar.set(COOKIE, sealSession(data, cfg.sessionSecret), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
}
