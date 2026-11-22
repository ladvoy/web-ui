import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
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
    <>
      <nav>
        <Link href="/admin">Overview</Link>
        <Link href="/admin/proposals">Proposals</Link>
        <Link href="/admin/cards">Cards</Link>
        <Link href="/admin/audit">Audit</Link>
        <Link href="/admin/wizard">Wizard</Link>
        <Link href="/admin/settings">Settings</Link>
        <span className="muted" style={{ marginLeft: "auto" }}>
          {session.principalSlug}
        </span>
        <form action={signOutAction}>
          <button type="submit">Sign out</button>
        </form>
      </nav>
      <main>{children}</main>
    </>
  );
}
