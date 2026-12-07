// Seeded random numbers (mulberry32). Every roll the game makes comes
// from here, never from Math.random, so the same seed always replays the
// same match — which is what makes the screenshots reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A roll in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one item from a list. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
