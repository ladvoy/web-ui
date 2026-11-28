import { redirect } from "next/navigation";
import { getServerApp } from "@/lib/server";

async function answerAction(formData: FormData) {
  "use server";
  const app = await getServerApp();
  const step = String(formData.get("step"));
  const text = String(formData.get("text") ?? "");
  const skip = formData.get("skip") === "1";
  if (!skip) {
    const result = await app.wizardAnswer(step, text);
    if (!result.ok) {
      redirect(`/admin/wizard?step=${step}&error=${encodeURIComponent(result.error)}`);
    }
  }
  const steps = app.wizardSteps();
  const idx = steps.findIndex((s) => s.id === step);
  const next = steps[idx + 1];
  if (next) redirect(`/admin/wizard?step=${next.id}`);
  redirect("/admin/wizard?done=1");
}

export default async function WizardPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string; error?: string; done?: string }>;
}) {
  const sp = await searchParams;
  const app = await getServerApp();
  const steps = app.wizardSteps();
  const step = steps.find((s) => s.id === sp.step) ?? steps[0];
  const index = Math.max(0, steps.findIndex((s) => s.id === step.id));

  if (sp.done) {
    return (
      <>
        <h1>Вопросы</h1>
        <p className="lede">Ответы записаны как факты с источником interview. Их ещё нужно подтвердить.</p>
      </>
    );
  }

  return (
    <>
      <h1>Вопросы</h1>
      <p className="lede">
        Один вопрос за раз. Шаг {index + 1} из {steps.length}.
      </p>
      {sp.error ? <p className="error">{sp.error}</p> : null}
      <form action={answerAction}>
        <input type="hidden" name="step" value={step.id} />
        <label htmlFor="text">{step.questionText}</label>
        <textarea id="text" name="text" rows={3} />
        <div className="row" style={{ marginTop: 12 }}>
          <button className="primary" type="submit">
            Дальше
          </button>
          <button type="submit" name="skip" value="1">
            Пропустить
          </button>
        </div>
      </form>
    </>
  );
}
