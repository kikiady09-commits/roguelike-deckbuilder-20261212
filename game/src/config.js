// Emberfall Reliquary — all content data: cards, foes, relics, room kinds.
// Cards are data-driven: world.js interprets these fields, so a card is one row.
// Fields: dmg (per hit), hits, block, draw, energy, heal, gold, aoe, exhaust,
// apply {status: stacks} on target(s), self {status: stacks} on the keeper,
// vulnerableAll / burnAll shortcuts, strengthGain etc. via self/apply.

export const W = 1280, H = 720;

export const RARITY = {
  starter: { label: 'Starter', edge: '#8a7a63', glow: 'rgba(160,140,110,.35)' },
  common:  { label: 'Common',  edge: '#c9b48a', glow: 'rgba(220,190,140,.4)' },
  uncommon:{ label: 'Uncommon',edge: '#3fd8c2', glow: 'rgba(63,216,194,.45)' },
  rare:    { label: 'Rare',    edge: '#ffb347', glow: 'rgba(255,160,60,.55)' },
};

// art: which procedural vignette render.js paints in the card window.
export const CARDS = [
  { id:'ember_strike', name:'Ember Strike', cost:1, type:'Attack', rarity:'starter', art:'flame', target:'enemy', dmg:7 },
  { id:'ash_guard',    name:'Ash Guard',    cost:1, type:'Skill',  rarity:'starter', art:'shield', target:'self', block:6 },
  { id:'kindle',       name:'Kindle',       cost:0, type:'Skill',  rarity:'starter', art:'spark', target:'enemy', apply:{burn:2} },
  { id:'twin_cinders', name:'Twin Cinders', cost:1, type:'Attack', rarity:'common', art:'twin', target:'enemy', dmg:4, hits:2 },
  { id:'soot_dagger',  name:'Soot Dagger',  cost:0, type:'Attack', rarity:'common', art:'dagger', target:'enemy', dmg:4 },
  { id:'bellows',      name:'Bellows Breath',cost:1, type:'Skill', rarity:'common', art:'wind', target:'self', draw:2 },
  { id:'iron_shelf',   name:'Iron Shelf',   cost:2, type:'Skill',  rarity:'common', art:'shelf', target:'self', block:12 },
  { id:'crack_spine',  name:'Crack the Spine',cost:1,type:'Attack',rarity:'common', art:'book', target:'enemy', dmg:5, apply:{vulnerable:2} },
  { id:'dampen',       name:'Dampen',       cost:1, type:'Skill',  rarity:'common', art:'wave', target:'enemy', apply:{weak:2}, block:4 },
  { id:'stoke',        name:'Stoke',        cost:0, type:'Skill',  rarity:'uncommon',art:'coal', target:'self', energy:1, exhaust:true },
  { id:'pyre_wave',    name:'Pyre Wave',    cost:2, type:'Attack', rarity:'uncommon',art:'wavefire', target:'all', dmg:8, aoe:true },
  { id:'glass_shards', name:'Glass Shards', cost:1, type:'Attack', rarity:'uncommon',art:'shards', target:'enemy', dmg:3, hits:3 },
  { id:'margin_notes', name:'Margin Notes', cost:1, type:'Skill',  rarity:'uncommon',art:'quill', target:'self', draw:1, energy:1 },
  { id:'wax_seal',     name:'Wax Seal',     cost:1, type:'Skill',  rarity:'uncommon',art:'seal', target:'self', block:7, self:{strength:1} },
  { id:'immolate',     name:'Immolate',     cost:2, type:'Attack', rarity:'uncommon',art:'pyre', target:'enemy', dmg:14, apply:{burn:3}, exhaust:true },
  { id:'quiet_ward',   name:'Quiet Ward',   cost:1, type:'Power',  rarity:'uncommon',art:'ward', target:'self', self:{regen:2}, block:4 },
  { id:'furnace_heart',name:'Furnace Heart',cost:2, type:'Power',  rarity:'rare', art:'heart', target:'self', self:{strength:3} },
  { id:'cataclysm',    name:'Cataclysm Page',cost:3,type:'Attack', rarity:'rare', art:'cataclysm', target:'all', dmg:16, aoe:true, apply:{burn:2} },
  { id:'phoenix_ink',  name:'Phoenix Ink',  cost:1, type:'Skill',  rarity:'rare', art:'phoenix', target:'self', heal:8, draw:1, exhaust:true },
  { id:'executioner',  name:'Final Marginalia',cost:2,type:'Attack',rarity:'rare', art:'skull', target:'enemy', dmg:10, bonusVsBurn:8 },
  { id:'vault_of_ash', name:'Vault of Ash', cost:2, type:'Skill',  rarity:'rare', art:'vault', target:'self', block:16, draw:1 },
  { id:'wildfire',     name:'Wildfire Index',cost:1,type:'Skill',  rarity:'rare', art:'wildfire', target:'all', apply:{burn:4}, aoe:true },
  { id:'pilfer',       name:'Pilfered Folio',cost:1,type:'Attack', rarity:'common', art:'coin', target:'enemy', dmg:6, gold:12 },
  { id:'second_wind',  name:'Second Wind',  cost:1, type:'Skill',  rarity:'common', art:'wind2', target:'self', block:6, draw:1 },
];
export const CARD_BY_ID = Object.fromEntries(CARDS.map(c => [c.id, c]));
export const STARTER_DECK = ['ember_strike','ember_strike','ember_strike','ember_strike',
  'ash_guard','ash_guard','ash_guard','ash_guard','kindle','bellows'];

// Effective numbers for a card instance ({id, up}). Upgrades add flat value.
export function cardStats(inst) {
  const d = CARD_BY_ID[inst.id], up = inst.up ? 1 : 0;
  const s = { ...d };
  if (s.dmg) s.dmg += 3 * up;
  if (s.block) s.block += 3 * up;
  if (s.heal) s.heal += 4 * up;
  if (s.bonusVsBurn) s.bonusVsBurn += 4 * up;
  if (s.apply) s.apply = Object.fromEntries(Object.entries(s.apply).map(([k, v]) => [k, v + up]));
  if (s.self) s.self = Object.fromEntries(Object.entries(s.self).map(([k, v]) => [k, v + up]));
  if (up && d.cost >= 2 && d.id === 'cataclysm') s.cost = 2;
  return s;
}
const STATUS_WORD = { burn:'Burn', weak:'Weak', vulnerable:'Vulnerable', strength:'Strength', regen:'Regen' };
export function cardText(inst) {
  const s = cardStats(inst), lines = [];
  if (s.dmg) lines.push(`Deal ${s.dmg}${s.hits > 1 ? ` × ${s.hits}` : ''} damage${s.aoe ? ' to ALL foes' : ''}.`);
  if (s.bonusVsBurn) lines.push(`+${s.bonusVsBurn} if the foe is Burning.`);
  if (s.block) lines.push(`Gain ${s.block} Block.`);
  if (s.apply) for (const [k, v] of Object.entries(s.apply))
    lines.push(`Apply ${v} ${STATUS_WORD[k]}${s.aoe && !s.dmg ? ' to ALL foes' : ''}.`);
  if (s.self) for (const [k, v] of Object.entries(s.self)) lines.push(`Gain ${v} ${STATUS_WORD[k]}.`);
  if (s.draw) lines.push(`Draw ${s.draw} card${s.draw > 1 ? 's' : ''}.`);
  if (s.energy) lines.push(`Gain ${s.energy} Energy.`);
  if (s.heal) lines.push(`Heal ${s.heal} HP.`);
  if (s.gold) lines.push(`Gain ${s.gold} gold.`);
  if (s.exhaust) lines.push('Exhaust.');
  return lines.join(' ');
}

// Foes. moves: weighted intent table the keeper can read a turn ahead.
export const ENEMIES = {
  imp:    { name:'Cinder Imp', hp:[20,26], scale:.82, hue:18, moves:[
    {kind:'attack', n:6, w:3},{kind:'attack', n:4, hits:2, w:2},{kind:'debuff', status:'weak', n:1, w:1}] },
  hound:  { name:'Ash Hound', hp:[26,33], scale:.9, hue:28, moves:[
    {kind:'attack', n:8, w:3},{kind:'buff', status:'strength', n:2, w:1},{kind:'attack', n:5, hits:2, w:2}] },
  wraith: { name:'Mirror Wraith', hp:[24,30], scale:.95, hue:174, moves:[
    {kind:'debuff', status:'vulnerable', n:2, w:2},{kind:'attack', n:9, w:3},{kind:'block', n:10, w:1}] },
  golem:  { name:'Wax Golem', hp:[40,50], scale:1.12, hue:38, moves:[
    {kind:'attack', n:11, w:3},{kind:'block', n:14, w:2},{kind:'buff', status:'strength', n:3, w:1}] },
  knight: { name:'Kiln Knight', hp:[52,62], scale:1.15, hue:8, elite:true, moves:[
    {kind:'attack', n:13, w:3},{kind:'attack', n:7, hits:2, w:2},
    {kind:'block', n:16, w:1},{kind:'debuff', status:'weak', n:2, w:1}] },
  moth:   { name:'Ledger Moth', hp:[18,24], scale:.8, hue:46, moves:[
    {kind:'attack', n:5, w:2},{kind:'debuff', status:'weak', n:1, w:2},{kind:'buff', status:'strength', n:2, w:1}] },
  saint:  { name:'The Furnace Saint', hp:[152,152], scale:1.42, hue:16, boss:true, moves:[
    {kind:'attack', n:14, w:3},{kind:'attack', n:8, hits:2, w:2},{kind:'block', n:22, w:1},
    {kind:'buff', status:'strength', n:3, w:1},{kind:'debuff', status:'vulnerable', n:2, w:1}] },
};
export const ENCOUNTERS = [
  ['imp'], ['imp','imp'], ['hound'], ['moth','imp'], ['wraith'],
  ['hound','moth'], ['golem'], ['wraith','imp'], ['hound','hound'],
];
export const ELITE_ENCOUNTERS = [['knight'], ['golem','wraith'], ['knight','moth']];

export const RELICS = [
  { id:'ember_heart', name:'Ember Heart', icon:'heart', text:'+14 Max HP. Heal 14 now.' },
  { id:'ash_cloak',   name:'Ashen Cloak', icon:'cloak', text:'Start each fight with 7 Block.' },
  { id:'cinder_ring', name:'Cinder Ring', icon:'ring',  text:'+1 Energy on turn 1 of each fight.' },
  { id:'glass_lens',  name:'Glass Lens',  icon:'lens',  text:'Draw +1 card on turn 1 of each fight.' },
  { id:'gold_tooth',  name:'Gold Tooth',  icon:'coin',  text:'+40% gold from victories.' },
  { id:'thorn_sigil', name:'Thorn Sigil', icon:'thorn', text:'Attackers take 3 damage back.' },
  { id:'phoenix_quill',name:'Phoenix Quill',icon:'quill',text:'Once: survive death at 30% HP.' },
  { id:'soot_boots',  name:'Soot Boots',  icon:'boot',  text:'Negate the first debuff each fight.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map(r => [r.id, r]));

export const NODE_TYPES = {
  combat:  { label:'Combat',  icon:'sword', color:'#ff8a4c' },
  elite:   { label:'Elite',   icon:'skull', color:'#ff5470' },
  rest:    { label:'Rest',    icon:'flame', color:'#ffd166' },
  shop:    { label:'Curio Shop', icon:'coin', color:'#3fd8c2' },
  event:   { label:'Strange Event', icon:'eye', color:'#b79cff' },
  treasure:{ label:'Treasure',icon:'gem',   color:'#7ee0ff' },
  boss:    { label:'THE FURNACE SAINT', icon:'crown', color:'#ff3b30' },
};
export const STATUS_META = {
  burn:      { label:'Burn', icon:'flame', color:'#ff7a3c', tip:'Takes damage each turn, then fades by 1.' },
  weak:      { label:'Weak', icon:'down',  color:'#b79cff', tip:'Deals 25% less damage.' },
  vulnerable:{ label:'Vuln', icon:'crack', color:'#ff5470', tip:'Takes 50% more damage.' },
  strength:  { label:'Str',  icon:'up',    color:'#ffd166', tip:'Attacks deal +N damage.' },
  regen:     { label:'Regen',icon:'leaf',  color:'#7ee08a', tip:'Heals each turn.' },
};
