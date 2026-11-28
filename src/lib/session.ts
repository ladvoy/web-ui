import { createHmac, timingSafeEqual } from "node:crypto";

export type SessionData = {
  login: string;
  groupSlug: string;
  principalSlug: string;
  pinUnlockedAt: string | null;
  signedInAt: string;
};

export type GroupPick = {
  kind: "pick";
  login: string;
  exp: number;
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
  return seal(data, secret);
}

export function unsealSession(token: string, secret: string): SessionData | null {
  const parsed = unseal(token, secret);
  if (!parsed || typeof parsed !== "object") return null;
  const data = parsed as Partial<SessionData>;
  if (!data.login || !data.groupSlug || !data.principalSlug) return null;
  return {
    login: data.login,
    groupSlug: data.groupSlug,
    principalSlug: data.principalSlug,
    pinUnlockedAt: data.pinUnlockedAt ?? null,
    signedInAt: data.signedInAt ?? new Date(0).toISOString(),
  };
}

export function sealPick(data: GroupPick, secret: string): string {
  return seal(data, secret);
}

export function unsealPick(token: string, secret: string): GroupPick | null {
  const parsed = unseal(token, secret);
  if (!parsed || typeof parsed !== "object") return null;
  const data = parsed as Partial<GroupPick>;
  if (data.kind !== "pick" || !data.login || typeof data.exp !== "number") return null;
  return { kind: "pick", login: data.login, exp: data.exp };
}

function seal(data: unknown, secret: string): string {
  const payload = Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function unseal(token: string, secret: string): unknown {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown;
  } catch {
    return null;
  }
}
