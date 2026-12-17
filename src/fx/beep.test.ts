import { beep, resetBeep, unlockAudio } from './beep';
import { fakeAudio } from './fakeAudio';

afterEach(() => resetBeep());

it('plays a short tone once the audio was unlocked by a tap', () => {
  const audio = fakeAudio();
  try {
    expect(beep()).toBe(false);
    unlockAudio();
    expect(beep()).toBe(true);
    expect(audio.started).toHaveLength(1);
  } finally { audio.restore(); }
});

it('does nothing where the browser has no Web Audio', () => {
  unlockAudio();
  expect(beep()).toBe(false);
});
