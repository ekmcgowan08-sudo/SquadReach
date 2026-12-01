import { describe, expect, it } from 'vitest';
import { OVERLAY_DEFAULTS, placementAt, scorebugBox, scorebugSize } from '@/lib/scorebug';

describe('where the scoreboard lands', () => {
  const o = { ...OVERLAY_DEFAULTS };
  it('sits at a preset until it is placed by hand', () => {
    const { w, h } = scorebugSize(4, o);
    expect(scorebugBox(1280, 720, 4, o)).toEqual({ x: 36, y: 720 - 36 - h, w, h });
    expect(scorebugBox(1280, 720, 4, { ...o, position: 'top' }).y).toBe(76);
  });
  it('placed by hand, keeps to the frame on any clip shape and size', () => {
    const corner = scorebugBox(1280, 720, 4, { ...o, at: { x: 1, y: 1 } });
    expect(corner.x + corner.w).toBe(1280 - 16);
    expect(corner.y + corner.h).toBe(720 - 16);
    const tall = scorebugBox(720, 1280, 4, { ...o, scale: 1.4, at: { x: 1, y: 0 } });
    expect(tall.x).toBe(16);
    expect(tall.y).toBe(16);
    expect(scorebugBox(1280, 720, 4, { ...o, at: { x: 7, y: -3 } })).toMatchObject({ x: 1280 - 16 - corner.w, y: 16 });
  });
  it('turns a corner on the frame into a placement and back', () => {
    const at = placementAt(1280, 720, 4, o, 300, 200);
    const box = scorebugBox(1280, 720, 4, { ...o, at });
    expect(Math.abs(box.x - 300)).toBeLessThan(1);
    expect(Math.abs(box.y - 200)).toBeLessThan(1);
    expect(placementAt(1280, 720, 4, o, -500, 5000)).toEqual({ x: 0, y: 1 });
  });
});
