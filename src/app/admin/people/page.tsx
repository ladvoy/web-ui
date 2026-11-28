import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { getServerApp, persistSession } from "@/lib/server";

const ERRORS: Record<string, string> = {
  "Name required": "Напишите, как зовут человека",
  "Login must be latin": "Логин — латиницей, от 2 знаков",
  "Password too short": "Новому человеку нужен пароль от 8 знаков",
  "Already in group": "Этот логин уже в группе",
  "Invite forbidden": "Приглашать может только тот, кому это разрешили",
  "Register failed": "Не удалось добавить человека",
  "Not a member": "Этого человека нет среди членов",
};

async function inviteAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const result = await app.inviteMember(
    String(formData.get("name") ?? ""),
    String(formData.get("login") ?? ""),
    String(formData.get("password") ?? ""),
  );
  await persistSession(app);
  if (!result.ok) redirect(`/admin/people?error=${encodeURIComponent(result.error)}`);
  revalidatePath("/admin/people");
  redirect("/admin/people");
}

async function grantAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const login = String(formData.get("login") ?? "");
  const allow = formData.get("allow") === "yes";
  const result = await app.setCanInvite(login, allow);
  await persistSession(app);
  if (!result.ok) redirect(`/admin/people?error=${encodeURIComponent(result.error)}`);
  revalidatePath("/admin/people");
  redirect("/admin/people");
}

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const app = await getServerApp();
  const profile = app.profile();
  const result = await app.listPeople();
  const message = sp.error ? (ERRORS[sp.error] ?? sp.error) : null;

  return (
    <>
      <h1>Родные</h1>
      <p className="lede">
        Кто входит в эту группу. Член видит только свою часть памяти и не приглашает других, пока администратор не разрешит. Агента каждый подключает сам: свой вход и свой блок в настройках.
      </p>
      {message ? <p className="error">{message}</p> : null}
      {!result.ok ? (
        <p className="error">Мозг не ответил.</p>
      ) : result.data.principals.length === 0 ? (
        <EmptyState title="В проекте ещё нет людей." />
      ) : (
        <table className="sheet">
          <thead>
            <tr>
              <th>Человек</th>
              <th>Карточка</th>
              <th>Роли</th>
              <th>Приглашает</th>
            </tr>
          </thead>
          <tbody>
            {result.data.principals.map((p) => {
              const roles = result.data.roles.filter((r) => r.members.includes(p.slug)).map((r) => r.name);
              const member = result.data.members.find((m) => m.principalSlug === p.slug);
              const isAdmin = Boolean(member?.isAdmin);
              return (
                <tr key={p.slug}>
                  <td>{p.slug}</td>
                  <td className="mono">{p.card ?? "—"}</td>
                  <td>{roles.length ? roles.join(", ") : "—"}</td>
                  <td>
                    {isAdmin ? (
                      "администратор"
                    ) : profile?.isAdmin && member ? (
                      <form action={grantAction}>
                        <input type="hidden" name="login" value={member.login} />
                        <input type="hidden" name="allow" value={member.canInvite ? "no" : "yes"} />
                        <button className="quiet" type="submit">
                          {member.canInvite ? "Запретить" : "Разрешить"}
                        </button>
                      </form>
                    ) : member?.canInvite ? (
                      "да"
                    ) : (
                      "нет"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {profile?.canInvite ? (
        <>
          <h2>Пригласить</h2>
          <p className="muted">Новый логин получает пароль. Если логин уже есть на сервере, человек входит своим паролем, поле можно оставить пустым.</p>
          <form action={inviteAction}>
            <label htmlFor="name">Как зовут</label>
            <input id="name" name="name" required />
            <label htmlFor="login">Логин</label>
            <input id="login" name="login" required spellCheck={false} autoComplete="off" />
            <label htmlFor="password">Пароль</label>
            <input id="password" name="password" type="password" autoComplete="new-password" />
            <p>
              <button className="primary" type="submit">
                Добавить в группу
              </button>
            </p>
          </form>
        </>
      ) : null}
    </>
  );
}
