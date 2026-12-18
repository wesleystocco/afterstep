import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { latestMeasurement, parseDecimal } from '../body/body';
import { saveTodayWeight } from '../body/daily';
import type { Alcohol, Fitness, Habits, Sex, TrainFocus } from '../db/types';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import {
  ACTIVE_DAYS, defaultFocus, FITNESS_LABEL, fitnessLevel, FOCUS_OPTIONS, STAIRS, TRAINING_TIME, validBirthYear,
  type FitnessAnswers,
} from './about';
import { getProfile, isEnabled, saveProfile, setOptional } from './profile';
import './profile.css';

/** new: cadastro; update: quem já tinha conta antes destas perguntas; edit: aberto pelo Perfil. */
type Mode = 'new' | 'update' | 'edit';
type Choice<T> = T | 'skip' | undefined;

function Pick<T extends string | number>({ label, options, value, onPick }: {
  label: string; options: Array<{ value: T; text: string }>; value: T | undefined; onPick: (v: T) => void;
}) {
  return (
    <div className="about__group">
      <span className="field__label">{label}</span>
      <div className="week week--pick" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value}
            className={`chip ${value === o.value ? 'chip--on' : ''}`} onClick={() => onPick(o.value)}>{o.text}</button>
        ))}
      </div>
    </div>
  );
}

const indexed = (list: string[]) => list.map((text, value) => ({ value, text }));

/**
 * Sobre você: sexo, idade, condicionamento, foco, altura e peso, hábitos.
 * Quem já tinha conta passa por aqui uma vez; nada do que já existe é apagado.
 * Altura e peso só ficam com Medidas; fumo e álcool só com Dados de saúde, e sempre com "Prefiro não dizer".
 */
export function AboutYou() {
  const navigate = useNavigate();
  const state = (useLocation().state ?? {}) as { from?: string; mode?: Mode };
  const mode: Mode = state.mode ?? 'update';
  const [loaded, setLoaded] = useState(false);
  const [sex, setSex] = useState<Sex | undefined>();
  const [year, setYear] = useState('');
  const [answers, setAnswers] = useState<Array<number | undefined>>([undefined, undefined, undefined]);
  const [storedFitness, setStoredFitness] = useState<Fitness | null>(null);
  const [focus, setFocus] = useState<TrainFocus | undefined>();
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [keepBody, setKeepBody] = useState(false);
  const [bodyOn, setBodyOn] = useState(false);
  const [smoker, setSmoker] = useState<Choice<'sim' | 'nao'>>();
  const [alcohol, setAlcohol] = useState<Choice<Alcohol>>();
  const [keepHabits, setKeepHabits] = useState(false);
  const [healthOn, setHealthOn] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      const p = await getProfile();
      const body = isEnabled(p, 'body');
      const health = isEnabled(p, 'health');
      setSex(p?.sex ?? undefined);
      setYear(p?.birth_year ? String(p.birth_year) : '');
      setStoredFitness(p?.fitness ?? null);
      setFocus(p?.preferences?.focus);
      setBodyOn(body);
      setHealthOn(health);
      if (body) {
        if (p?.height_cm) setHeight(String(p.height_cm));
        const last = await latestMeasurement();
        if (last?.weight_kg) setWeight(String(last.weight_kg).replace('.', ','));
      }
      if (health && p?.habits) {
        if (typeof p.habits.smoker === 'boolean') setSmoker(p.habits.smoker ? 'sim' : 'nao');
        if (p.habits.alcohol) setAlcohol(p.habits.alcohol);
      }
      setLoaded(true);
    })();
  }, []);

  const answered = answers.every((a) => a !== undefined);
  const fitness: Fitness | null = answered ? fitnessLevel(answers as FitnessAnswers) : storedFitness;
  const birthYear = Number(year);
  const ready = !!sex && validBirthYear(birthYear) && !!fitness;
  const shownFocus = focus ?? defaultFocus(sex);
  const age = validBirthYear(birthYear) ? new Date().getFullYear() - birthYear : null;
  const anyHabit = (smoker !== undefined && smoker !== 'skip') || (alcohol !== undefined && alcohol !== 'skip');

  async function save() {
    if (!ready || !sex || !fitness) return;
    setBusy(true);
    const p = await getProfile();
    const storeBody = bodyOn || keepBody;
    const storeHealth = healthOn || keepHabits;
    if (keepBody && !bodyOn) await setOptional('body', true);
    if (keepHabits && !healthOn) await setOptional('health', true);
    // Sem a permissão Dados de saúde os hábitos não são guardados; "Prefiro não dizer" nas duas vira nada guardado.
    const habits: Habits | null = anyHabit
      ? { smoker: smoker === 'sim' ? true : smoker === 'nao' ? false : null, alcohol: alcohol && alcohol !== 'skip' ? alcohol : null }
      : null;
    const h = parseDecimal(height, 120, 230);
    await saveProfile({
      sex, birth_year: birthYear, fitness,
      preferences: { ...(p?.preferences ?? {}), focus: shownFocus },
      ...(storeBody && h !== null ? { height_cm: Math.round(h) } : {}),
      ...(storeHealth ? { habits } : {}),
    });
    const kg = parseDecimal(weight, 25, 350);
    if (storeBody && kg !== null) await saveTodayWeight(kg);
    setBusy(false);
    navigate(state.from ?? '/', { replace: true });
  }

  const title = mode === 'update' ? 'Novidades no seu perfil' : 'Sobre você';
  if (!loaded) return <Screen title={title}><p className="form-note">Carregando…</p></Screen>;

  return (
    <Screen title={title}>
      {mode === 'update' ? (
        <p className="form-note">
          O treino agora se ajusta ao seu sexo, idade e condicionamento. Responda uma vez: seus treinos e registros continuam
          como estão.
        </p>
      ) : (
        <p className="form-note">Com isso o treino e as fórmulas ficam do seu jeito. Dá para mudar depois no Perfil.</p>
      )}

      <GlassCard className="about__card">
        <div className="about__group">
          <span className="field__label">Você é</span>
          <div className="about__sex" role="radiogroup" aria-label="Você é">
            {(['feminino', 'masculino'] as const).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={sex === v}
                className={`goal about__sex-option ${sex === v ? 'goal--on' : ''}`} onClick={() => setSex(v)}>
                <strong>{v === 'feminino' ? 'Mulher' : 'Homem'}</strong>
              </button>
            ))}
          </div>
        </div>
        <Field label="Ano de nascimento" id="about-year" inputMode="numeric" autoComplete="bday-year" maxLength={4}
          value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, ''))} />
        {age !== null && <p className="form-note about__hint">{age} anos neste ano.</p>}
      </GlassCard>

      <GlassCard className="about__card">
        <h2 className="about__title">Condicionamento</h2>
        <p className="form-note">Vale o que você faz hoje, não a idade: dá para ter 20 anos e estar começando.</p>
        <Pick label="Há quanto tempo você treina?" options={indexed(TRAINING_TIME)} value={answers[0]}
          onPick={(v) => setAnswers([v, answers[1], answers[2]])} />
        <Pick label="Subindo 3 andares de escada" options={indexed(STAIRS)} value={answers[1]}
          onPick={(v) => setAnswers([answers[0], v, answers[2]])} />
        <Pick label="Dias por semana com 30 minutos de movimento" options={indexed(ACTIVE_DAYS)} value={answers[2]}
          onPick={(v) => setAnswers([answers[0], answers[1], v])} />
        {fitness && <p className="about__level" role="status">Seu nível: <strong>{FITNESS_LABEL[fitness]}</strong></p>}
      </GlassCard>

      <GlassCard className="about__card">
        <div className="about__group">
          <span className="field__label">Foco do treino</span>
          <div className="stack" role="radiogroup" aria-label="Foco do treino">
            {FOCUS_OPTIONS.map((f) => (
              <button key={f.value} type="button" role="radio" aria-checked={shownFocus === f.value}
                className={`goal ${shownFocus === f.value ? 'goal--on' : ''}`} onClick={() => setFocus(f.value)}>
                <strong>{f.title}</strong>
                <span className="form-note">{f.text}</span>
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      <GlassCard className="about__card">
        <h2 className="about__title">Altura e peso <small>(opcional)</small></h2>
        <p className="form-note">Para a carga inicial de cada exercício e as fórmulas.</p>
        <div className="about__row">
          <Field label="Altura (cm)" id="about-height" inputMode="numeric" value={height}
            onChange={(e) => setHeight(e.target.value.replace(/[^\d]/g, ''))} />
          <Field label="Peso (kg)" id="about-weight" inputMode="decimal" value={weight}
            onChange={(e) => setWeight(e.target.value.replace(/[^\d,.]/g, ''))} />
        </div>
        {!bodyOn && (
          <label className="about__consent">
            <input type="checkbox" checked={keepBody} onChange={(e) => setKeepBody(e.target.checked)} />
            <span>Guardar altura e peso. Liga a permissão Medidas, que você pode desligar no Perfil.</span>
          </label>
        )}
      </GlassCard>

      <GlassCard className="about__card">
        <h2 className="about__title">Hábitos <small>(opcional)</small></h2>
        <p className="form-note">Só ajustam o aeróbico e o tempo de recuperação. Academia e professores não veem.</p>
        <Pick label="Você fuma?" value={smoker} onPick={setSmoker}
          options={[{ value: 'nao', text: 'Não' }, { value: 'sim', text: 'Sim' }, { value: 'skip', text: 'Prefiro não dizer' }]} />
        <Pick label="Bebe álcool 3 vezes ou mais por semana?" value={alcohol} onPick={setAlcohol}
          options={[
            { value: 'nao', text: 'Não' }, { value: 'as_vezes', text: 'Às vezes' },
            { value: 'frequente', text: 'Com frequência' }, { value: 'skip', text: 'Prefiro não dizer' },
          ]} />
        {!healthOn && (
          <label className="about__consent">
            <input type="checkbox" checked={keepHabits} onChange={(e) => setKeepHabits(e.target.checked)} />
            <span>Guardar meus hábitos. Liga a permissão Dados de saúde, que você pode desligar no Perfil.</span>
          </label>
        )}
      </GlassCard>

      <div className="about__save">
        <Button disabled={!ready || busy} onClick={save}>{busy ? 'Salvando…' : 'Salvar'}</Button>
        {!ready && <p className="form-note">Falta: {[!sex && 'você é', !validBirthYear(birthYear) && 'ano de nascimento', !fitness && 'condicionamento'].filter(Boolean).join(', ')}.</p>}
      </div>
    </Screen>
  );
}
