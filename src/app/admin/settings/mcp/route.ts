import { getServerApp } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const app = await getServerApp();
  const snippet = app.clientSnippet();
  if (!snippet.ok) return new Response("Нужен вход", { status: 401 });
  return new Response(snippet.data.text, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ladvoy-${snippet.data.principal}.json"`,
    },
  });
}
