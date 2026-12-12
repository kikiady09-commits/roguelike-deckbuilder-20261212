// Emberfall Reliquary — game state and rules. No DOM here: main.js feeds it
// clicks/keys, render.js only reads it, and a headless test can play whole runs.
import { CARDS, CARD_BY_ID, STARTER_DECK, ENEMIES, ENCOUNTERS, ELITE_ENCOUNTERS,
         RELICS, cardStats } from './config.js';
import { makeRng } from './random.js';

let uid = 1;
export function newRun(seed) {
  const rng = makeRng(seed);
  const s = {
    seed, rng, screen: 'start', time: 0, startedAt: 0, frozen: false,
    hp: 84, maxHp: 84, gold: 55,
    deck: STARTER_DECK.map(id => ({ id, up: false, uid: uid++ })),
    relics: [], phoenixUsed: false,
    map: buildMap(rng), at: null, // current node id (null = before row 0)
    combat: null, draft: null, rest: null, shop: null, event: null, treasure: null,
    stats: { floors: 0, slain: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0 },
    message: '', log: [], hits: [], hover: null, selected: -1,
    fx: [], shake: 0, flash: 0, result: null, muted: false,
  };
  return s;
}

// ---- the branching map: 8 rows of rooms, every path funnels to the Saint ----
function buildMap(rng) {
  const counts = [3, 3, 4, 3, 4, 3, 2, 1];
  const rows = [], nodes = [];
  counts.forEach((count, row) => {
    const ids = [];
    for (let col = 0; col < count; col++) {
      const id = `n${row}-${col}`;
      let type;
      if (row === 7) type = 'boss';
      else if (row === 0) type = 'combat';
      else if (row === 6) type = col === 0 ? 'rest' : 'shop';
      else if (row === 3 && col === 1) type = 'treasure';
      else type = rng.weighted(
        ['combat','combat','combat','elite','rest','shop','event','treasure'],
        t => t === 'elite' && row < 2 ? 0 : 1);
      const node = { id, row, col, type, edges: [], visited: false,
        x: 0, y: 0, jitter: rng.range(-14, 14) };
      nodes.push(node); ids.push(id);
    }
    rows.push(ids);
  });
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  for (let row = 0; row < 7; row++) {
    const cur = rows[row].map(id => byId[id]), nxt = rows[row + 1].map(id => byId[id]);
    for (const n of cur) {
      // Connect to the nearest next-row rooms so paths braid but never cross wildly.
      const sorted = [...nxt].sort((a, b) =>
        Math.abs(a.col / Math.max(1, nxt.length - 1) - n.col / Math.max(1, cur.length - 1)) -
        Math.abs(b.col / Math.max(1, nxt.length - 1) - n.col / Math.max(1, cur.length - 1)));
      n.edges.push(sorted[0].id);
      if (sorted[1] && rng.chance(0.65)) n.edges.push(sorted[1].id);
    }
    // Guarantee every next room is reachable from somewhere.
    for (const m of nxt) if (!cur.some(n => n.edges.includes(m.id))) {
      const nearest = [...cur].sort((a, b) => Math.abs(a.col - m.col) - Math.abs(b.col - m.col))[0];
      nearest.edges.push(m.id);
    }
  }
  // Layout: rows climb left→right across the parchment (boss at far right).
  for (const n of nodes) {
    const count = counts[n.row];
    n.x = 142 + n.row * 122;
    n.y = count === 1 ? 384 : 202 + (n.col / (count - 1)) * 364 + n.jitter;
  }
  return { rows, nodes, byId };
}
export function reachable(s) {
  if (s.at === null) return s.map.rows[0];
  return s.map.byId[s.at].edges;
}

// ---- helpers -------------------------------------------------------------
const hasRelic = (s, id) => s.relics.includes(id);
function floater(s, x, y, text, color = '#ffd166', big = false) {
  s.fx.push({ kind: 'text', x, y, text, color, big, t: 0, life: s.frozen ? 999 : 1.15 });
}
function burst(s, x, y, color, n = 16, speed = 190) {
  for (let i = 0; i < n; i++) {
    const a = s.rng.range(0, Math.PI * 2), v = s.rng.range(speed * .25, speed);
    s.fx.push({ kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      color, t: 0, life: s.rng.range(.35, .8), r: s.rng.range(1.5, 3.6) });
  }
}
function say(s, msg) { s.message = msg; s.log.unshift(msg); s.log = s.log.slice(0, 4); }
export function gainGold(s, n) {
  s.gold += n; s.stats.goldEarned += n;
  if (n > 0) floater(s, 1130, 96, `+${n} gold`, '#ffd166');
}
function heal(s, n) {
  const real = Math.min(n, s.maxHp - s.hp);
  s.hp += real;
  if (real > 0) floater(s, 238, 300, `+${real} HP`, '#7ee08a', true);
  return real;
}
function addStatus(target, status, n) {
  target.status[status] = (target.status[status] || 0) + n;
}
function rollIntent(s, e) {
  const def = ENEMIES[e.kind];
  const move = s.rng.weighted(def.moves, m => m.w);
  e.intent = { ...move };
  if (move.kind === 'attack') {
    let n = move.n + (e.status.strength || 0);
    if (e.status.weak) n = Math.floor(n * 0.75);
    e.intent.shown = Math.max(0, n);
  }
}

// ---- entering rooms --------------------------------------------------------
export function enterNode(s, id) {
  if (!reachable(s).includes(id)) return false;
  const node = s.map.byId[id];
  node.visited = true; s.at = id; s.stats.floors = node.row + 1;
  if (node.type === 'combat') startCombat(s, s.rng.pick(ENCOUNTERS), false);
  else if (node.type === 'elite') startCombat(s, s.rng.pick(ELITE_ENCOUNTERS), true);
  else if (node.type === 'boss') startCombat(s, ['saint'], true, true);
  else if (node.type === 'rest') { s.screen = 'rest'; s.rest = { mode: 'choose' }; say(s, 'A quiet alcove. The shelves stop smouldering here.'); }
  else if (node.type === 'shop') openShop(s);
  else if (node.type === 'event') openEvent(s);
  else if (node.type === 'treasure') openTreasure(s);
  return true;
}
function randomCardId(s, rarityBoost = 0) {
  const pool = CARDS.filter(c => c.rarity !== 'starter');
  return s.rng.weighted(pool, c =>
    c.rarity === 'common' ? 55 : c.rarity === 'uncommon' ? 32 + rarityBoost : 13 + rarityBoost).id;
}
function randomRelic(s) {
  const left = RELICS.filter(r => !s.relics.includes(r.id));
  return left.length ? s.rng.pick(left).id : null;
}
export function grantRelic(s, id) {
  if (!id || s.relics.includes(id)) return;
  s.relics.push(id);
  if (id === 'ember_heart') { s.maxHp += 14; heal(s, 14); }
  say(s, `Relic claimed: ${id.replace(/_/g, ' ')}.`);
}
function openShop(s) {
  s.screen = 'shop';
  const price = { common: 45, uncommon: 75, rare: 120 };
  s.shop = { cards: [0, 1, 2].map(() => {
      const id = randomCardId(s, 6);
      return { id, cost: price[CARD_BY_ID[id].rarity] + s.rng.int(-8, 12), sold: false };
    }), healCost: 35, healed: false };
  say(s, 'A curio-seller made of smoke tends a stall of rescued pages.');
}
const EVENTS = [
  { title: 'The Weeping Catalogue', body: 'A catalogue weeps ink over a page that lists your name, twice.',
    a: { label: 'Read the second entry', hint: 'Lose 8 HP, gain a rare card' },
    b: { label: 'Close it gently', hint: 'Heal 10 HP' } },
  { title: 'A Shrine of Cold Coals', body: 'Offerings of burnt letters. One coal still glows, patient as an eye.',
    a: { label: 'Take the coal', hint: 'Gain a random relic, take 6 damage' },
    b: { label: 'Leave an offering', hint: 'Pay 30 gold, upgrade a random card' } },
  { title: 'The Margin Thief', body: 'Something small is eating the footnotes. It offers a trade, grinning.',
    a: { label: 'Trade a memory', hint: 'Gain 70 gold, lose 6 Max HP' },
    b: { label: 'Shoo it away', hint: 'Gain a random card' } },
];
function openEvent(s) {
  s.screen = 'event';
  s.event = { ...s.rng.pick(EVENTS), done: false };
}
export function resolveEvent(s, which) {
  const ev = s.event; if (!ev || ev.done) return;
  ev.done = true;
  const title = ev.title;
  if (title.includes('Catalogue')) {
    if (which === 'a') { damagePlayer(s, 8, true); s.deck.push({ id: randomCardId(s, 40), up: false, uid: uid++ }); say(s, 'The page knew you. A rare card joins your deck.'); }
    else { heal(s, 10); say(s, 'You close it gently. The weeping slows.'); }
  } else if (title.includes('Shrine')) {
    if (which === 'a') { grantRelic(s, randomRelic(s)); damagePlayer(s, 6, true); }
    else if (s.gold >= 30) { s.gold -= 30; upgradeRandom(s); say(s, 'The coals accept. A card is reforged.'); }
    else say(s, 'You have nothing to offer. The coal dims.');
  } else {
    if (which === 'a') { gainGold(s, 70); s.maxHp = Math.max(20, s.maxHp - 6); s.hp = Math.min(s.hp, s.maxHp); say(s, 'It eats the memory of a summer. Fair trade?'); }
    else { s.deck.push({ id: randomCardId(s), up: false, uid: uid++ }); say(s, 'It flees, dropping a page.'); }
  }
  if (s.hp > 0) s.screen = 'map';
}
function upgradeRandom(s) {
  const plain = s.deck.filter(c => !c.up);
  if (plain.length) { const c = s.rng.pick(plain); c.up = true; return c; }
  return null;
}
function openTreasure(s) {
  s.screen = 'treasure';
  s.treasure = { relic: randomRelic(s), gold: s.rng.int(35, 70), claimed: false };
  say(s, 'A reliquary that survived the fire. Mostly.');
}
export function claimTreasure(s) {
  if (!s.treasure || s.treasure.claimed) return;
  s.treasure.claimed = true;
  grantRelic(s, s.treasure.relic);
  gainGold(s, s.treasure.gold);
  s.screen = 'map';
}

// ---- combat ----------------------------------------------------------------
export function startCombat(s, kinds, elite = false, boss = false) {
  const c = {
    elite, boss, turn: 0, energy: 0, maxEnergy: 3, block: 0,
    status: {}, drawPile: s.rng.shuffle(s.deck.map(d => ({ ...d }))),
    hand: [], discard: [], exhaust: [], enemies: [], over: false,
    debuffNegated: false, goldReward: 0,
  };
  c.enemies = kinds.map((kind, i) => {
    const def = ENEMIES[kind];
    const hp = s.rng.int(def.hp[0], def.hp[1]) + (elite && !boss ? 6 : 0);
    const e = { kind, hp, maxHp: hp, block: 0, status: {}, intent: null,
      slot: i, flash: 0, lunge: 0, dead: false, seed: s.rng.range(0, 99) };
    rollIntent(s, e);
    return e;
  });
  s.combat = c; s.screen = 'combat'; s.selected = -1;
  if (hasRelic(s, 'ash_cloak')) c.block += 7;
  say(s, boss ? 'The Furnace Saint rises from the catalogue of ash.'
    : elite ? 'An elite guardian bars the aisle!' : 'Pages rustle. Something hostile unfolds.');
  beginTurn(s, true);
}
function drawCards(s, n) {
  const c = s.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) break;
      c.drawPile = s.rng.shuffle(c.discard); c.discard = [];
      say(s, 'Discard shuffled back into the deck.');
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
    else c.discard.push(c.drawPile.pop());
  }
}
function beginTurn(s, first = false) {
  const c = s.combat;
  c.turn++;
  c.block = first ? c.block : 0;
  c.energy = c.maxEnergy + (first && hasRelic(s, 'cinder_ring') ? 1 : 0);
  if (c.status.regen) heal(s, c.status.regen);
  drawCards(s, 5 + (first && hasRelic(s, 'glass_lens') ? 1 : 0));
  s.selected = -1;
}
function damageEnemy(s, e, raw, pierce = false) {
  if (e.dead) return 0;
  let n = raw;
  if (e.status.vulnerable && !pierce) n = Math.floor(n * 1.5);
  const blocked = pierce ? 0 : Math.min(e.block, n);
  e.block -= blocked; n -= blocked;
  e.hp -= n; e.flash = 1;
  s.stats.damageDealt += n;
  const pos = enemyPos(s, e);
  floater(s, pos.x + s.rng.range(-30, 30), pos.y - 120, n > 0 ? `-${n}` : 'Blocked',
    n > 0 ? '#ffdf6b' : '#9fd8ff', n >= 12);
  burst(s, pos.x, pos.y - 60, '#ffb347', n > 0 ? 14 : 6);
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; e.hp = 0; s.stats.slain++;
    burst(s, pos.x, pos.y - 70, '#ff7a3c', 42, 280);
    floater(s, pos.x, pos.y - 170, 'SLAIN', '#ff8a4c', true);
    say(s, `${ENEMIES[e.kind].name} crumbles to ash.`);
  }
  return n;
}
export function enemyPos(s, e) {
  const alive = s.combat.enemies;
  const n = alive.length;
  const spread = n === 1 ? [880] : n === 2 ? [760, 1010] : [660, 880, 1100];
  return { x: spread[e.slot] ?? 880, y: ENEMIES[e.kind].boss ? 438 : 416 };
}
export function damagePlayer(s, raw, pierce = false) {
  const c = s.combat;
  let n = raw;
  if (c && c.status.vulnerable && !pierce) n = Math.floor(n * 1.5);
  if (c && !pierce) { const blocked = Math.min(c.block, n); c.block -= blocked; n -= blocked; }
  s.hp -= n;
  if (n > 0) {
    s.shake = Math.min(1, .35 + n / 22); s.flash = .8;
    floater(s, 238, 270, `-${n}`, '#ff6b6b', n >= 12);
    burst(s, 238, 360, '#ff6b6b', 16);
  } else if (c) floater(s, 238, 270, 'Blocked', '#9fd8ff');
  if (s.hp <= 0) {
    if (hasRelic(s, 'phoenix_quill') && !s.phoenixUsed) {
      s.phoenixUsed = true; s.hp = Math.ceil(s.maxHp * .3);
      floater(s, 238, 220, 'PHOENIX QUILL!', '#ffd166', true);
      burst(s, 238, 360, '#ffd166', 50, 300);
      say(s, 'The Phoenix Quill writes you back into the story.');
    } else { s.hp = 0; endRun(s, false); }
  }
  return n;
}
export function playCard(s, handIndex, targetSlot = null) {
  const c = s.combat;
  if (!c || c.over || s.screen !== 'combat') return { ok: false, why: 'no combat' };
  const inst = c.hand[handIndex];
  if (!inst) return { ok: false, why: 'no card' };
  const st = cardStats(inst);
  if (st.cost > c.energy) { say(s, 'Not enough Energy.'); return { ok: false, why: 'energy' }; }
  const alive = c.enemies.filter(e => !e.dead);
  let targets = [];
  if (st.target === 'enemy') {
    const t = targetSlot !== null ? c.enemies[targetSlot] : alive[0];
    if (!t || t.dead) return { ok: false, why: 'target' };
    targets = [t];
  } else if (st.target === 'all') targets = alive;
  c.energy -= st.cost;
  c.hand.splice(handIndex, 1);
  (st.exhaust ? c.exhaust : c.discard).push(inst);
  s.stats.cardsPlayed++;
  s.selected = -1;
  if (st.block) { c.block += st.block; floater(s, 238, 300, `+${st.block} Block`, '#9fd8ff'); }
  if (st.self) for (const [k, v] of Object.entries(st.self)) {
    addStatus(c, k, v); floater(s, 238, 250, `+${v} ${k}`, '#ffd166');
  }
  if (st.heal) heal(s, st.heal);
  if (st.gold) gainGold(s, st.gold);
  if (st.energy) { c.energy += st.energy; floater(s, 150, 560, `+${st.energy} Energy`, '#3fd8c2', true); }
  for (const e of targets) {
    if (st.dmg) {
      let per = st.dmg + (c.status.strength || 0);
      if (c.status.weak) per = Math.floor(per * .75);
      if (st.bonusVsBurn && e.status.burn) per += st.bonusVsBurn;
      for (let h = 0; h < (st.hits || 1); h++) damageEnemy(s, e, per);
    }
    if (st.apply) for (const [k, v] of Object.entries(st.apply)) {
      addStatus(e, k, v);
      const p = enemyPos(s, e);
      floater(s, p.x, p.y - 150, `+${v} ${k}`, '#ff9d5c');
    }
  }
  if (st.draw) drawCards(s, st.draw);
  checkCombatEnd(s);
  return { ok: true };
}
export function endTurn(s) {
  const c = s.combat;
  if (!c || c.over || s.screen !== 'combat') return;
  c.discard.push(...c.hand); c.hand = [];
  s.selected = -1;
  // Burn ticks on foes first — a burning foe may die before it can act.
  for (const e of c.enemies) {
    if (e.dead || !e.status.burn) continue;
    damageEnemy(s, e, e.status.burn, true);
    e.status.burn = Math.max(0, e.status.burn - 1);
    if (!e.status.burn) delete e.status.burn;
  }
  if (checkCombatEnd(s)) return;
  for (const e of c.enemies) {
    if (e.dead) continue;
    e.block = 0; e.lunge = 1;
    const mv = e.intent;
    if (mv.kind === 'attack') {
      let per = mv.n + (e.status.strength || 0);
      if (e.status.weak) per = Math.floor(per * .75);
      for (let h = 0; h < (mv.hits || 1); h++) {
        const dealt = damagePlayer(s, Math.max(0, per));
        if (dealt > 0 && hasRelic(s, 'thorn_sigil')) damageEnemy(s, e, 3, true);
        if (s.screen === 'over') return;
      }
    } else if (mv.kind === 'block') {
      e.block += mv.n;
      const p = enemyPos(s, e); floater(s, p.x, p.y - 140, `+${mv.n} Block`, '#9fd8ff');
    } else if (mv.kind === 'buff') {
      addStatus(e, mv.status, mv.n);
      const p = enemyPos(s, e); floater(s, p.x, p.y - 140, `+${mv.n} ${mv.status}`, '#ffd166');
    } else if (mv.kind === 'debuff') {
      if (hasRelic(s, 'soot_boots') && !c.debuffNegated) {
        c.debuffNegated = true; floater(s, 238, 250, 'Negated!', '#3fd8c2', true);
      } else {
        addStatus(c, mv.status, mv.n);
        floater(s, 238, 250, `+${mv.n} ${mv.status}`, '#b79cff');
      }
    }
    for (const k of ['weak', 'vulnerable']) {
      if (e.status[k]) { e.status[k]--; if (!e.status[k]) delete e.status[k]; }
    }
    rollIntent(s, e);
    if (checkCombatEnd(s)) return;
  }
  // Keeper's own burn / fading statuses.
  if (c.status.burn) {
    damagePlayer(s, c.status.burn, true);
    c.status.burn = Math.max(0, c.status.burn - 1);
    if (!c.status.burn) delete c.status.burn;
    if (s.screen === 'over') return;
  }
  for (const k of ['weak', 'vulnerable']) {
    if (c.status[k]) { c.status[k]--; if (!c.status[k]) delete c.status[k]; }
  }
  beginTurn(s);
}
function checkCombatEnd(s) {
  const c = s.combat;
  if (!c || c.over) return false;
  if (!c.enemies.every(e => e.dead)) return false;
  c.over = true;
  if (c.boss) { endRun(s, true); return true; }
  let gold = s.rng.int(18, 32) + (c.elite ? 30 : 0);
  if (hasRelic(s, 'gold_tooth')) gold = Math.floor(gold * 1.4);
  c.goldReward = gold; gainGold(s, gold);
  const boost = c.elite ? 18 : 0;
  const choices = [];
  while (choices.length < 3) {
    const id = randomCardId(s, boost);
    if (!choices.includes(id)) choices.push(id);
  }
  s.draft = { choices, gold, relic: c.elite ? randomRelic(s) : null, elite: c.elite };
  s.screen = 'draft';
  say(s, c.elite ? 'Elite felled! Claim a card and a relic.' : 'Victory. Choose a page for your deck.');
  return true;
}
export function pickDraft(s, index) {
  if (!s.draft) return;
  if (index >= 0 && s.draft.choices[index]) {
    s.deck.push({ id: s.draft.choices[index], up: false, uid: uid++ });
    say(s, `${CARD_BY_ID[s.draft.choices[index]].name} joins your deck (${s.deck.length} cards).`);
  } else say(s, 'You leave the pages to the ash.');
  if (s.draft.relic) grantRelic(s, s.draft.relic);
  s.draft = null; s.combat = null; s.screen = 'map';
}
// ---- rest / shop -------------------------------------------------------------
export function restHeal(s) {
  heal(s, Math.ceil(s.maxHp * .35));
  s.rest = null; s.screen = 'map';
}
export function restUpgrade(s, deckIndex) {
  const card = s.deck[deckIndex];
  if (!card || card.up) return false;
  card.up = true;
  say(s, `${CARD_BY_ID[card.id].name} reforged — now ${CARD_BY_ID[card.id].name}+.`);
  s.rest = null; s.screen = 'map';
  return true;
}
export function buyCard(s, i) {
  const item = s.shop?.cards[i];
  if (!item || item.sold || s.gold < item.cost) return false;
  s.gold -= item.cost; item.sold = true;
  s.deck.push({ id: item.id, up: false, uid: uid++ });
  say(s, `Bought ${CARD_BY_ID[item.id].name}. Deck: ${s.deck.length} cards.`);
  return true;
}
export function buyHeal(s) {
  if (!s.shop || s.shop.healed || s.gold < s.shop.healCost) return false;
  s.gold -= s.shop.healCost; s.shop.healed = true; heal(s, 25);
  return true;
}
export function leaveShop(s) { s.shop = null; s.screen = 'map'; }
function endRun(s, won) {
  s.screen = won ? 'win' : 'over';
  s.result = { won, floors: s.stats.floors, slain: s.stats.slain,
    deckSize: s.deck.length, relics: s.relics.length,
    seconds: Math.max(0, Math.round(s.time - s.startedAt)) };
  say(s, won ? 'The Saint kneels. The library cools. You keep the last page.'
             : 'Your story ends mid-sentence, in ash.');
}
// ---- fx tick -----------------------------------------------------------------
export function tickFx(s, dt) {
  s.time += dt;
  s.shake = Math.max(0, s.shake - dt * 2.2);
  s.flash = Math.max(0, s.flash - dt * 2.4);
  for (const f of s.fx) {
    f.t += dt;
    if (f.kind === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 260 * dt; }
  }
  s.fx = s.fx.filter(f => f.t < f.life);
  if (s.combat) for (const e of s.combat.enemies) {
    e.flash = Math.max(0, e.flash - dt * 3);
    e.lunge = Math.max(0, e.lunge - dt * 2.4);
  }
}
