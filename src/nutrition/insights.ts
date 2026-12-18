import type { Goal, MealEntry } from '../db/types';
import { formatLiters } from '../lib/format';
import { entryTags, type Goals } from './nutrition';

/**
 * "Seu dia": avisos que comparam o que a pessoa registrou com as metas que ela mesma definiu.
 * Explicam números (quanto passou, quanto açúcar, quanto álcool) e dão um próximo passo simples.
 * Não prescrevem dieta nem prometem resultado.
 */
export interface Insight {
  id: string;
  tone: 'alerta' | 'dica' | 'bom';
  title: string;
  text: string;
}

export interface InsightInput {
  entries: MealEntry[];
  goals: Goals;
  goal: Goal | null;
  waterMl: number;
  waterGoalMl: number;
  /** O dia mostrado é hoje (água e "ainda dá tempo" só fazem sentido hoje). */
  isToday: boolean;
  hour: number;
  /** Dias desde o último treino; null quando nunca treinou no app. */
  daysSinceWorkout: number | null;
  /** Média da semana, só dos dias com registro. */
  week: { daysLogged: number; avgKcal: number } | null;
}

const int = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const kcalText = (n: number) => int.format(Math.round(n));
const volume = (ml: number) => (ml < 1000 ? `${Math.round(ml)} ml` : formatLiters(ml));
const sum = (list: MealEntry[], pick: (e: MealEntry) => number) => list.reduce((a, e) => a + pick(e), 0);

const MAX_SHOWN = 4;
const SUGAR_LIMIT_G = 50;

export function dayInsights(input: InsightInput): Insight[] {
  const { entries, goals, goal, isToday, hour } = input;
  const out: Insight[] = [];
  const add = (i: Insight) => out.push(i);
  const losing = goal === 'emagrecimento';
  const gaining = goal === 'hipertrofia' || goal === 'forca';
  const dayOver = !isToday || hour >= 19;
  const kcal = sum(entries, (e) => e.kcal);
  const protein = sum(entries, (e) => e.protein_g);
  const tagged = (tag: string) => entries.filter((e) => entryTags(e.name).includes(tag as never));

  if (goals.kcal !== null && kcal - goals.kcal > Math.max(100, goals.kcal * 0.05)) {
    add({
      id: 'acima', tone: 'alerta', title: `Passou ${kcalText(kcal - goals.kcal)} kcal da meta`,
      text: losing
        ? 'Para emagrecer, o que pesa é a média da semana. Amanhã, tente voltar para perto da meta.'
        : 'Passar um dia acontece; o que conta é a média da semana.',
    });
  }

  const { week } = input;
  if (week && goals.kcal !== null && week.daysLogged >= 3 && week.avgKcal - goals.kcal > 150) {
    add({
      id: 'semana', tone: 'alerta', title: 'Semana acima da meta',
      text: `Média de ${kcalText(week.avgKcal)} kcal por dia nos ${week.daysLogged} dias registrados, ${kcalText(week.avgKcal - goals.kcal)} acima da meta.`,
    });
  }

  const sweetDrinks = tagged('acucar').filter((e) => e.unit === 'ml');
  const sugar = Math.round(sum(sweetDrinks, (e) => e.carbs_g));
  if (sugar >= 25) {
    add({
      id: 'acucar', tone: sugar >= SUGAR_LIMIT_G ? 'alerta' : 'dica', title: `${sugar} g de açúcar em bebidas`,
      text: `Foram ${volume(sum(sweetDrinks, (e) => e.grams))} de bebidas com açúcar. A OMS recomenda menos de ${SUGAR_LIMIT_G} g de açúcar livre por dia. `
        + (losing ? 'Bebida doce soma calorias e quase não mata a fome: a versão zero ou água ajudam.' : 'A versão zero ou água ajudam a baixar.'),
    });
  }

  const alcohol = tagged('alcool');
  const alcoholKcal = sum(alcohol, (e) => e.kcal);
  if (alcoholKcal > 0) {
    add({
      id: 'alcool', tone: alcoholKcal >= 300 ? 'alerta' : 'dica', title: `${kcalText(alcoholKcal)} kcal em bebida alcoólica`,
      text: `Foram ${volume(sum(alcohol.filter((e) => e.unit === 'ml'), (e) => e.grams))}. O álcool soma calorias e não mata a fome`
        + (losing ? ': para emagrecer, é dos primeiros pontos a rever.' : '.'),
    });
  }

  const heavy = entries.filter((e) => entryTags(e.name).some((t) => t === 'frito' || t === 'ultra' || t === 'lanche'));
  if (heavy.length >= 2) {
    add({
      id: 'frituras', tone: heavy.length >= 3 ? 'alerta' : 'dica', title: `${heavy.length} itens de fritura, fast food ou ultraprocessado`,
      text: (losing ? 'São os que mais somam calorias em pouca comida. ' : '')
        + 'Troque um deles amanhã por comida simples: arroz, feijão, carne ou ovo e salada.',
    });
  }

  if (goals.kcal !== null && gaining && dayOver && goals.kcal - kcal > 300) {
    add({
      id: 'abaixo', tone: 'dica', title: `Faltaram ${kcalText(goals.kcal - kcal)} kcal da meta`,
      text: 'Para ganhar massa, comer bem menos que a meta atrapalha o resultado do treino.',
    });
  }

  const sweets = sum(tagged('doce'), (e) => e.kcal);
  if (sweets >= 300) {
    add({ id: 'doces', tone: 'dica', title: `${kcalText(sweets)} kcal em doces`, text: 'Doce cabe no dia; só vale ver se não está tomando o lugar das refeições.' });
  }

  if (goals.protein !== null && dayOver && entries.length > 0 && protein < goals.protein * 0.8) {
    add({
      id: 'proteina', tone: 'dica', title: `Faltaram ${kcalText(goals.protein - protein)} g de proteína`,
      text: 'Ovos, frango, carne, peixe, iogurte ou feijão ajudam a chegar lá.',
    });
  }

  if (isToday && input.waterMl < input.waterGoalMl) {
    add({
      id: 'agua', tone: 'dica', title: `Faltam ${volume(input.waterGoalMl - input.waterMl)} de água`,
      text: 'Deixe uma garrafa por perto e beba aos poucos ao longo do dia.',
    });
  }

  const { daysSinceWorkout } = input;
  if (daysSinceWorkout === null || daysSinceWorkout >= 3) {
    add({
      id: 'mover', tone: 'dica',
      title: daysSinceWorkout === null ? 'Que tal mexer o corpo hoje?' : `Seu último treino foi há ${daysSinceWorkout} dias`,
      text: losing
        ? 'Para emagrecer, comida e movimento andam juntos. Até uma caminhada de 30 minutos conta.'
        : 'Uma caminhada de 30 minutos já conta.',
    });
  }

  const alerts = out.some((i) => i.tone === 'alerta');
  if (!alerts && goals.kcal !== null && entries.length >= 3 && Math.abs(kcal - goals.kcal) <= goals.kcal * 0.1) {
    add({ id: 'bom', tone: 'bom', title: 'Dia dentro da meta', text: 'Calorias perto do que você definiu. Continue assim.' });
  }

  if (goals.kcal === null) {
    add({ id: 'sem-meta', tone: 'dica', title: 'Defina sua meta de calorias', text: 'Com a meta, o app mostra quando o dia passou do ponto e quanto falta.' });
  }

  const rank = { alerta: 0, bom: 1, dica: 2 } as const;
  return out.map((i, at) => ({ i, at })).sort((a, b) => rank[a.i.tone] - rank[b.i.tone] || a.at - b.at).map((x) => x.i).slice(0, MAX_SHOWN);
}
