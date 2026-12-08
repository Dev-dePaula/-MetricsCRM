import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runSync } from "@/lib/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // sem segredo configurado, ninguem executa
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  const a = Buffer.from(got);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

// A Vercel Cron e o GitHub Actions chamam este endpoint com "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "nao autorizado" }, { status: 401 });
  const result = await runSync();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
