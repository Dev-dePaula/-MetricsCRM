import { NextResponse, type NextRequest } from "next/server";
import { query, run } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { COOKIE, cookieOptions, signSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FAILS = 5; // por e-mail+IP em 15 minutos

function back(req: NextRequest, error: string) {
  return NextResponse.redirect(new URL(`/login?error=${error}`, req.url), 303);
}

export async function POST(req: NextRequest) {
  const form = await req.formData();
  const email = String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(form.get("password") ?? "").slice(0, 200);
  const ip = (req.headers.get("x-forwarded-for") ?? "desconhecido").split(",")[0].trim();
  if (!email || !password) return back(req, "dados");

  const [{ n }] = await query(
    "SELECT COUNT(*) AS n FROM login_attempts WHERE email = ? AND ip = ? AND at > datetime('now','-15 minutes')",
    [email, ip],
  );
  if (Number(n) >= MAX_FAILS) return back(req, "bloqueado");

  const [user] = await query("SELECT id, email, password_hash, role FROM users WHERE email = ?", [email]);
  // Mesmo custo de CPU quando o usuario nao existe, para nao revelar quais e-mails existem.
  const hash = user ? String(user.password_hash) : "scrypt$00000000000000000000000000000000$" + "00".repeat(64);
  const ok = verifyPassword(password, hash) && !!user;

  if (!ok) {
    await run("INSERT INTO login_attempts (email, ip) VALUES (?,?)", [email, ip]);
    return back(req, "credenciais");
  }

  const token = await signSession({ uid: Number(user.id), email: String(user.email), role: user.role as "admin" | "viewer" });
  const res = NextResponse.redirect(new URL("/", req.url), 303);
  res.cookies.set(COOKIE, token, cookieOptions);
  return res;
}
