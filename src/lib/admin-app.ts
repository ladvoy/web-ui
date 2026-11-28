import type { BrainClient, Card, CardDefaults, Fact, AuditEntry, Principal, Role, Visibility } from "./brain-client";
import type { Config } from "./config";
import { Directory, type Membership } from "./directory";
import { verifyPassword } from "./directory";
import { isChildPrincipal, verifyPrincipalPin } from "./pins";
import { mcpServer, mcpSnippet, type McpServer } from "./mcp-snippet";
import { buildGraph, type GraphEdge, type GraphNode } from "./portrait";
import type { GroupPick, SessionData, SessionStore } from "./session";
import { factVisibleTo } from "./visibility";

export type AdminResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      code: "unauthenticated" | "forbidden" | "bad_request" | "brain_error";
      groups?: { slug: string; name: string }[];
    };

export type WizardStep = { id: string; questionText: string; targetCard: string };

const STARTER_WIZARD: WizardStep[] = [
  { id: "w1", questionText: "Кто живёт в доме?", targetCard: "carter-family" },
  { id: "w2", questionText: "Есть ли жёсткие пищевые аллергии?", targetCard: "carter-family" },
  { id: "w3", questionText: "Какие еженедельные традиции важны?", targetCard: "carter-family" },
];

const SLUG = /^[a-z][a-z0-9-]{1,31}$/;
const PICK_MS = 5 * 60 * 1000;

export type SourceRow = {
  cardSlug: string;
  cardName: string;
  factId: string;
  text: string;
  status: string;
  sourceType: string;
  sourceRef: string;
};

export type Profile = {
  login: string;
  groupSlug: string;
  groupName: string;
  principalSlug: string;
  isAdmin: boolean;
  canInvite: boolean;
};

type Gate = { session: SessionData; membership: Membership };

export class AdminApp {
  /** Test instrumentation: count outbound model/LLM HTTP attempts (must stay 0). */
  llmHttpAttempts = 0;
  /** Password already checked; the person still has to choose a group. */
  pick: GroupPick | null = null;

  constructor(
    readonly cfg: Config,
    readonly brain: BrainClient,
    readonly session: SessionStore,
    readonly directory: Directory,
  ) {}

  private requireSession(): AdminResult<SessionData> {
    const s = this.session.get();
    if (!s?.login || !s.groupSlug) return { ok: false, error: "Sign in required", code: "unauthenticated" };
    return { ok: true, data: s };
  }

  private async access(): Promise<AdminResult<Gate>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const membership = this.directory.membership(auth.data.login, auth.data.groupSlug);
    const group = this.directory.group(auth.data.groupSlug);
    if (!membership || !group) return { ok: false, error: "Sign in required", code: "unauthenticated" };
    this.brain.plane = { projectId: group.slug, adminToken: group.adminToken };
    return { ok: true, data: { session: auth.data, membership } };
  }

  profile(): Profile | null {
    const s = this.session.get();
    if (!s) return null;
    const membership = this.directory.membership(s.login, s.groupSlug);
    const group = this.directory.group(s.groupSlug);
    if (!membership || !group) return null;
    return {
      login: s.login,
      groupSlug: group.slug,
      groupName: group.name,
      principalSlug: membership.principalSlug,
      isAdmin: membership.isAdmin,
      canInvite: membership.isAdmin || membership.canInvite,
    };
  }

  /** Filled MCP block for the signed-in person. Members do not receive the admin token. */
  clientSnippet(): AdminResult<{
    text: string;
    server: McpServer;
    principal: string;
    groupName: string;
    admin: boolean;
    remote: boolean;
  }> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const membership = this.directory.membership(auth.data.login, auth.data.groupSlug);
    const group = this.directory.group(auth.data.groupSlug);
    if (!membership || !group) return { ok: false, error: "Sign in required", code: "unauthenticated" };
    const launch = {
      command: this.cfg.mcpCommand,
      args: this.cfg.mcpArgs,
      cwd: this.cfg.mcpCwd || undefined,
    };
    const input = {
      principal: membership.principalSlug,
      projectId: group.slug,
      baseUrl: this.cfg.publicUrl,
      contextToken: group.contextToken,
      adminToken: membership.isAdmin ? group.adminToken : undefined,
      launch,
    };
    return {
      ok: true,
      data: {
        principal: membership.principalSlug,
        groupName: group.name,
        admin: membership.isAdmin,
        remote: !this.cfg.mcpCwd,
        server: mcpServer(input),
        text: mcpSnippet(input),
      },
    };
  }

  groupChoices(): { slug: string; name: string }[] {
    if (!this.pick || this.pick.exp < Date.now()) return [];
    return this.choicesFor(this.pick.login);
  }

  private choicesFor(login: string): { slug: string; name: string }[] {
    return this.directory.membershipsFor(login).flatMap((m) => {
      const group = this.directory.group(m.groupSlug);
      return group ? [{ slug: group.slug, name: group.name }] : [];
    });
  }

  private async requireUnlocked(s: SessionData, restricted: boolean): Promise<AdminResult<SessionData>> {
    if (!restricted) return { ok: true, data: s };
    const child = await isChildPrincipal(this.brain, s.principalSlug);
    if (!child) return { ok: true, data: s };
    if (!s.pinUnlockedAt) {
      return { ok: false, error: "PIN required for this action", code: "forbidden" };
    }
    return { ok: true, data: s };
  }

  private async openSession(membership: Membership, pin?: string): Promise<AdminResult<SessionData>> {
    const group = this.directory.group(membership.groupSlug);
    if (!group) return { ok: false, error: "Unknown group", code: "bad_request" };
    this.brain.plane = { projectId: group.slug, adminToken: group.adminToken };

    let pinUnlockedAt: string | null = null;
    try {
      const child = await isChildPrincipal(this.brain, membership.principalSlug);
      if (child) {
        if (!verifyPrincipalPin(this.cfg, membership.principalSlug, pin)) {
          return { ok: false, error: "PIN required or incorrect", code: "forbidden" };
        }
        pinUnlockedAt = new Date().toISOString();
      }
    } catch {
      return { ok: false, error: "Brain unreachable", code: "brain_error" };
    }

    const data: SessionData = {
      login: membership.login,
      groupSlug: membership.groupSlug,
      principalSlug: membership.principalSlug,
      pinUnlockedAt,
      signedInAt: new Date().toISOString(),
    };
    this.session.set(data);
    this.pick = null;
    return { ok: true, data };
  }

  async signIn(
    login: string,
    password: string,
    opts: { groupSlug?: string; pin?: string } = {},
  ): Promise<AdminResult<SessionData>> {
    const normalized = login.trim().toLowerCase();
    if (!normalized) return { ok: false, error: "Login required", code: "bad_request" };
    if (!password) return { ok: false, error: "Password required", code: "bad_request" };

    const account = this.directory.account(normalized);
    if (!account || !verifyPassword(password, account.passwordHash, account.passwordSalt)) {
      return { ok: false, error: "Wrong credentials", code: "bad_request" };
    }

    const memberships = this.directory.membershipsFor(normalized);
    if (memberships.length === 0) return { ok: false, error: "Wrong credentials", code: "bad_request" };

    const requested = opts.groupSlug?.trim().toLowerCase();
    const membership = requested
      ? memberships.find((m) => m.groupSlug === requested)
      : memberships.length === 1
        ? memberships[0]
        : undefined;
    if (!membership) {
      if (requested) return { ok: false, error: "Unknown group", code: "bad_request" };
      this.session.clear();
      this.pick = { kind: "pick", login: normalized, exp: Date.now() + PICK_MS };
      return { ok: false, error: "Group required", code: "bad_request", groups: this.choicesFor(normalized) };
    }
    return this.openSession(membership, opts.pin);
  }

  async chooseGroup(groupSlug: string, pin?: string): Promise<AdminResult<SessionData>> {
    if (!this.pick || this.pick.exp < Date.now()) {
      return { ok: false, error: "Sign in required", code: "unauthenticated" };
    }
    const membership = this.directory.membership(this.pick.login, groupSlug.trim().toLowerCase());
    if (!membership) return { ok: false, error: "Unknown group", code: "bad_request" };
    return this.openSession(membership, pin);
  }

  async registerAdmin(input: {
    name: string;
    login: string;
    password: string;
    groupName: string;
    groupSlug: string;
  }): Promise<AdminResult<SessionData>> {
    const display = input.name.trim();
    const groupName = input.groupName.trim();
    const login = input.login.trim().toLowerCase();
    const groupSlug = input.groupSlug.trim().toLowerCase();
    if (!display) return { ok: false, error: "Name required", code: "bad_request" };
    if (!groupName) return { ok: false, error: "Group name required", code: "bad_request" };
    if (!SLUG.test(login)) return { ok: false, error: "Login must be latin", code: "bad_request" };
    if (!SLUG.test(groupSlug)) return { ok: false, error: "Group slug must be latin", code: "bad_request" };
    if (input.password.length < 8) return { ok: false, error: "Password too short", code: "bad_request" };
    if (this.directory.hasLogin(login)) return { ok: false, error: "Login exists", code: "bad_request" };
    if (this.directory.hasGroup(groupSlug)) return { ok: false, error: "Group exists", code: "bad_request" };

    let tokens;
    try {
      tokens = await this.brain.createProject(groupSlug, groupName);
    } catch (err) {
      return this.projectError(err);
    }
    this.brain.plane = { projectId: tokens.slug, adminToken: tokens.adminToken };

    try {
      await this.brain.createCard(login, display);
      await this.brain.createPrincipal(login, login);
    } catch {
      return { ok: false, error: "Register failed", code: "brain_error" };
    }

    this.directory.addAccount(login, display, input.password);
    this.directory.addGroup({
      slug: tokens.slug,
      name: groupName,
      adminToken: tokens.adminToken,
      contextToken: tokens.contextToken,
    });
    this.directory.addMembership({
      login,
      groupSlug: tokens.slug,
      principalSlug: login,
      isAdmin: true,
      canInvite: true,
    });
    await this.directory.save();
    const membership = this.directory.membership(login, tokens.slug);
    if (!membership) return { ok: false, error: "Register failed", code: "brain_error" };
    return this.openSession(membership);
  }

  /** Signed-in person opens another group and becomes its administrator. */
  async createGroup(groupName: string, groupSlug: string): Promise<AdminResult<SessionData>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    const name = groupName.trim();
    const slug = groupSlug.trim().toLowerCase();
    if (!name) return { ok: false, error: "Group name required", code: "bad_request" };
    if (!SLUG.test(slug)) return { ok: false, error: "Group slug must be latin", code: "bad_request" };
    if (this.directory.hasGroup(slug)) return { ok: false, error: "Group exists", code: "bad_request" };

    const account = this.directory.account(gate.data.session.login);
    if (!account) return { ok: false, error: "Sign in required", code: "unauthenticated" };

    let tokens;
    try {
      tokens = await this.brain.createProject(slug, name);
    } catch (err) {
      return this.projectError(err);
    }
    this.brain.plane = { projectId: tokens.slug, adminToken: tokens.adminToken };
    try {
      await this.brain.createCard(account.login, account.name);
      await this.brain.createPrincipal(account.login, account.login);
    } catch {
      return { ok: false, error: "Register failed", code: "brain_error" };
    }

    this.directory.addGroup({
      slug: tokens.slug,
      name,
      adminToken: tokens.adminToken,
      contextToken: tokens.contextToken,
    });
    this.directory.addMembership({
      login: account.login,
      groupSlug: tokens.slug,
      principalSlug: account.login,
      isAdmin: true,
      canInvite: true,
    });
    await this.directory.save();
    const membership = this.directory.membership(account.login, tokens.slug);
    if (!membership) return { ok: false, error: "Register failed", code: "brain_error" };
    return this.openSession(membership);
  }

  async inviteMember(name: string, login: string, password: string): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!gate.data.membership.isAdmin && !gate.data.membership.canInvite) {
      return { ok: false, error: "Invite forbidden", code: "forbidden" };
    }
    const display = name.trim();
    const normalized = login.trim().toLowerCase();
    if (!display) return { ok: false, error: "Name required", code: "bad_request" };
    if (!SLUG.test(normalized)) return { ok: false, error: "Login must be latin", code: "bad_request" };
    if (this.directory.membership(normalized, gate.data.session.groupSlug)) {
      return { ok: false, error: "Already in group", code: "bad_request" };
    }

    const existing = this.directory.account(normalized);
    if (!existing && password.length < 8) {
      return { ok: false, error: "Password too short", code: "bad_request" };
    }

    try {
      await this.brain.createCard(normalized, display);
      await this.brain.createPrincipal(normalized, normalized);
    } catch {
      return { ok: false, error: "Register failed", code: "brain_error" };
    }

    if (!existing) this.directory.addAccount(normalized, display, password);
    this.directory.addMembership({
      login: normalized,
      groupSlug: gate.data.session.groupSlug,
      principalSlug: normalized,
      isAdmin: false,
      canInvite: false,
    });
    await this.directory.save();
    return { ok: true, data: undefined };
  }

  async setCanInvite(login: string, canInvite: boolean): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!gate.data.membership.isAdmin) return { ok: false, error: "Invite forbidden", code: "forbidden" };
    const target = this.directory.membership(login.trim().toLowerCase(), gate.data.session.groupSlug);
    if (!target || target.isAdmin) return { ok: false, error: "Not a member", code: "bad_request" };
    this.directory.setCanInvite(target.login, target.groupSlug, canInvite);
    await this.directory.save();
    return { ok: true, data: undefined };
  }

  signOut(): void {
    this.session.clear();
    this.pick = null;
  }

  private projectError(err: unknown): AdminResult<SessionData> {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes(": 422") || msg.includes("conflict")) {
      return { ok: false, error: "Group exists", code: "bad_request" };
    }
    if (msg.startsWith("brain ")) return { ok: false, error: "Register failed", code: "brain_error" };
    return { ok: false, error: "Brain unreachable", code: "brain_error" };
  }

  private async rolesOf(principal: string): Promise<string[]> {
    const roles = await this.brain.listRoles();
    return roles.filter((r) => r.members.includes(principal)).map((r) => r.name);
  }

  private async loadVisibleCard(slug: string, gate: Gate): Promise<AdminResult<Card>> {
    let card: Card;
    try {
      card = await this.brain.getCard(slug);
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
    if (gate.membership.isAdmin) return { ok: true, data: card };
    const roles = await this.rolesOf(gate.session.principalSlug);
    const facts = (card.facts ?? []).filter(
      (f) => f.status !== "deleted" && factVisibleTo(f, card, gate.session.principalSlug, roles),
    );
    const own = card.slug === gate.membership.principalSlug;
    if (facts.length === 0 && !own) return { ok: false, error: "Not visible", code: "forbidden" };
    return { ok: true, data: { ...card, facts } };
  }

  async listProposals(): Promise<AdminResult<Fact[]>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    const pin = await this.requireUnlocked(gate.data.session, true);
    if (!pin.ok) return pin;
    try {
      const items = await this.brain.listProposals();
      const pending = items.filter((f) => f.status === "pending");
      if (gate.data.membership.isAdmin) return { ok: true, data: pending };
      const roles = await this.rolesOf(gate.data.session.principalSlug);
      const visible = pending.filter((f) =>
        factVisibleTo(f, { slug: f.author ?? "" }, gate.data.session.principalSlug, roles),
      );
      return { ok: true, data: visible };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async confirmProposal(id: string): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    const pin = await this.requireUnlocked(gate.data.session, true);
    if (!pin.ok) return pin;
    if (!(await this.mayTouchFact(id, gate.data))) {
      return { ok: false, error: "Not visible", code: "forbidden" };
    }
    try {
      await this.brain.confirmProposal(id, gate.data.session.principalSlug);
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Confirm failed", code: "brain_error" };
    }
  }

  async rejectProposal(id: string): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    const pin = await this.requireUnlocked(gate.data.session, true);
    if (!pin.ok) return pin;
    if (!(await this.mayTouchFact(id, gate.data))) {
      return { ok: false, error: "Not visible", code: "forbidden" };
    }
    try {
      await this.brain.rejectProposal(id, gate.data.session.principalSlug);
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Reject failed", code: "brain_error" };
    }
  }

  private async mayTouchFact(id: string, gate: Gate): Promise<boolean> {
    if (gate.membership.isAdmin) return true;
    try {
      const cards = await this.brain.listCards();
      const roles = await this.rolesOf(gate.session.principalSlug);
      for (const summary of cards) {
        const card = await this.brain.getCard(summary.slug);
        if ((card.facts ?? []).some((f) => f.id === id && factVisibleTo(f, card, gate.session.principalSlug, roles))) {
          return true;
        }
      }
      const proposals = await this.brain.listProposals();
      return proposals.some(
        (f) => f.id === id && factVisibleTo(f, { slug: f.author ?? "" }, gate.session.principalSlug, roles),
      );
    } catch {
      return false;
    }
  }

  async listCards(): Promise<AdminResult<Card[]>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    try {
      const cards = await this.brain.listCards();
      if (gate.data.membership.isAdmin) return { ok: true, data: cards };
      const visible: Card[] = [];
      for (const summary of cards) {
        const full = await this.loadVisibleCard(summary.slug, gate.data);
        if (full.ok) {
          visible.push({
            slug: full.data.slug,
            type: full.data.type,
            name: full.data.name,
            aliases: full.data.aliases,
            defaults: full.data.defaults,
          });
        }
      }
      return { ok: true, data: visible };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async listPeople(): Promise<AdminResult<{ principals: Principal[]; roles: Role[]; members: Membership[] }>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    try {
      const [principals, roles] = await Promise.all([this.brain.listPrincipals(), this.brain.listRoles()]);
      return {
        ok: true,
        data: { principals, roles, members: this.directory.membersOf(gate.data.session.groupSlug) },
      };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async listSources(): Promise<AdminResult<SourceRow[]>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    try {
      const cards = await this.brain.listCards();
      const rows: SourceRow[] = [];
      for (const summary of cards) {
        const full = await this.loadVisibleCard(summary.slug, gate.data);
        if (!full.ok) continue;
        for (const fact of full.data.facts ?? []) {
          if (fact.status === "deleted" || !fact.source?.ref) continue;
          rows.push({
            cardSlug: full.data.slug,
            cardName: full.data.name,
            factId: fact.id,
            text: fact.text,
            status: fact.status,
            sourceType: fact.source.type,
            sourceRef: fact.source.ref,
          });
        }
      }
      return { ok: true, data: rows };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async getCard(slug: string): Promise<AdminResult<Card>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    return this.loadVisibleCard(slug, gate.data);
  }

  async createFact(
    card: string,
    text: string,
    source?: { type: string; ref: string; date?: string; note?: string },
    fields?: Record<string, unknown>,
  ): Promise<AdminResult<Fact>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!gate.data.membership.isAdmin) {
      const visible = await this.loadVisibleCard(card, gate.data);
      if (!visible.ok) return visible;
    }
    const audience = await this.rejectUnknownAudience(fields);
    if (audience) return audience;
    const id = `f_ui_${Date.now().toString(36)}`;
    const body: Record<string, unknown> = {
      id,
      text,
      author: gate.data.session.principalSlug,
      ...fields,
    };
    if (source) body.source = source;
    try {
      const fact = await this.brain.createFact(card, body, gate.data.session.principalSlug);
      return { ok: true, data: fact };
    } catch {
      return { ok: false, error: "Create failed", code: "brain_error" };
    }
  }

  async updateFact(factRef: string, body: Record<string, unknown>): Promise<AdminResult<Fact>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!(await this.mayTouchFact(factRef, gate.data))) {
      return { ok: false, error: "Not visible", code: "forbidden" };
    }
    const audience = await this.rejectUnknownAudience(body);
    if (audience) return audience;
    try {
      const fact = await this.brain.patchFact(factRef, body, gate.data.session.principalSlug);
      return { ok: true, data: fact };
    } catch {
      return { ok: false, error: "Create failed", code: "brain_error" };
    }
  }

  async updateCard(
    slug: string,
    body: { name: string; type: string; aliases: string[]; defaults: CardDefaults },
  ): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!gate.data.membership.isAdmin && gate.data.membership.principalSlug !== slug) {
      return { ok: false, error: "Not visible", code: "forbidden" };
    }
    const audience = await this.rejectUnknownAudience(body.defaults);
    if (audience) return audience;
    try {
      await this.brain.patchCard(slug, body);
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Create failed", code: "brain_error" };
    }
  }

  async listGroupNames(): Promise<AdminResult<string[]>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    try {
      return { ok: true, data: await this.brain.listGroups() };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async ensureGroups(names: string[]): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    const unique = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
    if (!unique.length) return { ok: true, data: undefined };
    try {
      const existing = new Set(await this.brain.listGroups());
      for (const name of unique) {
        if (existing.has(name)) continue;
        try {
          await this.brain.createGroup(name);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "";
          if (!msg.includes(": 422")) throw err;
        }
        existing.add(name);
      }
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Create failed", code: "brain_error" };
    }
  }

  async memoryGraph(): Promise<AdminResult<{ nodes: GraphNode[]; edges: GraphEdge[] }>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    try {
      const [summaries, groups, principals] = await Promise.all([
        this.brain.listCards(),
        this.brain.listGroups(),
        this.brain.listPrincipals(),
      ]);
      const cards: Card[] = [];
      for (const summary of summaries) {
        const full = await this.loadVisibleCard(summary.slug, gate.data);
        if (full.ok) cards.push(full.data);
      }
      return {
        ok: true,
        data: buildGraph({
          cards,
          groups,
          principals,
          includeEmptyGroups: gate.data.membership.isAdmin,
        }),
      };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  private async rejectUnknownAudience(
    fields?: Record<string, unknown> | CardDefaults | null,
  ): Promise<Extract<AdminResult, { ok: false }> | null> {
    if (!fields) return null;
    const vis = "visibility" in fields ? (fields.visibility as Visibility | null | undefined) : undefined;
    const disclosure = "disclosure" in fields ? fields.disclosure : undefined;
    const thenVis =
      disclosure && typeof disclosure === "object" && "then" in disclosure
        ? (disclosure.then as Visibility | undefined)
        : undefined;
    if (!vis?.mode && !thenVis?.mode) return null;
    let roles: Role[];
    let principals: Principal[];
    try {
      [roles, principals] = await Promise.all([this.brain.listRoles(), this.brain.listPrincipals()]);
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
    const roleNames = new Set(roles.map((r) => r.name));
    const people = new Set(principals.map((p) => p.slug));
    const bad = (v?: Visibility | null): Extract<AdminResult, { ok: false }> | null => {
      if (!v?.mode) return null;
      if (v.mode === "role" && !roleNames.has(v.role ?? "")) {
        return { ok: false, error: "Unknown role", code: "bad_request" };
      }
      if (v.mode === "list" && (v.principals ?? []).some((p) => !people.has(p))) {
        return { ok: false, error: "Unknown principal", code: "bad_request" };
      }
      return null;
    };
    return bad(vis) ?? bad(thenVis);
  }

  async deleteFact(factRef: string): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!(await this.mayTouchFact(factRef, gate.data))) {
      return { ok: false, error: "Not visible", code: "forbidden" };
    }
    try {
      await this.brain.deleteFact(factRef, gate.data.session.principalSlug);
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Delete failed", code: "brain_error" };
    }
  }

  async exportProject(): Promise<AdminResult<unknown>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!gate.data.membership.isAdmin) return { ok: false, error: "Admin only", code: "forbidden" };
    const pin = await this.requireUnlocked(gate.data.session, true);
    if (!pin.ok) return pin;
    try {
      return { ok: true, data: await this.brain.exportProject() };
    } catch {
      return { ok: false, error: "Export failed", code: "brain_error" };
    }
  }

  async deleteProject(confirmPhrase: string): Promise<AdminResult> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    if (!gate.data.membership.isAdmin) return { ok: false, error: "Admin only", code: "forbidden" };
    const pin = await this.requireUnlocked(gate.data.session, true);
    if (!pin.ok) return pin;
    if (confirmPhrase.trim() !== gate.data.session.groupSlug) {
      return { ok: false, error: "Confirm phrase must equal project slug", code: "bad_request" };
    }
    try {
      await this.brain.deleteProject(gate.data.session.principalSlug);
      this.directory.removeGroup(gate.data.session.groupSlug);
      await this.directory.save();
      this.session.clear();
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Delete failed", code: "brain_error" };
    }
  }

  async listAudit(filters: Record<string, string> = {}): Promise<AdminResult<AuditEntry[]>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    try {
      const rows = await this.brain.readAudit(filters);
      if (gate.data.membership.isAdmin) return { ok: true, data: rows };
      return { ok: true, data: rows.filter((row) => row.actor === gate.data.session.principalSlug) };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  wizardSteps(): WizardStep[] {
    return STARTER_WIZARD;
  }

  async wizardAnswer(stepId: string, text: string): Promise<AdminResult<Fact>> {
    const gate = await this.access();
    if (!gate.ok) return gate;
    const step = STARTER_WIZARD.find((s) => s.id === stepId);
    if (!step) return { ok: false, error: "Unknown step", code: "bad_request" };
    if (!text.trim()) return { ok: false, error: "Answer required or skip", code: "bad_request" };
    let card = step.targetCard;
    try {
      const cards = await this.brain.listCards();
      if (!cards.some((c) => c.slug === card) && cards[0]) card = cards[0].slug;
    } catch {
      /* keep the starter target */
    }
    return this.createFact(card, text.trim(), {
      type: "interview",
      ref: `wizard:${stepId}`,
    });
  }

  /** Explicitly no LLM on admin path — for SC-006. */
  callLlmForbidden(): void {
    this.llmHttpAttempts += 1;
  }
}
