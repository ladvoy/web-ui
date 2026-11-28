import { redirect } from "next/navigation";
import { getServerApp, persistSession } from "@/lib/server";

const ERRORS: Record<string, string> = {
  "Group name required": "Напишите название группы",
  "Group slug must be latin": "Код группы — латиницей, от 2 знаков",
  "Group exists": "Такая группа уже есть",
  "Register failed": "Не удалось создать группу",
  "Brain unreachable": "Мозг недоступен",
  "Admin only": "Это может только администратор группы",
  "Confirm phrase must equal project slug": "Код группы не совпал",
};

async function createGroupAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const result = await app.createGroup(String(formData.get("groupName") ?? ""), String(formData.get("groupSlug") ?? ""));
  await persistSession(app);
  if (!result.ok) redirect(`/admin/settings?error=${encodeURIComponent(result.error)}`);
  redirect("/admin");
}

async function deleteAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const phrase = String(formData.get("phrase") ?? "");
  const result = await app.deleteProject(phrase);
  await persistSession(app);
  if (!result.ok) {
    redirect(`/admin/settings?error=${encodeURIComponent(result.error)}`);
  }
  redirect("/signin");
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const sp = await searchParams;
  const app = await getServerApp();
  const profile = app.profile();
  const message = sp.error ? (ERRORS[sp.error] ?? sp.error) : null;

  return (
    <>
      <h1>Настройки</h1>
      <p className="lede">
        Группа {profile?.groupName ?? profile?.groupSlug}. Вы вошли как {profile?.login}.
      </p>
      {message ? <p className="error">{message}</p> : null}
      <h2>Ещё одна группа</h2>
      <p className="muted">Тот же логин станет администратором новой группы. Память групп не смешивается.</p>
      <form action={createGroupAction}>
        <label htmlFor="groupName">Название</label>
        <input id="groupName" name="groupName" required />
        <label htmlFor="groupSlug">Код</label>
        <input id="groupSlug" name="groupSlug" required spellCheck={false} autoComplete="off" />
        <p>
          <button className="primary" type="submit">
            Создать группу
          </button>
        </p>
      </form>
      {profile?.isAdmin ? (
        <>
          <hr className="hairline" />
          <h2>Выгрузка</h2>
          <p className="muted">JSON проекта из мозга. Содержимое не меняется.</p>
          <p>
            <a className="button primary" href="/admin/settings/export">
              Скачать проект
            </a>
          </p>
          <hr className="hairline" />
          <h2>Удалить группу</h2>
          <p className="muted">
            Введите код <strong>{profile.groupSlug}</strong>. Это сотрёт группу.
          </p>
          <form action={deleteAction}>
            <label htmlFor="phrase">Подтверждение</label>
            <input id="phrase" name="phrase" required autoComplete="off" />
            <p>
              <button className="danger" type="submit">
                Удалить навсегда
              </button>
            </p>
          </form>
        </>
      ) : (
        <p className="muted">Выгрузка и удаление группы доступны администратору.</p>
      )}
    </>
  );
}
