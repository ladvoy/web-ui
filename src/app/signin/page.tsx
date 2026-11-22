import { redirect } from "next/navigation";
import { getServerApp, persistSession } from "@/lib/server";

export const dynamic = "force-dynamic";

async function signInAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const slug = String(formData.get("slug") ?? "");
  const pin = String(formData.get("pin") ?? "") || undefined;
  const result = await app.signIn(slug, pin);
  await persistSession(app);
  if (!result.ok) {
    redirect(`/signin?error=${encodeURIComponent(result.error)}`);
  }
  redirect("/admin");
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  return (
    <main>
      <h1>Sign in</h1>
      <p className="muted">Principal slug from the brain project. Children need a PIN.</p>
      {sp.error ? <p className="error">{sp.error}</p> : null}
      <form action={signInAction}>
        <label htmlFor="slug">Principal</label>
        <input id="slug" name="slug" required autoComplete="username" />
        <label htmlFor="pin">PIN (children only)</label>
        <input id="pin" name="pin" type="password" autoComplete="current-password" />
        <p style={{ marginTop: "1rem" }}>
          <button className="primary" type="submit">
            Sign in
          </button>
        </p>
      </form>
    </main>
  );
}
