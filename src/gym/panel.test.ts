import { checkinUrl, engagement, inactiveMembers, lastSeenText, peakHours, PLANS } from './panel';
import type { GymMember } from './api';

const now = new Date('2026-12-17T15:00:00');
const member = (name: string, workout: string | null, checkin: string | null = null, role: GymMember['role'] = 'student'): GymMember => ({
  user_id: name, name, role, joined_at: '2026-10-01T10:00:00Z', last_workout_at: workout, last_checkin_at: checkin,
});

describe('owner panel helpers', () => {
  it('names the busiest hour window', () => {
    const hours = Array(24).fill(0);
    hours[18] = 12; hours[7] = 9; hours[19] = 3;
    expect(peakHours(hours)).toBe('18h às 19h');
    expect(peakHours(Array(24).fill(0))).toBeNull();
  });
  it('gives engagement as a whole percent of members', () => {
    expect(engagement({ members: 247, active: 183 })).toBe(74);
    expect(engagement({ members: 0, active: 0 })).toBe(0);
  });
  it('lists students missing for 14 days or more, the longest gone first, never the owner or coaches', () => {
    const list = [
      member('Ana', '2026-12-15T10:00:00'),
      member('Bia', '2026-11-20T10:00:00', '2026-11-25T10:00:00'),
      member('Caio', null),
      member('Dono', null, null, 'owner'),
      member('Prof', null, null, 'coach'),
    ];
    expect(inactiveMembers(list, now).map((m) => m.name)).toEqual(['Caio', 'Bia']);
  });
  it('says when the person was last seen', () => {
    expect(lastSeenText(member('A', '2026-12-17T08:00:00'), now)).toBe('Treinou hoje');
    expect(lastSeenText(member('A', '2026-12-16T08:00:00'), now)).toBe('Treinou ontem');
    expect(lastSeenText(member('A', '2026-12-01T08:00:00', '2026-12-10T08:00:00'), now)).toBe('Última vez há 7 dias');
    expect(lastSeenText(member('A', null), now)).toBe('Ainda não treinou');
  });
  it('builds the link the front desk QR opens', () => {
    expect(checkinUrl('AB12CD34', 'https://afterstep-eta.vercel.app/')).toBe('https://afterstep-eta.vercel.app/#/academia/checkin/AB12CD34');
  });
  it('has the plans with their student limits', () => {
    expect(PLANS.map((p) => [p.key, p.seats])).toEqual([['start', 100], ['pro', 300], ['business', 500], ['enterprise', 1000]]);
  });
});
