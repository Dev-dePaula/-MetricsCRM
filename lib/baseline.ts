import { query, run } from "./db";
import { luandaDate } from "./format";

export type Baseline = { since: string | null; archived: string[] };

/** Le a "data zero" e a lista de anuncios arquivados (guardadas em `settings`). */
export async function getBaseline(): Promise<Baseline> {
  const rows = await query("SELECT key, value FROM settings WHERE key IN ('tracking_since','archived_ads')");
  const map = new Map(rows.map((r) => [String(r.key), String(r.value)]));
  let archived: string[] = [];
  try {
    const parsed = JSON.parse(map.get("archived_ads") ?? "[]");
    if (Array.isArray(parsed)) archived = parsed.map(String);
  } catch {
    archived = [];
  }
  return { since: map.get("tracking_since") ?? null, archived };
}

/** Fragmento SQL "AND col NOT IN (...)" para esconder anuncios arquivados. */
export function notArchived(archived: string[], column: string): { sql: string; args: string[] } {
  if (!archived.length) return { sql: "", args: [] };
  return { sql: ` AND ${column} NOT IN (${archived.map(() => "?").join(",")})`, args: archived };
}

/**
 * "Zerar" nao apaga nada: define hoje como data de partida e arquiva todo anuncio
 * que ja tinha numeros antes de hoje ou esta pausado. So os anuncios novos passam a ser contados.
 */
export async function resetBaseline(): Promise<Baseline> {
  const today = luandaDate(0);
  const rows = await query("SELECT DISTINCT ad_id FROM ad_daily WHERE date < ?", [today]);
  // Tambem arquiva anuncios pausados (ex.: campanhas antigas desligadas), mesmo sem numeros de dias anteriores.
  const paused = await query(
    "SELECT ad_id FROM ads WHERE UPPER(COALESCE(platform_status,'')) IN ('PAUSED','CAMPAIGN_PAUSED','ADSET_PAUSED') OR UPPER(COALESCE(status,'')) = 'PAUSED'",
  );
  const prev = await getBaseline();
  const archived = Array.from(new Set([...prev.archived, ...rows.map((r) => String(r.ad_id)), ...paused.map((r) => String(r.ad_id))]));
  await run("INSERT INTO settings (key, value) VALUES ('tracking_since', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [today]);
  await run("INSERT INTO settings (key, value) VALUES ('archived_ads', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [JSON.stringify(archived)]);
  return { since: today, archived };
}

/** Desfaz o "zerar": volta a mostrar todo o historico. */
export async function clearBaseline(): Promise<void> {
  await run("DELETE FROM settings WHERE key IN ('tracking_since','archived_ads')");
}
