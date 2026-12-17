import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Icon } from '../ui/icons';
import {
  gymMembers, gymOverview, removeMember, rotateCode, setMemberRole, updateBrand, type GymMember, type GymOverview,
} from './api';
import { BRAND_PRESETS, brandOk, cachedGym, ROLE_LABEL, type MyGym } from './gym';
import { GymMark } from './GymMark';
import { checkinUrl, engagement, inactiveMembers, lastSeenText, peakHours, planLabel } from './panel';
import './gym.css';
import './owner.css';

type Tab = 'overview' | 'members' | 'brand' | 'desk';
const TABS: Array<[Tab, string]> = [['overview', 'Resumo'], ['members', 'Alunos'], ['brand', 'Marca'], ['desk', 'Recepção']];
const PERIODS = [7, 30, 90] as const;
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const int = new Intl.NumberFormat('pt-BR');

export function OwnerPanel() {
  const gym = useLiveQuery(cachedGym, []);
  const [tab, setTab] = useState<Tab>('overview');
  if (gym === undefined) return null;
  if (!gym || gym.role !== 'owner') return <Navigate to="/academia" replace />;
  return (
    <Screen className="gym owner">
      <header className="owner__head">
        <Link to="/academia" className="icon-btn" aria-label="Voltar para Academia"><Icon name="chevron-left" size={20} /></Link>
        <GymMark gym={gym} size={44} />
        <div>
          <h1 className="owner__title">{gym.name}</h1>
          <span className="form-note">Painel do dono · plano {planLabel(gym.plan)}</span>
        </div>
      </header>
      <p className="form-note owner__privacy"><Icon name="shield" size={16} /> Aqui aparecem números da academia, nomes e datas. Cargas, medidas, nutrição e saúde dos alunos nunca aparecem.</p>
      <div className="seg owner__tabs" role="tablist" aria-label="Seções do painel">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'overview' && <Overview gym={gym} />}
      {tab === 'members' && <Members />}
      {tab === 'brand' && <Brand gym={gym} />}
      {tab === 'desk' && <Desk gym={gym} />}
    </Screen>
  );
}

function Overview({ gym }: { gym: MyGym }) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [data, setData] = useState<GymOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void gymOverview(days).then((r) => { if (!live) return; if (r.ok) { setData(r.data); setError(null); } else setError(r.error); });
    return () => { live = false; };
  }, [days]);
  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!data) return <p className="form-note">Carregando…</p>;
  const seats = gym.seat_limit ?? 0;
  const peak = peakHours(data.by_hour);
  const maxHour = Math.max(1, ...data.by_hour);
  const maxDay = Math.max(1, ...data.by_weekday);
  return (
    <div className="owner__stack">
      <div className="owner__periods" role="group" aria-label="Período">
        {PERIODS.map((d) => (
          <button key={d} type="button" aria-pressed={days === d} className={days === d ? 'is-on' : ''} onClick={() => setDays(d)}>{d} dias</button>
        ))}
      </div>

      <GlassCard className="glass--hero owner__poster">
        <span className="owner__poster-label">Últimos {days} dias na {gym.name}</span>
        <strong className="owner__poster-big">{engagement(data)}%</strong>
        <span className="owner__poster-text">dos membros usaram o app ({int.format(data.active)} de {int.format(data.members)})</span>
        {seats > 0 && (
          <div className="owner__seats">
            <span className="owner__seats-bar" style={{ width: `${Math.min(100, (data.students / seats) * 100)}%` }} />
            <small>{int.format(data.students)} de {int.format(seats)} alunos do plano {planLabel(gym.plan)}</small>
          </div>
        )}
      </GlassCard>

      <ul className="owner__kpis" aria-label="Números do período">
        <li><strong>{int.format(data.workouts)}</strong><span>treinos registrados</span></li>
        <li><strong>{int.format(data.checkins)}</strong><span>check-ins</span></li>
        <li><strong>{int.format(data.new_members)}</strong><span>novos membros</span></li>
        <li><strong>{int.format(data.coaches)}</strong><span>{data.coaches === 1 ? 'professor' : 'professores'}</span></li>
      </ul>

      <GlassCard className="owner__chart">
        <h2 className="owner__h2">Horários de movimento</h2>
        <p className="form-note">{peak ? `Mais cheio: ${peak}, pelos check-ins.` : 'Os horários aparecem quando os alunos começarem a fazer check-in pelo QR.'}</p>
        <div className="owner__bars owner__bars--hours" role="img" aria-label={peak ? `Check-ins por hora; pico das ${peak}` : 'Sem check-ins no período'}>
          {data.by_hour.map((n, h) => (
            <span key={h} className={`owner__bar${n === maxHour && n > 0 ? ' is-peak' : ''}`} style={{ height: `${Math.max(4, (n / maxHour) * 100)}%` }} title={`${h}h: ${n}`} />
          ))}
        </div>
        <div className="owner__axis"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
      </GlassCard>

      <GlassCard className="owner__chart">
        <h2 className="owner__h2">Dias da semana</h2>
        <div className="owner__bars owner__bars--days" role="img" aria-label={`Check-ins por dia da semana: ${data.by_weekday.map((n, i) => `${WEEKDAYS[i]} ${n}`).join(', ')}`}>
          {data.by_weekday.map((n, i) => (
            <span key={i} className="owner__day"><span className={`owner__bar${n === maxDay && n > 0 ? ' is-peak' : ''}`} style={{ height: `${Math.max(4, (n / maxDay) * 100)}%` }} /><small>{WEEKDAYS[i]}</small></span>
          ))}
        </div>
      </GlassCard>
    </div>
  );
}

function Members() {
  const [list, setList] = useState<GymMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const load = useCallback(async () => { const r = await gymMembers(); if (r.ok) { setList(r.data); setError(null); } else setError(r.error); }, []);
  useEffect(() => { void load(); }, [load]);
  if (error && !list) return <p className="form-error" role="alert">{error}</p>;
  if (!list) return <p className="form-note">Carregando…</p>;
  const missing = inactiveMembers(list);
  const shown = onlyMissing ? missing : list;
  const act = async (p: Promise<{ ok: boolean; error?: string }>) => { const r = await p; if (!r.ok) setError(r.error ?? null); setConfirm(null); await load(); };
  return (
    <div className="owner__stack">
      <div className="owner__periods" role="group" aria-label="Filtro">
        <button type="button" aria-pressed={!onlyMissing} className={!onlyMissing ? 'is-on' : ''} onClick={() => setOnlyMissing(false)}>Todos ({list.length})</button>
        <button type="button" aria-pressed={onlyMissing} className={onlyMissing ? 'is-on' : ''} onClick={() => setOnlyMissing(true)}>Sumidos há 14+ dias ({missing.length})</button>
      </div>
      {onlyMissing && missing.length > 0 && <p className="form-note">Uma mensagem da recepção pelo WhatsApp costuma trazer de volta quem sumiu.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <ul className="owner__members" aria-label="Membros">
        {shown.map((m) => (
          <li key={m.user_id} className="owner__member">
            <span className="owner__member-main">
              <strong>{m.name}</strong>
              <small>{ROLE_LABEL[m.role]} · {lastSeenText(m)}</small>
            </span>
            {m.role !== 'owner' && (
              confirm === m.user_id ? (
                <span className="owner__member-actions">
                  <button type="button" className="text-btn text-btn--danger" onClick={() => act(removeMember(m.user_id))}>Confirmar remoção</button>
                  <button type="button" className="text-btn text-btn--muted" onClick={() => setConfirm(null)}>Cancelar</button>
                </span>
              ) : (
                <span className="owner__member-actions">
                  <button type="button" className="text-btn" onClick={() => act(setMemberRole(m.user_id, m.role === 'coach' ? 'student' : 'coach'))}>
                    {m.role === 'coach' ? 'Tornar aluno' : 'Tornar professor'}
                  </button>
                  <button type="button" className="text-btn text-btn--danger" onClick={() => setConfirm(m.user_id)} aria-label={`Remover ${m.name}`}>Remover</button>
                </span>
              )
            )}
          </li>
        ))}
        {shown.length === 0 && <li className="form-note">{onlyMissing ? 'Ninguém sumido. Ótimo sinal.' : 'Ninguém ainda. Mostre o QR da aba Recepção para os alunos entrarem.'}</li>}
      </ul>
    </div>
  );
}

function Brand({ gym }: { gym: MyGym }) {
  const [name, setName] = useState(gym.name);
  const [color, setColor] = useState(gym.brand_color);
  const [logo, setLogo] = useState(gym.logo_url ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const colorOk = brandOk(color);
  const logoOk = logo.trim() === '' || /^https:\/\/\S+$/.test(logo.trim());
  const valid = name.trim().length >= 2 && colorOk && logoOk;
  return (
    <form className="owner__stack" onSubmit={async (e) => {
      e.preventDefault();
      if (!valid) return;
      const r = await updateBrand(name.trim(), color, logo.trim() || null);
      setMsg(r.ok ? { ok: true, text: 'Marca salva. Os alunos veem na próxima vez que abrirem o app.' } : { ok: false, text: r.error });
    }}>
      <GlassCard className="owner__brand-preview" style={{ ['--lime' as string]: colorOk ? color : undefined }}>
        <GymMark gym={{ name: name || gym.name, logo_url: logoOk && logo.trim() ? logo.trim() : null }} />
        <span><strong>{name || gym.name}</strong><small>Assim o app aparece para os alunos</small></span>
      </GlassCard>
      <Field id="brand-name" label="Nome da academia" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
      <fieldset className="owner__colors">
        <legend>Cor da marca</legend>
        <div className="owner__swatches">
          {BRAND_PRESETS.map((c) => (
            <button key={c} type="button" className={`owner__swatch${c === color ? ' is-on' : ''}`} style={{ background: c }}
              aria-label={`Usar a cor ${c}`} aria-pressed={c === color} onClick={() => setColor(c)} />
          ))}
        </div>
        <Field id="brand-color" label="Ou digite a cor (ex.: #ff9c55)" value={color} onChange={(e) => setColor(e.target.value.trim())} />
        {!colorOk && <p className="form-error">Escolha uma cor mais clara: sobre o fundo escuro ela precisa ficar legível.</p>}
      </fieldset>
      <Field id="brand-logo" label="Endereço do logo (https://, opcional)" value={logo} inputMode="url" onChange={(e) => setLogo(e.target.value)} />
      {!logoOk && <p className="form-error">Use um endereço que comece com https://</p>}
      <p className="form-note">Dica: um logo quadrado, com fundo transparente, fica melhor. Sem logo, o app usa a inicial do nome na cor da marca.</p>
      {msg && <p className={msg.ok ? 'form-success' : 'form-error'} role="status">{msg.text}</p>}
      <Button type="submit" disabled={!valid}>Salvar marca</Button>
    </form>
  );
}

function Desk({ gym }: { gym: MyGym }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const code = gym.join_code ?? '';
  const url = checkinUrl(code, window.location.href);
  useEffect(() => {
    let live = true;
    if (!code) return;
    void import('qrcode').then((q) => q.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#090a0c', light: '#ffffff' } }))
      .then((s) => { if (live) setSvg(s); }).catch(() => setSvg(null));
    return () => { live = false; };
  }, [code, url]);
  return (
    <div className="owner__stack">
      <GlassCard className="owner__desk">
        <h2 className="owner__h2">QR da recepção</h2>
        <p className="form-note">Imprima e deixe no balcão. Quem já é aluno faz check-in ao ler; quem ainda não tem conta cai no cadastro com o código preenchido.</p>
        <div className="owner__qr" aria-label={`QR code que abre ${url}`} role="img">
          {svg ? <span dangerouslySetInnerHTML={{ __html: svg }} /> : <span className="form-note">Gerando…</span>}
        </div>
        <p className="owner__code">Código: <strong>{code}</strong></p>
        <div className="owner__desk-actions">
          <Button variant="ghost" onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); } }}>
            {copied ? 'Link copiado' : 'Copiar link de convite'}
          </Button>
          <Button variant="ghost" onClick={() => window.print()}>Imprimir QR</Button>
        </div>
      </GlassCard>
      {/* Folha A4 para o balcão: só aparece na impressão (owner.css, @media print). */}
      <section className="owner__print" aria-hidden="true">
        <p className="owner__print-gym">{gym.name}</p>
        <h2 className="owner__print-title">Check-in pelo celular</h2>
        {svg && <div className="owner__print-qr" dangerouslySetInnerHTML={{ __html: svg }} />}
        <ol className="owner__print-steps">
          <li>Abra a câmera do celular.</li>
          <li>Aponte para o código acima.</li>
          <li>Toque no link. Sem conta ainda? O cadastro já vem com a academia.</li>
        </ol>
        <p className="owner__print-code">Código da academia: <strong>{code}</strong></p>
      </section>
      {confirm ? (
        <div className="gym-leave">
          <p className="form-note">O código atual deixa de valer: QR impresso e links antigos param de funcionar. Quem já é aluno continua.</p>
          <Button variant="ghost" onClick={async () => { const r = await rotateCode(); setConfirm(false); setError(r.ok ? null : r.error); }}>Trocar o código agora</Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>Cancelar</Button>
        </div>
      ) : (
        <button type="button" className="text-btn text-btn--muted gym-leave__open" onClick={() => setConfirm(true)}>Trocar o código (se ele vazou)</button>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
}
