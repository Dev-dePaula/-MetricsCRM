export const TZ = "Africa/Luanda";

/** Data (YYYY-MM-DD) no fuso da conta de anuncios, com deslocamento em dias. */
export function luandaDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: TZ });
}

export const int = (n: number) => Math.round(n).toLocaleString("pt-BR");
export const money = (n: number, d = 2) =>
  "US$ " + n.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%";

export const PLATFORM_NAMES: Record<string, string> = {
  audience_network: "Rede de parceiros",
  facebook: "Facebook",
  instagram: "Instagram",
  messenger: "Messenger",
  whatsapp: "WhatsApp",
};

export function reviewLabel(review: string | null, platformStatus: string | null): string {
  const p = (platformStatus || "").toUpperCase();
  if (p === "DISAPPROVED" || review === "rejected") return "Reprovado";
  if (p === "WITH_ISSUES") return "Com problemas";
  if (p === "IN_PROCESS" || p === "PENDING_REVIEW" || review === "pending") return "Em revisao";
  if (p === "PAUSED" || p === "CAMPAIGN_PAUSED" || p === "ADSET_PAUSED") return "Pausado";
  if (p === "ACTIVE" || review === "approved") return "Aprovado";
  return platformStatus || review || "-";
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
