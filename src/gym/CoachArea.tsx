import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { db } from '../db/local';
import { Button } from '../ui/Button';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import { Icon } from '../ui/icons';
import { coachStudents, sendRoutine, studentWorkouts, type CoachStudent, type StudentWorkout } from './api';
import { cachedGym } from './gym';
import './gym.css';
import './owner.css';

const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
const kg = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Fichas do próprio professor já sincronizadas: o servidor só copia o que já recebeu. */
const sendable = async () => (await db.routines.toArray())
  .filter((r) => r.deleted_at === null && r.dirty === 0)
  .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

function Student({ student }: { student: CoachStudent }) {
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
                <span>{w.routine_name} · {w.sets} séries{w.best_load ? ` · até ${kg.format(w.best_load)} kg` : ''}</span>
              </li>
            ))}
          </ul>
        ))}
      {routines && routines.length > 0 ? (
        <div className="coach__send">
          <label className="field">
            <span className="field__label">Ficha para enviar</span>
            <select className="field__input" value={chosen} onChange={(e) => setPick(e.target.value)}>
              {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          <Button onClick={async () => {
            const r = await sendRoutine(chosen, student.user_id);
            setSent(r.ok ? `Ficha enviada. ${student.name} recebe na próxima vez que abrir o app.` : null);
            setError(r.ok ? null : r.error);
          }} aria-label={`Enviar ficha para ${student.name}`}>Enviar ficha</Button>
        </div>
      ) : routines ? (
        <p className="form-note">Monte uma ficha em <Link to="/treino">Treino</Link> para enviar aos alunos. Ela aparece aqui depois de sincronizar.</p>
      ) : null}
      {sent && <p className="form-success" role="status">{sent}</p>}
    </div>
  );
}

export function CoachArea() {
  const gym = useLiveQuery(cachedGym, []);
  const [students, setStudents] = useState<CoachStudent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // Só professor: o dono nunca vê cargas dos alunos, nem de quem compartilha com os professores.
  const allowed = gym?.role === 'coach';
  useEffect(() => {
    if (!allowed) return;
    void coachStudents().then((r) => (r.ok ? setStudents(r.data) : setError(r.error)));
  }, [allowed]);
  if (gym === undefined) return null;
  if (!allowed) return <Navigate to="/academia" replace />;
  return (
    <Screen className="gym owner">
      <header className="owner__head">
        <Link to="/academia" className="icon-btn" aria-label="Voltar para Academia"><Icon name="chevron-left" size={20} /></Link>
        <div>
          <h1 className="owner__title">Área do professor</h1>
          <span className="form-note">{gym.name}</span>
        </div>
      </header>
      <p className="form-note owner__privacy"><Icon name="shield" size={16} /> Só aparecem alunos que ligaram o compartilhamento. Você vê datas, fichas, séries e a maior carga; nunca medidas, nutrição ou saúde.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {students && students.length === 0 && (
        <GlassCard className="gym-join__card">
          <h2>Nenhum aluno compartilhando ainda</h2>
          <p className="form-note">Peça para o aluno abrir Perfil → Academia e ligar “Compartilhar meus treinos com professores”. Ele aparece aqui na hora.</p>
        </GlassCard>
      )}
      <ul className="coach__list" aria-label="Alunos">
        {students?.map((s) => (
          <li key={s.user_id} className={`coach__student${open === s.user_id ? ' is-open' : ''}`}>
            <button type="button" className="coach__row" aria-expanded={open === s.user_id} aria-controls={`coach-student-${s.user_id}`} onClick={() => setOpen(open === s.user_id ? null : s.user_id)}>
              <span className="owner__member-main">
                <strong>{s.name}</strong>
                <small>{s.workouts_30d} {s.workouts_30d === 1 ? 'treino' : 'treinos'} em 30 dias{s.last_workout_at ? ` · último em ${day(s.last_workout_at)}` : ''}</small>
              </span>
              <Icon name={open === s.user_id ? 'chevron-up' : 'chevron-down'} size={18} />
            </button>
            {open === s.user_id && <div id={`coach-student-${s.user_id}`}><Student student={s} /></div>}
          </li>
        ))}
      </ul>
    </Screen>
  );
}
