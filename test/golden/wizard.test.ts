import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

describe("US5 wizard", () => {
  it("one question per step; answer writes via API (FR-014/015, SC-004)", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");

    const steps = app.wizardSteps();
    expect(steps).toHaveLength(3);
    for (const s of steps) {
      expect(s.questionText.length).toBeGreaterThan(0);
      // each step is a single question string
      expect(s.questionText.includes("\n\n")).toBe(false);
    }

    const a1 = await app.wizardAnswer("w1", "Rose, Jack, Rebecca, Fred");
    expect(a1.ok).toBe(true);
    const creates = brain.calls.filter((c) => c.op === "createFact");
    expect(creates).toHaveLength(1);
    if (creates[0]?.op === "createFact") {
      expect(creates[0].body.source).toEqual({ type: "interview", ref: "wizard:w1" });
    }
  });
});
