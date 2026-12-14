/* A visitor's phone in ministry time: no account, just tonight's code.
   With Supabase it reads the room and answers through live_guest_room()
   and live_guest_answer(), which take the code and nothing else; in the
   demo the room is in this browser's storage, so /v in another tab reads
   it there and answers the way a student's phone does. */
import { createClient } from '@supabase/supabase-js';
import { demoLive } from '@/lib/data/demo-live';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from '@/lib/env';
import { GUEST_PREFIX, guestCodeNorm, type LiveRoom, type LiveValue } from '@/lib/live';

export interface GuestRoom {
  night: string;
  ministry: string;
  room: LiveRoom | null;
}

export interface GuestSend {
  guest: string;
  name: string;
  act: string;
  side: 0 | 1;
  value: LiveValue;
}

export interface GuestLink {
  /** The room for this code, or null when it isn't open tonight. */
  room(code: string): Promise<GuestRoom | null>;
  answer(code: string, a: GuestSend): Promise<void>;
}

function supabaseGuest(): GuestLink {
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  return {
    async room(code) {
      const r = await db.rpc('live_guest_room', { p_code: code });
      if (r.error) throw new Error(r.error.message);
      return (r.data as GuestRoom | null) ?? null;
    },
    async answer(code, a) {
      const r = await db.rpc('live_guest_answer', { p_code: code, p_guest: a.guest, p_name: a.name, p_activity: a.act, p_side: a.side, p_answer: a.value });
      if (r.error) throw new Error(r.error.message);
    }
  };
}

const LIVE_KEY = 'squadrise_live_v1';
const demoGuest: GuestLink = {
  async room(code) {
    const want = guestCodeNorm(code);
    if (!want) return null;
    try {
      const all = JSON.parse(localStorage.getItem(LIVE_KEY) || '{}') as Record<string, { room: LiveRoom | null }>;
      const hit = Object.entries(all).find(([, n]) => n.room?.guestCode && guestCodeNorm(n.room.guestCode) === want);
      if (!hit) return null;
      const name = (JSON.parse(localStorage.getItem('squadrise_demo_v1') ?? '{}') as { config?: { ministryName?: string } }).config?.ministryName ?? 'Ministry time';
      return { night: hit[0], ministry: name, room: hit[1].room };
    } catch {
      return null;
    }
  },
  async answer(code, a) {
    const r = await demoGuest.room(code);
    if (!r?.room || r.room.open !== a.act) throw new Error('That one isn’t open right now.');
    await demoLive.answer(r.night, { act: a.act, member: GUEST_PREFIX + a.guest, name: a.name, nick: a.name, side: a.side, at: Date.now(), value: a.value });
  }
};

export const guestLink = (): GuestLink => (isSupabaseConfigured() ? supabaseGuest() : demoGuest);

const ID_KEY = 'squadrise_guest';
/** This browser's visitor id and name for tonight, kept so a reload doesn't
 *  make them someone new. */
export function readGuest(): { id: string; name: string } {
  try {
    const v = JSON.parse(localStorage.getItem(ID_KEY) || 'null') as { id?: string; name?: string } | null;
    if (v?.id) return { id: v.id, name: v.name ?? '' };
  } catch {
    /* a fresh one below */
  }
  const id = crypto.randomUUID();
  saveGuest({ id, name: '' });
  return { id, name: '' };
}
export function saveGuest(g: { id: string; name: string }) {
  try {
    localStorage.setItem(ID_KEY, JSON.stringify(g));
  } catch {
    /* fine for tonight */
  }
}
