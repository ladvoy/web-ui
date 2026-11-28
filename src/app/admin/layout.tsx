import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminNav } from "@/components/AdminNav";
import { getServerApp, persistSession } from "@/lib/server";

export const dynamic = "force-dynamic";

async function signOutAction() {
  "use server";
  const app = await getServerApp();
  app.signOut();
  await persistSession(app);
  redirect("/signin");
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const app = await getServerApp();
  const session = app.session.get();
  if (!session) redirect("/signin");

  return (
    <div className="shell">
      <aside className="side">
        <img className="lockup" src="/brand/lockup-dark.svg" alt="Ladvoy" />
        <AdminNav />
      </aside>
      <div className="workspace">
        <header className="topbar">
          <span className="muted">{session.groupSlug}</span>
          <span className="who">{session.login}</span>
          <form action={signOutAction}>
            <button className="quiet" type="submit">
              Выйти
            </button>
          </form>
        </header>
        <main className="pane">{children}</main>
      </div>
    </div>
  );
}
