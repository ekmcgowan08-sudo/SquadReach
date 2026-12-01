/* The scoreboard burned into game film. One drawing function, so the
   recorder and the console's preview can't disagree about what lands on
   the clip. Size, how solid it is, where it sits (a preset, or placed by
   hand) and which parts show are the ministry's overlay settings
   (Console › Recording overlay). */

export interface OverlaySettings {
  /** 1 is the standard scoreboard. */
  scale: number;
  /** How solid the backing is: lower lets more of the game through. */
  opacity: number;
  position: 'top' | 'middle' | 'bottom';
  /** Placed by hand: how far across and down the room left around the
   *  board it sits, 0 to 1 — so it stays on the frame whatever the clip's
   *  shape or the board's size. Set, it wins over `position`. */
  at?: { x: number; y: number } | null;
  show: { ministry: boolean; clock: boolean; period: boolean; last: boolean };
}

export const OVERLAY_DEFAULTS: OverlaySettings = { scale: 1, opacity: 0.82, position: 'bottom', show: { ministry: true, clock: true, period: true, last: true } };

export const overlayOf = (o: Partial<OverlaySettings> | undefined): OverlaySettings => ({ ...OVERLAY_DEFAULTS, ...o, show: { ...OVERLAY_DEFAULTS.show, ...o?.show } });

export interface ScorebugState {
  teams: { id: string; name: string; color: string }[];
  tally: Record<string, number>;
  clock: string;
  /** "1"…"4" or "OT". */
  period: string;
  /** What the game calls it ("ROUND 2", "HALF 1"); defaults to "PERIOD n". */
  periodName?: string;
  brand: string;
  week: number;
  /** The last thing that happened, e.g. "Blue scored". */
  last: string;
}

export const abbr = (name: string) => name.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || '—';

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** The scoreboard's size before scaling, for laying it out. */
export function scorebugSize(n: number, o: OverlaySettings) {
  const box = o.show.clock || o.show.period;
  return { w: n * 132 + (box ? 150 : 14), h: 68 + (o.show.ministry ? 28 : 0) };
}

const MARGIN = 16;
const unit = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/** Where the board lands on a W×H frame, scaled. */
export function scorebugBox(W: number, H: number, n: number, o: OverlaySettings): { x: number; y: number; w: number; h: number } {
  const { w: bw, h: bh } = scorebugSize(n, o);
  const w = bw * o.scale;
  const h = bh * o.scale;
  if (o.at) return { x: MARGIN + unit(o.at.x) * Math.max(0, W - w - 2 * MARGIN), y: MARGIN + unit(o.at.y) * Math.max(0, H - h - 2 * MARGIN), w, h };
  return { x: 36, y: o.position === 'top' ? 76 : o.position === 'middle' ? (H - h) / 2 : H - 36 - h, w, h };
}

/** The placement that puts the board's top-left corner at (x, y), kept on the frame. */
export function placementAt(W: number, H: number, n: number, o: OverlaySettings, x: number, y: number): { x: number; y: number } {
  const { w, h } = scorebugBox(W, H, n, o);
  const room = (span: number, size: number) => Math.max(1, span - size - 2 * MARGIN);
  const round = (v: number) => Math.round(unit(v) * 1000) / 1000;
  return { x: round((x - MARGIN) / room(W, w)), y: round((y - MARGIN) / room(H, h)) };
}

/** Draw the scoreboard onto a W×H frame. */
export function drawScorebug(ctx: CanvasRenderingContext2D, W: number, H: number, s: ScorebugState, o: OverlaySettings) {
  const n = s.teams.length;
  if (!n) return;
  const { w: bw, h: bh } = scorebugSize(n, o);
  const head = o.show.ministry ? 28 : 0;
  const sc = o.scale;
  const box = scorebugBox(W, H, n, o);
  /* The pill goes on the open side: above a board in the lower half. */
  const above = o.at ? box.y + box.h / 2 > H / 2 : o.position === 'bottom';
  ctx.save();
  ctx.translate(box.x, box.y);
  ctx.scale(sc, sc);
  ctx.textBaseline = 'middle';

  /* The last thing that happened: a pill on the open side of the board. */
  if (o.show.last && s.last) {
    ctx.font = '600 15px Inter, sans-serif';
    const tw = ctx.measureText(s.last).width + 28;
    const py = above ? -40 : bh + 8;
    rr(ctx, 0, py, tw, 32, 16);
    ctx.fillStyle = 'rgba(10,11,20,' + Math.min(1, o.opacity + 0.08) + ')';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(s.last, 14, py + 16);
  }

  rr(ctx, 0, 0, bw, bh, 12);
  ctx.fillStyle = 'rgba(10,11,20,' + o.opacity + ')';
  ctx.fill();

  if (o.show.ministry) {
    ctx.font = '700 12px Inter, sans-serif';
    ctx.fillStyle = 'rgba(233,233,237,.75)';
    ctx.textAlign = 'left';
    ctx.fillText(s.brand.toUpperCase(), 14, 15);
    ctx.textAlign = 'right';
    ctx.font = '500 12px Inter, sans-serif';
    ctx.fillStyle = 'rgba(233,233,237,.55)';
    ctx.fillText('Week ' + s.week, bw - 14, 15);
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    ctx.fillRect(0, head - 1, bw, 1);
  }

  s.teams.forEach((t, i) => {
    const x = i * 132;
    ctx.fillStyle = t.color;
    ctx.fillRect(x + 12, head + 14, 6, 40);
    ctx.font = '600 20px Inter, sans-serif';
    ctx.fillStyle = 'rgba(233,233,237,.8)';
    ctx.textAlign = 'left';
    ctx.fillText(abbr(t.name), x + 28, head + 34);
    ctx.font = '700 30px Inter, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(s.tally[t.id] ?? 0), x + 124, head + 35);
  });

  if (o.show.clock || o.show.period) {
    const cx = n * 132 + 10;
    ctx.fillStyle = 'rgba(145,132,217,.9)';
    rr(ctx, cx, head + 12, 128, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    const label = s.periodName || (s.period === 'OT' ? 'OVERTIME' : 'PERIOD ' + s.period);
    if (o.show.clock && o.show.period) {
      ctx.font = '700 24px Inter, sans-serif';
      ctx.fillText(s.clock, cx + 64, head + 30);
      ctx.font = '600 12px Inter, sans-serif';
      ctx.fillText(label, cx + 64, head + 49);
    } else if (o.show.clock) {
      ctx.font = '700 26px Inter, sans-serif';
      ctx.fillText(s.clock, cx + 64, head + 35);
    } else {
      ctx.font = '700 16px Inter, sans-serif';
      ctx.fillText(label, cx + 64, head + 35);
    }
  }
  ctx.restore();
}
