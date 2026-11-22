import { createHmac, timingSafeEqual } from "node:crypto";

export type SessionData = {
  principalSlug: string;
  pinUnlockedAt: string | null;
  signedInAt: string;
};

/** In-memory / injectable session for tests and a sealed cookie codec for Next. */
export class SessionStore {
  private data: SessionData | null = null;

  get(): SessionData | null {
    return this.data ? { ...this.data } : null;
  }

  set(data: SessionData): void {
    this.data = { ...data };
  }

  clear(): void {
    this.data = null;
  }
}

export function sealSession(data: SessionData, secret: string): string {
  const payload = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function unsealSession(token: string, secret: string): SessionData | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionData;
  } catch {
    return null;
  }
}
