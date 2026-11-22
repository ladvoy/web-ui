import Link from "next/link";
import { getServerApp } from "@/lib/server";

export default async function AdminHome() {
  const app = await getServerApp();
  const session = app.session.get();
  return (
    <>
      <h1>Admin</h1>
      <p className="muted">
        Signed in as <strong>{session?.principalSlug}</strong>. Memory lives in the brain — this UI
        only calls the API.
      </p>
      <div className="card">
        <ul>
          <li>
            <Link href="/admin/proposals">Review pending proposals</Link>
          </li>
          <li>
            <Link href="/admin/cards">Browse portrait cards</Link>
          </li>
          <li>
            <Link href="/admin/audit">Read audit</Link>
          </li>
          <li>
            <Link href="/admin/wizard">Onboarding wizard</Link>
          </li>
          <li>
            <Link href="/admin/settings">Export / delete project</Link>
          </li>
        </ul>
      </div>
    </>
  );
}
