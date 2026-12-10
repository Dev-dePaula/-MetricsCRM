import { NextResponse, type NextRequest } from "next/server";
import { clearBaseline, resetBaseline } from "@/lib/baseline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Exige sessao (o middleware barra quem nao esta logado).
// action=reset: conta so a partir de hoje, so anuncios novos. action=clear: volta a mostrar tudo.
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const action = String(form.get("action") ?? "");
  if (action === "reset") await resetBaseline();
  else if (action === "clear") await clearBaseline();
  else return NextResponse.json({ error: "acao invalida" }, { status: 400 });
  return NextResponse.redirect(new URL("/", req.url), 303);
}
