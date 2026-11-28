import { revalidatePath } from "next/cache";
import { EmptyState } from "@/components/EmptyState";
import { getServerApp } from "@/lib/server";

async function confirmAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  await app.confirmProposal(String(formData.get("id")));
  revalidatePath("/admin/proposals");
  revalidatePath("/admin");
}

async function rejectAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  await app.rejectProposal(String(formData.get("id")));
  revalidatePath("/admin/proposals");
  revalidatePath("/admin");
}

export default async function ProposalsPage() {
  const app = await getServerApp();
  const result = await app.listProposals();

  return (
    <>
      <h1>Проверка</h1>
      <p className="lede">Это ещё не знание. Факт становится памятью семьи только после подтверждения.</p>
      {!result.ok ? (
        <p className="error">Мозг не ответил.</p>
      ) : result.data.length === 0 ? (
        <EmptyState title="Пока тихо. Новых предложений нет." />
      ) : (
        <table className="sheet">
          <thead>
            <tr>
              <th>Факт</th>
              <th>Статус</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {result.data.map((f) => (
              <tr key={f.id}>
                <td>
                  {f.text}
                  <div className="mono">{f.id}</div>
                </td>
                <td>
                  <span className="badge pending">ждёт</span>
                </td>
                <td>
                  <div className="row">
                    <form action={confirmAction}>
                      <input type="hidden" name="id" value={f.id} />
                      <button className="verify" type="submit">
                        Подтвердить
                      </button>
                    </form>
                    <form action={rejectAction}>
                      <input type="hidden" name="id" value={f.id} />
                      <button type="submit">Отклонить</button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
