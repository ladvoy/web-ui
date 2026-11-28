import Link from "next/link";
import { getServerApp } from "@/lib/server";

export default async function AdminHome() {
  const app = await getServerApp();
  const [proposals, cards, audit] = await Promise.all([
    app.listProposals(),
    app.listCards(),
    app.listAudit(),
  ]);

  const pending = proposals.ok ? proposals.data.length : null;
  const cardCount = cards.ok ? cards.data.length : null;
  const recent = audit.ok ? audit.data.slice(0, 6) : [];

  return (
    <>
      <h1>Обзор</h1>
      <p className="lede">Что семья уже знает и что ещё ждёт решения. Цифры приходят из мозга, без отдельного хранилища.</p>
      <div className="stats">
        <div className="stat">
          <div className="num">{pending ?? "—"}</div>
          <div className="lbl">ждут проверки</div>
        </div>
        <div className="stat">
          <div className="num">{cardCount ?? "—"}</div>
          <div className="lbl">карточек</div>
        </div>
        <div className="stat">
          <div className="num">{audit.ok ? audit.data.length : "—"}</div>
          <div className="lbl">записей журнала</div>
        </div>
      </div>
      {!proposals.ok || !cards.ok || !audit.ok ? (
        <p className="error">Часть обзора не загрузилась. Мозг не ответил.</p>
      ) : null}
      <h2>Недавние действия</h2>
      {recent.length === 0 ? (
        <p className="muted">Журнал пока пуст.</p>
      ) : (
        <table className="sheet">
          <thead>
            <tr>
              <th>Когда</th>
              <th>Кто</th>
              <th>Что</th>
              <th>Объект</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((row, i) => (
              <tr key={`${row.ts}-${i}`}>
                <td className="mono">{row.ts ?? ""}</td>
                <td>{row.actor}</td>
                <td>{row.kind}</td>
                <td className="mono">{row.object}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p>
        <Link href="/admin/proposals">К проверке</Link>
      </p>
    </>
  );
}
