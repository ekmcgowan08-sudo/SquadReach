'use client';
/* /v — a visitor without the app in ministry time. Type the code on the
   screen, a first name, and the phone follows the room like a student's:
   one big way to answer whatever's open. No account, nothing kept but a
   random id for tonight in this browser. */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { LiveActivityView, Waiting, myRank } from '@/components/live/student';
import { Btn, Icon } from '@/components/ui';
import { guestLink, readGuest, saveGuest, type GuestRoom } from '@/lib/data/guest-live';
import { GUEST_PREFIX, guestCodeNorm, guestName, sideFor, type LiveAnswer, type LiveValue } from '@/lib/live';
import { useNow } from '@/lib/use-now';

const noop = () => () => {};

export function GuestLive({ initialCode }: { initialCode: string }) {
  const client = useSyncExternalStore(noop, () => true, () => false);
  return client ? <Guest initialCode={initialCode} /> : <Waiting icon="ph-circle-notch" title="Joining…" sub="" spin />;
}

function Guest({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState(guestCodeNorm(initialCode));
  const [typed, setTyped] = useState(initialCode);
  const [me, setMe] = useState(readGuest);
  const [draftName, setDraftName] = useState(me.name);
  const [r, setR] = useState<GuestRoom | 'none' | null>(null);
  const [sent, setSent] = useState<Record<string, LiveAnswer>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const now = useNow(true, 500);

  /* The room, about once a second, the way a cast screen reads it. */
  useEffect(() => {
    if (!code) return;
    const link = guestLink();
    let done = false;
    let t = 0;
    const tick = async () => {
      try {
        const res = await link.room(code);
        if (!done) setR(res ?? 'none');
      } catch {
        /* a dropped read keeps the last picture */
      }
      if (!done) t = window.setTimeout(tick, 1000);
    };
    void tick();
    return () => {
      done = true;
      window.clearTimeout(t);
    };
  }, [code]);

  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const c = guestCodeNorm(typed);
    if (!c) return;
    setR(null);
    setCode(c);
  };

  if (!code || r === 'none')
    return (
      <form onSubmit={join} className="sr-card flex flex-col gap-4 px-5 py-6">
        <div className="text-[20px] font-medium text-neutral-100">Type the code on the screen</div>
        <div className="text-[13px] leading-[1.5] text-neutral-400">It looks like GRACE 4821. No app or account needed — you play along on this phone tonight.</div>
        <input className="input text-center text-[20px] font-semibold uppercase tracking-[.12em]" autoCapitalize="characters" autoComplete="off" maxLength={16} value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="The code on the screen" placeholder="GRACE 4821" />
        {r === 'none' ? (
          <p role="alert" className="text-[12.5px] text-[oklch(0.8_0.09_24)]">
            That code isn’t open right now. Check the screen — a leader turns it on for the night.
          </p>
        ) : null}
        <Btn type="submit" className="min-h-[52px] justify-center text-[15px]" disabled={!guestCodeNorm(typed)}>
          Join
        </Btn>
      </form>
    );
  if (!r) return <Waiting icon="ph-circle-notch" title="Joining…" sub="" spin />;

  const ministry = r.ministry;
  if (!me.name)
    return (
      <form
        className="sr-card flex flex-col gap-4 px-5 py-6"
        onSubmit={(e) => {
          e.preventDefault();
          const name = guestName(draftName);
          if (!name) return;
          const next = { ...me, name };
          saveGuest(next);
          setMe(next);
        }}
      >
        <div className="text-[12px] font-semibold uppercase tracking-[.12em] text-accent-300">{ministry}</div>
        <div className="text-[20px] font-medium text-neutral-100">What’s your first name?</div>
        <div className="text-[13px] leading-[1.5] text-neutral-400">It’s what the screen calls you tonight. Just a first name — keep it kind.</div>
        <input className="input text-[17px]" maxLength={12} autoComplete="given-name" value={draftName} onChange={(e) => setDraftName(e.target.value)} aria-label="Your first name" />
        <Btn type="submit" className="min-h-[52px] justify-center text-[15px]" disabled={!guestName(draftName)}>
          I’m in
        </Btn>
      </form>
    );

  const room = r.room;
  const member = GUEST_PREFIX + me.id;
  const head = (
    <div className="flex items-center gap-2 text-[12px] text-neutral-500">
      <Icon name="ph ph-user-circle" className="text-[15px] text-accent-300" />
      <span className="flex-1">
        {me.name} · visiting {ministry}
      </span>
      <button
        onClick={() => {
          const next = { ...me, name: '' };
          saveGuest(next);
          setMe(next);
          setDraftName(me.name);
        }}
        className="min-h-11 px-2 text-[12px] text-accent-300"
      >
        Change name
      </button>
    </div>
  );
  if (!room || !room.started)
    return (
      <div className="flex flex-col gap-3">
        {head}
        <Waiting icon="ph-eye" title={'You’re in, ' + me.name + '.'} sub="Watch the screen. Your phone wakes up when it starts." />
      </div>
    );
  if (room.ended)
    return (
      <div className="flex flex-col gap-3">
        {head}
        <Waiting icon="ph-confetti" title="That’s ministry time" sub={myRank(room.board, me.name) ?? 'Thanks for jumping in — come back next week.'} />
      </div>
    );
  const act = room.act;
  if (!act || room.view === 'join' || room.view === 'blank')
    return (
      <div className="flex flex-col gap-3">
        {head}
        <Waiting icon="ph-eye" title={'You’re in, ' + me.name + '.'} sub="Watch the screen. Your phone wakes up when it starts." />
      </div>
    );
  const side = sideFor(room.settings.teams, { member, team: null, grade: '' }, [], []);
  const send = (value: LiveValue) => {
    if (room.open !== act.id) return;
    const a: LiveAnswer = { act: act.id, member, name: me.name, nick: me.name, side, at: Date.now(), value };
    setSent((m) => ({ ...m, [act.id]: a }));
    setFailed(null);
    void guestLink()
      .answer(code, { guest: me.id, name: me.name, act: act.id, side, value })
      .catch(() => setFailed(act.id));
  };
  return (
    <div className="flex flex-col gap-3">
      {head}
      <LiveActivityView room={room} act={act} now={now} mine={sent[act.id] ?? null} side={side} failed={failed === act.id} onSend={send} />
    </div>
  );
}
