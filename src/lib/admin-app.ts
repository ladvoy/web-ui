import type { BrainClient, Card, Fact, AuditEntry } from "./brain-client";
import type { Config } from "./config";
import { isChildPrincipal, verifyPrincipalPin } from "./pins";
import type { SessionData, SessionStore } from "./session";

export type AdminResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string; code: "unauthenticated" | "forbidden" | "bad_request" | "brain_error" };

export type WizardStep = { id: string; questionText: string; targetCard: string };

const STARTER_WIZARD: WizardStep[] = [
  { id: "w1", questionText: "Who is in your household?", targetCard: "carter-family" },
  { id: "w2", questionText: "Any hard food allergies?", targetCard: "carter-family" },
  { id: "w3", questionText: "What weekly traditions matter?", targetCard: "carter-family" },
];

export class AdminApp {
  /** Test instrumentation: count outbound model/LLM HTTP attempts (must stay 0). */
  llmHttpAttempts = 0;

  constructor(
    readonly cfg: Config,
    readonly brain: BrainClient,
    readonly session: SessionStore,
  ) {}

  private requireSession(): AdminResult<SessionData> {
    const s = this.session.get();
    if (!s) return { ok: false, error: "Sign in required", code: "unauthenticated" };
    return { ok: true, data: s };
  }

  private async requireUnlocked(
    s: SessionData,
    restricted: boolean,
  ): Promise<AdminResult<SessionData>> {
    if (!restricted) return { ok: true, data: s };
    const child = await isChildPrincipal(this.brain, s.principalSlug);
    if (!child) return { ok: true, data: s };
    if (!s.pinUnlockedAt) {
      return { ok: false, error: "PIN required for this action", code: "forbidden" };
    }
    return { ok: true, data: s };
  }

  async signIn(slug: string, pin?: string): Promise<AdminResult<SessionData>> {
    const normalized = slug.trim().toLowerCase();
    if (!normalized) return { ok: false, error: "Principal required", code: "bad_request" };

    let principals;
    try {
      principals = await this.brain.listPrincipals();
    } catch {
      return { ok: false, error: "Brain unreachable", code: "brain_error" };
    }

    const found = principals.find((p) => p.slug === normalized);
    if (!found) return { ok: false, error: "Unknown principal", code: "bad_request" };

    const child = await isChildPrincipal(this.brain, normalized);
    let pinUnlockedAt: string | null = null;
    if (child) {
      if (!verifyPrincipalPin(this.cfg, normalized, pin)) {
        return { ok: false, error: "PIN required or incorrect", code: "forbidden" };
      }
      pinUnlockedAt = new Date().toISOString();
    }

    const data: SessionData = {
      principalSlug: normalized,
      pinUnlockedAt,
      signedInAt: new Date().toISOString(),
    };
    this.session.set(data);
    return { ok: true, data };
  }

  signOut(): void {
    this.session.clear();
  }

  async listProposals(): Promise<AdminResult<Fact[]>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const gate = await this.requireUnlocked(auth.data, true);
    if (!gate.ok) return gate;
    try {
      const items = await this.brain.listProposals();
      return { ok: true, data: items.filter((f) => f.status === "pending") };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async confirmProposal(id: string): Promise<AdminResult> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const gate = await this.requireUnlocked(auth.data, true);
    if (!gate.ok) return gate;
    try {
      await this.brain.confirmProposal(id, auth.data.principalSlug);
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Confirm failed", code: "brain_error" };
    }
  }

  async rejectProposal(id: string): Promise<AdminResult> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const gate = await this.requireUnlocked(auth.data, true);
    if (!gate.ok) return gate;
    try {
      await this.brain.rejectProposal(id, auth.data.principalSlug);
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Reject failed", code: "brain_error" };
    }
  }

  async listCards(): Promise<AdminResult<Card[]>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    try {
      return { ok: true, data: await this.brain.listCards() };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async getCard(slug: string): Promise<AdminResult<Card>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    try {
      return { ok: true, data: await this.brain.getCard(slug) };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  async createFact(
    card: string,
    text: string,
    source?: { type: string; ref: string },
  ): Promise<AdminResult<Fact>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const id = `f_ui_${Date.now().toString(36)}`;
    const body: Record<string, unknown> = { id, text, author: auth.data.principalSlug };
    if (source) body.source = source;
    try {
      const fact = await this.brain.createFact(card, body, auth.data.principalSlug);
      return { ok: true, data: fact };
    } catch {
      return { ok: false, error: "Create failed", code: "brain_error" };
    }
  }

  async deleteFact(factRef: string): Promise<AdminResult> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    try {
      await this.brain.deleteFact(factRef, auth.data.principalSlug);
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Delete failed", code: "brain_error" };
    }
  }

  async exportProject(): Promise<AdminResult<unknown>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const gate = await this.requireUnlocked(auth.data, true);
    if (!gate.ok) return gate;
    try {
      return { ok: true, data: await this.brain.exportProject() };
    } catch {
      return { ok: false, error: "Export failed", code: "brain_error" };
    }
  }

  async deleteProject(confirmPhrase: string): Promise<AdminResult> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const gate = await this.requireUnlocked(auth.data, true);
    if (!gate.ok) return gate;
    if (confirmPhrase.trim() !== this.cfg.projectId) {
      return { ok: false, error: "Confirm phrase must equal project slug", code: "bad_request" };
    }
    try {
      await this.brain.deleteProject(auth.data.principalSlug);
      this.session.clear();
      return { ok: true, data: undefined };
    } catch {
      return { ok: false, error: "Delete failed", code: "brain_error" };
    }
  }

  async listAudit(filters: Record<string, string> = {}): Promise<AdminResult<AuditEntry[]>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    try {
      return { ok: true, data: await this.brain.readAudit(filters) };
    } catch {
      return { ok: false, error: "Brain error", code: "brain_error" };
    }
  }

  wizardSteps(): WizardStep[] {
    return STARTER_WIZARD;
  }

  async wizardAnswer(stepId: string, text: string): Promise<AdminResult<Fact>> {
    const auth = this.requireSession();
    if (!auth.ok) return auth;
    const step = STARTER_WIZARD.find((s) => s.id === stepId);
    if (!step) return { ok: false, error: "Unknown step", code: "bad_request" };
    if (!text.trim()) return { ok: false, error: "Answer required or skip", code: "bad_request" };
    return this.createFact(step.targetCard, text.trim(), {
      type: "interview",
      ref: `wizard:${stepId}`,
    });
  }

  /** Explicitly no LLM on admin path — for SC-006. */
  callLlmForbidden(): void {
    this.llmHttpAttempts += 1;
  }
}
