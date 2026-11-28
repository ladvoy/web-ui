import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerApp, persistSession } from "@/lib/server";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  "Name required": "Напишите, как вас зовут",
  "Group name required": "Напишите название группы",
  "Login must be latin": "Логин — латиницей, от 2 знаков: буквы, цифры, дефис",
  "Group slug must be latin": "Код группы — латиницей, от 2 знаков: буквы, цифры, дефис",
  "Password too short": "Пароль — от 8 знаков",
  "Login exists": "Такой логин уже есть. Войдите им.",
  "Group exists": "Такая группа уже есть. Выберите другой код.",
  "Brain unreachable": "Мозг недоступен",
  "Register failed": "Не удалось завести группу",
};

async function registerAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const result = await app.registerAdmin({
    name: String(formData.get("name") ?? ""),
    login: String(formData.get("slug") ?? ""),
    password: String(formData.get("password") ?? ""),
    groupName: String(formData.get("groupName") ?? ""),
    groupSlug: String(formData.get("groupSlug") ?? ""),
  });
  await persistSession(app);
  if (!result.ok) {
    redirect(`/?error=${encodeURIComponent(result.error)}`);
  }
  redirect("/admin");
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const app = await getServerApp();
  if (app.session.get()) redirect("/admin");
  const sp = await searchParams;
  const message = sp.error ? (ERRORS[sp.error] ?? sp.error) : null;

  return (
    <div className="promo">
      <header className="promo-bar">
        <img src="/brand/lockup.svg" alt="Ladvoy" />
        <Link href="/signin">Уже есть вход</Link>
      </header>
      <section className="promo-hero">
        <div>
          <h1>Держит лад дома</h1>
          <p className="lede">
            Семейные факты в одном месте. Вы заводите свою группу и становитесь её администратором. Чужая группа вам не видна.
          </p>
        </div>
        <form className="promo-form" action={registerAction}>
          <h2>Новая группа</h2>
          {message ? <p className="error">{message}</p> : null}
          <label htmlFor="name">Как вас зовут</label>
          <input id="name" name="name" required autoComplete="name" placeholder="Борис" />
          <label htmlFor="slug">Логин</label>
          <input id="slug" name="slug" required autoComplete="username" placeholder="boris" spellCheck={false} />
          <label htmlFor="password">Пароль</label>
          <input id="password" name="password" type="password" required autoComplete="new-password" minLength={8} />
          <label htmlFor="groupName">Название группы</label>
          <input id="groupName" name="groupName" required placeholder="Борисовы" />
          <label htmlFor="groupSlug">Код группы</label>
          <input id="groupSlug" name="groupSlug" required autoComplete="off" placeholder="borisovy" spellCheck={false} />
          <p className="muted">Логин уникален на этом сервере: тот же человек может войти и в другую группу. Код группы — её адрес, латиницей.</p>
          <button className="primary" type="submit">
            Создать группу
          </button>
        </form>
      </section>
      <section className="promo-steps">
        <div>
          <span>01</span>
          <p>Запишите факт о доме. Без источника он ждёт проверки.</p>
        </div>
        <div>
          <span>02</span>
          <p>Подтвердите то, что семья считает правдой.</p>
        </div>
        <div>
          <span>03</span>
          <p>Агент отвечает только из подтверждённого, через MCP.</p>
        </div>
      </section>
    </div>
  );
}
