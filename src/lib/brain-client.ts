import type { Config } from "./config";

export type Principal = { slug: string; attributes?: Record<string, unknown>; card?: string };
export type Role = { name: string; members: string[] };
export type Visibility = { mode?: string; role?: string; principals?: string[] };
export type Source = { type: string; ref: string; date?: string; note?: string };
export type TimeRange = { from?: string; to?: string };
export type InterpretationRule = { when: Record<string, unknown>; text?: string; directive?: string };
export type Disclosure = { until: string; then: Visibility; meanwhile?: string; review?: string };

export type Fact = {
  id: string;
  text: string;
  status: string;
  source?: Source;
  author?: string;
  visibility?: Visibility;
  groups?: string[];
  keys?: string[];
  core?: string[];
  time?: TimeRange;
  revalidate?: string;
  interpretation?: InterpretationRule[];
  disclosure?: Disclosure;
};
export type CardDefaults = {
  visibility?: Visibility;
  keys?: string[];
  time?: TimeRange;
  revalidate?: string;
  core?: string[];
  interpretation?: InterpretationRule[];
  disclosure?: Disclosure;
};
export type Card = {
  slug: string;
  type: string;
  name: string;
  aliases?: string[];
  defaults?: CardDefaults;
  facts?: Fact[];
};

export type Plane = { projectId: string; adminToken: string };

export type ProjectTokens = { slug: string; adminToken: string; contextToken: string };
export type AuditEntry = {
  ts?: string;
  actor?: string;
  kind?: string;
  object?: string;
  details?: Record<string, unknown>;
};

export type BrainCall =
  | { op: "createProject"; slug: string; name: string }
  | { op: "listPrincipals" }
  | { op: "listRoles" }
  | { op: "listProposals" }
  | { op: "confirmProposal"; id: string; principal: string }
  | { op: "rejectProposal"; id: string; principal: string }
  | { op: "listCards" }
  | { op: "createCard"; slug: string; name: string }
  | { op: "createPrincipal"; slug: string; card: string }
  | { op: "getCard"; slug: string }
  | { op: "createFact"; card: string; body: Record<string, unknown>; principal: string }
  | { op: "patchFact"; factRef: string; body: Record<string, unknown>; principal: string }
  | { op: "patchCard"; slug: string; body: Record<string, unknown> }
  | { op: "listGroups" }
  | { op: "createGroup"; name: string }
  | { op: "deleteFact"; factRef: string; principal: string }
  | { op: "exportProject" }
  | { op: "deleteProject"; principal: string }
  | { op: "readAudit"; filters?: Record<string, string> };

export interface BrainClient {
  readonly calls: BrainCall[];
  plane: Plane;
  createProject(slug: string, name: string): Promise<ProjectTokens>;
  listPrincipals(): Promise<Principal[]>;
  listRoles(): Promise<Role[]>;
  listProposals(): Promise<Fact[]>;
  confirmProposal(id: string, principal: string): Promise<void>;
  rejectProposal(id: string, principal: string): Promise<void>;
  listCards(): Promise<Card[]>;
  createCard(slug: string, name: string): Promise<void>;
  createPrincipal(slug: string, card: string): Promise<void>;
  getCard(slug: string): Promise<Card>;
  createFact(card: string, body: Record<string, unknown>, principal: string): Promise<Fact>;
  patchFact(factRef: string, body: Record<string, unknown>, principal: string): Promise<Fact>;
  patchCard(slug: string, body: Record<string, unknown>): Promise<void>;
  listGroups(): Promise<string[]>;
  createGroup(name: string): Promise<void>;
  deleteFact(factRef: string, principal: string): Promise<void>;
  exportProject(): Promise<unknown>;
  deleteProject(principal: string): Promise<void>;
  readAudit(filters?: Record<string, string>): Promise<AuditEntry[]>;
}

function enc(s: string): string {
  return encodeURIComponent(s);
}

export class HttpBrainClient implements BrainClient {
  readonly calls: BrainCall[] = [];
  plane: Plane;

  constructor(private readonly cfg: Config) {
    this.plane = { projectId: cfg.projectId, adminToken: cfg.adminToken };
  }

  async createProject(slug: string, name: string): Promise<ProjectTokens> {
    this.calls.push({ op: "createProject", slug, name });
    const data = (await this.request("POST", "/v1/projects", { body: { slug, name }, auth: false })) as {
      slug: string;
      admin_token: string;
      context_token: string;
    };
    const tokens = { slug: data.slug, adminToken: data.admin_token, contextToken: data.context_token };
    this.plane = { projectId: tokens.slug, adminToken: tokens.adminToken };
    return tokens;
  }

  async listPrincipals(): Promise<Principal[]> {
    this.calls.push({ op: "listPrincipals" });
    return this.request("GET", `/v1/projects/${enc(this.plane.projectId)}/principals`) as Promise<Principal[]>;
  }

  async listRoles(): Promise<Role[]> {
    this.calls.push({ op: "listRoles" });
    return this.request("GET", `/v1/projects/${enc(this.plane.projectId)}/roles`) as Promise<Role[]>;
  }

  async listProposals(): Promise<Fact[]> {
    this.calls.push({ op: "listProposals" });
    return this.request("GET", `/v1/projects/${enc(this.plane.projectId)}/proposals`) as Promise<Fact[]>;
  }

  async confirmProposal(id: string, principal: string): Promise<void> {
    this.calls.push({ op: "confirmProposal", id, principal });
    await this.request("POST", `/v1/projects/${enc(this.plane.projectId)}/proposals/${enc(id)}/confirm`, {
      principal,
    });
  }

  async rejectProposal(id: string, principal: string): Promise<void> {
    this.calls.push({ op: "rejectProposal", id, principal });
    await this.request("POST", `/v1/projects/${enc(this.plane.projectId)}/proposals/${enc(id)}/reject`, {
      principal,
    });
  }

  async listCards(): Promise<Card[]> {
    this.calls.push({ op: "listCards" });
    return this.request("GET", `/v1/projects/${enc(this.plane.projectId)}/cards`) as Promise<Card[]>;
  }

  async createCard(slug: string, name: string): Promise<void> {
    this.calls.push({ op: "createCard", slug, name });
    await this.request("POST", `/v1/projects/${enc(this.plane.projectId)}/cards`, {
      body: { slug, type: "person", name },
    });
  }

  async createPrincipal(slug: string, card: string): Promise<void> {
    this.calls.push({ op: "createPrincipal", slug, card });
    await this.request("POST", `/v1/projects/${enc(this.plane.projectId)}/principals`, {
      body: { slug, card },
    });
  }

  async getCard(slug: string): Promise<Card> {
    this.calls.push({ op: "getCard", slug });
    return this.request("GET", `/v1/projects/${enc(this.plane.projectId)}/cards/${enc(slug)}`) as Promise<Card>;
  }

  async createFact(card: string, body: Record<string, unknown>, principal: string): Promise<Fact> {
    this.calls.push({ op: "createFact", card, body, principal });
    return this.request("POST", `/v1/projects/${enc(this.plane.projectId)}/cards/${enc(card)}/facts`, {
      principal,
      body,
    }) as Promise<Fact>;
  }

  async patchFact(factRef: string, body: Record<string, unknown>, principal: string): Promise<Fact> {
    this.calls.push({ op: "patchFact", factRef, body, principal });
    return this.request("PATCH", `/v1/projects/${enc(this.plane.projectId)}/facts/${enc(factRef)}`, {
      principal,
      body,
    }) as Promise<Fact>;
  }

  async patchCard(slug: string, body: Record<string, unknown>): Promise<void> {
    this.calls.push({ op: "patchCard", slug, body });
    await this.request("PATCH", `/v1/projects/${enc(this.plane.projectId)}/cards/${enc(slug)}`, { body });
  }

  async listGroups(): Promise<string[]> {
    this.calls.push({ op: "listGroups" });
    return this.request("GET", `/v1/projects/${enc(this.plane.projectId)}/groups`) as Promise<string[]>;
  }

  async createGroup(name: string): Promise<void> {
    this.calls.push({ op: "createGroup", name });
    await this.request("POST", `/v1/projects/${enc(this.plane.projectId)}/groups`, { body: { name } });
  }

  async deleteFact(factRef: string, principal: string): Promise<void> {
    this.calls.push({ op: "deleteFact", factRef, principal });
    await this.request("DELETE", `/v1/projects/${enc(this.plane.projectId)}/facts/${enc(factRef)}`, {
      principal,
    });
  }

  async exportProject(): Promise<unknown> {
    this.calls.push({ op: "exportProject" });
    return this.request("GET", `/v1/projects/${enc(this.plane.projectId)}/export`);
  }

  async deleteProject(principal: string): Promise<void> {
    this.calls.push({ op: "deleteProject", principal });
    await this.request("DELETE", `/v1/projects/${enc(this.plane.projectId)}`, { principal });
  }

  async readAudit(filters: Record<string, string> = {}): Promise<AuditEntry[]> {
    this.calls.push({ op: "readAudit", filters });
    const q = new URLSearchParams(filters).toString();
    const path = `/v1/projects/${enc(this.plane.projectId)}/audit${q ? `?${q}` : ""}`;
    return this.request("GET", path) as Promise<AuditEntry[]>;
  }

  private async request(
    method: string,
    path: string,
    opts: { principal?: string; body?: unknown; auth?: boolean } = {},
  ): Promise<unknown> {
    const res = await fetch(`${this.cfg.baseUrl}${path}`, {
      method,
      headers: {
        ...(opts.auth === false ? {} : { Authorization: `Bearer ${this.plane.adminToken}` }),
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(opts.principal ? { "X-Brain-Principal": opts.principal } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const text = await res.text();
    let data: unknown = text;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      /* keep */
    }
    if (!res.ok) {
      throw new Error(`brain ${method} ${path}: ${res.status}`);
    }
    return data;
  }
}
