import { query } from "./db";
import { luandaDate } from "./format";
import { getBaseline, notArchived } from "./baseline";

export type Totals = { spend: number; impressions: number; reach: number; linkClicks: number; lpv: number; convs: number; ctr: number; cpc: number; cpm: number; cpConv: number };
export type Day = { date: string; spend: number; impressions: number; linkClicks: number };
export type AdRow = Totals & { adId: string; name: string; status: string | null; platformStatus: string | null; reviewStatus: string | null };
export type PlatRow = { platform: string; spend: number; impressions: number; linkClicks: number };

const n = (v: unknown) => Number(v ?? 0);

function derive(t: Omit<Totals, "ctr" | "cpc" | "cpm" | "cpConv">): Totals {
  return {
    ...t,
    ctr: t.impressions ? (t.linkClicks / t.impressions) * 100 : 0,
    cpc: t.linkClicks ? t.spend / t.linkClicks : 0,
    cpm: t.impressions ? (t.spend / t.impressions) * 1000 : 0,
    cpConv: t.convs ? t.spend / t.convs : 0,
  };
}

/** Consolida o periodo (ultimos `days` dias, incluindo hoje) a partir do banco. */
export async function getStats(days: number) {
  const base = await getBaseline();
  const periodFrom = luandaDate(-(days - 1));
  // "Zerar": conta so a partir da data de referencia, sem apagar nada do banco.
  const from = base.since && base.since > periodFrom ? base.since : periodFrom;
  const skip = notArchived(base.archived, "ad_id");
  const skipD = notArchived(base.archived, "d.ad_id");

  const [tot] = await query(
    `SELECT COALESCE(SUM(spend),0) spend, COALESCE(SUM(impressions),0) impressions, COALESCE(SUM(reach),0) reach,
            COALESCE(SUM(link_clicks),0) link_clicks, COALESCE(SUM(lpv),0) lpv, COALESCE(SUM(convs),0) convs FROM ad_daily WHERE date >= ?${skip.sql}`,
    [from, ...skip.args],
  );
  const totals = derive({ spend: n(tot.spend), impressions: n(tot.impressions), reach: n(tot.reach), linkClicks: n(tot.link_clicks), lpv: n(tot.lpv), convs: n(tot.convs) });

  const dayRows = await query(
    `SELECT date, SUM(spend) spend, SUM(impressions) impressions, SUM(link_clicks) link_clicks
     FROM ad_daily WHERE date >= ?${skip.sql} GROUP BY date ORDER BY date`,
    [from, ...skip.args],
  );
  const daily: Day[] = dayRows.map((r) => ({ date: String(r.date), spend: n(r.spend), impressions: n(r.impressions), linkClicks: n(r.link_clicks) }));

  const adRows = await query(
    `SELECT d.ad_id, COALESCE(a.name, MAX(d.ad_name)) name, a.status, a.platform_status, a.review_status,
            SUM(d.spend) spend, SUM(d.impressions) impressions, SUM(d.reach) reach, SUM(d.link_clicks) link_clicks, SUM(d.lpv) lpv, SUM(d.convs) convs
     FROM ad_daily d LEFT JOIN ads a ON a.ad_id = d.ad_id
     WHERE d.date >= ?${skipD.sql} GROUP BY d.ad_id ORDER BY spend DESC`,
    [from, ...skipD.args],
  );
  const ads: AdRow[] = adRows.map((r) => ({
    adId: String(r.ad_id),
    name: String(r.name),
    status: r.status as string | null,
    platformStatus: r.platform_status as string | null,
    reviewStatus: r.review_status as string | null,
    ...derive({ spend: n(r.spend), impressions: n(r.impressions), reach: n(r.reach), linkClicks: n(r.link_clicks), lpv: n(r.lpv), convs: n(r.convs) }),
  }));

  const platRows = await query(
    `SELECT platform, SUM(spend) spend, SUM(impressions) impressions, SUM(link_clicks) link_clicks
     FROM platform_daily WHERE date >= ? GROUP BY platform ORDER BY impressions DESC`,
    [from],
  );
  const platforms: PlatRow[] = platRows.map((r) => ({ platform: String(r.platform), spend: n(r.spend), impressions: n(r.impressions), linkClicks: n(r.link_clicks) }));
  const [firstPlat] = await query("SELECT MIN(date) d FROM platform_daily WHERE date >= ?", [from]);

  const alerts = await query("SELECT kind, message, at FROM alerts_log ORDER BY id DESC LIMIT 5");
  const [last] = await query("SELECT at, ok, detail FROM sync_runs ORDER BY id DESC LIMIT 1");

  return { from, since: base.since, totals, daily, ads, platforms, platformsSince: (firstPlat?.d as string | null) ?? null, alerts, last: last ?? null };
}
