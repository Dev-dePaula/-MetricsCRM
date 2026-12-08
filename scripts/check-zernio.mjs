// Confere se a chave e os parametros do Zernio funcionam ANTES de ligar o sistema.
// Uso: npm run check:zernio
const base = (process.env.ZERNIO_BASE_URL || "https://zernio.com/api/v1").replace(/\/$/, "");
const key = process.env.ZERNIO_API_KEY;
if (!key) { console.error("Defina ZERNIO_API_KEY em .env.local"); process.exit(1); }

const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Luanda" });
async function get(label, path, params) {
  const url = new URL(base + path);
  for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, String(v));
  const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
  const text = await res.text();
  console.log(`\n== ${label}: HTTP ${res.status}`);
  console.log(text.slice(0, 700));
  return res.ok;
}

const ok = [
  await get("lista de anuncios", "/ads", { limit: 5 }),
  await get("insights por anuncio/dia", "/ads/insights", {
    accountId: process.env.ZERNIO_ACCOUNT_ID, objectId: process.env.CAMPAIGN_ID, level: "ad",
    fields: "ad_id,ad_name,spend,impressions,inline_link_clicks", fromDate: today, toDate: today, time_increment: 1,
  }),
  await get("quebra por plataforma", `/ads/campaigns/${process.env.CAMPAIGN_ID}/analytics`, {
    platform: "facebook", breakdowns: "publisher_platform", fromDate: today, toDate: today,
  }),
];
console.log(ok.every(Boolean) ? "\nTUDO OK" : "\nHa chamadas com erro: veja acima e ajuste lib/zernio.ts (nomes de parametros).");
process.exit(ok.every(Boolean) ? 0 : 1);
