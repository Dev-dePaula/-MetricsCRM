import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { query, run } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const back = (req: NextRequest, q: string) => NextResponse.redirect(new URL(`/setup?${q}`, req.url), 303);

function sameSecret(got: string): boolean {
  const want = process.env.CRON_SECRET ?? "";
  if (!want) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Cria ou atualiza um usuario. Exige o CRON_SECRET (a "chave mestra" do deploy).
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const secret = String(form.get("secret") ?? "");
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "");
  const role = form.get("role") === "viewer" ? "viewer" : "admin";
  const ip = (req.headers.get("x-forwarded-for") ?? "desconhecido").split(",")[0].trim();

  const [{ n }] = await query(
    "SELECT COUNT(*) AS n FROM login_attempts WHERE email = '__setup__' AND ip = ? AND at > datetime('now','-15 minutes')",
    [ip],
  );
  if (Number(n) >= 5) return back(req, "error=bloqueado");

  if (!sameSecret(secret)) {
    await run("INSERT INTO login_attempts (email, ip) VALUES ('__setup__', ?)", [ip]);
    return back(req, "error=chave");
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return back(req, "error=email");
  if (password.length < 12) return back(req, "error=senha");

  await run(
    `INSERT INTO users (email, password_hash, role) VALUES (?,?,?)
     ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, role = excluded.role`,
    [email, hashPassword(password), role],
  );
  return NextResponse.redirect(new URL("/login", req.url), 303);
}
