import { adminErrorText, guard, guardVoid, type Result } from '../admin/admin';
import { supabase } from '../lib/supabase';
import { gymErrorText, refreshGym, type GymRole } from './gym';

/** Erros já em português claro, prontos para a tela. */
const plain = async <T>(p: Promise<Result<T>>): Promise<Result<T>> => {
  const r = await p;
  return r.ok ? r : { ok: false, error: gymErrorText(r.error) };
};

export interface GymOverview {
  members: number; students: number; coaches: number; new_members: number;
  active: number; workouts: number; checkins: number; by_hour: number[]; by_weekday: number[];
}
export interface GymMember {
  user_id: string; name: string; role: GymRole; joined_at: string;
  last_workout_at: string | null; last_checkin_at: string | null; avatar?: string | null;
}
export interface CoachStudent {
  user_id: string; name: string; last_workout_at: string | null; workouts_30d: number;
  avatar?: string | null;
  /** Nome do professor que atende o aluno hoje (null: ninguém). */
  coach_today?: string | null;
  /** Quem atende hoje é você. */
  mine_today?: boolean;
}
export interface StudentWorkout { started_at: string; routine_name: string; sets: number; best_load: number | null }
export interface AdminGym {
  id: string; name: string; plan: string; seat_limit: number; members: number; join_code: string; created_at: string;
  /** Quem entrou como dono (null: ninguém ainda). */
  owner_name?: string | null;
  /** Convite de dono ainda sem uso. */
  owner_invite?: string | null;
  /** Da 0013 em diante: marca e movimento (sem nenhum dado de treino). */
  palette?: string | null;
  logo_url?: string | null;
  coaches?: number;
  students?: number;
  checkins_30d?: number;
  active_30d?: number;
}
export type InviteRole = 'coach' | 'student';
export interface GymInvite { code: string; role: InviteRole; max_uses: number; uses: number; revoked: boolean; created_at: string; created_by_name: string }
export interface GymCoach { user_id: string; name: string; avatar: string | null; bio: string | null; cref: string | null }

/** Erros das funções do admin: dizem o motivo (sessão, permissão, SQL faltando, internet). */
const adm = async <T>(p: Promise<Result<T>>): Promise<Result<T>> => {
  const r = await p;
  return r.ok ? r : { ok: false, error: adminErrorText(r.error) };
};

const after = async <T>(r: Result<T>): Promise<Result<T>> => { if (r.ok) await refreshGym(); return r; };

export const joinGym = async (code: string) => after(await plain(guard<string>(() => supabase.rpc('join_gym', { p_code: code.trim().toUpperCase() }))));
export const leaveGym = async () => after(await plain(guardVoid(() => supabase.rpc('leave_gym'))));
export const setSharing = async (share: boolean) => after(await plain(guardVoid(() => supabase.rpc('gym_set_sharing', { p_share: share }))));
export const checkIn = (code?: string) => plain(guard<string>(() => supabase.rpc('gym_checkin', code ? { p_code: code } : {})));

export const gymOverview = (days = 30) => plain(guard<GymOverview>(() => supabase.rpc('gym_overview', { p_days: days })));
export const gymMembers = () => plain(guard<GymMember[]>(() => supabase.rpc('gym_members_list')));
export const setMemberRole = (userId: string, role: 'student' | 'coach') =>
  plain(guardVoid(() => supabase.rpc('gym_set_role', { p_user: userId, p_role: role })));
export const removeMember = (userId: string) => plain(guardVoid(() => supabase.rpc('gym_remove_member', { p_user: userId })));
/** logo: undefined mantém, '' tira, data:image/... troca. */
export const setBrand = async (name: string, palette: string, logo?: string) =>
  after(await plain(guardVoid(() => supabase.rpc('gym_set_brand', { p_name: name, p_palette: palette, p_logo: logo ?? null }))));
export const gymInvites = () => plain(guard<GymInvite[]>(() => supabase.rpc('gym_invites_list')));
export const createInvite = (role: InviteRole, uses: number) => plain(guard<string>(() => supabase.rpc('gym_create_invite', { p_role: role, p_uses: uses })));
export const revokeInvite = (code: string) => plain(guardVoid(() => supabase.rpc('gym_revoke_invite', { p_code: code })));
export const gymCoaches = () => plain(guard<GymCoach[]>(() => supabase.rpc('gym_coaches')));
export const myCoachToday = async (): Promise<Result<GymCoach | null>> => {
  const r = await plain(guard<GymCoach[]>(() => supabase.rpc('my_coach_today')));
  return r.ok ? { ok: true, data: r.data?.[0] ?? null } : r;
};
export const rotateCode = async () => after(await plain(guard<string>(() => supabase.rpc('gym_rotate_code'))));

export const coachStudents = () => plain(guard<CoachStudent[]>(() => supabase.rpc('coach_students')));
export const studentWorkouts = (studentId: string) =>
  plain(guard<StudentWorkout[]>(() => supabase.rpc('coach_student_workouts', { p_student: studentId, p_limit: 8 })));
export const claimStudent = (studentId: string) => plain(guardVoid(() => supabase.rpc('coach_claim_student', { p_student: studentId })));
export const releaseStudent = (studentId: string) => plain(guardVoid(() => supabase.rpc('coach_release_student', { p_student: studentId })));
export const sendRoutine = (routineId: string, studentId: string) =>
  plain(guard<string>(() => supabase.rpc('coach_send_routine', { p_routine: routineId, p_student: studentId })));

export const adminListGyms = () => adm(guard<AdminGym[]>(() => supabase.rpc('admin_list_gyms')));
/** Cria a academia e devolve o convite do dono (1 uso). */
export const adminCreateGym = (name: string, plan: string, seats: number) =>
  adm(guard<string>(() => supabase.rpc('admin_create_gym', { p_name: name, p_plan: plan, p_seats: seats })));
export const adminOwnerInvite = (gymId: string) => adm(guard<string>(() => supabase.rpc('admin_owner_invite', { p_gym: gymId })));
export const adminUpdateGymPlan = (gymId: string, plan: string, seats: number) =>
  adm(guardVoid(() => supabase.rpc('admin_update_gym_plan', { p_gym: gymId, p_plan: plan, p_seats: seats })));
/** Nome, paleta e logo de qualquer academia (logo: undefined mantém, '' tira). */
export const adminUpdateGym = (gymId: string, name: string, palette: string, logo?: string) =>
  adm(guardVoid(() => supabase.rpc('admin_update_gym', { p_gym: gymId, p_name: name, p_palette: palette, p_logo: logo ?? null })));

/** Cardápio de exemplo que o professor monta e manda (0012). O aluno lê em Nutrição. */
export const sendMealPlan = (studentId: string, plan: unknown, note: string) =>
  plain(guard<string>(() => supabase.rpc('coach_send_meal_plan', { p_student: studentId, p_plan: plan, p_note: note.trim() || null })));
export interface CoachMealPlan { id: string; plan: unknown; note: string | null; created_at: string; coach_name: string }
export const myMealPlans = () => guard<CoachMealPlan[]>(() => supabase.rpc('my_meal_plans'));
export const dismissMealPlan = (id: string) => guardVoid(() => supabase.rpc('dismiss_meal_plan', { p_id: id }));
