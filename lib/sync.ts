import { db, ensureSchema, run } from "./db";
import { getBaseline } from "./baseline";
import { evaluateAlerts } from "./alerts";
import { luandaDate } from "./format";
import { adInsightsDaily, listAds, platformBreakdown } from "./zernio";

/** Puxa dados ao vivo do Zernio/Meta, grava no banco e avalia alertas. */
export async function runSync() {
  await ensureSchema();
  const today = luandaDate(0);
  const from = luandaDate(-3); // reprocessa 3 dias: o Meta ajusta numeros recentes
  const now = new Date().toISOString();
  const stmts: { sql: string; args: (string | number | null)[] }[] = [];

  try {
    const ads = await listAds();
    const base = await getBaseline();
    // So consulta campanhas que ainda tem anuncio contado (apos "Zerar", as antigas saem).
    const isPaused = (a: { platformStatus: string; status: string }) => /PAUSED/i.test(a.platformStatus) || /^paused$/i.test(a.status);
    const campaigns = Array.from(
      new Set(ads.filter((a) => !base.archived.includes(a.adId) && !isPaused(a)).map((a) => a.campaignId)),
    ).slice(0, 10);
    const perCampaign = await Promise.all(
      campaigns.map(async (c) => ({ days: await adInsightsDaily(c, from, today), plats: await platformBreakdown(c, today, today) })),
    );
    const days = perCampaign.flatMap((c) => c.days);
    const platMap = new Map<string, { platform: string; spend: number; impressions: number; clicks: number; linkClicks: number }>();
    for (const p of perCampaign.flatMap((c) => c.plats)) {
      const cur = platMap.get(p.platform) ?? { platform: p.platform, spend: 0, impressions: 0, clicks: 0, linkClicks: 0 };
      cur.spend += p.spend; cur.impressions += p.impressions; cur.clicks += p.clicks; cur.linkClicks += p.linkClicks;
      platMap.set(p.platform, cur);
    }
    const platforms = Array.from(platMap.values());

    for (const a of ads) {
      stmts.push({
        sql: `INSERT INTO ads (ad_id, name, status, platform_status, review_status, headline, updated_at)
              VALUES (?,?,?,?,?,?,?)
              ON CONFLICT(ad_id) DO UPDATE SET name=excluded.name, status=excluded.status,
                platform_status=excluded.platform_status, review_status=excluded.review_status,
                headline=excluded.headline, updated_at=excluded.updated_at`,
        args: [a.adId, a.name, a.status, a.platformStatus, a.reviewStatus, a.headline, now],
      });
    }
    for (const d of days) {
      stmts.push({
        sql: `INSERT INTO ad_daily (date, ad_id, ad_name, spend, impressions, reach, clicks, link_clicks, lpv, convs, synced_at)
              VALUES (?,?,?,?,?,?,?,?,?,?,?)
              ON CONFLICT(date, ad_id) DO UPDATE SET ad_name=excluded.ad_name, spend=excluded.spend,
                impressions=excluded.impressions, reach=excluded.reach, clicks=excluded.clicks,
                link_clicks=excluded.link_clicks, lpv=excluded.lpv, convs=excluded.convs, synced_at=excluded.synced_at`,
        args: [d.date, d.adId, d.adName, d.spend, d.impressions, d.reach, d.clicks, d.linkClicks, d.lpv, d.convs, now],
      });
    }
    // O dia de hoje e recalculado por inteiro: tira linhas antigas (ex.: rede de parceiros ja removida).
    stmts.push({ sql: "DELETE FROM platform_daily WHERE date = ?", args: [today] });
    for (const p of platforms) {
      stmts.push({
        sql: `INSERT INTO platform_daily (date, platform, spend, impressions, clicks, link_clicks, synced_at)
              VALUES (?,?,?,?,?,?,?)
              ON CONFLICT(date, platform) DO UPDATE SET spend=excluded.spend, impressions=excluded.impressions,
                clicks=excluded.clicks, link_clicks=excluded.link_clicks, synced_at=excluded.synced_at`,
        args: [today, p.platform, p.spend, p.impressions, p.clicks, p.linkClicks, now],
      });
    }
    if (stmts.length) await db().batch(stmts, "write");

    const alerts = await evaluateAlerts(today);
    const detail = `campanhas=${campaigns.length} ads=${ads.length} dias=${days.length} plataformas=${platforms.length} alertas=${alerts.created} emails=${alerts.emailed}`;
    await run("INSERT INTO sync_runs (ok, detail) VALUES (1, ?)", [detail]);
    return { ok: true, detail };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    await run("INSERT INTO sync_runs (ok, detail) VALUES (0, ?)", [detail.slice(0, 500)]);
    return { ok: false, detail };
  }
}
