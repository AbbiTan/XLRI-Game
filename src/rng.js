// Deterministic randomness for tests: with ?seed=N every Math.random() call (NPC looks and
// placement, painted textures, flag phases…) follows the same sequence, so two runs of the
// automated playtest render the same frame. Imported first by main.js so it runs before any
// other module touches Math.random. Without ?seed the game stays random as before.
const s = new URLSearchParams(location.search).get('seed');
export const SEED = s == null ? null : (parseInt(s, 10) || 1) >>> 0;
if (SEED != null) {
  let a = SEED;
  Math.random = function mulberry32() {
    a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
