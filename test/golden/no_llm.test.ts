import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

describe("W7 no LLM", () => {
  it("admin flows record zero LLM HTTP attempts (FR-017, SC-006)", async () => {
    const { app } = makeApp();
    await app.signIn("rose", "rose-secret");
    await app.listProposals();
    await app.listCards();
    await app.listAudit();
    await app.exportProject();
    expect(app.llmHttpAttempts).toBe(0);
  });
});
