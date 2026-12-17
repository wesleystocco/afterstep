import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DAY_LONG } from '../train/days';
import { Icon } from '../ui/icons';
import { loadRewind, type Focus, type Rewind } from './rewind';
import { rewindImage } from './shareImage';
import { formatKg } from '../lib/format';

type Data = Rewind & { closed: boolean };

const int = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const monthName = (year: number, month: number) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(new Date(year, month, 1));
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Um carro popular pesa perto de 1 tonelada. */
const CAR_KG = 1000;

const FOCUS_TITLE: Record<Focus | 'balanced', string> = {
  upper: 'Mês de membros superiores', lower: 'Mês de pernas', core: 'Mês de abdômen', balanced: 'Mês equilibrado',
};
const focusTitle = (f: Focus | 'balanced', year: boolean) => (year ? FOCUS_TITLE[f].replace('Mês', 'Ano') : FOCUS_TITLE[f]);
/** Nome do período: "dezembro" no mês, "2026" no ano. */
const periodName = (d: Rewind) => (d.period === 'year' ? String(d.year) : monthName(d.year, d.month));
const unit = (d: Rewind) => (d.period === 'year' ? 'ano' : 'mês');
const FOCUS_LABEL: Record<Focus, string> = { upper: 'Superiores', lower: 'inferiores', core: 'abdômen' };

interface Slide { key: string; tone: string; body: ReactNode }

function compare(d: Data, prevName: string): string {
  const diff = d.workouts - d.previousWorkouts;
  if (d.previousWorkouts === 0) return 'O começo de tudo.';
  if (diff > 0) return `${diff} a mais que ${prevName}`;
  if (diff < 0) return `${-diff} a menos que ${prevName}`;
  return `O mesmo que ${prevName}`;
}

/** "70 kg" sem deixar o kg sozinho na linha de baixo. */
const kgTight = (n: number) => formatKg(n).replace(' ', '\u00a0');

function slidesFor(d: Data): Slide[] {
  const isYear = d.period === 'year';
  const name = periodName(d);
  const prevName = isYear ? String(d.year - 1) : monthName(d.year, d.month - 1);
  const total = d.split.upper + d.split.lower + d.split.core || 1;
  const pct = (n: number) => Math.round((n / total) * 100);
  const cars = Math.floor(d.volumeKg / CAR_KG);
  const out: Slide[] = [
    {
      key: 'intro', tone: 'lime',
      body: (
        <>
          <span className="rewind__kicker">Rewind</span>
          <h1 className="rewind__title">{cap(name)} {d.closed ? 'fechou' : 'até agora'}</h1>
          <p className="rewind__sub">Seus treinos do {unit(d)}, um número de cada vez. Toque para seguir.</p>
        </>
      ),
    },
    {
      key: 'workouts', tone: 'cyan',
      body: (
        <>
          <span className="rewind__kicker">Você apareceu</span>
          <h2 className="rewind__big"><span>{d.workouts}</span> {d.workouts === 1 ? 'treino' : 'treinos'}</h2>
          <p className="rewind__sub">{int.format(d.minutes)} minutos de treino</p>
          <p className="rewind__pill">{compare(d, prevName)}</p>
        </>
      ),
    },
    {
      key: 'reps', tone: 'orange',
      body: (
        <>
          <span className="rewind__kicker">Uma por uma</span>
          <h2 className="rewind__big"><span>{int.format(d.reps)}</span> repetições</h2>
          <p className="rewind__sub">
            {cars >= 1
              ? `${int.format(d.volumeKg)} kg levantados, o peso de ${cars} ${cars === 1 ? 'carro popular' : 'carros populares'}.`
              : `${int.format(d.volumeKg)} kg levantados.`}
          </p>
        </>
      ),
    },
  ];
  if (d.favorite) out.push({
    key: 'favorite', tone: 'violet',
    body: (
      <>
        <span className="rewind__kicker">Seu exercício do {unit(d)}</span>
        <h2 className="rewind__title">{d.favorite.name}</h2>
        <p className="rewind__sub">{d.favorite.sets} séries. Nenhum outro apareceu tanto.</p>
      </>
    ),
  });
  if (d.records > 0) out.push({
    key: 'records', tone: 'orange',
    body: (
      <>
        <span className="rewind__kicker">Mais pesado que antes</span>
        <h2 className="rewind__big"><span>{d.records}</span> {d.records === 1 ? 'recorde' : 'recordes'}</h2>
        <p className="rewind__sub">Vezes em que um exercício passou da sua melhor carga.</p>
        {d.biggestJump && (
          <p className="rewind__pill">Maior salto: {d.biggestJump.name}, de {kgTight(d.biggestJump.from)} para {kgTight(d.biggestJump.to)}.</p>
        )}
      </>
    ),
  });
  if (d.focus) {
    const label = `${FOCUS_LABEL.upper} ${pct(d.split.upper)}%, ${FOCUS_LABEL.lower} ${pct(d.split.lower)}%, ${FOCUS_LABEL.core} ${pct(d.split.core)}%`;
    out.push({
      key: 'focus', tone: 'lime',
      body: (
        <>
          <span className="rewind__kicker">Onde o treino foi</span>
          <h2 className="rewind__title">{focusTitle(d.focus, isYear)}</h2>
          <div className="rewind__split" role="img" aria-label={label}>
            {(['upper', 'lower', 'core'] as const).map((k) => (
              <span key={k} className={`rewind__seg rewind__seg--${k}`} style={{ flexGrow: Math.max(d.split[k], 0.0001) }}>
                {pct(d.split[k]) >= 12 && `${pct(d.split[k])}%`}
              </span>
            ))}
          </div>
          <ul className="rewind__legend" aria-hidden="true">
            <li><i className="rewind__seg--upper" />Superiores</li><li><i className="rewind__seg--lower" />Inferiores</li><li><i className="rewind__seg--core" />Abdômen</li>
          </ul>
          {d.topMuscle && <p className="rewind__sub">Mais trabalhado: {d.topMuscle.name}, {d.topMuscle.sets} séries.</p>}
        </>
      ),
    });
  }
  if (d.bestMonth) out.push({
    key: 'month', tone: 'violet',
    body: (
      <>
        <span className="rewind__kicker">Seu mês mais forte</span>
        <h2 className="rewind__title">{cap(monthName(d.year, d.bestMonth.month))}</h2>
        <p className="rewind__sub">{d.bestMonth.workouts} {d.bestMonth.workouts === 1 ? 'treino' : 'treinos'} no seu mês mais forte.</p>
      </>
    ),
  });
  if (d.bestDay !== null) out.push({
    key: 'day', tone: 'cyan',
    body: (
      <>
        <span className="rewind__kicker">Seu ritmo</span>
        <h2 className="rewind__title">Seu dia é {DAY_LONG[d.bestDay].toLowerCase()}</h2>
        <p className="rewind__sub">Foi o dia em que você mais treinou neste {unit(d)}.</p>
      </>
    ),
  });
  out.push({ key: 'summary', tone: 'orange', body: <Summary d={d} name={name} /> });
  return out;
}

function Summary({ d, name }: { d: Data; name: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const text = [
    `Meu ${name} no AFTERSTEP:`,
    `${d.workouts} treinos, ${int.format(d.minutes)} minutos`,
    `${int.format(d.reps)} repetições, ${int.format(d.volumeKg)} kg`,
    d.favorite ? `Exercício do ${unit(d)}: ${d.favorite.name}` : '',
    d.records > 0 ? `${d.records} ${d.records === 1 ? 'recorde' : 'recordes'} de carga` : '',
  ].filter(Boolean).join('\n');

  async function share() {
    try {
      // Com suporte a arquivos (celular), vai a imagem do mês junto com o texto.
      const file = await rewindImage(d, name).catch(() => null);
      if (file && navigator.share && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      setStatus('Copiado. Cole onde quiser.');
    } catch {
      setStatus(null);
    }
  }

  async function save() {
    const file = await rewindImage(d, name).catch(() => null);
    if (!file) { setStatus('Este navegador não gera a imagem. Use Compartilhar.'); return; }
    const href = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = href;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    setStatus('Imagem salva.');
  }

  return (
    <>
      <span className="rewind__kicker">Resumo</span>
      <h2 className="rewind__title">Seu {name}</h2>
      <ul className="rewind__grid">
        <li><strong>{d.workouts}</strong><span>treinos</span></li>
        <li><strong>{int.format(d.minutes)}</strong><span>minutos</span></li>
        <li><strong>{int.format(d.reps)}</strong><span>repetições</span></li>
        <li><strong>{int.format(d.volumeKg)}</strong><span>kg</span></li>
      </ul>
      {d.favorite && <p className="rewind__sub">Exercício do {unit(d)}: <strong>{d.favorite.name}</strong></p>}
      <div className="rewind__actions">
        <button type="button" className="rewind__share" onClick={share}><Icon name="arrow-right" size={18} />Compartilhar</button>
        <button type="button" className="rewind__more" onClick={save}>Baixar imagem</button>
        <Link to="/evolucao" className="rewind__more">Ver Evolução</Link>
      </div>
      {status && <p className="rewind__sub" role="status">{status}</p>}
    </>
  );
}

/** Rewind do mês em telas, no estilo de stories: toque à direita avança, à esquerda volta. */
export function RewindScreen({ load = loadRewind }: { load?: () => Promise<Data> }) {
  const [data, setData] = useState<Data | null>(null);
  const [i, setI] = useState(0);
  useEffect(() => { void load().then(setData); }, [load]);

  const slides = data ? slidesFor(data) : [];
  const go = (to: number) => setI(Math.min(slides.length - 1, Math.max(0, to)));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setI((v) => Math.min(slides.length - 1, v + 1));
      if (e.key === 'ArrowLeft') setI((v) => Math.max(0, v - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length]);

  if (!data) return <main className="rewind"><p className="rewind__sub">Carregando…</p></main>;

  if (data.workouts === 0) {
    return (
      <main className="rewind rewind--lime">
        <Link to="/" className="rewind__close" aria-label="Fechar"><Icon name="close" size={22} /></Link>
        <section className="rewind__slide">
          <span className="rewind__kicker">Rewind</span>
          <h1 className="rewind__title">Seu Rewind começa no primeiro treino</h1>
          <p className="rewind__sub">Cada treino finalizado neste {unit(data)} entra na conta: repetições, quilos, exercício favorito.</p>
          <Link to="/treino" className="rewind__share">Ir para Treino</Link>
        </section>
      </main>
    );
  }

  const slide = slides[i];
  return (
    <main className={`rewind rewind--${slide.tone}`}>
      <div className="rewind__bars">
        {slides.map((s, k) => (
          <span key={s.key} className={`rewind__bar${k < i ? ' is-done' : ''}${k === i ? ' is-now' : ''}`} />
        ))}
        <span className="sr-only" role="progressbar" aria-label={`Parte ${i + 1} de ${slides.length}`}
          aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={i + 1} />
      </div>
      <Link to="/" className="rewind__close" aria-label="Fechar"><Icon name="close" size={22} /></Link>
      <section className="rewind__slide" key={slide.key} aria-live="polite">{slide.body}</section>
      <button type="button" className="rewind__tap rewind__tap--back" aria-label="Anterior" onClick={() => go(i - 1)} disabled={i === 0} />
      <button type="button" className="rewind__tap rewind__tap--next" aria-label="Próximo" onClick={() => go(i + 1)} disabled={i === slides.length - 1} />
    </main>
  );
}
