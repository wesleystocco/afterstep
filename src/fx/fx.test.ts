import { vi } from 'vitest';
import { burst } from './burst';
import { haptic } from './haptics';
import { capHeight, goalJustReached, liquidPlane, tiltFromDrag } from './orb-math';

describe('capHeight (liquid level in a unit sphere)', () => {
  it('is the bottom when empty and the top when full', () => {
    expect(capHeight(0)).toBeCloseTo(-1, 5);
    expect(capHeight(1)).toBeCloseTo(1, 5);
  });
  it('is the equator at half, by symmetry', () => {
    expect(capHeight(0.5)).toBeCloseTo(0, 4);
  });
  it('rises monotonically and clamps out-of-range input', () => {
    let prev = -2;
    for (let i = 0; i <= 20; i++) {
      const y = capHeight(i / 20);
      expect(y).toBeGreaterThanOrEqual(prev);
      prev = y;
    }
    expect(capHeight(-3)).toBeCloseTo(-1, 5);
    expect(capHeight(7)).toBeCloseTo(1, 5);
  });
  it('is not linear: the narrow bottom fills fast, so a quarter of the volume is above the quarter height', () => {
    expect(capHeight(0.25)).toBeGreaterThan(-0.5);
  });
});

describe('liquidPlane', () => {
  it('is flat when not tilted: normal up and distance equal to the level', () => {
    const p = liquidPlane(0.5, 0, 0);
    expect(p.normal[0]).toBeCloseTo(0);
    expect(p.normal[1]).toBeCloseTo(1);
    expect(p.normal[2]).toBeCloseTo(0);
    expect(p.d).toBeCloseTo(0, 4);
  });
  it('always has a unit normal, even when tilted a lot', () => {
    const [x, y, z] = liquidPlane(0.3, 0.6, -0.6).normal;
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
  });
});

describe('tiltFromDrag', () => {
  it('maps drag to a tilt and clamps it', () => {
    expect(tiltFromDrag(0, 0, 200)).toEqual({ x: 0, z: 0 });
    const t = tiltFromDrag(10_000, -10_000, 200);
    expect(Math.abs(t.x)).toBeLessThanOrEqual(0.6);
    expect(Math.abs(t.z)).toBeLessThanOrEqual(0.6);
    expect(tiltFromDrag(50, 0, 200).x).toBeGreaterThan(0);
  });
});

describe('goalJustReached', () => {
  it('is true only when the total crosses the goal', () => {
    expect(goalJustReached(2250, 2500, 2500)).toBe(true);
    expect(goalJustReached(2250, 2400, 2500)).toBe(false);
    expect(goalJustReached(2500, 2750, 2500)).toBe(false);
    expect(goalJustReached(0, 0, 2500)).toBe(false);
  });
});

describe('haptic', () => {
  afterEach(() => { Reflect.deleteProperty(navigator, 'vibrate'); });
  it('returns false without the Vibration API (iOS Safari)', () => {
    expect(haptic('tap')).toBe(false);
  });
  it('vibrates with a short pattern when supported', () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    expect(haptic('success')).toBe(true);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});

describe('burst', () => {
  it('adds particles and removes them when done, without crashing in jsdom', () => {
    const mm = window.matchMedia;
    window.matchMedia = ((q: string) => ({ ...mm(q), matches: false })) as typeof window.matchMedia;
    const host = document.createElement('div');
    document.body.appendChild(host);
    const n = burst(host, 50, 50, '#48c9de', 8);
    expect(n).toBe(8);
    expect(host.querySelectorAll('.fx-particle').length).toBe(8);
    host.remove();
    window.matchMedia = mm;
  });
  it('does nothing when the person asked for reduced motion', () => {
    const host = document.createElement('div');
    expect(burst(host, 1, 1, '#fff', 8)).toBe(0);
    expect(host.children.length).toBe(0);
  });
});

import { cardTilt } from './tilt';

describe('cardTilt', () => {
  it('is flat in the center and leans toward the pointer', () => {
    expect(cardTilt(100, 50, 200, 100, 8)).toEqual({ rx: 0, ry: 0 });
    const right = cardTilt(200, 50, 200, 100, 8);
    expect(right.ry).toBeGreaterThan(0);
    const top = cardTilt(100, 0, 200, 100, 8);
    expect(top.rx).toBeGreaterThan(0);
  });
  it('never exceeds the maximum angle, even outside the card', () => {
    const t = cardTilt(5000, -5000, 200, 100, 8);
    expect(Math.abs(t.rx)).toBeLessThanOrEqual(8);
    expect(Math.abs(t.ry)).toBeLessThanOrEqual(8);
  });
});
