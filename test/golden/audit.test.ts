import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

describe("US4 audit", () => {
  it("rows match stub; filter kind (FR-013)", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");

    const all = await app.listAudit();
    expect(all.ok).toBe(true);
    if (all.ok) expect(all.data).toHaveLength(2);

    const filtered = await app.listAudit({ kind: "assembly" });
    expect(filtered.ok).toBe(true);
    if (filtered.ok) {
      expect(filtered.data).toHaveLength(1);
      expect(filtered.data[0]?.kind).toBe("assembly");
    }
    const read = brain.calls.filter((c) => c.op === "readAudit");
    expect(read.length).toBeGreaterThanOrEqual(2);
  });
});
