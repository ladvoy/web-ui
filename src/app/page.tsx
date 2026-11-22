import { redirect } from "next/navigation";
import { getServerApp } from "@/lib/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const app = await getServerApp();
  if (app.session.get()) redirect("/admin");
  redirect("/signin");
}
