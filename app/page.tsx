import Link from "next/link";
import { AdsTable, DailyChart, Kpis, PlatformTable, WhatsAppTable } from "./components";
import { getStats } from "@/lib/stats";

export const dynamic = "force-dynamic";

const RANGES = [1, 7, 14, 30];

export default async function Dashboard({ searchParams }: { searchParams: { days?: string } }) {
  const requested = Number(searchParams.days);
  const days = RANGES.includes(requested) ? requested : 7;
  const s = await getStats(days);

  return (
    <main>
      <header className="top">
        <div>
          <h1>MarkSuite Ads</h1>
          <div className="muted">
            {s.last
              ? `Ultima atualizacao: ${s.last.at} UTC ${s.last.ok ? "(ok)" : "(FALHOU: " + s.last.detail + ")"}`
              : "Ainda sem dados: clique em Atualizar agora."}
          </div>
        </div>
        <div className="row noprint">
          {RANGES.map((r) => (
            <Link key={r} href={`/?days=${r}`} className={`btn ghost ${r === days ? "on" : ""}`}>
              {r === 1 ? "Hoje" : `${r} dias`}
            </Link>
          ))}
          <form action="/api/sync" method="post"><button type="submit">Atualizar agora</button></form>
          <form action="/api/baseline" method="post">
            <input type="hidden" name="action" value="reset" />
            <button className="ghost" type="submit">Zerar (so anuncios novos)</button>
          </form>
          <Link href={`/report?days=${days}`} className="btn">Relatorio / PDF</Link>
          <form action="/api/logout" method="post"><button className="ghost" type="submit">Sair</button></form>
        </div>
      </header>

      {s.since && (
        <section className="noprint">
          <div className="card row">
            <span>Contando so os anuncios novos, a partir de {s.since}. O historico antigo continua guardado.</span>
            <form action="/api/baseline" method="post">
              <input type="hidden" name="action" value="clear" />
              <button className="ghost" type="submit">Ver tudo de novo</button>
            </form>
          </div>
        </section>
      )}

      {s.alerts.length > 0 && (
        <section>
          <h2>Alertas recentes</h2>
          {s.alerts.map((a) => (
            <div className="alert" key={String(a.at) + String(a.message)}>{String(a.message)} <span className="muted">({String(a.at)} UTC)</span></div>
          ))}
        </section>
      )}

      <h2>Resumo</h2>
      <Kpis t={s.totals} />
      <h2>Por dia (barras: cliques no link, linha: gasto)</h2>
      <div className="card"><DailyChart days={s.daily} /></div>
      <h2>Conversas no WhatsApp por dia e por anuncio</h2>
      <WhatsAppTable days={s.waDaily} ads={s.waAdNames} />
      <h2>Comparar anuncios</h2>
      <AdsTable ads={s.ads} />
      <h2>Facebook, Instagram e rede de parceiros</h2>
      <PlatformTable rows={s.platforms} since={s.platformsSince} />
      <p className="muted">Fonte: Meta Ads via Zernio. Leads e vendas exigem Pixel/CAPI no site e nao aparecem aqui.</p>
    </main>
  );
}
