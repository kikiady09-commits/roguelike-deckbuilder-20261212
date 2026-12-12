// Staged screenshot scenes (?shot=combat|map|draft|boss&seed=1). Each builds a
// real mid-run state through the same world.js rules, then freezes time so the
// render is stable: full hand, readable intents, active statuses, floaters.
import { newRun, enterNode, startCombat } from './world.js';

function midRun(seed) {
  const s = newRun(seed);
  s.frozen = true;
  s.startedAt = 0; s.time = 3.7;
  // A believable mid-run keeper: drafted deck, two relics, some gold, hurt.
  s.deck.push(
    { id: 'pyre_wave', up: false, uid: 101 }, { id: 'twin_cinders', up: true, uid: 102 },
    { id: 'wax_seal', up: false, uid: 103 }, { id: 'glass_shards', up: false, uid: 104 },
    { id: 'margin_notes', up: false, uid: 105 }, { id: 'immolate', up: false, uid: 106 });
  s.relics = ['ash_cloak', 'cinder_ring', 'thorn_sigil'];
  s.gold = 132; s.hp = 54; s.stats.floors = 4; s.stats.slain = 7;
  // Stand on a floor-4 room so the HUD and map tell the same story.
  s.at = s.map.rows[3][1];
  s.map.byId[s.at].visited = true;
  return s;
}
function stageCombat(s, kinds, elite, boss) {
  startCombat(s, kinds, elite, boss);
  const c = s.combat;
  c.turn = boss ? 3 : 2;
  c.energy = 2; c.block = 9;
  c.status = { strength: 2 };
  // A hand that shows the game's range: AoE, multi-hit, power, exhaust, block.
  c.hand = [
    { id: 'pyre_wave', up: false, uid: 201 },
    { id: 'twin_cinders', up: true, uid: 202 },
    { id: 'furnace_heart', up: false, uid: 203 },
    { id: 'kindle', up: false, uid: 204 },
    { id: 'iron_shelf', up: false, uid: 205 },
  ];
  c.drawPile = c.drawPile.slice(0, 7);
  c.discard = [{ id: 'ember_strike', up: false, uid: 206 }, { id: 'ash_guard', up: false, uid: 207 },
               { id: 'bellows', up: false, uid: 208 }];
  // Wounded, statused foes with legible intents.
  c.enemies.forEach((e, i) => {
    e.hp = Math.ceil(e.maxHp * (boss ? .72 : [.58, .8, .66][i] ?? .7));
    if (i === 0) e.status = { burn: 3, vulnerable: 2 };
    if (i === 1) e.status = { weak: 1, strength: 2 };
    if (boss) e.status = { burn: 4 };
    e.block = i === 1 ? 8 : 0;
  });
  if (c.enemies[0]) c.enemies[0].intent = { kind: 'attack', n: boss ? 16 : 9, shown: boss ? 16 : 9 };
  if (c.enemies[1]) c.enemies[1].intent = { kind: 'attack', n: 5, hits: 2, shown: 6 };
  if (c.enemies[2]) c.enemies[2].intent = { kind: 'debuff', status: 'weak', n: 1 };
  s.message = boss ? 'The Furnace Saint rises from the catalogue of ash.'
    : 'Pages rustle. Something hostile unfolds.';
  // Frozen damage numbers mid-flight.
  s.fx = [
    { kind: 'text', x: 760, y: 250, text: '-14', color: '#ffdf6b', big: true, t: 0, life: 999 },
    { kind: 'text', x: 1010, y: 282, text: '+3 burn', color: '#ff9d5c', big: false, t: 0, life: 999 },
    { kind: 'text', x: 238, y: 300, text: '+9 Block', color: '#9fd8ff', big: false, t: 0, life: 999 },
  ];
  if (boss) s.fx[0] = { kind: 'text', x: 880, y: 210, text: '-18', color: '#ffdf6b', big: true, t: 0, life: 999 };
  return s;
}
export function stagedShot(name, seed) {
  const s = midRun(seed);
  if (name === 'combat') return stageCombat(s, ['hound', 'wraith', 'imp'], false, false);
  if (name === 'boss') {
    s.stats.floors = 8; s.hp = 47;
    s.deck.push({ id: 'cataclysm', up: false, uid: 107 }, { id: 'phoenix_ink', up: false, uid: 108 });
    return stageCombat(s, ['saint'], true, true);
  }
  if (name === 'map') {
    // Walk a real path through the first three rows, then show the choice.
    s.screen = 'map';
    let frontier = s.map.rows[0][1];
    for (let step = 0; step < 3; step++) {
      const node = s.map.byId[frontier];
      node.visited = true; s.at = frontier;
      const edges = node.edges;
      frontier = edges[Math.min(1, edges.length - 1)];
    }
    s.stats.floors = 3;
    s.message = 'Choose the next room — every path ends at the Saint.';
    return s;
  }
  if (name === 'draft') {
    s.screen = 'draft';
    s.draft = { choices: ['cataclysm', 'wildfire', 'vault_of_ash'], gold: 58,
      relic: 'phoenix_quill', elite: true };
    s.message = '';
    return s;
  }
  if (name === 'start') { s.screen = 'start'; return s; }
  return null;
}
