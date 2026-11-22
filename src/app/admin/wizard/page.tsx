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

  if (sp.done) {
    return (
      <>
        <h1>Wizard</h1>
        <p>Done. Answers were stored as pending/interview facts via the brain.</p>
      </>
    );
  }

  return (
    <>
      <h1>Wizard</h1>
      <p className="muted">One question per turn.</p>
      {sp.error ? <p className="error">{sp.error}</p> : null}
      <div className="card">
        <p>
          <strong>{step.questionText}</strong>
        </p>
        <form action={answerAction}>
          <input type="hidden" name="step" value={step.id} />
          <label htmlFor="text">Answer</label>
          <textarea id="text" name="text" rows={3} />
          <div className="row" style={{ marginTop: "0.75rem" }}>
            <button className="primary" type="submit">
              Continue
            </button>
            <button type="submit" name="skip" value="1">
              Skip
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
