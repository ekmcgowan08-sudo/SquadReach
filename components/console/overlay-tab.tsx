'use client';
/* CONSOLE · RECORDING OVERLAY — what the camera burns into a game clip:
   how big the scoreboard is, how solid, where it sits, and which parts
   show. The preview is drawn by the same function as the recorder, so
   what you see here is what lands on the film. Drag the board on the
   preview to put it anywhere, or nudge it with the arrows. */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Section, useSaveConfig } from '@/components/console/kit';
import { Btn, Icon, cx } from '@/components/ui';
import { standings } from '@/lib/scoring';
import { OVERLAY_DEFAULTS, drawScorebug, overlayOf, placementAt, scorebugBox, type OverlaySettings } from '@/lib/scorebug';
import { useApp } from '@/lib/store/provider';

const W = 1280;
const H = 720;
const PARTS: { key: keyof OverlaySettings['show']; label: string; icon: string }[] = [
  { key: 'ministry', label: 'Ministry name and week', icon: 'ph ph-church' },
  { key: 'clock', label: 'Game clock', icon: 'ph ph-timer' },
  { key: 'period', label: 'Which period it is', icon: 'ph ph-flag' },
  { key: 'last', label: 'The last thing that happened', icon: 'ph ph-megaphone' }
];

export function OverlayTab() {
  const d = useApp((s) => s.data);
  const saveConfig = useSaveConfig();
  const o = overlayOf(d.config.overlay);
  const canvas = useRef<HTMLCanvasElement>(null);
  const set = (patch: Partial<OverlaySettings>, note?: string) => saveConfig((c) => ({ overlay: { ...overlayOf(c.overlay), ...patch } }), note);
  /* While a drag is under way the preview follows it; it's saved once, on letting go. */
  const [dragAt, setDragAt] = useState<{ x: number; y: number } | null>(null);
  const grab = useRef<{ dx: number; dy: number } | null>(null);

  /* A sample frame: tonight's standings on a dim pitch. */
  const rows = standings(d.teams, d.cats, d.ledger);
  const teams = d.teams.slice(0, 4);
  const shown: OverlaySettings = dragAt ? { ...o, at: dragAt } : o;
  const onFrame = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
  };
  const inBoard = (p: { x: number; y: number }) => {
    const b = scorebugBox(W, H, teams.length, o);
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h ? b : null;
  };
  const nudge = (dx: number, dy: number, label: string) => {
    const b = scorebugBox(W, H, teams.length, o);
    set({ at: placementAt(W, H, teams.length, o, b.x + dx, b.y + dy) }, 'Overlay nudged ' + label);
  };
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#2a3a2e');
    g.addColorStop(1, '#13201a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 4;
    ctx.strokeRect(80, 60, W - 160, H - 120);
    ctx.beginPath();
    ctx.moveTo(W / 2, 60);
    ctx.lineTo(W / 2, H - 60);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 90, 0, Math.PI * 2);
    ctx.stroke();
    const tally = Object.fromEntries(teams.map((t) => [t.id, Math.round((rows.find((r) => r.id === t.id)?.total ?? 0) / 100)]));
    drawScorebug(ctx, W, H, { teams, tally, clock: '4:12', period: '2', brand: d.config.ministryName, week: d.config.weekNumber, last: teams[2] ? teams[2].name + ' scores' : '' }, shown);
  });

  return (
    <Section title="Recording overlay" sub="What the camera burns into a game clip. Size it, choose how much of the game shows through, put it where it won’t cover the action, and turn off the parts you don’t want on the film. It applies to every phone that films.">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-2">
          <canvas
            ref={canvas}
            width={W}
            height={H}
            className="w-full touch-none rounded-md border border-neutral-800"
            role="img"
            aria-label={'Preview of the scoreboard on a clip: ' + (o.at ? 'placed by hand' : o.position) + ', ' + Math.round(o.scale * 100) + '% size'}
            onPointerDown={(e) => {
              const p = onFrame(e);
              const b = inBoard(p);
              if (!b) return;
              grab.current = { dx: p.x - b.x, dy: p.y - b.y };
              e.currentTarget.setPointerCapture(e.pointerId);
              e.currentTarget.style.cursor = 'grabbing';
              setDragAt(placementAt(W, H, teams.length, o, b.x, b.y));
            }}
            onPointerMove={(e) => {
              const p = onFrame(e);
              if (!grab.current) {
                e.currentTarget.style.cursor = inBoard(p) ? 'grab' : '';
                return;
              }
              setDragAt(placementAt(W, H, teams.length, o, p.x - grab.current.dx, p.y - grab.current.dy));
            }}
            onPointerUp={(e) => {
              if (!grab.current) return;
              grab.current = null;
              e.currentTarget.style.cursor = 'grab';
              if (dragAt) set({ at: dragAt }, 'Overlay placed by hand');
              setDragAt(null);
            }}
            onPointerCancel={() => {
              grab.current = null;
              setDragAt(null);
            }}
          />
          <p className="text-[12px] leading-[1.5] text-neutral-500">Drag the scoreboard to put it anywhere on the clip. The preview uses tonight’s squads; on a real clip the numbers are the game being filmed, counted from the taps on the filming screen.</p>
        </div>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-2">
            <span className="text-[13px] text-neutral-200">How big</span>
            <input type="range" min={60} max={140} step={5} value={Math.round(o.scale * 100)} onChange={(e) => set({ scale: Number(e.target.value) / 100 })} aria-label="Scoreboard size" />
            <span className="text-[12px] text-neutral-500">{Math.round(o.scale * 100)}% of the standard scoreboard</span>
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-[13px] text-neutral-200">How solid</span>
            <input type="range" min={40} max={100} step={2} value={Math.round(o.opacity * 100)} onChange={(e) => set({ opacity: Number(e.target.value) / 100 })} aria-label="Scoreboard backing" />
            <span className="text-[12px] text-neutral-500">{Math.round(o.opacity * 100)}% — lower lets more of the game through</span>
          </label>
          <div className="flex flex-col gap-2">
            <span className="sr-label">What shows</span>
            {PARTS.map((p) => (
              <label key={p.key} className={cx('flex min-h-11 items-center gap-3 rounded-md border px-3', o.show[p.key] ? 'border-accent-700' : 'border-neutral-800')}>
                <Icon name={p.icon} className="text-[15px] text-neutral-300" />
                <span className="flex-1 text-[13.5px] text-neutral-100">{p.label}</span>
                <input type="checkbox" checked={o.show[p.key]} onChange={(e) => set({ show: { ...o.show, [p.key]: e.target.checked } }, 'Overlay: ' + p.label.toLowerCase() + (e.target.checked ? ' on' : ' off'))} />
              </label>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <span className="sr-label">Where it sits</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Where it sits">
              {(['top', 'middle', 'bottom'] as const).map((pos) => {
                const on = !o.at && o.position === pos;
                return (
                  <button key={pos} onClick={() => set({ position: pos, at: null }, 'Overlay moved to the ' + pos)} aria-pressed={on} className={cx('min-h-10 rounded-full border px-4 text-[13px] capitalize', on ? 'border-accent-500 text-accent-100' : 'border-neutral-800 text-neutral-400')}>
                    {pos}
                  </button>
                );
              })}
              <Btn variant="ghost" className="px-3 text-[13px] text-accent-300" onClick={() => saveConfig({ overlay: { ...OVERLAY_DEFAULTS } }, 'Overlay back to the standard scoreboard')}>
                Reset
              </Btn>
            </div>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Nudge it">
              {(
                [
                  ['left', -24, 0, 'ph-arrow-left'],
                  ['up', 0, -24, 'ph-arrow-up'],
                  ['down', 0, 24, 'ph-arrow-down'],
                  ['right', 24, 0, 'ph-arrow-right']
                ] as const
              ).map(([label, dx, dy, icon]) => (
                <button key={label} aria-label={'Nudge it ' + label} onClick={() => nudge(dx, dy, label)} className="flex h-11 w-11 items-center justify-center rounded-md border border-neutral-800 text-neutral-300">
                  <Icon name={'ph ' + icon} className="text-[14px]" />
                </button>
              ))}
              <span className="text-[12px] text-neutral-500">{o.at ? 'Placed by hand — a preset puts it back in line.' : 'Or drag it on the preview.'}</span>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
