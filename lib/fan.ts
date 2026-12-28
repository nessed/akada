/**
 * A seed, the numbers rolled from it, and a mix of two colours: the small
 * arithmetic the jellyfish and the deep are drawn with.
 */

/**
 * A small LCG rather than Math.random, because a drawing has to be reproducible
 * from its seed alone. Same constants as any textbook linear congruential
 * generator; the quality bar here is "looks unplanned", not cryptography.
 */
export function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Turn any string, a session id or a task id, into a seed. It only needs
 * the same input to give the same drawing, so a cheap hash is enough.
 */
export function seedFrom(value: string | null | undefined, fallback = 19): number {
  if (!value) return fallback;
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 997 || fallback;
}

/** Mix two hex colours, `t` of the way from `a` to `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const read = (hex: string) => {
    const clean = hex.replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const n = parseInt(full.slice(0, 6), 16);
    return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [168, 184, 155];
  };
  const A = read(a);
  const B = read(b);
  return (
    '#' +
    A.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (B[i] - v) * t))).toString(16).padStart(2, '0')).join('')
  );
}
