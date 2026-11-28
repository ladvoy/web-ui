import { getServerApp } from "@/lib/server";

const KINDS = ["", "assembly", "mutation", "delete", "inquiry", "failed_auth"];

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
      <h1>Журнал</h1>
      <p className="lede">Строки приходят из мозга как есть. Интерфейс их не сочиняет.</p>
      <form className="filters" method="get">
        <div>
          <label htmlFor="kind">Вид</label>
          <select id="kind" name="kind" defaultValue={sp.kind ?? ""}>
            {KINDS.map((k) => (
              <option key={k || "all"} value={k}>
                {k || "все"}
              </option>
            ))}
          </select>
        </div>
        <button type="submit">Показать</button>
      </form>
      {!result.ok ? (
        <p className="error">Мозг не ответил.</p>
      ) : result.data.length === 0 ? (
        <p className="muted">Записей нет.</p>
      ) : (
        <table className="sheet">
          <thead>
            <tr>
              <th>Когда</th>
              <th>Кто</th>
              <th>Вид</th>
              <th>Объект</th>
            </tr>
          </thead>
          <tbody>
            {result.data.map((row, i) => (
              <tr key={`${row.ts}-${row.object}-${i}`}>
                <td className="mono">{row.ts ?? ""}</td>
                <td>{row.actor}</td>
                <td>{row.kind}</td>
                <td className="mono">{row.object}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
