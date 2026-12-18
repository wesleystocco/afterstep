import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router-dom';
import { getActiveSession, startSession } from '../session/session';
import { Button } from '../ui/Button';
import { Icon } from '../ui/icons';
import { db } from '../db/local';
import type { Routine } from '../db/types';
import { EmptyState } from '../ui/EmptyState';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { GearArt } from '../ui/GearArt';
import { dominantGear, type Gear } from '../ui/gear';
import { DAY_LONG, DAY_SHORT, shortRoutineName, WEEK_ORDER } from './days';
import { estimateMinutes, listRoutines, totalSets } from './routines';
import { PlanCta } from '../coach/PlanCta';
import { CardioToday } from '../coach/CardioToday';
import { photoKey, photoUrl } from '../home/photos';
import { getProfile } from '../profile/profile';
import './train.css';

interface Summary { routine: Routine; exercises: number; sets: number; minutes: number; gear: Gear; photo: string }

async function load(): Promise<Summary[]> {
  const out: Summary[] = [];
  const place = (await getProfile())?.train_place;
  for (const routine of await listRoutines()) {
    const items = await db.routine_exercises.where('routine_id').equals(routine.id).filter((r) => r.deleted_at === null).toArray();
    const inputs = items.map((i) => ({ sets: i.sets, restSeconds: i.rest_seconds }));
    // O desenho da ficha é o equipamento com mais séries nela.
    const ex = await db.exercises.bulkGet(items.map((i) => i.exercise_id));
    const perSet = items.flatMap((i, k) => Array<string | null>(i.sets).fill(ex[k]?.equipment ?? null));
    // A foto segue a mesma regra do treino de hoje na HOME: casa, nome da ficha, músculo mais treinado.
    const muscles = ex.map((e) => e?.muscle_group).filter((m): m is string => !!m);
    const photo = photoUrl(photoKey({ name: routine.name, place, muscles }));
    out.push({ routine, exercises: items.length, sets: totalSets(inputs), minutes: estimateMinutes(inputs), gear: dominantGear(perSet), photo });
  }
  return out;
}

export function Train() {
  const loaded = useLiveQuery(load, []);
  const active = useLiveQuery(async () => (await getActiveSession()) ?? null, []);
  const summaries = loaded ?? [];
  // Sem ficha nenhuma, ou sem nenhuma com dia marcado, "Dia de descanso" e a semana de "Folga" enganariam.
  const hasDays = summaries.some((s) => s.routine.day_of_week !== null);
  const today = new Date().getDay();
  const todays = summaries.find((s) => s.routine.day_of_week === today);
  const navigate = useNavigate();
  const routineDays = summaries.flatMap((s) => (s.routine.day_of_week === null ? [] : [s.routine.day_of_week]));

  return (
    <Screen title="Treino">
      {hasDays && (
      <div className="week" aria-label="Plano semanal">
        {WEEK_ORDER.map((d) => {
          const r = summaries.find((s) => s.routine.day_of_week === d);
          return (
            <div key={d} className={`week__day${d === today ? ' week__day--today' : ''}${r ? ' week__day--planned' : ''}`} title={r?.routine.name ?? 'Descanso'}>
              <span>{DAY_SHORT[d]}</span>
              <strong>{r ? shortRoutineName(r.routine.name) : 'Folga'}</strong>
            </div>
          );
        })}
      </div>
      )}

      {todays ? (
        <GlassCard className="today-card today-card--photo glass--hero">
          <img className="today-card__photo" src={todays.photo} alt="" decoding="async" />
          <div className="today-card__art"><GearArt gear={todays.gear} /></div>
          <div className="today-card__top">
            <span className="eyebrow">HOJE · {DAY_LONG[today].toUpperCase()}</span>
            <Link to={`/treino/ficha/${todays.routine.id}`} className="today-card__link">Ver ficha <Icon name="chevron-right" size={16} /></Link>
          </div>
          <h2>{todays.routine.name}</h2>
          <ul className="big-nums" aria-label="Resumo da ficha de hoje">
            <li><strong>{todays.exercises}</strong><span>exercícios</span></li>
            <li><strong>{todays.sets}</strong><span>séries</span></li>
            <li><strong>~{todays.minutes}</strong><span>minutos</span></li>
          </ul>
          {/* Com um treino aberto, o botão leva a ele e diz isso: nunca promete começar outro. Mesmo texto da ficha. */}
          <Button className="btn--cta today-card__go" onClick={async () => navigate(`/sessao/${active?.id ?? await startSession(todays.routine.id)}`)}>
            {active && active.routine_id !== todays.routine.id ? 'Continuar treino em andamento' : active ? 'Continuar treino' : 'Começar treino'}<span className="btn__chip"><Icon name="arrow-right" size={18} /></span>
          </Button>
          <CardioToday day={today} routineDays={routineDays} />
        </GlassCard>
      ) : !loaded || summaries.length === 0 ? null : !hasDays ? (
        <GlassCard className="today-card today-card--rest">
          <span className="today-card__rest-icon" aria-hidden="true"><Icon name="list" size={26} weight="duotone" /></span>
          <span className="eyebrow">HOJE · {DAY_LONG[today].toUpperCase()}</span>
          <h2>Escolha uma ficha para hoje</h2>
          <p className="form-note">Suas fichas não têm dia da semana. Abra uma abaixo para treinar, ou marque o dia ao editar a ficha.</p>
        </GlassCard>
      ) : (
        <GlassCard className="today-card today-card--rest">
          <span className="today-card__rest-icon" aria-hidden="true"><Icon name="moon" size={26} weight="duotone" /></span>
          <span className="eyebrow">HOJE · {DAY_LONG[today].toUpperCase()}</span>
          <h2>Dia de descanso</h2>
          <p className="form-note">Recuperar também faz parte do treino.</p>
          <CardioToday day={today} routineDays={routineDays} />
        </GlassCard>
      )}

      <PlanCta />

      <div className="section-head">
        <h2>Minhas fichas</h2>
        <Link to="/treino/nova" className="pill-link"><Icon name="plus" size={16} weight="bold" />Nova ficha</Link>
      </div>
      <div className="stack train__fichas">
        {summaries.map((s) => (
          <Link key={s.routine.id} to={`/treino/ficha/${s.routine.id}`} className="plain-link">
            <GlassCard className="row-card ficha-row">
              <span className="ficha-row__art" aria-hidden="true">
                <img className="ficha-row__photo" src={s.photo} alt="" loading="lazy" decoding="async" />
                <GearArt gear={s.gear} />
                <span className="ficha-row__day">{s.routine.day_of_week === null ? '—' : DAY_SHORT[s.routine.day_of_week]}</span>
              </span>
              <div className="ficha-row__main">
                <strong>{s.routine.name}</strong>
                <div className="form-note">{s.exercises} ex · {s.sets} séries · {s.minutes} min</div>
                {/* Só marca o que não foi a pessoa que montou: "manual" em toda ficha era ruído. Fica sob o nome para não espremer. */}
                {s.routine.origin === 'professor' && <span className="badge badge--coach ficha-row__badge">do professor</span>}
                {s.routine.origin === 'regras' && <span className="badge ficha-row__badge">regras</span>}
              </div>
              <Icon name="chevron-right" size={18} />
            </GlassCard>
          </Link>
        ))}
        {loaded && summaries.length === 0 && (
          <GlassCard>
            <EmptyState icon="dumbbell" title="Nenhuma ficha ainda" text="Deixe o app montar a semana em Montar meu treino, ou crie uma ficha com os exercícios que você já faz." action={<Link to="/treino/nova" className="btn btn--primary">Criar ficha</Link>} />
          </GlassCard>
        )}
      </div>
    </Screen>
  );
}
