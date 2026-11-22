import Link from "next/link";
import { getServerApp } from "@/lib/server";

export default async function CardsPage() {
  const app = await getServerApp();
  const result = await app.listCards();

  return (
    <>
      <h1>Cards</h1>
      {!result.ok ? (
        <p className="error">{result.error}</p>
      ) : result.data.length === 0 ? (
        <p className="muted">No cards yet.</p>
      ) : (
        <ul>
          {result.data.map((c) => (
            <li key={c.slug}>
              <Link href={`/admin/cards/${c.slug}`}>
                {c.name} <span className="muted">({c.slug})</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
