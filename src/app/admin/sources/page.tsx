import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { getServerApp } from "@/lib/server";

export default async function SourcesPage() {
  const app = await getServerApp();
  const result = await app.listSources();

  return (
    <>
      <h1>Источники</h1>
      <p className="lede">
        Откуда взялся факт: заметка, интервью, сообщение. Загрузка файлов в этом срезе ещё не подключена — здесь только источники, которые уже лежат на фактах.
      </p>
      {!result.ok ? (
        <p className="error">Мозг не ответил.</p>
      ) : result.data.length === 0 ? (
        <EmptyState title="Пока тихо. Ни у одного факта нет источника." />
      ) : (
        <table className="sheet">
          <thead>
            <tr>
              <th>Тип</th>
              <th>Ссылка</th>
              <th>Факт</th>
              <th>Карточка</th>
              <th>Статус</th>
            </tr>
          </thead>
          <tbody>
            {result.data.map((row) => (
              <tr key={row.factId}>
                <td>{row.sourceType}</td>
                <td className="mono">{row.sourceRef}</td>
                <td>{row.text}</td>
                <td>
                  <Link href={`/admin/cards/${row.cardSlug}`}>{row.cardName}</Link>
                </td>
                <td>
                  <span className={row.status === "confirmed" ? "badge confirmed" : "badge pending"}>
                    {row.status === "confirmed" ? "знание" : row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
