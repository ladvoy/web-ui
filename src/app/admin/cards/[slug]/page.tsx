import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CardFields, FactFields, SpecSheet } from "@/components/PortraitForm";
import type { CardDefaults, Fact } from "@/lib/brain-client";
import { getServerApp } from "@/lib/server";
import { cardSlots, factSlots, parseCardForm, parseFactForm, portraitError } from "@/lib/portrait";

function bounce(slug: string, message: string): never {
  redirect(`/admin/cards/${slug}?error=${encodeURIComponent(message)}`);
}

async function saveCardAction(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug") ?? "");
  const parsed = parseCardForm(formData);
  if (!parsed.ok) bounce(slug, parsed.error);
  const app = await getServerApp();
  const groups = await app.ensureGroups(parsed.data.groupNames);
  if (!groups.ok) bounce(slug, portraitError(groups.error));
  const saved = await app.updateCard(slug, parsed.data);
  if (!saved.ok) bounce(slug, portraitError(saved.error));
  revalidatePath(`/admin/cards/${slug}`);
  revalidatePath("/admin/cards");
}

async function saveFactAction(formData: FormData) {
  "use server";
  const slug = String(formData.get("slug") ?? "");
  const id = String(formData.get("id") ?? "");
  const parsed = parseFactForm(formData, id ? "replace" : "create");
  if (!parsed.ok) bounce(slug, parsed.error);
  const app = await getServerApp();
  const groups = await app.ensureGroups(parsed.data.groupNames);
  if (!groups.ok) bounce(slug, portraitError(groups.error));
  const saved = id
    ? await app.updateFact(id, { text: parsed.data.text, ...parsed.data.fields })
    : await app.createFact(slug, parsed.data.text, parsed.data.source, parsed.data.fields);
  if (!saved.ok) bounce(slug, portraitError(saved.error));
  revalidatePath(`/admin/cards/${slug}`);
  revalidatePath("/admin/cards");
  revalidatePath("/admin");
}

async function deleteFactAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const slug = String(formData.get("slug"));
  await app.deleteFact(String(formData.get("id")));
  revalidatePath(`/admin/cards/${slug}`);
}

function statusLabel(status: string): string {
  if (status === "confirmed") return "знание";
  if (status === "pending") return "ждёт";
  if (status === "rejected") return "отклонено";
  return status;
}

function factDefaults(fact: Fact): CardDefaults {
  return {
    visibility: fact.visibility,
    keys: fact.keys,
    time: fact.time,
    revalidate: fact.revalidate,
    core: fact.core,
    interpretation: fact.interpretation,
    disclosure: fact.disclosure,
  };
}

export default async function CardDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const app = await getServerApp();
  const profile = app.profile();
  const [result, people, groups] = await Promise.all([app.getCard(slug), app.listPeople(), app.listGroupNames()]);

  if (!result.ok) {
    const hidden = result.error === "Not visible";
    return (
      <>
        <h1>Карточка</h1>
        <p className="error">{hidden ? "Этой карточки вам не видно." : "Мозг не ответил."}</p>
      </>
    );
  }

  const card = result.data;
  const facts = (card.facts ?? []).filter((f) => f.status !== "deleted");
  const roles = people.ok ? people.data.roles : [];
  const principals = people.ok ? people.data.principals.map((p) => p.slug) : [];
  const knownGroups = groups.ok ? groups.data : [];
  const canEditCard = Boolean(profile && (profile.isAdmin || profile.principalSlug === card.slug));

  return (
    <>
      <p className="muted">
        <Link href="/admin/cards">Библиотека</Link>
      </p>
      <h1>{card.name}</h1>
      <p className="lede">
        {card.type} · <span className="mono">{card.slug}</span>
      </p>
      {sp.error ? <p className="error">{sp.error}</p> : null}
      <SpecSheet slots={cardSlots(card)} />
      {canEditCard ? (
        <details className="fold">
          <summary>Править карточку</summary>
          <form action={saveCardAction}>
            <input type="hidden" name="slug" value={slug} />
            <CardFields
              formId="card"
              name={card.name}
              type={card.type}
              aliases={card.aliases ?? []}
              defaults={card.defaults}
              knownGroups={knownGroups}
              roles={roles}
              principals={principals}
            />
            <p>
              <button className="primary" type="submit">
                Сохранить карточку
              </button>
            </p>
          </form>
        </details>
      ) : (
        <p className="muted">Правка карточки — у администратора и у человека, чья это карточка.</p>
      )}

      <h2>Факты</h2>
      {facts.length === 0 ? <p className="muted">На карточке ещё нет фактов.</p> : null}
      {facts.map((fact) => (
        <article key={fact.id} className="fact-block">
          <p>
            {fact.text}{" "}
            <span className={`badge ${fact.status}`}>{statusLabel(fact.status)}</span>
          </p>
          {fact.author ? <p className="mono">автор {fact.author}</p> : null}
          <SpecSheet slots={factSlots(fact)} />
          <details className="fold">
            <summary>Править факт</summary>
            <form action={saveFactAction}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="id" value={fact.id} />
              <input type="hidden" name="status" value={fact.status} />
              <FactFields
                formId={`fact-${fact.id}`}
                text={fact.text}
                source={fact.source}
                groups={fact.groups}
                defaults={factDefaults(fact)}
                knownGroups={knownGroups}
                roles={roles}
                principals={principals}
                preserve={{ interpretation: fact.interpretation, disclosure: fact.disclosure }}
              />
              <p>
                <button className="primary" type="submit">
                  Сохранить факт
                </button>
              </p>
            </form>
          </details>
          <form action={deleteFactAction}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="id" value={fact.id} />
            <button className="quiet" type="submit">
              Убрать
            </button>
          </form>
        </article>
      ))}

      <hr className="hairline" />
      <details className="fold" open={facts.length === 0}>
        <summary>Новый факт</summary>
        <form action={saveFactAction}>
          <input type="hidden" name="slug" value={slug} />
          <FactFields formId="new-fact" knownGroups={knownGroups} roles={roles} principals={principals} />
          <p className="muted">Без ссылки на источник факт останется на проверке.</p>
          <p>
            <button className="primary" type="submit">
              Записать
            </button>
          </p>
        </form>
      </details>
    </>
  );
}
