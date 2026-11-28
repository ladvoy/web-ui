import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { MemoryGraph } from "@/components/MemoryGraph";
import { getServerApp } from "@/lib/server";
import { cardSlots, missLabels, portraitError, validGroupName } from "@/lib/portrait";

async function addGroupAction(formData: FormData) {
  "use server";
  const name = String(formData.get("name") ?? "").trim();
  if (!validGroupName(name)) {
    redirect(`/admin/cards?view=graph&error=${encodeURIComponent("Имя группы: буквы, цифры, дефис или подчёркивание.")}`);
  }
  const app = await getServerApp();
  const saved = await app.ensureGroups([name]);
  if (!saved.ok) {
    redirect(`/admin/cards?view=graph&error=${encodeURIComponent(portraitError(saved.error))}`);
  }
  revalidatePath("/admin/cards");
  redirect("/admin/cards?view=graph");
}

export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; view?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const view = sp.view === "graph" ? "graph" : "list";
  const q = (sp.q ?? "").trim().toLowerCase();
  const app = await getServerApp();
  const result = view === "list" ? await app.listCards() : null;
  const graph = view === "graph" ? await app.memoryGraph() : null;
  const cards = result?.ok
    ? result.data.filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          (c.aliases ?? []).some((alias) => alias.toLowerCase().includes(q))
        );
      })
    : [];

  return (
    <>
      <h1>Библиотека</h1>
      <p className="lede">
        Карточки и факты по portrait-spec. Пустое поле — того в памяти ещё нет. Граф показывает связи из этих же данных.
      </p>
      <div className="view-switch">
        <Link className={view === "list" ? "button active" : "button"} href="/admin/cards">
          Список
        </Link>
        <Link className={view === "graph" ? "button active" : "button"} href="/admin/cards?view=graph">
          Граф
        </Link>
      </div>
      {sp.error ? <p className="error">{sp.error}</p> : null}
      {view === "graph" ? (
        <>
          {!graph?.ok ? (
            <p className="error">Мозг не ответил.</p>
          ) : (
            <>
              <MemoryGraph nodes={graph.data.nodes} edges={graph.data.edges} />
              <ul className="legend">
                <li><i className="swatch card" /> карточка</li>
                <li><i className="swatch fact" /> факт</li>
                <li><i className="swatch group" /> группа</li>
                <li><i className="swatch person" /> человек</li>
              </ul>
              <p className="muted">Рёбра: карточка и её факты, факт и группы, человек и его карточка.</p>
              <ul className="graph-index">
                {graph.data.nodes
                  .filter((node) => node.href && node.kind !== "fact")
                  .map((node) => (
                    <li key={node.id}>
                      <Link href={node.href!}>{node.label}</Link>
                    </li>
                  ))}
              </ul>
              <form action={addGroupAction} className="filters">
                <div>
                  <label htmlFor="group-name">Новая группа</label>
                  <input id="group-name" name="name" required placeholder="health" />
                </div>
                <button type="submit">Добавить</button>
              </form>
            </>
          )}
        </>
      ) : !result?.ok ? (
        <p className="error">Мозг не ответил.</p>
      ) : (
        <>
          <form className="filters" method="get">
            <div>
              <label htmlFor="q">Поиск</label>
              <input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="имя, псевдоним или slug" />
            </div>
            <button type="submit">Найти</button>
          </form>
          {cards.length === 0 ? (
            <EmptyState title="Пока тихо. Карточек с таким именем нет." />
          ) : (
            <table className="sheet">
              <thead>
                <tr>
                  <th>Имя</th>
                  <th>Тип</th>
                  <th>На карточке нет</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c) => {
                  const misses = missLabels(cardSlots(c));
                  return (
                    <tr key={c.slug}>
                      <td>
                        <Link href={`/admin/cards/${c.slug}`}>{c.name}</Link>
                        <div className="mono">{c.slug}</div>
                      </td>
                      <td>{c.type}</td>
                      <td className={misses.length ? "miss" : undefined}>{misses.length ? misses.join(", ") : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}
    </>
  );
}
