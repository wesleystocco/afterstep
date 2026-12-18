import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { latestMeasurement, parseDecimal } from '../body/body';
import type { Sex } from '../db/types';
import { setGoals, suggestGoals } from '../nutrition/nutrition';
import { ageFrom, getProfile, isEnabled } from '../profile/profile';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { GlassCard } from '../ui/GlassCard';
import { Screen } from '../ui/Screen';
import {
  ACTIVITY, activityFromDays, bmi, bmiBand, bodyFatNavy, calorieTargets, DEFICIT, heartRate, oneRepMax, proteinRange,
  restingKcal, SURPLUS, totalKcal, waterMl, weeksToGoal, type Activity,
} from './formulas';
import './formulas.css';

const num = (n: number, digits = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const digits = (v: string) => v.replace(/[^\d]/g, '');
const decimal = (v: string) => v.replace(/[^\d,.]/g, '');

function Section({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  const id = `f-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <GlassCard className="formula">
      <section aria-labelledby={id} className="formula__body">
        <h2 id={id} className="formula__title">{title}</h2>
        {children}
        {note && <p className="form-note formula__note">{note}</p>}
      </section>
    </GlassCard>
  );
}

function Big({ value, unit, label }: { value: string; unit?: string; label?: string }) {
  return (
    <p className="formula__big">
      <span><strong>{value}</strong>{unit && <span className="formula__unit"> {unit}</span>}</span>
      {label && <span className="formula__label">{label}</span>}
    </p>
  );
}

/**
 * Fórmulas: IMC, gasto de energia, calorias por objetivo, proteína e água, % de gordura, frequência cardíaca,
 * 1RM e tempo até o peso. Os números do perfil só preenchem os campos; mudar aqui não altera o perfil.
 * A única coisa que salva é "Usar como meta", que a pessoa toca.
 */
export function FormulasScreen() {
  const [loaded, setLoaded] = useState(false);
  const [sex, setSex] = useState<Sex | undefined>();
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [activity, setActivity] = useState<Activity>('moderado');
  const [waist, setWaist] = useState('');
  const [neck, setNeck] = useState('');
  const [hip, setHip] = useState('');
  const [load, setLoad] = useState('');
  const [reps, setReps] = useState('');
  const [target, setTarget] = useState('');
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const p = await getProfile();
      setSex(p?.sex ?? undefined);
      const a = ageFrom(p?.birth_year);
      if (a !== null) setAge(String(a));
      setActivity(activityFromDays(p?.days_per_week));
      if (isEnabled(p, 'body')) {
        if (p?.height_cm) setHeight(String(p.height_cm));
        const last = await latestMeasurement();
        if (last?.weight_kg) setWeight(num(last.weight_kg, last.weight_kg % 1 ? 1 : 0));
        if (last?.waist_cm) setWaist(String(last.waist_cm));
      }
      setLoaded(true);
    })();
  }, []);

  const years = Number(age) >= 12 && Number(age) <= 100 ? Number(age) : null;
  const cm = parseDecimal(height, 120, 230);
  const kg = parseDecimal(weight, 25, 350);
  const body = cm !== null && kg !== null;
  const resting = sex && years !== null && body ? restingKcal({ sex, kg, cm, age: years }) : null;
  const total = resting !== null ? totalKcal(resting, activity) : null;
  const targets = sex && resting !== null && total !== null ? calorieTargets({ total, resting, sex }) : null;

  async function useGoal(kcal: number, what: string) {
    await setGoals({ kcal, ...suggestGoals(kcal, kg) });
    setSaved(`Meta do dia: ${num(kcal)} kcal para ${what}. Dá para mudar em Nutrição.`);
  }

  if (!loaded) return <Screen title="Fórmulas"><p className="form-note">Carregando…</p></Screen>;

  const fat = sex && cm !== null && Number(waist) && Number(neck)
    ? bodyFatNavy({ sex, cm, waist: Number(waist), neck: Number(neck), hip: Number(hip) || null })
    : null;
  const oneRm = Number(load) && Number(reps) ? oneRepMax(parseDecimal(load, 1, 500) ?? 0, Number(reps)) : null;
  const goalKg = parseDecimal(target, 25, 350);
  const weeks = kg !== null && goalKg !== null ? weeksToGoal({ kg, targetKg: goalKg, kcalPerDay: goalKg < kg ? DEFICIT : SURPLUS }) : null;
  const missing = [!sex && 'sexo', years === null && 'idade', cm === null && 'altura', kg === null && 'peso'].filter(Boolean) as string[];

  return (
    <Screen title="Fórmulas" className="formulas">
      <p className="form-note">
        Contas conhecidas, com os seus números. São estimativas para pessoas em geral: ajudam a ter uma ideia, não servem
        para diagnóstico.
      </p>

      <GlassCard className="formula">
        <div className="formula__body">
          <h2 className="formula__title">Seus números</h2>
          <div className="about__sex" role="radiogroup" aria-label="Sexo">
            {(['feminino', 'masculino'] as const).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={sex === v}
                className={`goal about__sex-option ${sex === v ? 'goal--on' : ''}`} onClick={() => setSex(v)}>
                <strong>{v === 'feminino' ? 'Mulher' : 'Homem'}</strong>
              </button>
            ))}
          </div>
          <div className="formula__row3">
            <Field label="Idade" id="f-age" inputMode="numeric" maxLength={3} value={age} onChange={(e) => setAge(digits(e.target.value))} />
            <Field label="Altura (cm)" id="f-height" inputMode="numeric" maxLength={3} value={height} onChange={(e) => setHeight(digits(e.target.value))} />
            <Field label="Peso (kg)" id="f-weight" inputMode="decimal" maxLength={5} value={weight} onChange={(e) => setWeight(decimal(e.target.value))} />
          </div>
          <p className="form-note">
            {missing.length > 0 && missing.some((m) => m === 'altura' || m === 'peso')
              ? 'Preencha altura e peso para ver as contas. '
              : missing.length > 0 ? `Falta: ${missing.join(', ')}. ` : ''}
            Mudar aqui não altera seu perfil.
          </p>
        </div>
      </GlassCard>

      <Section title="IMC" note="Estimativa: o IMC não separa músculo de gordura, então quem treina pesado pode aparecer acima do adequado.">
        {body ? (() => {
          const v = bmi(kg, cm);
          const band = bmiBand(v, years);
          return (
            <>
              <Big value={num(v, 1)} unit="kg/m²" />
              {band
                ? <p className={`formula__band formula__band--${band.tone}`}>{band.label}</p>
                : years !== null && <p className="form-note">Abaixo de 18 anos o IMC é lido em tabelas por idade; procure um médico para isso.</p>}
              <p className="form-note">Peso adequado para a sua altura (IMC 18,5 a 24,9): {num(18.5 * (cm / 100) ** 2, 1)} a {num(24.9 * (cm / 100) ** 2, 1)} kg.</p>
            </>
          );
        })() : <p className="form-note">Precisa de altura e peso.</p>}
      </Section>

      <Section title="Gasto de energia" note="Estimativa pela fórmula de Mifflin-St Jeor. O gasto real varia de pessoa para pessoa; acompanhe o peso por algumas semanas e ajuste.">
        {resting !== null && total !== null ? (
          <>
            <Big value={`${num(resting)} kcal`} label="em repouso, por dia (taxa metabólica basal)" />
            <div className="about__group">
              <span className="field__label">Quanto você se mexe</span>
              <div className="week week--pick" role="radiogroup" aria-label="Quanto você se mexe">
                {(Object.keys(ACTIVITY) as Activity[]).map((a) => (
                  <button key={a} type="button" role="radio" aria-checked={activity === a}
                    className={`chip ${activity === a ? 'chip--on' : ''}`} onClick={() => setActivity(a)}>{ACTIVITY[a].label}</button>
                ))}
              </div>
              <p className="form-note">{ACTIVITY[activity].hint}.</p>
            </div>
            <Big value={`${num(total)} kcal`} label="gasto total do dia" />
          </>
        ) : <p className="form-note">Precisa de sexo, idade, altura e peso.</p>}
      </Section>

      <Section title="Calorias para o seu objetivo"
        note={`Estimativa: ${DEFICIT} kcal a menos por dia dá perto de meio quilo por semana; ${SURPLUS} a mais é um ganho devagar, com menos gordura. Nunca abaixo do gasto em repouso. Para um plano de verdade, procure um nutricionista.`}>
        {targets ? (
          <>
            <ul className="formula__targets">
              {([['lose', 'Emagrecer', 'emagrecer'], ['keep', 'Manter', 'manter'], ['gain', 'Ganhar massa', 'ganhar massa']] as const).map(([key, title, what]) => (
                <li key={key}>
                  <span className="formula__target"><span>{title}</span><strong>{num(targets[key])} kcal</strong></span>
                  <Button variant="ghost" className="formula__use" aria-label={`Usar ${num(targets[key])} kcal para ${what}`} onClick={() => void useGoal(targets[key], what)}>Usar como meta</Button>
                </li>
              ))}
            </ul>
            {saved && <p className="formula__saved" role="status">{saved}</p>}
          </>
        ) : <p className="form-note">Precisa de sexo, idade, altura e peso.</p>}
      </Section>

      <Section title="Proteína e água" note="Estimativa para quem treina: 1,6 a 2,2 g de proteína por kg e 35 ml de água por kg. Calor e treino longo pedem mais água.">
        {kg !== null ? (
          <div className="formula__pair">
            <Big value={`${proteinRange(kg).min} a ${proteinRange(kg).max} g`} label="de proteína por dia" />
            <Big value={`${num(waterMl(kg) / 1000, 2)} L`} label="de água por dia" />
          </div>
        ) : <p className="form-note">Precisa do peso.</p>}
        <Link to="/agua" className="formula__link">Ajustar a meta de água</Link>
      </Section>

      <Section title="% de gordura pela fita" note="Estimativa pelo método da Marinha dos EUA. Meça a cintura na altura do umbigo, o pescoço logo abaixo do pomo de adão e o quadril na parte mais larga.">
        <div className={sex === 'feminino' ? 'formula__row3' : 'about__row'}>
          <Field label="Cintura (cm)" id="f-waist" inputMode="numeric" maxLength={3} value={waist} onChange={(e) => setWaist(digits(e.target.value))} />
          <Field label="Pescoço (cm)" id="f-neck" inputMode="numeric" maxLength={3} value={neck} onChange={(e) => setNeck(digits(e.target.value))} />
          {sex === 'feminino' && <Field label="Quadril (cm)" id="f-hip" inputMode="numeric" maxLength={3} value={hip} onChange={(e) => setHip(digits(e.target.value))} />}
        </div>
        {fat !== null ? <Big value={`${num(fat, 1)}%`} label="de gordura" />
          : sex === 'feminino' && Number(waist) && Number(neck) && !Number(hip) ? <p className="form-note">Falta o quadril.</p>
            : <p className="form-note">{sex ? 'Preencha as medidas.' : 'Escolha o sexo lá em cima.'}</p>}
      </Section>

      <Section title="Frequência cardíaca" note="Estimativa pela fórmula de Tanaka (208 − 0,7 × idade). Remédios para pressão mudam esses números.">
        {years !== null ? (() => {
          const h = heartRate(years);
          return (
            <>
              <Big value={`${h.max} bpm`} label="máxima" />
              <ul className="formula__list">
                <li><strong>{h.moderate[0]} a {h.moderate[1]} bpm</strong> moderado: dá para conversar</li>
                <li><strong>{h.vigorous[0]} a {h.vigorous[1]} bpm</strong> intenso: só frases curtas</li>
              </ul>
            </>
          );
        })() : <p className="form-note">Precisa da idade.</p>}
      </Section>

      <Section title="Carga máxima (1RM)" note="Estimativa pela fórmula de Epley, com uma série feita até perto da falha. Não tente a carga máxima sem alguém do lado.">
        <div className="about__row">
          <Field label="Carga (kg)" id="f-load" inputMode="decimal" maxLength={5} value={load} onChange={(e) => setLoad(decimal(e.target.value))} />
          <Field label="Repetições" id="f-reps" inputMode="numeric" maxLength={2} value={reps} onChange={(e) => setReps(digits(e.target.value))} />
        </div>
        {oneRm !== null ? (
          <>
            <Big value={`${num(oneRm)} kg`} label="em uma repetição" />
            <p className="form-note">80% para 8 repetições: {num(Math.round(oneRm * 0.8))} kg. 70% para 12: {num(Math.round(oneRm * 0.7))} kg.</p>
          </>
        ) : Number(reps) > 12 ? <p className="form-note">Acima de 12 repetições a conta perde a precisão.</p>
          : <p className="form-note">Use uma série que você fez no treino.</p>}
      </Section>

      <Section title="Tempo até o peso" note="Estimativa com 7700 kcal por quilo. O corpo se adapta, então o ritmo costuma desacelerar com o tempo.">
        <Field label="Peso que você quer (kg)" id="f-target" inputMode="decimal" maxLength={5} value={target} onChange={(e) => setTarget(decimal(e.target.value))} />
        {weeks !== null && kg !== null && goalKg !== null ? (
          weeks === 0 ? <p className="form-note">Você já está nesse peso.</p> : (
            <Big value={`${weeks} semanas`}
              label={goalKg < kg ? `comendo ${DEFICIT} kcal a menos por dia` : `comendo ${SURPLUS} kcal a mais por dia`} />
          )
        ) : <p className="form-note">{kg === null ? 'Precisa do seu peso lá em cima.' : 'Diga o peso que você quer.'}</p>}
      </Section>
    </Screen>
  );
}
