import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { setMeta } from '../db/local';
import { formatLiters } from '../lib/format';
import { InstallHint } from '../lib/InstallHint';
import { bodyEnabled, getProfile, isEnabled, nutritionEnabled } from '../profile/profile';
import { getActiveSession, startSession } from '../session/session';
import { SyncChip } from '../sync/SyncChip';
import { estimateMinutes, getRoutineWithExercises, listRoutines } from '../train/routines';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { Ring } from '../ui/Ring';
import { Tilt } from '../ui/Tilt';
import { Screen } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import { addWater, listWater, sumMl } from '../water/water';
import { BodyCard, CheckInCard, NutritionCard, RecentCard, WeekCard, WeighTodayCard } from './HomeExtras';
import { foodTotals, listDay } from '../nutrition/nutrition';
import { localDay } from '../water/water';
import { getCheckIn, isSkipped } from '../checkin/checkin';
import { coachCard, greeting, pickToday } from './today';
import { CardioToday } from '../coach/CardioToday';
import { RewindCard } from '../rewind/RewindCard';
import { openYearRewind } from '../rewind/rewind';
import { recentSessions, weekOverview, weekStreak } from './week';
import { cachedGym } from '../gym/gym';
import { GymMark } from '../gym/GymMark';
import { OwnerMonthCard } from '../gym/OwnerMonthCard';
import { db } from '../db/local';
import { PlanCta } from '../coach/PlanCta';
import { PlanReviewCard } from '../coach/PlanReviewCard';
import { planReviewDue } from '../coach/review';
import { joinPt, MuscleMap } from './MuscleMap';
import { photoKey, photoUrl } from './photos';
import './home.css';
import { latestMeasurement } from '../body/body';
import { askDailyWeight } from '../body/daily';

const dateFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' });

async function load() {
  const routines = await listRoutines();
  const routine = pickToday(routines, new Date().getDay());
  const detail = routine ? await getRoutineWithExercises(routine.id) : undefined;
  const coach = detail ? await coachCard(detail.items) : null;
  const active = (await getActiveSession()) ?? null;
  const profile = await getProfile();
  const water = nutritionEnabled(profile)
    ? { total: sumMl(await listWater()), goal: profile!.water_goal_ml }
    : null;
  const sessions = await db.workout_sessions.toArray();
  const week = weekOverview(routines, sessions);
  // Meta da semana: os dias com ficha no plano; sem plano por dia, os dias por semana do perfil.
  const plannedDays = new Set(routines.flatMap((r) => (r.day_of_week === null ? [] : [r.day_of_week]))).size;
  const streak = weekStreak(sessions, plannedDays || profile?.days_per_week || 3);
  const recent = await recentSessions(5);
  const checkInDue = isEnabled(profile, 'health') && !(await getCheckIn()) && !(await isSkipped());
  const latestBody = bodyEnabled(profile) ? (await latestMeasurement()) ?? null : null;
  const body = bodyEnabled(profile)
    ? { latest: latestBody, askToday: latestBody !== null && latestBody.measured_on !== localDay() && await askDailyWeight() }
    : null;
  const food = nutritionEnabled(profile)
    ? { kcal: foodTotals(await listDay(localDay())).kcal, goal: profile?.kcal_goal ?? null }
    : null;
  const muscles = detail ? musclesOf(detail.items.map((i) => i.exercise.muscle_group)) : [];
  const photo = routine ? photoUrl(photoKey({ name: routine.name, place: profile?.train_place, muscles })) : null;
  return {
    routine, detail, coach, active, water, week, streak, recent, checkInDue, body, food, muscles, photo,
    hasRoutines: routines.length > 0, routineDays: routines.flatMap((r) => (r.day_of_week === null ? [] : [r.day_of_week])), planAsked: profile?.session_minutes != null, planReview: await planReviewDue(),
  };
}

/** Grupos musculares do dia, do mais treinado para o menos, sem repetir. */
function musclesOf(groups: string[]): string[] {
  const count = new Map<string, number>();
  groups.forEach((g) => count.set(g, (count.get(g) ?? 0) + 1));
  return [...count.keys()].sort((x, y) => count.get(y)! - count.get(x)!);
}

/**
 * Nome do treino letra a letra, para a entrada em cascata (o texto lido continua o nome inteiro).
 * As letras ficam agrupadas por palavra, então a linha só quebra entre palavras.
 */
function Poster({ text }: { text: string }) {
  let n = 0;
  const words = text.split(/\s+/).filter(Boolean);
  const long = Math.max(...words.map((w) => w.length)) > 9;
  return (
    <h2 className={`home__poster${long ? ' home__poster--long' : ''}`} aria-label={text}>
      {words.map((w, wi) => (
        <span key={wi} className="home__poster-word" aria-hidden="true">
          {[...w].map((c, i) => <span key={i} style={{ animationDelay: `${n++ * 28}ms` }}>{c}</span>)}
        </span>
      ))}
    </h2>
  );
}

export function Home() {
  const navigate = useNavigate();
  const data = useLiveQuery(load, []);
  const gym = useLiveQuery(cachedGym, []);
  const [accepted, setAccepted] = useState(false);
  const now = new Date();
  const dateText = dateFmt.format(now).replace(/^./, (c) => c.toUpperCase());

  if (!data) return <Screen><Skeleton height="28px" width="60%" /><div className="stack" style={{ marginTop: 16 }}><Skeleton height="140px" /><Skeleton height="96px" /></div></Screen>;
  const { routine, detail, coach, active, water, week, recent, checkInDue, body, food, muscles, photo } = data;
  const minutes = detail ? estimateMinutes(detail.items.map((i) => ({ sets: i.sets, restSeconds: i.rest_seconds }))) : 0;

  return (
    <Screen>
      <header className="home__head">
        <div>
          {gym && <Link to="/academia" className="home__gym"><GymMark gym={gym} size={22} />{gym.name}</Link>}
          <span className="form-note">{dateText}</span>
          <h1>{greeting(now.getHours())}</h1>
        </div>
        <div className="home__head-actions">
          <SyncChip />
          <Link to="/perfil" className="home__avatar" aria-label="Abrir perfil"><Icon name="user" size={20} weight="duotone" /></Link>
        </div>
      </header>

      <InstallHint />

      {/* As faixas (home__band) não mudam nada no celular (display: contents); no computador cada uma vira uma linha alinhada. */}
      <div className="home__grid">
      <div className="home__band home__band--top">
      {/* O treino aberto ganha cartão próprio só quando não é o de hoje; se for, o cartão grande já mostra Continuar. */}
      {active && active.routine_id !== routine?.id && (
        <GlassCard className="home__card glass--live">
          <span className="eyebrow">TREINO EM ANDAMENTO</span>
          <h2>{active.routine_name}</h2>
          <Button onClick={() => navigate(`/sessao/${active.id}`)}>Continuar</Button>
        </GlassCard>
      )}

      {routine && detail ? (
        <Tilt>
        <GlassCard className="home__card glass--hero home__hero">
          {photo && <img className="home__hero-photo" src={photo} alt="" decoding="async" />}
          <div className="home__hero-map"><MuscleMap muscles={muscles} /></div>
          <div className="home__hero-body">
            <span className="home__kicker"><Icon name="fire" size={14} weight="fill" />Treino de hoje</span>
            <Poster text={routine.name} />
            {muscles.length > 0 && <p className="home__muscles">{joinPt(muscles)}</p>}
            <ul className="home__nums" aria-label="Resumo do treino de hoje">
              <li><strong>{detail.items.length}</strong><span>exercícios</span></li>
              <li><strong>~{minutes}</strong><span>minutos</span></li>
            </ul>
            {active?.routine_id === routine.id ? (
              <Button className="btn--cta" onClick={() => navigate(`/sessao/${active.id}`)}>
                Continuar
                <span className="btn__chip"><Icon name="arrow-right" size={18} /></span>
              </Button>
            ) : !active && (
              <Button className="btn--cta" onClick={async () => navigate(`/sessao/${await startSession(routine.id)}`)}>
                Começar treino
                <span className="btn__chip"><Icon name="arrow-right" size={18} /></span>
              </Button>
            )}
          </div>
        </GlassCard>
        </Tilt>
      ) : (
        <GlassCard className="home__card home__today">
          <span className="eyebrow">TREINO DE HOJE</span>
          {!data.hasRoutines ? (
            <><h2>Sem fichas ainda</h2><Link to="/treino/nova">Criar uma ficha à mão</Link></>
          ) : data.routineDays.length === 0 ? (
            <><h2>Escolha uma ficha para hoje</h2><Link to="/treino">Ver fichas</Link></>
          ) : (
            <><h2>Dia de descanso</h2><Link to="/treino">Ver plano semanal</Link></>
          )}
          <CardioToday day={new Date().getDay()} routineDays={data.routineDays} />
        </GlassCard>
      )}

      {/* Ordem: o treino de hoje, o que muda o treino (check-in e coach), a semana, e depois os hábitos. */}
      {checkInDue && <CheckInCard />}

      {coach && (
        <GlassCard className="home__card glass--live home__coach">
          <div className="home__card-head">
            <span className="eyebrow">COACH SUGERE</span>
            <Link to="/ajuda?abrir=carga" className="badge home__coach-how">como funciona</Link>
          </div>
          <span className="home__coach-ex">{coach.exerciseName}</span>
          <h2 className="home__coach-load">{coach.suggestion.load > 0
            ? <>{String(coach.suggestion.load).replace('.', ',')} <small>kg</small> × {coach.suggestion.reps}</>
            : <>{coach.suggestion.reps} <small>repetições</small></>}</h2>
          <p className="form-note">{coach.text}</p>
          <p className="form-note home__coach-note">A sessão já abre com essa carga.</p>
          <div className="home__row">
            <Button disabled={accepted} onClick={async () => {
              await setMeta(`accepted:${coach.exerciseId}`, { load: coach.suggestion.load, reps: coach.suggestion.reps });
              setAccepted(true);
            }}>{accepted ? 'Aceito' : 'Aceitar'}</Button>
            {routine && <Button variant="ghost" onClick={() => navigate(`/treino/ficha/${routine.id}`)}>Ajustar</Button>}
          </div>
        </GlassCard>
      )}

      </div>

      {/* Sem ficha e sem treino na semana, a faixa só diria "nenhum dia marcado": fica para depois. */}
      {(data.hasRoutines || week.some((d) => d.done)) && <WeekCard days={week} streak={data.streak} />}

      <div className="home__band home__band--cards">
      {gym && <OwnerMonthCard gym={gym} />}
      <RewindCard load={openYearRewind} />
      <RewindCard minWorkouts={4} />
      {data.planAsked && data.planReview && <PlanReviewCard />}

      {!data.planAsked && <PlanCta text={data.hasRoutines ? 'Ajuste a semana ao seu corpo, objetivo e tempo' : undefined} />}
      </div>

      <div className="home__band home__band--habits">

      {water && (
        <GlassCard className="home__card glass--cyan home__water">
          <Link to="/agua" className="home__water-link">
            <Ring
              value={water.total / water.goal} size={64} stroke={7} ariaLabel="Água de hoje"
              label={`${Math.round((water.total / water.goal) * 100)}%`}
            />
            <span className="home__water-text">
              <span className="eyebrow">Água</span>
              <strong>{formatLiters(water.total)} de {formatLiters(water.goal)}</strong>
            </span>
          </Link>
          <Button variant="ghost" onClick={() => addWater(250)}><Icon name="droplet" size={16} />+250 ml</Button>
        </GlassCard>
      )}

      {food && <NutritionCard kcal={food.kcal} goal={food.goal} />}

      {/* Enquanto pergunta o peso de hoje, o cartão Corpo repetiria o mesmo número: volta depois de salvar. */}
      {body?.askToday && body.latest ? <WeighTodayCard last={body.latest.weight_kg} /> : body && <BodyCard latest={body.latest} />}
      </div>

      <RecentCard sessions={recent} />
      </div>
    </Screen>
  );
}
