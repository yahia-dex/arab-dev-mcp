/** Deterministic pseudo-randomness for seeded tools (shuffling, sampling, placeholder text). */

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * A small seeded PRNG (mulberry32). The same seed always produces the same
 * sequence, so a shuffled exam or a lorem block can be reproduced exactly.
 */
export function seededRandom(seed: string | number): () => number {
  let a = hashSeed(String(seed)) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle that leaves the input array untouched. */
export function shuffleSeeded<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** One seeded pick, or undefined for an empty list. */
export function pickSeeded<T>(items: readonly T[], random: () => number): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(random() * items.length)];
}

/** A seeded integer in [min, max]. */
export function intSeeded(random: () => number, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}
