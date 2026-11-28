import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

describe("US3 export/delete", () => {
  it("export fetches JSON; delete only after phrase (FR-011/012, SC-005)", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");

    const exp = await app.exportProject();
    expect(exp.ok).toBe(true);
    expect(brain.calls.filter((c) => c.op === "exportProject")).toHaveLength(1);

    const bad = await app.deleteProject("wrong");
    expect(bad.ok).toBe(false);
    expect(brain.calls.filter((c) => c.op === "deleteProject")).toHaveLength(0);

    const ok = await app.deleteProject("carter");
    expect(ok.ok).toBe(true);
    expect(brain.calls.filter((c) => c.op === "deleteProject")).toHaveLength(1);
  });
});
