import { Link } from 'react-router-dom';
import type { Profile } from '../db/types';
import { GlassCard } from '../ui/GlassCard';
import { FITNESS_LABEL, FOCUS_OPTIONS, SEX_LABEL } from './about';
import { ageFrom, isEnabled } from './profile';

/** Resumo de "Sobre você" no Perfil, com o caminho para mudar. Hábitos só aparecem com Dados de saúde. */
export function AboutCard({ profile }: { profile: Profile | null }) {
  const focus = FOCUS_OPTIONS.find((f) => f.value === profile?.preferences?.focus)?.title;
  const age = ageFrom(profile?.birth_year);
  const habits = isEnabled(profile ?? undefined, 'health') ? profile?.habits : null;
  const rows: Array<[string, string]> = [
    ['Você é', profile?.sex ? SEX_LABEL[profile.sex] : 'Não respondido'],
    ['Idade', age !== null ? `${age} anos` : 'Não respondida'],
    ['Condicionamento', profile?.fitness ? FITNESS_LABEL[profile.fitness] : 'Não respondido'],
    ['Foco do treino', focus ?? 'Equilibrado'],
  ];
  if (isEnabled(profile ?? undefined, 'body') && profile?.height_cm) rows.push(['Altura', `${profile.height_cm} cm`]);
  if (habits) {
    if (typeof habits.smoker === 'boolean') rows.push(['Fuma', habits.smoker ? 'Sim' : 'Não']);
    if (habits.alcohol) rows.push(['Álcool', { nao: 'Não', as_vezes: 'Às vezes', frequente: 'Com frequência' }[habits.alcohol]]);
  }
  return (
    <GlassCard className="about-card">
      <h2 className="about__title">Sobre você</h2>
      <dl className="about-card__list">
        {rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <Link to="/sobre-voce" state={{ from: '/perfil', mode: 'edit' }} className="pill-link">Editar sobre você</Link>
    </GlassCard>
  );
}
