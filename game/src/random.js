// Deterministic seeded RNG (mulberry32). Same seed => same map, drafts, intents.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle(arr) {
      const a2 = [...arr];
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    },
    weighted(items, weightOf) {
      let total = 0;
      for (const it of items) total += weightOf(it);
      let roll = next() * total;
      for (const it of items) { roll -= weightOf(it); if (roll <= 0) return it; }
      return items[items.length - 1];
    },
  };
}
export function seedFromQuery(search) {
  const q = new URLSearchParams(search || '');
  const raw = q.get('seed');
  if (raw === null) return Math.floor(Math.random() * 900000) + 1000;
  let h = 2166136261;
  for (const ch of raw) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
