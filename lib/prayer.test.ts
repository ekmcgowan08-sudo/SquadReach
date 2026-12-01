import { describe, expect, it } from 'vitest';
import { prayerMine, prayerReadable, prayerRouteOwner, prayerTakeable, prayerWaiting } from '@/lib/prayer';
import type { Membership, MinistryData, PrayerQueued } from '@/lib/types/model';

const who = (displayName: string, persona: Membership['persona'], mode: Membership['mode'] = 'demo'): Membership => ({
  mode, persona, role: null, displayName, firstName: displayName.split(' ')[0], initials: 'X', membershipId: mode === 'supabase' ? 'm-' + displayName : null, orgId: null, teamId: null, studentName: null
});
const q = (p: Partial<PrayerQueued>): PrayerQueued => ({ id: 'q', who: 'Isaac Smith', meta: '', body: 'secret', at: 0, ...p });

describe('who reads a prayer request', () => {
  it('in the demo: only the leader who has it, and anyone takes one nobody has', () => {
    const mike = who('Pastor Mike', 'leader');
    const renee = who('Renee Boyd', 'owner');
    const dana = who('Dana Leader', 'leader');
    const his = q({ owner: 'Pastor Mike' });
    expect([prayerMine(his, mike), prayerReadable(his, mike)]).toEqual([true, true]);
    expect([prayerReadable(his, dana), prayerTakeable(his, dana)]).toEqual([false, false]);
    expect(prayerTakeable(his, renee)).toBe(true);
    expect(prayerTakeable(q({ owner: null }), dana)).toBe(true);
  });

  it('with Supabase: whatever the database said', () => {
    const me = who('Pastor Mike', 'leader', 'supabase');
    expect(prayerReadable(q({ sealed: true, owner: 'Pastor Mike' }), me)).toBe(false);
    expect(prayerMine(q({ mine: true, owner: 'Pastor Mike' }), me)).toBe(true);
    expect(prayerReadable(q({ sealed: false, mine: false }), me)).toBe(true);
  });

  it('says how long an untaken one has waited, once it has been a day', () => {
    const H = 3_600_000;
    expect(prayerWaiting(0, 23 * H)).toBeNull();
    expect(prayerWaiting(0, 25 * H)).toBe('waiting a day');
    expect(prayerWaiting(0, 73 * H)).toBe('waiting 3 days');
  });
  it('files a new one with the prayer lead, when there is one', () => {
    const d = (route: MinistryData['prayerRoute']) => ({ prayerRoute: route }) as MinistryData;
    expect(prayerRouteOwner(d(null), who('Ellison Reid', 'member'))).toEqual({});
    expect(prayerRouteOwner(d({ id: 'Pastor Mike', name: 'Pastor Mike' }), who('Ellison Reid', 'member'))).toEqual({ owner: 'Pastor Mike', ownerId: 'Pastor Mike', mine: false });
    expect(prayerRouteOwner(d({ id: 'Pastor Mike', name: 'Pastor Mike' }), who('Pastor Mike', 'leader')).mine).toBe(true);
    expect(prayerRouteOwner(d({ id: 'm-Pat', name: 'Pat' }), who('Pat', 'leader', 'supabase')).mine).toBe(true);
    expect(prayerRouteOwner(d({ id: 'm-Pat', name: 'Pat' }), who('Lou', 'leader', 'supabase')).mine).toBe(false);
  });
});
