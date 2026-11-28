import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerApp, persistSession } from "@/lib/server";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "Wrong credentials": "Неверный логин или пароль",
  "Group required": "Выберите группу",
  "Unknown group": "В этой группе вас нет",
  "PIN required or incorrect": "Нужен верный PIN",
  "Brain unreachable": "Мозг недоступен",
  "Login required": "Укажите логин",
  "Password required": "Укажите пароль",
  "Sign in required": "Нужен вход",
};

async function signInAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const login = String(formData.get("slug") ?? "");
  const password = String(formData.get("password") ?? "");
  const groupSlug = String(formData.get("group") ?? "") || undefined;
  const pin = String(formData.get("pin") ?? "") || undefined;
  const result = await app.signIn(login, password, { groupSlug, pin });
  await persistSession(app);
  if (!result.ok) {
    const choose = result.error === "Group required" ? "&choose=1" : "";
    redirect(`/signin?error=${encodeURIComponent(result.error)}${choose}`);
  }
  redirect("/admin");
}

async function chooseAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const pin = String(formData.get("pin") ?? "") || undefined;
  const result = await app.chooseGroup(String(formData.get("group") ?? ""), pin);
  await persistSession(app);
  if (!result.ok) {
    redirect(`/signin?choose=1&error=${encodeURIComponent(result.error)}`);
  }
  redirect("/admin");
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; choose?: string }>;
}) {
  const sp = await searchParams;
  const app = await getServerApp();
  if (app.session.get()) redirect("/admin");
  const message = sp.error ? (ERRORS[sp.error] ?? sp.error) : null;
  const groups = sp.choose ? app.groupChoices() : [];

  return (
    <div className="gate">
      <section className="gate-copy">
        <img src="/brand/lockup.svg" alt="Ladvoy" />
        <h1>Держит лад дома</h1>
        <p className="lede">Семейные факты в одном месте. Здесь ими управляют, а не спрашивают модель.</p>
      </section>
      <section className="gate-form">
        <h1>Вход</h1>
        {groups.length > 0 ? (
          <>
            <p className="muted">Этот логин есть в нескольких группах. Выберите свою.</p>
            {message ? <p className="error">{message}</p> : null}
            {groups.map((group) => (
              <form key={group.slug} action={chooseAction}>
                <input type="hidden" name="group" value={group.slug} />
                <label htmlFor={`pin-${group.slug}`}>PIN, если вы ребёнок</label>
                <input id={`pin-${group.slug}`} name="pin" type="password" autoComplete="off" />
                <p>
                  <button className="primary" type="submit">
                    {group.name}
                  </button>
                </p>
              </form>
            ))}
          </>
        ) : (
          <>
            <p className="muted">Логин и пароль. Если групп несколько, укажите код нужной.</p>
            {message ? <p className="error">{message}</p> : null}
            <form action={signInAction}>
              <label htmlFor="slug">Логин</label>
              <input id="slug" name="slug" required autoComplete="username" />
              <label htmlFor="password">Пароль</label>
              <input id="password" name="password" type="password" required autoComplete="current-password" />
              <label htmlFor="group">Код группы</label>
              <input id="group" name="group" autoComplete="off" spellCheck={false} placeholder="если групп несколько" />
              <label htmlFor="pin">PIN</label>
              <input id="pin" name="pin" type="password" autoComplete="off" />
              <p>
                <button className="primary" type="submit">
                  Войти
                </button>
              </p>
            </form>
          </>
        )}
        <p>
          <Link href="/">Завести свою группу</Link>
        </p>
      </section>
    </div>
  );
}
