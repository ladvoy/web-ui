import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";
import { buildGraph, cardSlots, factSlots, missLabels, parseFactForm } from "../../src/lib/portrait";

describe("portrait memory", () => {
  it("names the spec slots that are still empty", () => {
    const misses = missLabels(
      cardSlots({ slug: "fred", type: "person", name: "Fred" }),
    );
    expect(misses).toContain("псевдонимы");
    expect(misses).toContain("ключи");
    expect(misses).toContain("раскрытие");
    expect(misses).not.toContain("видимость");

    const filled = missLabels(
      factSlots({
        id: "f1",
        text: "Checked quarterly",
        status: "confirmed",
        source: { type: "document", ref: "discharge", date: "2025-03-12" },
        groups: ["health"],
        keys: ["urologist"],
        time: { from: "2025-03-12" },
        core: ["health"],
        revalidate: "P6M",
        interpretation: [{ when: { role: "children" }, text: "be nearby" }],
        disclosure: { until: "2030-01-01", then: { mode: "everyone" } },
      }),
    );
    expect(filled).toEqual([]);
  });

  it("parses a fact form into spec fields and keeps an untouched rule", () => {
    const fd = new FormData();
    fd.set("text", "Fred is checked once a quarter.");
    fd.set("sourceType", "document");
    fd.set("sourceRef", "discharge");
    fd.set("sourceDate", "2025-03-12");
    fd.set("groups", "health");
    fd.set("keys", "urologist");
    fd.set("timeFrom", "2025-03-12");
    fd.set("visMode", "role");
    fd.set("visRole", "adults");
    fd.set("core", "health");
    fd.set("revalidate", "P6M");
    fd.set("interpJson", JSON.stringify([{ when: { role: "children" }, text: "be nearby" }]));
    fd.set("discUntil", "2030-01-01");
    fd.set("discThen", "everyone");
    const parsed = parseFactForm(fd, "replace");
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.source).toEqual({ type: "document", ref: "discharge", date: "2025-03-12" });
    expect(parsed.data.fields.groups).toEqual(["health"]);
    expect(parsed.data.fields.visibility).toEqual({ mode: "role", role: "adults" });
    expect(parsed.data.fields.time).toEqual({ from: "2025-03-12" });
    expect(parsed.data.fields.interpretation).toEqual([{ when: { role: "children" }, text: "be nearby" }]);
    expect(parsed.data.fields.disclosure).toEqual({ until: "2030-01-01", then: { mode: "everyone" } });
    expect(parsed.data.groupNames).toEqual(["health", "health"]);
  });

  it("draws only card-fact, fact-group, and person-card edges", () => {
    const graph = buildGraph({
      cards: [
        {
          slug: "fred",
          type: "person",
          name: "Fred",
          facts: [
            {
              id: "f1",
              text: "Checked quarterly",
              status: "confirmed",
              groups: ["health"],
              core: ["health"],
            },
            { id: "gone", text: "old", status: "deleted", groups: ["home"] },
          ],
        },
        { slug: "rose", type: "person", name: "Rose", facts: [] },
      ],
      groups: ["health", "gifts"],
      principals: [
        { slug: "rose", card: "rose" },
        { slug: "fred", card: "fred" },
      ],
      includeEmptyGroups: true,
    });
    expect(graph.edges.every((e) => e.kind === "fact" || e.kind === "group" || e.kind === "own")).toBe(true);
    expect(graph.edges.filter((e) => e.kind === "group" && e.to === "group:health")).toHaveLength(1);
    expect(graph.edges.some((e) => e.kind === "fact" && e.from === "card:fred" && e.to === "fact:f1")).toBe(true);
    expect(graph.edges.some((e) => e.kind === "own" && e.from === "person:rose" && e.to === "card:rose")).toBe(true);
    expect(graph.edges.some((e) => e.from.startsWith("card:") && e.to.startsWith("card:"))).toBe(false);
    expect(graph.edges.some((e) => e.to === "group:home")).toBe(false);
    expect(graph.nodes.some((n) => n.id === "group:gifts")).toBe(true);
    expect(graph.nodes.some((n) => n.id === "fact:gone")).toBe(false);
    const fact = graph.nodes.find((n) => n.id === "fact:f1");
    expect(fact?.title).toBe("Checked quarterly");
    expect(fact?.lines.find((l) => l.key === "groups")?.value).toBe("health");
    expect(fact?.lines.find((l) => l.key === "core")?.value).toBe("health");
    expect(fact?.lines.some((l) => l.key === "keys" || l.key === "source")).toBe(false);
    const fred = graph.nodes.find((n) => n.id === "card:fred");
    expect(fred?.lines.some((l) => l.key === "fact:f1" && l.value === "Checked quarterly")).toBe(true);
    expect(fred?.lines.some((l) => l.key === "aliases")).toBe(false);
    expect(graph.nodes.find((n) => n.id === "group:health")?.lines.map((l) => l.value)).toEqual([
      "Checked quarterly",
    ]);
    expect(graph.nodes.find((n) => n.id === "group:gifts")?.lines).toEqual([]);
    expect(graph.nodes.find((n) => n.id === "person:fred")?.lines.find((l) => l.key === "card")?.value).toBe("Fred");
  });
});

describe("portrait writes", () => {
  it("sends spec fields, rejects an unknown role, and keeps card edits to the owner", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");
    const written = await app.createFact(
      "fred",
      "Checked quarterly",
      { type: "document", ref: "discharge", date: "2025-03-12" },
      {
        groups: ["health"],
        keys: ["urologist"],
        visibility: { mode: "role", role: "adults" },
        time: { from: "2025-03-12" },
        disclosure: { until: "2030-01-01", then: { mode: "everyone" } },
      },
    );
    expect(written.ok).toBe(true);
    const call = brain.calls.find((c) => c.op === "createFact");
    expect(call && call.op === "createFact" ? call.body.groups : null).toEqual(["health"]);
    expect(call && call.op === "createFact" ? call.body.visibility : null).toEqual({ mode: "role", role: "adults" });
    expect(call && call.op === "createFact" ? call.body.source : null).toEqual({
      type: "document",
      ref: "discharge",
      date: "2025-03-12",
    });

    const unknown = await app.createFact("fred", "nope", { type: "note", ref: "n" }, {
      visibility: { mode: "role", role: "wizards" },
    });
    expect(unknown.ok).toBe(false);

    const card = await app.updateCard("fred", {
      name: "Fred Carter",
      type: "person",
      aliases: ["grandpa"],
      defaults: { keys: ["chess"] },
    });
    expect(card.ok).toBe(true);
    const loaded = await app.getCard("fred");
    expect(loaded.ok && loaded.data.aliases).toEqual(["grandpa"]);
    expect(loaded.ok && loaded.data.name).toBe("Fred Carter");

    await app.signIn("jack", "jack-secret");
    const denied = await app.updateCard("fred", {
      name: "nope",
      type: "person",
      aliases: [],
      defaults: {},
    });
    expect(denied.ok).toBe(false);
    brain.cards.push({ slug: "jack", type: "person", name: "Jack", facts: [] });
    const own = await app.updateCard("jack", {
      name: "Jack Carter",
      type: "person",
      aliases: ["dad"],
      defaults: {},
    });
    expect(own.ok).toBe(true);
  });

  it("builds a graph from visible cards, groups, and a person's own card", async () => {
    const { app, brain } = makeApp();
    await app.signIn("rose", "rose-secret");
    brain.cards.push({ slug: "rose", type: "person", name: "Rose", facts: [] });
    await app.ensureGroups(["school"]);
    await app.createFact("fred", "Checked quarterly", { type: "note", ref: "n" }, { groups: ["health"] });
    const graph = await app.memoryGraph();
    expect(graph.ok).toBe(true);
    if (!graph.ok) return;
    expect(graph.data.edges.some((e) => e.kind === "own" && e.from === "person:rose" && e.to === "card:rose")).toBe(true);
    expect(graph.data.edges.some((e) => e.kind === "group" && e.to === "group:health")).toBe(true);
    expect(graph.data.nodes.some((n) => n.id === "group:school")).toBe(true);
    expect(graph.data.edges.every((e) => e.kind === "fact" || e.kind === "group" || e.kind === "own")).toBe(true);
  });
});
