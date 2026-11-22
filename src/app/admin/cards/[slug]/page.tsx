import { revalidatePath } from "next/cache";
import { getServerApp } from "@/lib/server";

async function addFactAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const slug = String(formData.get("slug"));
  const text = String(formData.get("text") ?? "");
  const withSource = formData.get("withSource") === "on";
  await app.createFact(
    slug,
    text,
    withSource ? { type: "note", ref: "web-ui" } : undefined,
  );
  revalidatePath(`/admin/cards/${slug}`);
}

async function deleteFactAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const slug = String(formData.get("slug"));
  await app.deleteFact(String(formData.get("id")));
  revalidatePath(`/admin/cards/${slug}`);
}

export default async function CardDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const app = await getServerApp();
  const result = await app.getCard(slug);

  if (!result.ok) {
    return (
      <>
        <h1>Card</h1>
        <p className="error">{result.error}</p>
      </>
    );
  }

  const card = result.data;
  const facts = (card.facts ?? []).filter((f) => f.status !== "deleted");

  return (
    <>
      <h1>{card.name}</h1>
      <p className="muted">
        {card.type} · {card.slug}
      </p>

      {facts.map((f) => (
        <div className="card" key={f.id}>
          {f.status === "pending" ? <span className="badge pending">pending</span> : null}
          <p>{f.text}</p>
          <p className="muted">{f.id}</p>
          <form action={deleteFactAction}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="id" value={f.id} />
            <button type="submit">Delete</button>
          </form>
        </div>
      ))}

      <h2>Add fact</h2>
      <form action={addFactAction}>
        <input type="hidden" name="slug" value={slug} />
        <label htmlFor="text">Text</label>
        <textarea id="text" name="text" required rows={3} />
        <label>
          <input type="checkbox" name="withSource" /> Has source (otherwise pending)
        </label>
        <p>
          <button className="primary" type="submit">
            Add
          </button>
        </p>
      </form>
    </>
  );
}
