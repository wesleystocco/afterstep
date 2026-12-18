import { Link } from 'react-router-dom';
import type { Sex } from '../db/types';
import { ageFrom } from '../profile/profile';
import { GlassCard } from '../ui/GlassCard';
import { Icon } from '../ui/icons';
import { BmiGauge } from './charts';
import { activityFromDays, bmi, bmiBand, proteinRange, restingKcal, totalKcal, waterMl } from './formulas';
import './formulas.css';

const num = (n: number, digits = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const litres = (ml: number) => `${num(ml / 1000, ml % 1000 ? (ml % 100 ? 2 : 1) : 0)} L`;

export interface NumbersPanelProps {
  kg: number;
  cm: number | null | undefined;
  sex: Sex | null | undefined;
  birthYear: number | null | undefined;
  daysPerWeek: number | null | undefined;
  className?: string;
}

/** Resumo das fórmulas em Corpo, logo abaixo do peso. O toque leva à tela completa, com os desenhos. */
export function NumbersPanel({ kg, cm, sex, birthYear, daysPerWeek, className = '' }: NumbersPanelProps) {
  const age = ageFrom(birthYear);
  const years = age !== null && age >= 12 && age <= 100 ? age : null;
  const value = cm ? bmi(kg, cm) : null;
  const band = value !== null ? bmiBand(value, years) : null;
  const keep = sex && years !== null && cm
    ? totalKcal(restingKcal({ sex, kg, cm, age: years }), activityFromDays(daysPerWeek))
    : null;
  const protein = proteinRange(kg);

  return (
    <GlassCard className={`numbers ${className}`.trim()}>
      <section aria-labelledby="numbers-title" className="numbers__body">
        <div className="numbers__head">
          <h2 id="numbers-title" className="numbers__title">Seus números</h2>
          <span className="form-note">Estimativas</span>
        </div>
        <div className="numbers__row">
          {value !== null
            ? <BmiGauge value={value} band={band?.label ?? null} small />
            : <p className="form-note numbers__missing">Falta a altura para a conta do peso ideal.</p>}
          <dl className="numbers__list">
            {keep !== null && (
              <div><dt>Para manter o peso</dt><dd>{num(keep)} <small>kcal/dia</small></dd></div>
            )}
            <div><dt>Proteína</dt><dd>{protein.min} a {protein.max} g</dd></div>
            <div><dt>Água</dt><dd>{litres(waterMl(kg))}</dd></div>
          </dl>
        </div>
        <Link to="/formulas" className="numbers__link">
          Ver todas as fórmulas <Icon name="chevron-right" size={16} />
        </Link>
      </section>
    </GlassCard>
  );
}
