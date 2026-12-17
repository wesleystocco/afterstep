import type { GymMember } from './api';

/** Planos comerciais (ver docs/COMERCIAL.md). O limite é de alunos cadastrados com acesso ativo. */
export const PLANS = [
  { key: 'start', label: 'Start', seats: 100 },
  { key: 'pro', label: 'Pro', seats: 300 },
  { key: 'business', label: 'Business', seats: 500 },
  { key: 'enterprise', label: 'Enterprise', seats: 1000 },
] as const;
export const planLabel = (key: string | null): string => PLANS.find((p) => p.key === key)?.label ?? 'Plano';

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Faixa de uma hora com mais check-ins ("18h às 19h"); null sem nenhum. */
export function peakHours(byHour: number[]): string | null {
  const max = Math.max(0, ...byHour);
  if (max === 0) return null;
  const h = byHour.indexOf(max);
  return `${h}h às ${(h + 1) % 24}h`;
}

export const engagement = (o: { members: number; active: number }): number =>
  o.members > 0 ? Math.round((o.active / o.members) * 100) : 0;

const lastSeen = (m: GymMember): number | null => {
  const times = [m.last_workout_at, m.last_checkin_at].filter((t): t is string => !!t).map((t) => new Date(t).getTime());
  return times.length ? Math.max(...times) : null;
};

/** Alunos sem treino nem check-in há `days` dias ou mais (ou nunca), o mais sumido primeiro. */
export function inactiveMembers(members: GymMember[], now: Date = new Date(), days = 14): GymMember[] {
  const limit = now.getTime() - days * DAY;
  return members
    .filter((m) => m.role === 'student' && (lastSeen(m) ?? 0) <= limit)
    .sort((a, b) => (lastSeen(a) ?? 0) - (lastSeen(b) ?? 0));
}

export function lastSeenText(m: GymMember, now: Date = new Date()): string {
  const seen = lastSeen(m);
  if (seen === null) return 'Ainda não treinou';
  const ago = Math.round((startOfDay(now) - startOfDay(new Date(seen))) / DAY);
  const trained = m.last_workout_at && new Date(m.last_workout_at).getTime() === seen;
  if (ago <= 0) return trained ? 'Treinou hoje' : 'Veio hoje';
  if (ago === 1) return trained ? 'Treinou ontem' : 'Veio ontem';
  return `Última vez há ${ago} dias`;
}

/** Endereço que o QR da recepção abre: check-in na hora, ou o cadastro com o código já preenchido. */
export const checkinUrl = (code: string, base: string): string => `${base.replace(/#.*$/, '').replace(/\/?$/, '/')}#/academia/checkin/${code}`;
