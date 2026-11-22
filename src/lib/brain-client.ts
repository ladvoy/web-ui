import type { Config } from "./config";

export type Principal = { slug: string; attributes?: Record<string, unknown>; card?: string };
export type Role = { name: string; members: string[] };
export type Fact = {
  id: string;
  text: string;
  status: string;
  source?: { type: string; ref: string };
  author?: string;
};
export type Card = {
  slug: string;
  type: string;
  name: string;
  facts?: Fact[];
};
export type AuditEntry = {
  ts?: string;
  actor?: string;
  kind?: string;
  object?: string;
  details?: Record<string, unknown>;
};

export type BrainCall =
  | { op: "listPrincipals" }
  | { op: "listRoles" }
  | { op: "listProposals" }
  | { op: "confirmProposal"; id: string; principal: string }
  | { op: "rejectProposal"; id: string; principal: string }
  | { op: "listCards" }
  | { op: "getCard"; slug: string }
  | { op: "createFact"; card: string; body: Record<string, unknown>; principal: string }
  | { op: "deleteFact"; factRef: string; principal: string }
  | { op: "exportProject" }
  | { op: "deleteProject"; principal: string }
  | { op: "readAudit"; filters?: Record<string, string> };

export interface BrainClient {
  readonly calls: BrainCall[];
  listPrincipals(): Promise<Principal[]>;
  listRoles(): Promise<Role[]>;
  listProposals(): Promise<Fact[]>;
  confirmProposal(id: string, principal: string): Promise<void>;
  rejectProposal(id: string, principal: string): Promise<void>;
  listCards(): Promise<Card[]>;
  getCard(slug: string): Promise<Card>;
  createFact(card: string, body: Record<string, unknown>, principal: string): Promise<Fact>;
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

  constructor(private readonly cfg: Config) {}

  async listPrincipals(): Promise<Principal[]> {
    this.calls.push({ op: "listPrincipals" });
    return this.request("GET", `/v1/projects/${enc(this.cfg.projectId)}/principals`) as Promise<Principal[]>;
  }

  async listRoles(): Promise<Role[]> {
    this.calls.push({ op: "listRoles" });
    return this.request("GET", `/v1/projects/${enc(this.cfg.projectId)}/roles`) as Promise<Role[]>;
  }

  async listProposals(): Promise<Fact[]> {
    this.calls.push({ op: "listProposals" });
    return this.request("GET", `/v1/projects/${enc(this.cfg.projectId)}/proposals`) as Promise<Fact[]>;
  }

  async confirmProposal(id: string, principal: string): Promise<void> {
    this.calls.push({ op: "confirmProposal", id, principal });
    await this.request("POST", `/v1/projects/${enc(this.cfg.projectId)}/proposals/${enc(id)}/confirm`, {
      principal,
    });
  }

  async rejectProposal(id: string, principal: string): Promise<void> {
    this.calls.push({ op: "rejectProposal", id, principal });
    await this.request("POST", `/v1/projects/${enc(this.cfg.projectId)}/proposals/${enc(id)}/reject`, {
      principal,
    });
  }

  async listCards(): Promise<Card[]> {
    this.calls.push({ op: "listCards" });
    return this.request("GET", `/v1/projects/${enc(this.cfg.projectId)}/cards`) as Promise<Card[]>;
  }

  async getCard(slug: string): Promise<Card> {
    this.calls.push({ op: "getCard", slug });
    return this.request("GET", `/v1/projects/${enc(this.cfg.projectId)}/cards/${enc(slug)}`) as Promise<Card>;
  }

  async createFact(card: string, body: Record<string, unknown>, principal: string): Promise<Fact> {
    this.calls.push({ op: "createFact", card, body, principal });
    return this.request("POST", `/v1/projects/${enc(this.cfg.projectId)}/cards/${enc(card)}/facts`, {
      principal,
      body,
    }) as Promise<Fact>;
  }

  async deleteFact(factRef: string, principal: string): Promise<void> {
    this.calls.push({ op: "deleteFact", factRef, principal });
    await this.request("DELETE", `/v1/projects/${enc(this.cfg.projectId)}/facts/${enc(factRef)}`, {
      principal,
    });
  }

  async exportProject(): Promise<unknown> {
    this.calls.push({ op: "exportProject" });
    return this.request("GET", `/v1/projects/${enc(this.cfg.projectId)}/export`);
  }

  async deleteProject(principal: string): Promise<void> {
    this.calls.push({ op: "deleteProject", principal });
    await this.request("DELETE", `/v1/projects/${enc(this.cfg.projectId)}`, { principal });
  }

  async readAudit(filters: Record<string, string> = {}): Promise<AuditEntry[]> {
    this.calls.push({ op: "readAudit", filters });
    const q = new URLSearchParams(filters).toString();
    const path = `/v1/projects/${enc(this.cfg.projectId)}/audit${q ? `?${q}` : ""}`;
    return this.request("GET", path) as Promise<AuditEntry[]>;
  }

  private async request(
    method: string,
    path: string,
    opts: { principal?: string; body?: unknown } = {},
  ): Promise<unknown> {
    const res = await fetch(`${this.cfg.baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${this.cfg.adminToken}`,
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
