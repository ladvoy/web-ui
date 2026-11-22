import { revalidatePath } from "next/cache";
import { getServerApp } from "@/lib/server";

async function confirmAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  await app.confirmProposal(String(formData.get("id")));
  revalidatePath("/admin/proposals");
}

async function rejectAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  await app.rejectProposal(String(formData.get("id")));
  revalidatePath("/admin/proposals");
}

export default async function ProposalsPage() {
  const app = await getServerApp();
  const result = await app.listProposals();

  return (
    <>
      <h1>Proposals</h1>
      <p className="muted">Candidates only — not family knowledge until confirmed.</p>
      {!result.ok ? (
        <p className="error">{result.error}</p>
      ) : result.data.length === 0 ? (
        <p className="muted">No pending proposals.</p>
      ) : (
        result.data.map((f) => (
          <div className="card" key={f.id}>
            <span className="badge pending">pending</span>
            <p>{f.text}</p>
            <p className="muted">{f.id}</p>
            <div className="row">
              <form action={confirmAction}>
                <input type="hidden" name="id" value={f.id} />
                <button className="primary" type="submit">
                  Confirm
                </button>
              </form>
              <form action={rejectAction}>
                <input type="hidden" name="id" value={f.id} />
                <button type="submit">Reject</button>
              </form>
            </div>
          </div>
        ))
      )}
    </>
  );
}
