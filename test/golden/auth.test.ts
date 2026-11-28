import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

describe("US6 auth", () => {
  it("no session → zero privileged mutations (FR-002, SC-002)", async () => {
    const { app, brain } = makeApp();
    const r = await app.confirmProposal("f_pend_1");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("unauthenticated");
    expect(brain.calls.filter((c) => c.op === "confirmProposal")).toHaveLength(0);
  });

  it("unknown slug rejected (FR-003)", async () => {
    const { app, session } = makeApp();
    const r = await app.signIn("nobody", "not-a-real-password");
    expect(r.ok).toBe(false);
    expect(session.get()).toBeNull();
  });

  it("child without PIN rejected; with PIN unlocks (FR-004)", async () => {
    const { app, session } = makeApp();
    const bad = await app.signIn("rebecca", "rebecca-secret");
    expect(bad.ok).toBe(false);
    const ok = await app.signIn("rebecca", "rebecca-secret", { pin: "1234" });
    expect(ok.ok).toBe(true);
    expect(session.get()?.pinUnlockedAt).toBeTruthy();
  });

  it("rose signs in without PIN", async () => {
    const { app, session } = makeApp();
    const r = await app.signIn("rose", "rose-secret");
    expect(r.ok).toBe(true);
    expect(session.get()?.principalSlug).toBe("rose");
    expect(session.get()?.pinUnlockedAt).toBeNull();
  });

  it("child session without unlock cannot confirm (FR-004)", async () => {
    const { app, brain, session } = makeApp();
    session.set({
      login: "rebecca",
      groupSlug: "carter",
      principalSlug: "rebecca",
      pinUnlockedAt: null,
      signedInAt: new Date().toISOString(),
    });
    const r = await app.confirmProposal("f_pend_1");
    expect(r.ok).toBe(false);
    expect(brain.calls.filter((c) => c.op === "confirmProposal")).toHaveLength(0);
  });
});
