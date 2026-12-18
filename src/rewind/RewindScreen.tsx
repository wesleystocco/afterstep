import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { DAY_LONG } from '../train/days';
import { Icon } from '../ui/icons';
import { loadRewind, type Focus, type Rewind } from './rewind';
import { comparison, gridStats, recapHighlights, rewindImage, type ImageFormat } from './shareImage';
import { formatKg, plural } from '../lib/format';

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

/** "70 kg" sem deixar o kg sozinho na linha de baixo. */
const kgTight = (n: number) => formatKg(n).replace(' ', '\u00a0');

function slidesFor(d: Data): Slide[] {
  const isYear = d.period === 'year';
  const name = periodName(d);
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
          <p className="rewind__pill">{comparison(d)}</p>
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
        <p className="rewind__sub">{plural(d.favorite.sets, 'série', 'séries')}. Nenhum outro apareceu tanto.</p>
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
          {d.topMuscle && <p className="rewind__sub">Mais trabalhado: {d.topMuscle.name}, {plural(d.topMuscle.sets, 'série', 'séries')}.</p>}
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

/** O telefone consegue mandar a imagem direto para outro app (stories)? */
const canShareFiles = () => {
  try {
    return !!navigator.share && !!navigator.canShare?.({ files: [new File([''], 'x.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
};

/**
 * Último slide: junta tudo o que importou no período, no mesmo desenho da imagem.
 * Sai só como imagem (story ou PNG quadrado), nunca como texto.
 */
function Summary({ d, name }: { d: Data; name: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState<ImageFormat | 'share' | null>(null);
  const highlights = recapHighlights(d);
  const u = unit(d);

  async function save(format: ImageFormat) {
    setBusy(format);
    const file = await rewindImage(d, name, format).catch(() => null);
    setBusy(null);
    if (!file) { setStatus('Este navegador não gera a imagem. Tente pelo Chrome ou Safari.'); return; }
    const href = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = href;
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    setStatus(format === 'story' ? 'Story salvo (1080 × 1920).' : 'PNG salvo (1080 × 1080).');
  }

  async function post() {
    setBusy('share');
    try {
      const file = await rewindImage(d, name, 'story');
      if (file) await navigator.share({ files: [file] });
    } catch {
      // A pessoa fechou a janela de compartilhar: nada a avisar.
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rewind__recap" aria-label={`Resumo de ${name}`}>
      <span className="rewind__kicker">Resumo do {u}</span>
      <h2 className="rewind__title">Seu {name}</h2>
      <ul className="rewind__grid" aria-label={`Números do ${u}`}>
        <li className="rewind__grid-main"><strong>{int.format(d.workouts)}</strong><span>{d.workouts === 1 ? 'treino' : 'treinos'}<small>{comparison(d)}</small></span></li>
        {gridStats(d).map((s) => <li key={s.label}><strong>{s.value}</strong><span>{s.label}</span></li>)}
      </ul>
      {highlights.length > 0 && (
        <ul className="rewind__highlights" aria-label={`Destaques do ${u}`}>
          {highlights.map((h) => <li key={h.label}><span>{h.label}</span><strong>{h.value}</strong></li>)}
        </ul>
      )}
      <div className="rewind__actions">
        <button type="button" className="rewind__share" onClick={() => void save('story')} disabled={busy !== null}>
          <Icon name="arrow-right" size={18} />{busy === 'story' ? 'Gerando…' : 'Baixar story'}
        </button>
        <button type="button" className="rewind__more" onClick={() => void save('post')} disabled={busy !== null}>{busy === 'post' ? 'Gerando…' : 'Baixar PNG'}</button>
        {canShareFiles() && <button type="button" className="rewind__more" onClick={() => void post()} disabled={busy !== null}>Postar nos stories</button>}
        <Link to="/evolucao" className="rewind__more">Ver Evolução</Link>
      </div>
      {status && <p className="rewind__sub" role="status">{status}</p>}
    </section>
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
