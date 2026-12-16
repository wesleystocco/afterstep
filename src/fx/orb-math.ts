/** Matemática da esfera de água (esfera de raio 1). Sem dependências: testável sem WebGL. */

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Altura (eixo y, de -1 a 1) da superfície quando a esfera está cheia na fração dada de volume. */
export function capHeight(fraction: number): number {
  const f = clamp(fraction, 0, 1);
  // Volume de uma calota de profundidade h numa esfera de raio 1: h²(3−h)/4 (fração do volume total).
  let lo = 0;
  let hi = 2;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if ((mid * mid * (3 - mid)) / 4 < f) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2 - 1;
}

/** Plano da superfície: pontos p com dot(p, normal) > d estão acima da água. */
export function liquidPlane(fraction: number, tiltX: number, tiltZ: number): { normal: [number, number, number]; d: number } {
  const n: [number, number, number] = [-tiltX, 1, -tiltZ];
  const len = Math.hypot(...n);
  const normal: [number, number, number] = [n[0] / len, n[1] / len, n[2] / len];
  return { normal, d: capHeight(fraction) };
}

const MAX_TILT = 0.6;

/** Arrastar o dedo inclina a água (pixels de arraste → inclinação limitada). */
export function tiltFromDrag(dx: number, dy: number, size: number): { x: number; z: number } {
  const k = (MAX_TILT * 2) / Math.max(size, 1);
  return { x: clamp(dx * k, -MAX_TILT, MAX_TILT) || 0, z: clamp(dy * k, -MAX_TILT, MAX_TILT) || 0 };
}

/** Verdadeiro só no momento em que o total cruza a meta (para comemorar uma vez). */
export function goalJustReached(prevMl: number, nextMl: number, goalMl: number): boolean {
  return prevMl < goalMl && nextMl >= goalMl;
}
