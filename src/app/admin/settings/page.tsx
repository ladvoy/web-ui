import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerApp } from "@/lib/server";

async function deleteAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const phrase = String(formData.get("phrase") ?? "");
  const result = await app.deleteProject(phrase);
  if (!result.ok) {
    redirect(`/admin/settings?error=${encodeURIComponent(result.error)}`);
  }
  redirect("/signin");
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const app = await getServerApp();

  return (
    <>
      <h1>Settings</h1>
      {sp.error ? <p className="error">{sp.error}</p> : null}
      <div className="card">
        <h2>Export</h2>
        <p className="muted">Fetches conforming project JSON from the brain. Does not change data.</p>
        <Link className="button primary" href="/admin/settings/export">
          Export project
        </Link>
      </div>

      <div className="card">
        <h2>Delete project</h2>
        <p className="muted">
          Type the project slug <strong>{app.cfg.projectId}</strong> to confirm.
        </p>
        <form action={deleteAction}>
          <label htmlFor="phrase">Confirm phrase</label>
          <input id="phrase" name="phrase" required autoComplete="off" />
          <p>
            <button className="danger" type="submit">
              Delete forever
            </button>
          </p>
        </form>
      </div>
    </>
  );
}
