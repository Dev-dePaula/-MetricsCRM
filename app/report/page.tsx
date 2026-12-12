import { AdsTable, DailyChart, Kpis, PlatformTable, WhatsAppTable } from "../components";
import { getStats } from "@/lib/stats";
import { luandaDate } from "@/lib/format";

export const dynamic = "force-dynamic";

// Relatorio para o cliente. Para gerar PDF: abra esta pagina e use Imprimir > Salvar como PDF.
export default async function Report({ searchParams }: { searchParams: { days?: string } }) {
  const days = [1, 7, 14, 30].includes(Number(searchParams.days)) ? Number(searchParams.days) : 7;
  const s = await getStats(days);
  const best = [...s.ads].filter((a) => a.linkClicks >= 5).sort((a, b) => a.cpc - b.cpc)[0];

  return (
    <main>
      <header className="top">
        <div>
          <h1>Relatorio de anuncios - MarkSuite</h1>
          <div className="muted">Periodo: {s.from} a {luandaDate(0)} (Africa/Luanda)</div>
        </div>
        <div className="row noprint">
          <a className="btn ghost" href={`/?days=${days}`}>Voltar</a>
          <span className="muted">Use Ctrl/Cmd+P e salve como PDF.</span>
        </div>
      </header>
      <Kpis t={s.totals} />
      {best && (
        <p>
          Anuncio mais eficiente no periodo: <strong>{best.name}</strong>, com custo por clique de US$ {best.cpc.toFixed(3)}.
        </p>
      )}
      <h2>Por dia</h2>
      <div className="card"><DailyChart days={s.daily} /></div>
      <h2>Conversas no WhatsApp</h2>
      <WhatsAppTable days={s.waDaily} ads={s.waAdNames} />
      <h2>Anuncios</h2>
      <AdsTable ads={s.ads} />
      <h2>Plataformas</h2>
      <PlatformTable rows={s.platforms} since={s.platformsSince} />
    </main>
  );
}
