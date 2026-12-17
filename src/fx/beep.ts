/**
 * Bipe curto gerado na hora (Web Audio, sem arquivo de som).
 * O navegador só deixa tocar som depois de um toque da pessoa: unlockAudio() roda no toque de
 * "Concluir série" e o bipe do fim do descanso usa o mesmo contexto.
 */
let ctx: AudioContext | null = null;

export const REST_SOUND_KEY = 'rest_sound';

function AudioCtor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

export function unlockAudio(): void {
  const Ctor = AudioCtor();
  if (!Ctor) return;
  ctx ??= new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
}

export function beep(): boolean {
  if (!ctx) return false;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.25, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.25);
  return true;
}

/** Só para testes. */
export function resetBeep(): void { ctx = null; }
