import { query, run } from "./db";
import { esc, reviewLabel } from "./format";
import { getBaseline, notArchived } from "./baseline";

type Candidate = { kind: string; key: string; message: string };

/** Avalia as regras de alerta para o dia e grava/avisa cada ocorrencia uma unica vez. */
export async function evaluateAlerts(today: string): Promise<{ created: number; emailed: number }> {
  const found: Candidate[] = [];

  // 1) Anuncios reprovados ou com problemas
  const base = await getBaseline();
  const skip = notArchived(base.archived, "ad_id");
  const ads = await query(`SELECT ad_id, name, platform_status, review_status FROM ads WHERE 1=1${skip.sql}`, skip.args);
  for (const a of ads) {
    const label = reviewLabel(a.review_status as string | null, a.platform_status as string | null);
    if (label === "Reprovado" || label === "Com problemas") {
      found.push({
        kind: "ad_issue",
        key: `ad_issue:${a.ad_id}:${label}`,
        message: `Anuncio "${a.name}" esta ${label.toLowerCase()} no Meta.`,
      });
    }
  }

  // 2) Gasto do dia acima do orcamento diario (Meta pode passar ate ~25%)
  const budget = Number(process.env.DAILY_BUDGET_USD || 0);
  const [{ spend, clicks }] = await query(
    `SELECT COALESCE(SUM(spend),0) AS spend, COALESCE(SUM(link_clicks),0) AS clicks FROM ad_daily WHERE date = ?${skip.sql}`,
    [today, ...skip.args],
  );
  const spendN = Number(spend);
  if (budget > 0 && spendN > budget * 1.3) {
    found.push({
      kind: "overspend",
      key: `overspend:${today}`,
      message: `Gasto de hoje (US$ ${spendN.toFixed(2)}) passou de 130% do orcamento diario (US$ ${budget.toFixed(2)}).`,
    });
  }

  // 3) CPC do dia acima do limite (so com amostra minima de 20 cliques)
  const maxCpc = Number(process.env.ALERT_MAX_CPC_USD || 0);
  const clicksN = Number(clicks);
  if (maxCpc > 0 && clicksN >= 20 && spendN / clicksN > maxCpc) {
    found.push({
      kind: "high_cpc",
      key: `high_cpc:${today}`,
      message: `CPC de hoje (US$ ${(spendN / clicksN).toFixed(3)}) esta acima do limite de US$ ${maxCpc.toFixed(2)}.`,
    });
  }

  let created = 0;
  let emailed = 0;
  for (const c of found) {
    const exists = await query("SELECT id FROM alerts_log WHERE dedupe_key = ?", [c.key]);
    if (exists.length) continue;
    const sent = await sendEmail(`[MarkSuite Ads] ${c.message}`, `<p>${esc(c.message)}</p>`);
    await run("INSERT INTO alerts_log (kind, dedupe_key, message, emailed) VALUES (?,?,?,?)", [
      c.kind,
      c.key,
      c.message,
      sent ? 1 : 0,
    ]);
    created++;
    if (sent) emailed++;
  }
  return { created, emailed };
}

/** Envia e-mail via Resend. Sem configuracao, nao envia (o alerta fica so no painel). */
async function sendEmail(subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.ALERT_EMAIL_TO;
  const from = process.env.ALERT_EMAIL_FROM;
  if (!key || !to || !from) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: to.split(",").map((s) => s.trim()), subject, html }),
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
