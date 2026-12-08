// random.js — a tiny seeded RNG (mulberry32). Every procedural placement in
// the beach uses it with a fixed seed, so the staged screenshots render
// byte-identical on every capture. Live play may use Math.random freely.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const BEACH_SEED = 20261208;
