import { NextResponse, type NextRequest } from "next/server";
import { runSync } from "@/lib/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Botao "Atualizar agora": exige sessao (o middleware ja barra quem nao esta logado).
export async function POST(req: NextRequest) {
  await runSync();
  return NextResponse.redirect(new URL("/", req.url), 303);
}
