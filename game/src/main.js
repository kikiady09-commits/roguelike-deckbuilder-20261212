// Emberfall Reliquary — boot, main loop, and action dispatch.
// Rules live in world.js, painting in render.js; this file only connects them.
import { W, H, CARD_BY_ID, cardStats } from './config.js';
import { seedFromQuery } from './random.js';
import * as world from './world.js';
import { render } from './render.js';
import { attachInput, hitAt } from './input.js';
import { audio } from './audio.js';
import { stagedShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W; canvas.height = H;
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const seed = seedFromQuery(location.search);
let s = stagedShot(params.get('shot'), seed) || world.newRun(seed);
s.hover = null; s.hoverCard = -1;

function announce() {
  if (statusEl) statusEl.textContent =
    `${s.screen}. HP ${s.hp} of ${s.maxHp}, ${s.gold} gold, deck ${s.deck.length} cards. ${s.message}`;
}
function freshRun() {
  const nextSeed = params.has('seed') ? seed + 1 + Math.floor(Math.random() * 9999)
    : Math.floor(Math.random() * 900000) + 1000;
  s = world.newRun(nextSeed);
  s.screen = 'map';
  s.startedAt = 0;
  s.message = 'The stacks rearrange. Choose your first room.';
  announce();
}
function playSoundForCard(inst) {
  const def = CARD_BY_ID[inst.id];
  if (def.id === 'pyre_wave' || def.id === 'cataclysm' || def.id === 'wildfire' || def.id === 'immolate')
    audio.play('fire');
  else if (def.type === 'Attack') audio.play('attack');
  else if (cardStats(inst).block) audio.play('block');
  else audio.play('card');
}
function tryPlayCard(index, targetSlot = null) {
  const inst = s.combat?.hand[index];
  if (!inst) return;
  const st = cardStats(inst);
  if (st.target === 'enemy' && targetSlot === null) {
    // First click/keypress arms the card; the next click picks the foe.
    // With a single living foe, just play it.
    const alive = s.combat.enemies.filter(e => !e.dead);
    if (alive.length === 1) targetSlot = alive[0].slot;
    else { s.selected = index; audio.play('click'); return; }
  }
  const hpBefore = s.hp;
  const res = world.playCard(s, index, targetSlot);
  if (res.ok) {
    playSoundForCard(inst);
    if (s.screen === 'draft') audio.play(s.draft?.relic ? 'relic' : 'draft');
    if (s.screen === 'win') audio.play('win');
  } else audio.play('click');
  if (s.hp < hpBefore) audio.play('hurt');
  announce();
}
function doEndTurn() {
  if (s.screen !== 'combat') return;
  const hpBefore = s.hp;
  world.endTurn(s);
  audio.play(s.hp < hpBefore ? 'hurt' : 'turn');
  if (s.screen === 'over') audio.play('lose');
  if (s.screen === 'draft') audio.play('draft');
  announce();
}
function press(p) {
  audio.unlock();
  const hit = hitAt(s.hits, p);
  if (!hit) { if (s.screen === 'combat') s.selected = -1; return; }
  switch (hit.a) {
    case 'begin':
      s.screen = 'map'; s.startedAt = s.time;
      s.message = 'Choose your first room. Eight floors. One deck. No way down.';
      audio.play('draft'); break;
    case 'again': freshRun(); audio.play('draft'); break;
    case 'node':
      if (world.enterNode(s, hit.id)) audio.play('step');
      break;
    case 'card': {
      if (s.selected === hit.i) { s.selected = -1; break; }
      tryPlayCard(hit.i);
      break;
    }
    case 'enemy':
      if (s.selected >= 0) tryPlayCard(s.selected, hit.slot);
      break;
    case 'endturn': doEndTurn(); break;
    case 'draft': world.pickDraft(s, hit.i); audio.play('draft'); break;
    case 'skip': world.pickDraft(s, -1); audio.play('click'); break;
    case 'rest-heal': world.restHeal(s); audio.play('relic'); break;
    case 'rest-upgrade': s.rest.mode = 'upgrade'; audio.play('click'); break;
    case 'upgrade-card': if (world.restUpgrade(s, hit.i)) audio.play('relic'); break;
    case 'back': if (s.rest) s.rest.mode = 'choose'; break;
    case 'buy': if (world.buyCard(s, hit.i)) audio.play('coin'); else audio.play('click'); break;
    case 'buy-heal': if (world.buyHeal(s)) audio.play('coin'); break;
    case 'leave-shop': world.leaveShop(s); audio.play('step'); break;
    case 'event': world.resolveEvent(s, hit.which); audio.play('relic'); break;
    case 'claim': world.claimTreasure(s); audio.play('relic'); break;
  }
  announce();
}
function key(k) {
  audio.unlock();
  if (k === 'm' || k === 'M') {
    s.muted = !s.muted; audio.setMuted(s.muted); return;
  }
  if (s.screen === 'start' && (k === 'Enter' || k === ' ')) { press({ x: 640, y: 578 }); return; }
  if ((s.screen === 'win' || s.screen === 'over') && (k === 'Enter' || k === ' ')) { freshRun(); return; }
  if (s.screen === 'combat') {
    if (k === ' ' || k === 'Enter') doEndTurn();
    else if (k === 'Escape') s.selected = -1;
    else if (/^[1-9]$/.test(k)) {
      const idx = Number(k) - 1;
      if (s.selected >= 0 && s.combat.enemies[idx] && !s.combat.enemies[idx].dead)
        tryPlayCard(s.selected, idx);
      else tryPlayCard(idx);
    }
  } else if (s.screen === 'draft' && /^[1-3]$/.test(k)) {
    world.pickDraft(s, Number(k) - 1); audio.play('draft'); announce();
  } else if (s.screen === 'map' && /^[1-4]$/.test(k)) {
    const open = world.reachable(s);
    const id = open[Number(k) - 1];
    if (id && world.enterNode(s, id)) { audio.play('step'); announce(); }
  }
}
attachInput(canvas, {
  hover(p) {
    s.hover = p;
    s.hoverCard = -1;
    if (s.screen === 'combat') {
      const hit = hitAt(s.hits, p);
      if (hit?.a === 'card') s.hoverCard = hit.i;
    }
  },
  press, key,
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  if (!s.frozen) world.tickFx(s, dt);
  render(ctx, s);
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);
