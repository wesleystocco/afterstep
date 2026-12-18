import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { db } from '../db/local';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Icon } from '../ui/icons';
import { Avatar } from '../ui/Avatar';
import { TabPanel, Tabs } from '../ui/Tabs';
import { claimStudent, coachStudents, releaseStudent, sendRoutine, studentWorkouts, type CoachStudent, type StudentWorkout } from './api';
import { cachedGym } from './gym';
import { GymInvites } from './GymInvites';
import { CoachMenu } from './CoachMenu';
import './gym.css';
import './owner.css';

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
const kg = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Fichas do próprio professor já sincronizadas: o servidor só copia o que já recebeu. */
const sendable = async () => (await db.routines.toArray())
  .filter((r) => r.deleted_at === null && r.dirty === 0)
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

/** Outro professor atende este aluno hoje: só um por dia. */
const takenByOther = (s: CoachStudent) => !!s.coach_today && !s.mine_today;

function Student({ student, onChange }: { student: CoachStudent; onChange: () => void }) {
  const [workouts, setWorkouts] = useState<StudentWorkout[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const routines = useLiveQuery(sendable, []);
  const [pick, setPick] = useState('');
  useEffect(() => {
    void studentWorkouts(student.user_id).then((r) => (r.ok ? setWorkouts(r.data) : setError(r.error)));
  }, [student.user_id]);
  const chosen = pick || routines?.[0]?.id || '';
  return (
    <div className="coach__detail">
      {error && <p className="form-error" role="alert">{error}</p>}
      {workouts && (workouts.length === 0
        ? <p className="form-note">Nenhum treino concluído ainda.</p>
        : (
          <ul className="coach__workouts" aria-label={`Últimos treinos de ${student.name}`}>
            {workouts.map((w) => (
              <li key={w.started_at}>
                <strong>{day(w.started_at)}</strong>
                <span>{w.routine_name} · {w.sets} {w.sets === 1 ? 'série' : 'séries'}{w.best_load ? ` · até ${kg.format(w.best_load)} kg` : ''}</span>
              </li>
            ))}
          </ul>
        ))}
      {takenByOther(student) ? (
        <p className="form-note coach__taken">{student.coach_today} está atendendo {student.name} hoje. Um aluno fica com um professor por dia; amanhã ele fica livre de novo.</p>
      ) : routines && routines.length > 0 ? (
        <div className="coach__send">
          <label className="field">
            <span className="field__label">Ficha para enviar</span>
            <select className="field__input" value={chosen} onChange={(e) => setPick(e.target.value)}>
              {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <Button onClick={async () => {
            const r = await sendRoutine(chosen, student.user_id);
            setSent(r.ok ? `Ficha enviada. ${student.name} recebe na próxima vez que abrir o app e fica com você hoje.` : null);
            setError(r.ok ? null : r.error);
            if (r.ok) onChange();
          }} aria-label={`Enviar ficha para ${student.name}`}>Enviar ficha</Button>
        </div>
      ) : routines ? (
        <p className="form-note">Monte uma ficha em <Link to="/treino">Treino</Link> para enviar aos alunos. Ela aparece aqui depois de sincronizar.</p>
      ) : null}
      {sent && <p className="form-success" role="status">{sent}</p>}
      {!takenByOther(student) && <CoachMenu studentId={student.user_id} studentName={student.name} onSent={onChange} />}
    </div>
  );
}

type Tab = 'students' | 'invites';
const TABS: Array<[Tab, string]> = [['students', 'Alunos'], ['invites', 'Convidar alunos']];

export function CoachArea() {
  const gym = useLiveQuery(cachedGym, []);
  const [tab, setTab] = useState<Tab>('students');
  if (gym === undefined) return null;
  // Só professor: o dono nunca vê cargas dos alunos, nem de quem compartilha com os professores.
  if (gym?.role !== 'coach') return <Navigate to="/academia" replace />;
  return (
    <Screen className="gym owner">
      <header className="owner__head">
        <Link to="/academia" className="icon-btn" aria-label="Voltar para Academia"><Icon name="chevron-left" size={20} /></Link>
        <div>
          <h1 className="owner__title">Área do professor</h1>
          <span className="form-note">{gym.name}</span>
        </div>
      </header>
      <Tabs id="coach" label="Seções da área do professor" items={TABS} value={tab} onChange={setTab} className="seg owner__tabs" />
      <TabPanel id="coach" value={tab} className="owner__panel">
        {tab === 'students' ? <Students /> : <GymInvites canInviteCoach={false} />}
      </TabPanel>
    </Screen>
  );
}

function Students() {
  const [students, setStudents] = useState<CoachStudent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await coachStudents();
    if (r.ok) { setStudents(r.data); setError(null); } else setError(r.error);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const act = async (p: Promise<{ ok: boolean; error?: string }>) => { const r = await p; if (!r.ok) setError(r.error ?? null); await load(); };

  const mine = students?.filter((s) => s.mine_today) ?? [];
  const others = students?.filter((s) => !s.mine_today) ?? [];

  const row = (s: CoachStudent) => (
    <li key={s.user_id} className={`coach__student${open === s.user_id ? ' is-open' : ''}${takenByOther(s) ? ' is-taken' : ''}`}>
      <div className="coach__line">
        <button type="button" className="coach__row" aria-expanded={open === s.user_id} aria-controls={`coach-student-${s.user_id}`} onClick={() => setOpen(open === s.user_id ? null : s.user_id)}>
          <Avatar src={s.avatar} name={s.name} size={40} alt={s.avatar ? `Foto de ${s.name}` : ''} />
          <span className="owner__member-main">
            <strong>{s.name}</strong>
            <small>{s.workouts_30d} {s.workouts_30d === 1 ? 'treino' : 'treinos'} em 30 dias{s.last_workout_at ? ` · último em ${day(s.last_workout_at)}` : ''}</small>
          </span>
          <Icon name={open === s.user_id ? 'chevron-up' : 'chevron-down'} size={18} />
        </button>
        {s.mine_today ? (
          <span className="coach__claim">
            <span className="coach__tag coach__tag--mine">Com você hoje</span>
            <button type="button" className="text-btn text-btn--muted" aria-label={`Liberar ${s.name}`} onClick={() => act(releaseStudent(s.user_id))}>Liberar</button>
          </span>
        ) : takenByOther(s) ? (
          <span className="coach__tag">Com {s.coach_today} hoje</span>
        ) : (
          <button type="button" className="pill-link coach__take" aria-label={`Atender ${s.name} hoje`} onClick={() => act(claimStudent(s.user_id))}>Atender hoje</button>
        )}
      </div>
      {open === s.user_id && <div id={`coach-student-${s.user_id}`}><Student student={s} onChange={() => void load()} /></div>}
    </li>
  );

  return (
    <div className="owner__stack">
      <p className="form-note owner__privacy"><Icon name="shield" size={16} /> Só aparecem alunos que ligaram o compartilhamento. Você vê datas, fichas, séries e a maior carga; nunca medidas, nutrição ou saúde.</p>
      <p className="form-note">Cada aluno fica com um professor por dia. Toque em “Atender hoje” (ou mande uma ficha) e ele fica com você até o fim do dia.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {students && students.length === 0 && (
        <GlassCard className="gym-join__card">
          <h2>Nenhum aluno compartilhando ainda</h2>
          <p className="form-note">Peça para o aluno abrir Perfil → Academia e ligar “Compartilhar meus treinos com professores”. Ele aparece aqui na hora.</p>
        </GlassCard>
      )}
      {mine.length > 0 && (
        <section className="coach__today">
          <h2 className="owner__h2">Atendendo hoje ({mine.length})</h2>
          <ul className="coach__list" aria-label="Atendendo hoje">{mine.map(row)}</ul>
        </section>
      )}
      {others.length > 0 && (
        <section>
          {mine.length > 0 && <h2 className="owner__h2">Outros alunos</h2>}
          <ul className="coach__list" aria-label="Alunos">{others.map(row)}</ul>
        </section>
      )}
    </div>
  );
}
