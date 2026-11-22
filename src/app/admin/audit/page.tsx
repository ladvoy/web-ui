import { getServerApp } from "@/lib/server";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string }>;
}) {
  const sp = await searchParams;
  const app = await getServerApp();
  const filters: Record<string, string> = {};
  if (sp.kind) filters.kind = sp.kind;
  const result = await app.listAudit(filters);

  return (
    <>
      <h1>Audit</h1>
      <p className="muted">From the brain API — the UI does not invent rows.</p>
      <form>
        <label htmlFor="kind">Filter kind</label>
        <input id="kind" name="kind" defaultValue={sp.kind ?? ""} placeholder="assembly | mutation" />
        <p>
          <button type="submit">Apply</button>
        </p>
      </form>
      {!result.ok ? (
        <p className="error">{result.error}</p>
      ) : (
        result.data.map((row, i) => (
          <div className="card" key={`${row.ts}-${i}`}>
            <p>
              <strong>{row.kind}</strong> · {row.actor} · {row.object}
            </p>
            <p className="muted">{row.ts}</p>
          </div>
        ))
      )}
    </>
  );
}
