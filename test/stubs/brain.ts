import type {
  AuditEntry,
  BrainCall,
  BrainClient,
  Card,
  Fact,
  Principal,
  Role,
} from "../../src/lib/brain-client";

export class StubBrainClient implements BrainClient {
  readonly calls: BrainCall[] = [];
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
  audit: AuditEntry[] = [
    { ts: "2026-11-22T00:00:00Z", actor: "rose", kind: "assembly", object: "context" },
    { ts: "2026-11-22T01:00:00Z", actor: "system", kind: "mutation", object: "f_pend_1" },
  ];
  exported: unknown = { project: { slug: "carter" }, cards: [] };
  throwOn?: string;

  private maybeThrow(op: string): void {
    if (this.throwOn === op) throw new Error("brain down");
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

  async getCard(slug: string): Promise<Card> {
    this.calls.push({ op: "getCard", slug });
    const c = this.cards.find((x) => x.slug === slug);
    if (!c) throw new Error("not found");
    return { ...c, facts: [...(c.facts ?? [])] };
  }

  async createFact(card: string, body: Record<string, unknown>, principal: string): Promise<Fact> {
    this.calls.push({ op: "createFact", card, body, principal });
    const fact: Fact = {
      id: String(body.id),
      text: String(body.text),
      status: body.source ? "confirmed" : "pending",
      source: body.source as Fact["source"],
      author: body.author as string | undefined,
    };
    const c = this.cards.find((x) => x.slug === card);
    if (c) {
      c.facts = [...(c.facts ?? []), fact];
    }
    if (!body.source) this.proposals.push(fact);
    return fact;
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
