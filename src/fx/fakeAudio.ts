import { vi } from 'vitest';

/** AudioContext falso: guarda os osciladores tocados. */
export function fakeAudio() {
  const started: number[] = [];
  class FakeCtx {
    state = 'suspended';
    currentTime = 0;
    destination = {};
    resume = vi.fn(async () => { this.state = 'running'; });
    createOscillator() {
      return { frequency: { value: 0 }, connect: () => {}, start: () => started.push(1), stop: () => {} };
    }
    createGain() {
      return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} };
    }
  }
  Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: FakeCtx });
  return { started, restore: () => Reflect.deleteProperty(window, 'AudioContext') };
}
