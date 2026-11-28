import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

describe("group members", () => {
  it("a member does not see an owner-only fact and cannot export", async () => {
    const { app, brain } = makeApp();
    const fred = brain.cards.find((c) => c.slug === "fred");
    expect(fred).toBeTruthy();
    fred!.facts = [
      {
        id: "f_secret",
        text: "Rose keeps this private",
        status: "confirmed",
        author: "rose",
        visibility: { mode: "owner" },
      },
      {
        id: "f_open",
        text: "The family meets on Sunday",
        status: "confirmed",
        author: "rose",
        visibility: { mode: "everyone" },
      },
    ];

    await app.signIn("jack", "jack-secret");
    const card = await app.getCard("fred");
    expect(card.ok).toBe(true);
    if (card.ok) expect(card.data.facts?.map((f) => f.id)).toEqual(["f_open"]);

    const exp = await app.exportProject();
    expect(exp.ok).toBe(false);
    expect(brain.calls.filter((c) => c.op === "exportProject")).toHaveLength(0);
  });

  it("a member without invite right does not create a person", async () => {
    const { app, brain } = makeApp();
    await app.signIn("jack", "jack-secret");
    const result = await app.inviteMember("Анна", "anna", "password1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe("forbidden");
    expect(brain.calls.filter((c) => c.op === "createPrincipal")).toHaveLength(0);
  });

  it("an admin invites a member and can grant invite right", async () => {
    const { app, brain, directory } = makeApp();
    await app.signIn("rose", "rose-secret");
    const created = await app.inviteMember("Анна", "anna", "password1");
    expect(created.ok).toBe(true);
    expect(brain.calls.filter((c) => c.op === "createPrincipal")).toHaveLength(1);
    expect(directory.membership("anna", "carter")?.canInvite).toBe(false);

    const granted = await app.setCanInvite("anna", true);
    expect(granted.ok).toBe(true);
    expect(directory.membership("anna", "carter")?.canInvite).toBe(true);

    app.signOut();
    await app.signIn("anna", "password1");
    const again = await app.inviteMember("Пётр", "petr", "password2");
    expect(again.ok).toBe(true);
    expect(brain.plane.projectId).toBe("carter");
  });

  it("inviting an existing login joins that group and keeps the old password", async () => {
    const { app, session } = makeApp();
    await app.registerAdmin({
      name: "Борис",
      login: "boris",
      password: "password1",
      groupName: "Борисовы",
      groupSlug: "borisovy",
    });
    app.signOut();
    await app.signIn("rose", "rose-secret");
    const joined = await app.inviteMember("Борис", "boris", "");
    expect(joined.ok).toBe(true);

    app.signOut();
    const ambiguous = await app.signIn("boris", "password1");
    expect(ambiguous.ok).toBe(false);
    if (!ambiguous.ok) expect(ambiguous.groups?.map((g) => g.slug).sort()).toEqual(["borisovy", "carter"]);

    const home = await app.signIn("boris", "password1", { groupSlug: "carter" });
    expect(home.ok).toBe(true);
    expect(session.get()?.groupSlug).toBe("carter");
    expect(session.get()?.principalSlug).toBe("boris");
    const profile = app.profile();
    expect(profile?.isAdmin).toBe(false);
  });
});
