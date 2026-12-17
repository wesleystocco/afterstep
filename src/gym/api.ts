import { guard, guardVoid, type Result } from '../admin/admin';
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
  last_workout_at: string | null; last_checkin_at: string | null;
}
export interface CoachStudent { user_id: string; name: string; last_workout_at: string | null; workouts_30d: number }
export interface StudentWorkout { started_at: string; routine_name: string; sets: number; best_load: number | null }
export interface AdminGym { id: string; name: string; plan: string; seat_limit: number; members: number; join_code: string; created_at: string }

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
export const updateBrand = async (name: string, color: string, logoUrl: string | null) =>
  after(await plain(guardVoid(() => supabase.rpc('gym_update_brand', { p_name: name, p_color: color, p_logo_url: logoUrl }))));
export const rotateCode = async () => after(await plain(guard<string>(() => supabase.rpc('gym_rotate_code'))));

export const coachStudents = () => plain(guard<CoachStudent[]>(() => supabase.rpc('coach_students')));
export const studentWorkouts = (studentId: string) =>
  plain(guard<StudentWorkout[]>(() => supabase.rpc('coach_student_workouts', { p_student: studentId, p_limit: 8 })));
export const sendRoutine = (routineId: string, studentId: string) =>
  plain(guard<string>(() => supabase.rpc('coach_send_routine', { p_routine: routineId, p_student: studentId })));

export const adminListGyms = () => plain(guard<AdminGym[]>(() => supabase.rpc('admin_list_gyms')));
export const adminCreateGym = (name: string, plan: string, seats: number, ownerId: string) =>
  plain(guard<string>(() => supabase.rpc('admin_create_gym', { p_name: name, p_plan: plan, p_seats: seats, p_owner: ownerId })));
export const adminUpdateGymPlan = (gymId: string, plan: string, seats: number) =>
  plain(guardVoid(() => supabase.rpc('admin_update_gym_plan', { p_gym: gymId, p_plan: plan, p_seats: seats })));
