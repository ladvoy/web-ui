import { describe, expect, it } from "vitest";
import { assertNoFactStoreFiles, makeApp } from "../helpers/harness";

describe("US2 cards", () => {
  it("create with source confirmed; without source pending; soft-delete (FR-008…010)", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");

    const withSource = await app.createFact("fred", "Likes chess", {
      type: "note",
      ref: "ui",
    });
    expect(withSource.ok).toBe(true);
    if (withSource.ok) expect(withSource.data.status).toBe("confirmed");

    const pending = await app.createFact("fred", "Maybe a new hobby");
    expect(pending.ok).toBe(true);
    if (pending.ok) expect(pending.data.status).toBe("pending");

    const card = await app.getCard("fred");
    expect(card.ok).toBe(true);
    if (card.ok) {
      const ids = card.data.facts?.map((f) => f.id) ?? [];
      expect(ids.length).toBeGreaterThanOrEqual(2);
      const toDelete = card.data.facts?.find((f) => f.text.includes("chess"))?.id;
      expect(toDelete).toBeTruthy();
      const del = await app.deleteFact(toDelete!);
      expect(del.ok).toBe(true);
    }

    expect(brain.calls.some((c) => c.op === "createFact")).toBe(true);
    expect(brain.calls.some((c) => c.op === "deleteFact")).toBe(true);
    assertNoFactStoreFiles();
  });
});
