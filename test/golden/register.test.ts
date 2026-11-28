import { describe, expect, it } from "vitest";
import { makeApp } from "../helpers/harness";

const boris = {
  name: "Борис",
  login: "boris",
  password: "password1",
  groupName: "Борисовы",
  groupSlug: "borisovy",
};

describe("group registration", () => {
  it("creates a project, an admin account, and signs into that group", async () => {
    const { app, brain, session } = makeApp();
    const result = await app.registerAdmin(boris);
    expect(result.ok).toBe(true);
    expect(session.get()?.login).toBe("boris");
    expect(session.get()?.groupSlug).toBe("borisovy");
    expect(session.get()?.principalSlug).toBe("boris");

    expect(brain.calls.find((c) => c.op === "createProject")).toEqual({
      op: "createProject",
      slug: "borisovy",
      name: "Борисовы",
    });
    expect(brain.calls.find((c) => c.op === "createCard")).toEqual({
      op: "createCard",
      slug: "boris",
      name: "Борис",
    });
    expect(brain.plane).toEqual({ projectId: "borisovy", adminToken: "adm-borisovy" });
  });

  it("two administrators land in different groups", async () => {
    const { app, session, brain } = makeApp();
    const first = await app.registerAdmin(boris);
    expect(first.ok).toBe(true);
    app.signOut();
    const second = await app.registerAdmin({
      name: "Мира",
      login: "mira",
      password: "password2",
      groupName: "Мирины",
      groupSlug: "miriny",
    });
    expect(second.ok).toBe(true);
    expect(session.get()?.groupSlug).toBe("miriny");

    app.signOut();
    const back = await app.signIn("boris", "password1");
    expect(back.ok).toBe(true);
    expect(session.get()?.groupSlug).toBe("borisovy");
    expect(brain.plane.projectId).toBe("borisovy");

    const mira = await app.signIn("mira", "password2");
    expect(mira.ok).toBe(true);
    expect(session.get()?.groupSlug).toBe("miriny");
    expect(brain.plane.projectId).toBe("miriny");
  });

  it("the same login can administer a second group and must pick one at sign-in", async () => {
    const { app, session } = makeApp();
    await app.registerAdmin(boris);
    const extra = await app.createGroup("Дача", "dacha");
    expect(extra.ok).toBe(true);
    expect(session.get()?.groupSlug).toBe("dacha");

    app.signOut();
    const ambiguous = await app.signIn("boris", "password1");
    expect(ambiguous.ok).toBe(false);
    if (!ambiguous.ok) {
      expect(ambiguous.error).toBe("Group required");
      expect(ambiguous.groups?.map((g) => g.slug).sort()).toEqual(["borisovy", "dacha"]);
    }
    expect(session.get()).toBeNull();

    const picked = await app.signIn("boris", "password1", { groupSlug: "dacha" });
    expect(picked.ok).toBe(true);
    expect(session.get()?.groupSlug).toBe("dacha");
  });

  it("refuses a login that already exists and does not sign in", async () => {
    const { app, session, brain } = makeApp();
    const before = brain.calls.length;
    const result = await app.registerAdmin({ ...boris, login: "rose", name: "Rose" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("Login exists");
    expect(session.get()).toBeNull();
    expect(brain.calls.length).toBe(before);
  });

  it("refuses a non-latin login", async () => {
    const { app, brain } = makeApp();
    const result = await app.registerAdmin({ ...boris, login: "борис" });
    expect(result.ok).toBe(false);
    expect(brain.calls.filter((c) => c.op === "createProject")).toHaveLength(0);
  });
});
