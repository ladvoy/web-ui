import { NextResponse } from "next/server";
import { getServerApp } from "@/lib/server";

export async function GET() {
  const app = await getServerApp();
  const result = await app.exportProject();
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return new NextResponse(JSON.stringify(result.data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${app.session.get()?.groupSlug ?? "group"}-export.json"`,
    },
  });
}
