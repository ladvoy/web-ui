import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

describe("US1 proposals", () => {
  it("lists pending as candidates; confirm/reject once (FR-005…007)", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");

    const list = await app.listProposals();
    expect(list.ok).toBe(true);
    if (list.ok) {
      expect(list.data.every((f) => f.status === "pending")).toBe(true);
      expect(list.data.map((f) => f.id)).toContain("f_pend_1");
    }

    const conf = await app.confirmProposal("f_pend_1");
    expect(conf.ok).toBe(true);
    expect(brain.calls.filter((c) => c.op === "confirmProposal")).toHaveLength(1);

    const rej = await app.rejectProposal("f_pend_2");
    expect(rej.ok).toBe(true);
    expect(brain.calls.filter((c) => c.op === "rejectProposal")).toHaveLength(1);

    const after = await app.listProposals();
    expect(after.ok).toBe(true);
    if (after.ok) expect(after.data.map((f) => f.id)).not.toContain("f_pend_1");
  });

  it("brain error does not report success (FR-016)", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");
    brain.throwOn = "confirmProposal";
    const r = await app.confirmProposal("f_pend_1");
    expect(r.ok).toBe(false);
  });
});
