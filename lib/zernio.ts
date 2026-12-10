// Cliente da API v1 do Zernio (somente leitura). A chave nunca vai para o navegador.
const BASE = (process.env.ZERNIO_BASE_URL || "https://zernio.com/api/v1").replace(/\/$/, "");

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Variavel de ambiente ${name} nao configurada.`);
  return v;
}

export async function zget(path: string, params: Record<string, string | number | undefined> = {}): Promise<unknown> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${need("ZERNIO_API_KEY")}`, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Zernio ${res.status} em ${path}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

type Obj = Record<string, unknown>;
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export type AdInfo = {
  adId: string;
  campaignId: string;
  name: string;
  status: string;
  platformStatus: string;
  reviewStatus: string;
  headline: string;
};

/**
 * Lista todos os anuncios da conta Zernio com status e revisao (GET /v1/ads).
 * Descobre as campanhas sozinha: campanhas novas passam a ser acompanhadas sem mexer em variaveis.
 */
export async function listAds(): Promise<AdInfo[]> {
  const account = need("ZERNIO_ACCOUNT_ID");
  const out: AdInfo[] = [];
  for (let page = 1; page <= 10; page++) {
    const body = (await zget("/ads", { limit: 100, page })) as Obj;
    const ads = (body.ads as Obj[]) ?? [];
    for (const a of ads) {
      if (String(a.accountId) !== account || !a.platformCampaignId) continue;
      out.push({
        adId: String(a.platformAdId),
        campaignId: String(a.platformCampaignId),
        name: String(a.name ?? ""),
        status: String(a.status ?? ""),
        platformStatus: String(a.platformStatus ?? ""),
        reviewStatus: String(a.reviewStatus ?? ""),
        headline: String((a.creative as Obj | undefined)?.headline ?? ""),
      });
    }
    const pages = num((body.pagination as Obj | undefined)?.pages);
    if (page >= pages) break;
  }
  return out;
}

export type AdDay = {
  date: string;
  adId: string;
  adName: string;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  linkClicks: number;
  lpv: number;
  convs: number;
};

function actionValue(actions: unknown, type: string): number {
  if (!Array.isArray(actions)) return 0;
  const a = (actions as Obj[]).find((x) => x.action_type === type);
  return a ? num(a.value) : 0;
}

/**
 * Insights ao vivo do Meta por anuncio e por dia (GET /v1/ads/insights).
 * Devolve as linhas do Meta sem alteracao; aceita {data:[...]} ou lista direta.
 * ATENCAO: confirme os nomes dos parametros com `npm run check:zernio`.
 */
export async function adInsightsDaily(campaignId: string, from: string, to: string): Promise<AdDay[]> {
  const body = (await zget("/ads/insights", {
    accountId: need("ZERNIO_ACCOUNT_ID"),
    objectId: campaignId,
    level: "ad",
    fields: "ad_id,ad_name,spend,impressions,reach,clicks,inline_link_clicks,actions",
    fromDate: from,
    toDate: to,
    timeIncrement: 1,
    limit: 500,
  })) as Obj | Obj[];
  const rows = (Array.isArray(body) ? body : ((body.data ?? body.rows ?? body.insights ?? []) as Obj[])) as Obj[];
  return rows.map((r) => ({
    date: String(r.date_start),
    adId: String(r.ad_id),
    adName: String(r.ad_name ?? r.ad_id),
    spend: num(r.spend),
    impressions: num(r.impressions),
    reach: num(r.reach),
    clicks: num(r.clicks),
    linkClicks: num(r.inline_link_clicks),
    lpv: actionValue(r.actions, "landing_page_view"),
    // Campanhas de WhatsApp: conversa iniciada e o resultado principal.
    convs: actionValue(r.actions, "onsite_conversion.messaging_conversation_started_7d"),
  }));
}

export type PlatformRow = { platform: string; spend: number; impressions: number; clicks: number; linkClicks: number };

/** Quebra por plataforma (Facebook, Instagram, rede de parceiros...) ao vivo. */
export async function platformBreakdown(id: string, from: string, to: string): Promise<PlatformRow[]> {
  const body = (await zget(`/ads/campaigns/${id}/analytics`, {
    platform: "facebook",
    breakdowns: "publisher_platform",
    fromDate: from,
    toDate: to,
  })) as Obj;
  const rows = ((body.analytics as Obj | undefined)?.breakdowns as Obj | undefined)?.publisher_platform as Obj[] | undefined;
  return (rows ?? []).map((r) => ({
    platform: String(r.publisher_platform),
    spend: num(r.spend),
    impressions: num(r.impressions),
    clicks: num(r.clicks),
    linkClicks: num(r.inlineLinkClicks),
  }));
}
