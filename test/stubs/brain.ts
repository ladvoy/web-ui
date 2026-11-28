import type {
  AuditEntry,
  BrainCall,
  BrainClient,
  Card,
  Fact,
  Plane,
  Principal,
  ProjectTokens,
  Role,
} from "../../src/lib/brain-client";

function factFromBody(body: Record<string, unknown>, status: string): Fact {
  const fact: Fact = {
    id: String(body.id),
    text: String(body.text),
    status,
    source: body.source as Fact["source"],
    author: typeof body.author === "string" ? body.author : undefined,
  };
  applyFactBody(fact, body);
  fact.status = status;
  return fact;
}

function applyFactBody(fact: Fact, body: Record<string, unknown>): void {
  if (typeof body.text === "string") fact.text = body.text;
  if ("source" in body) fact.source = (body.source ?? undefined) as Fact["source"];
  if ("visibility" in body) fact.visibility = (body.visibility ?? undefined) as Fact["visibility"];
  if ("groups" in body) fact.groups = (body.groups ?? undefined) as string[] | undefined;
  if ("keys" in body) fact.keys = (body.keys ?? undefined) as string[] | undefined;
  if ("core" in body) fact.core = (body.core ?? undefined) as string[] | undefined;
  if ("time" in body) fact.time = (body.time ?? undefined) as Fact["time"];
  if ("revalidate" in body) fact.revalidate = typeof body.revalidate === "string" ? body.revalidate : undefined;
  if ("interpretation" in body) fact.interpretation = (body.interpretation ?? undefined) as Fact["interpretation"];
  if ("disclosure" in body) fact.disclosure = (body.disclosure ?? undefined) as Fact["disclosure"];
  if (typeof body.status === "string") fact.status = body.status;
}

export class StubBrainClient implements BrainClient {
  readonly calls: BrainCall[] = [];
  plane: Plane;
  private created = new Set<string>();

  constructor(plane: Plane = { projectId: "carter", adminToken: "adm" }) {
    this.plane = plane;
    this.created.add(plane.projectId);
  }
  principals: Principal[] = [
    { slug: "rose", card: "rose" },
    { slug: "jack", card: "jack" },
    { slug: "rebecca", card: "rebecca" },
  ];
  roles: Role[] = [
    { name: "adults", members: ["rose", "jack"] },
    { name: "children", members: ["rebecca"] },
  ];
  proposals: Fact[] = [
    { id: "f_pend_1", text: "Pasta off rotation", status: "pending" },
    { id: "f_pend_2", text: "New chess habit", status: "pending" },
  ];
  cards: Card[] = [
    {
      slug: "fred",
      type: "person",
      name: "Fred",
      facts: [{ id: "f_fred_1", text: "Collects historical weapons", status: "confirmed", source: { type: "note", ref: "n1" } }],
    },
    {
      slug: "carter-family",
      type: "group",
      name: "Carter family",
      facts: [],
    },
  ];
  groups: string[] = ["health", "home"];
  audit: AuditEntry[] = [
    { ts: "2026-11-22T00:00:00Z", actor: "rose", kind: "assembly", object: "context" },
    { ts: "2026-11-22T01:00:00Z", actor: "system", kind: "mutation", object: "f_pend_1" },
  ];
  exported: unknown = { project: { slug: "carter" }, cards: [] };
  throwOn?: string;

  private maybeThrow(op: string): void {
    if (this.throwOn === op) throw new Error("brain down");
  }

  async createProject(slug: string, name: string): Promise<ProjectTokens> {
    this.calls.push({ op: "createProject", slug, name });
    this.maybeThrow("createProject");
    if (this.created.has(slug)) throw new Error("brain POST /v1/projects: 422");
    this.created.add(slug);
    const tokens = { slug, adminToken: `adm-${slug}`, contextToken: `ctx-${slug}` };
    this.plane = { projectId: slug, adminToken: tokens.adminToken };
    return tokens;
  }

  async listPrincipals(): Promise<Principal[]> {
    this.calls.push({ op: "listPrincipals" });
    this.maybeThrow("listPrincipals");
    return this.principals;
  }

  async listRoles(): Promise<Role[]> {
    this.calls.push({ op: "listRoles" });
    return this.roles;
  }

  async listProposals(): Promise<Fact[]> {
    this.calls.push({ op: "listProposals" });
    return [...this.proposals];
  }

  async confirmProposal(id: string, principal: string): Promise<void> {
    this.calls.push({ op: "confirmProposal", id, principal });
    this.maybeThrow("confirmProposal");
    const f = this.proposals.find((p) => p.id === id);
    if (f) f.status = "confirmed";
  }

  async rejectProposal(id: string, principal: string): Promise<void> {
    this.calls.push({ op: "rejectProposal", id, principal });
    const f = this.proposals.find((p) => p.id === id);
    if (f) f.status = "rejected";
  }

  async listCards(): Promise<Card[]> {
    this.calls.push({ op: "listCards" });
    return this.cards.map((c) => ({ ...c, facts: [...(c.facts ?? [])] }));
  }

  async createCard(slug: string, name: string): Promise<void> {
    this.calls.push({ op: "createCard", slug, name });
    if (!this.cards.some((c) => c.slug === slug)) {
      this.cards.push({ slug, type: "person", name, facts: [] });
    }
  }

  async createPrincipal(slug: string, card: string): Promise<void> {
    this.calls.push({ op: "createPrincipal", slug, card });
    if (!this.principals.some((p) => p.slug === slug)) {
      this.principals.push({ slug, card });
    }
  }

  async getCard(slug: string): Promise<Card> {
    this.calls.push({ op: "getCard", slug });
    const c = this.cards.find((x) => x.slug === slug);
    if (!c) throw new Error("not found");
    return { ...c, facts: [...(c.facts ?? [])] };
  }

  async createFact(card: string, body: Record<string, unknown>, principal: string): Promise<Fact> {
    this.calls.push({ op: "createFact", card, body, principal });
    const fact = factFromBody(body, body.source ? "confirmed" : "pending");
    const c = this.cards.find((x) => x.slug === card);
    if (c) {
      c.facts = [...(c.facts ?? []), fact];
    }
    if (!body.source) this.proposals.push(fact);
    return fact;
  }

  async patchFact(factRef: string, body: Record<string, unknown>, principal: string): Promise<Fact> {
    this.calls.push({ op: "patchFact", factRef, body, principal });
    for (const c of this.cards) {
      const fact = c.facts?.find((f) => f.id === factRef);
      if (!fact) continue;
      applyFactBody(fact, body);
      return fact;
    }
    throw new Error("not found");
  }

  async patchCard(slug: string, body: Record<string, unknown>): Promise<void> {
    this.calls.push({ op: "patchCard", slug, body });
    const card = this.cards.find((c) => c.slug === slug);
    if (!card) throw new Error("not found");
    if (typeof body.name === "string") card.name = body.name;
    if (typeof body.type === "string") card.type = body.type;
    if (Array.isArray(body.aliases)) card.aliases = body.aliases as string[];
    if (body.defaults && typeof body.defaults === "object") card.defaults = body.defaults as Card["defaults"];
  }

  async listGroups(): Promise<string[]> {
    this.calls.push({ op: "listGroups" });
    return [...this.groups];
  }

  async createGroup(name: string): Promise<void> {
    this.calls.push({ op: "createGroup", name });
    if (!this.groups.includes(name)) this.groups.push(name);
  }

  async deleteFact(factRef: string, principal: string): Promise<void> {
    this.calls.push({ op: "deleteFact", factRef, principal });
    for (const c of this.cards) {
      c.facts = (c.facts ?? []).filter((f) => f.id !== factRef);
    }
  }

  async exportProject(): Promise<unknown> {
    this.calls.push({ op: "exportProject" });
    return this.exported;
  }

  async deleteProject(principal: string): Promise<void> {
    this.calls.push({ op: "deleteProject", principal });
    this.cards = [];
    this.proposals = [];
  }

  async readAudit(filters: Record<string, string> = {}): Promise<AuditEntry[]> {
    this.calls.push({ op: "readAudit", filters });
    if (filters.kind) return this.audit.filter((a) => a.kind === filters.kind);
    return [...this.audit];
  }
}
