import { int, money, pct, PLATFORM_NAMES, reviewLabel } from "@/lib/format";
import type { AdRow, Day, PlatRow, Totals, WaDay } from "@/lib/stats";

export function Kpis({ t }: { t: Totals }) {
  const items: [string, string][] = [
    ["Gasto", money(t.spend)],
    ["Impressoes", int(t.impressions)],
    ["Alcance (soma diaria)", int(t.reach)],
    ["Cliques no link", int(t.linkClicks)],
    ["CTR (link)", pct(t.ctr)],
    ["CPC", money(t.cpc, 3)],
    ["CPM", money(t.cpm)],
    ["Visitas a pagina", int(t.lpv)],
    ["Conversas no WhatsApp", int(t.convs)],
    ["Custo por conversa", t.convs ? money(t.cpConv) : "-"],
  ];
  return (
    <div className="kpis">
      {items.map(([l, v]) => (
        <div className="card kpi" key={l}>
          <div className="l">{l}</div>
          <div className="v">{v}</div>
        </div>
      ))}
    </div>
  );
}

/** Grafico diario em SVG: barras = cliques no link, linha = gasto. */
export function DailyChart({ days }: { days: Day[] }) {
  if (days.length === 0) return <p className="muted">Sem dados ainda neste periodo.</p>;
  const W = 720, H = 220, L = 40, R = 40, T = 12, B = 28;
  const iw = W - L - R, ih = H - T - B;
  const maxC = Math.max(1, ...days.map((d) => d.linkClicks));
  const maxS = Math.max(0.01, ...days.map((d) => d.spend));
  const step = iw / days.length;
  const bw = Math.min(40, step * 0.6);
  const pts = days.map((d, i) => `${L + step * i + step / 2},${T + ih - (d.spend / maxS) * ih}`).join(" ");
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cliques no link e gasto por dia">
      <line x1={L} x2={W - R} y1={T + ih} y2={T + ih} stroke="var(--line)" />
      {days.map((d, i) => {
        const h = (d.linkClicks / maxC) * ih;
        const x = L + step * i + step / 2;
        return (
          <g key={d.date}>
            <rect x={x - bw / 2} y={T + ih - h} width={bw} height={h} rx={3} fill="var(--brand)" opacity={0.85}>
              <title>{`${d.date}: ${int(d.linkClicks)} cliques, ${money(d.spend)}`}</title>
            </rect>
            <text x={x} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{d.date.slice(5)}</text>
          </g>
        );
      })}
      <polyline points={pts} fill="none" stroke="var(--ok)" strokeWidth={2} />
      <text x={L - 6} y={T + 8} textAnchor="end" fontSize="11" fill="var(--muted)">{int(maxC)}</text>
      <text x={W - R + 6} y={T + 8} fontSize="11" fill="var(--muted)">{money(maxS)}</text>
      <text x={L} y={H - 0} fontSize="10" fill="var(--muted)" />
    </svg>
  );
}

export function AdsTable({ ads }: { ads: AdRow[] }) {
  return (
    <div className="card wrap">
      <table>
        <thead>
          <tr><th>Anuncio</th><th>Status</th><th>Gasto</th><th>Impressoes</th><th>Cliques link</th><th>CTR</th><th>CPC</th><th>Visitas</th><th>Conversas</th></tr>
        </thead>
        <tbody>
          {ads.map((a) => {
            const label = reviewLabel(a.reviewStatus, a.platformStatus);
            const cls = label === "Aprovado" ? "ok" : label === "Reprovado" || label === "Com problemas" ? "bad" : "warn";
            return (
              <tr key={a.adId}>
                <td>{a.name}</td>
                <td><span className={`tag ${cls}`}>{label}</span></td>
                <td>{money(a.spend)}</td><td>{int(a.impressions)}</td><td>{int(a.linkClicks)}</td>
                <td>{pct(a.ctr)}</td><td>{money(a.cpc, 3)}</td><td>{int(a.lpv)}</td><td>{int(a.convs)}</td>
              </tr>
            );
          })}
          {ads.length === 0 && <tr><td colSpan={9} className="muted">Sem dados ainda.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export function PlatformTable({ rows, since }: { rows: PlatRow[]; since: string | null }) {
  return (
    <div className="card wrap">
      <table>
        <thead><tr><th>Onde apareceu</th><th>Gasto</th><th>Impressoes</th><th>Cliques link</th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.platform}>
              <td>{PLATFORM_NAMES[p.platform] ?? p.platform}</td>
              <td>{money(p.spend)}</td><td>{int(p.impressions)}</td><td>{int(p.linkClicks)}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={4} className="muted">Sem dados ainda.</td></tr>}
        </tbody>
      </table>
      {since && <p className="muted">Historico por plataforma guardado desde {since} (o sistema comeca a registrar quando e ligado).</p>}
    </div>
  );
}

/** Conversas no WhatsApp por dia (linhas) e por anuncio (colunas), com custo por conversa. */
export function WhatsAppTable({ days, ads }: { days: WaDay[]; ads: string[] }) {
  const total = days.reduce((a, d) => ({ convs: a.convs + d.convs, spend: a.spend + d.spend }), { convs: 0, spend: 0 });
  return (
    <div className="card wrap">
      <table>
        <thead>
          <tr>
            <th>Dia</th>
            {ads.map((a) => <th key={a}>{a.replace("MarkSuite - ", "")}</th>)}
            <th>Total</th><th>Gasto</th><th>Custo por conversa</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{d.date}</td>
              {ads.map((a) => <td key={a}>{int(d.perAd[a] ?? 0)}</td>)}
              <td><strong>{int(d.convs)}</strong></td>
              <td>{money(d.spend)}</td>
              <td>{d.convs ? money(d.spend / d.convs) : "-"}</td>
            </tr>
          ))}
          {days.length > 0 && (
            <tr>
              <td><strong>Periodo</strong></td>
              {ads.map((a) => <td key={a}>{int(days.reduce((s, d) => s + (d.perAd[a] ?? 0), 0))}</td>)}
              <td><strong>{int(total.convs)}</strong></td>
              <td>{money(total.spend)}</td>
              <td>{total.convs ? money(total.spend / total.convs) : "-"}</td>
            </tr>
          )}
          {days.length === 0 && <tr><td colSpan={ads.length + 4} className="muted">Sem dados ainda.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
