import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type Account = {
  login: string;
  name: string;
  passwordHash: string;
  passwordSalt: string;
};

/** One family on this server. Tokens stay here; the browser never sees them. */
export type GroupRecord = {
  slug: string;
  name: string;
  adminToken: string;
  contextToken: string;
};

export type Membership = {
  login: string;
  groupSlug: string;
  principalSlug: string;
  isAdmin: boolean;
  canInvite: boolean;
};

export type DirectoryData = {
  accounts: Account[];
  groups: GroupRecord[];
  memberships: Membership[];
};

const SCRYPT_KEYLEN = 32;

export function hashPassword(password: string): { passwordHash: string; passwordSalt: string } {
  const passwordSalt = randomBytes(16).toString("base64url");
  const passwordHash = scryptSync(password, passwordSalt, SCRYPT_KEYLEN).toString("base64url");
  return { passwordHash, passwordSalt };
}

export function verifyPassword(password: string, passwordHash: string, passwordSalt: string): boolean {
  const got = scryptSync(password, passwordSalt, SCRYPT_KEYLEN);
  const expected = Buffer.from(passwordHash, "base64url");
  if (got.length !== expected.length) return false;
  return timingSafeEqual(got, expected);
}

export class Directory {
  constructor(
    private data: DirectoryData,
    private file?: string,
  ) {}

  static empty(): Directory {
    return new Directory({ accounts: [], groups: [], memberships: [] });
  }

  static async open(file: string): Promise<Directory> {
    try {
      const raw = await readFile(file, "utf8");
      const parsed = JSON.parse(raw) as DirectoryData;
      return new Directory(
        {
          accounts: parsed.accounts ?? [],
          groups: parsed.groups ?? [],
          memberships: parsed.memberships ?? [],
        },
        file,
      );
    } catch {
      return new Directory({ accounts: [], groups: [], memberships: [] }, file);
    }
  }

  async save(): Promise<void> {
    if (!this.file) return;
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(this.file, JSON.stringify(this.data, null, 2), { encoding: "utf8", mode: 0o600 });
  }

  account(login: string): Account | undefined {
    return this.data.accounts.find((a) => a.login === login);
  }

  hasLogin(login: string): boolean {
    return this.data.accounts.some((a) => a.login === login);
  }

  group(slug: string): GroupRecord | undefined {
    return this.data.groups.find((g) => g.slug === slug);
  }

  hasGroup(slug: string): boolean {
    return this.data.groups.some((g) => g.slug === slug);
  }

  membership(login: string, groupSlug: string): Membership | undefined {
    return this.data.memberships.find((m) => m.login === login && m.groupSlug === groupSlug);
  }

  membershipsFor(login: string): Membership[] {
    return this.data.memberships.filter((m) => m.login === login);
  }

  membersOf(groupSlug: string): Membership[] {
    return this.data.memberships.filter((m) => m.groupSlug === groupSlug);
  }

  addAccount(login: string, name: string, password: string): void {
    const { passwordHash, passwordSalt } = hashPassword(password);
    this.data.accounts.push({ login, name, passwordHash, passwordSalt });
  }

  addGroup(group: GroupRecord): void {
    this.data.groups.push(group);
  }

  addMembership(membership: Membership): void {
    this.data.memberships.push(membership);
  }

  setCanInvite(login: string, groupSlug: string, canInvite: boolean): void {
    const row = this.membership(login, groupSlug);
    if (row) row.canInvite = canInvite;
  }

  removeGroup(slug: string): void {
    this.data.groups = this.data.groups.filter((g) => g.slug !== slug);
    this.data.memberships = this.data.memberships.filter((m) => m.groupSlug !== slug);
  }
}
