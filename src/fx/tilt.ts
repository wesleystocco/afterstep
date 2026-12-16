const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Inclinação 3D de um cartão (graus) para um ponteiro em (x, y) dentro de w×h. */
export function cardTilt(x: number, y: number, w: number, h: number, max: number): { rx: number; ry: number } {
  const nx = clamp((x / Math.max(w, 1)) * 2 - 1, -1, 1);
  const ny = clamp((y / Math.max(h, 1)) * 2 - 1, -1, 1);
  return { rx: -ny * max || 0, ry: nx * max || 0 };
}
