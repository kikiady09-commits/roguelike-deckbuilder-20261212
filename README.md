# Emberfall Reliquary

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kikiady09-commits/roguelike-deckbuilder-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kikiady09-commits/roguelike-deckbuilder-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder set in a burning library. You are the Keeper, the last
archivist of the Emberfall Reliquary. Draft pages into your deck, read the
intent bubbles above each foe, choose your path through eight floors of
branching stacks — combat, elites, rests, curio shops, strange events,
treasure — gather relics, and face **The Furnace Saint** at the top. Win, and
the library cools. Lose, and your story ends mid-sentence, in ash.

![Combat: a fanned hand, energy orb, and three foes telegraphing their intents](screenshots/1-combat.jpg)

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network requests: `game/` is plain static
files (ES modules + canvas) that any static server can host. Add `?seed=123`
to share a deterministic run — same seed, same map, drafts, and intents.

## How to play

- **Map:** click a glowing connected room to advance (or press 1–4). Every
  path funnels to the Furnace Saint on floor 8.
- **Combat:** click a card, then click a foe to target it (self/AoE cards play
  immediately). Keys **1–5** play cards, **Space/Enter** ends the turn,
  **Esc** cancels targeting, **M** mutes.
- You have **3 Energy** per turn and draw 5 cards. Block absorbs damage and
  resets each turn. The bubble above each foe is its **intent** — exactly what
  it will do after you end your turn.
- **Statuses:** Burn ticks each turn, Weak deals 25% less, Vulnerable takes
  50% more, Strength adds damage, Regen heals.
- After each victory, **draft 1 of 3 cards** (elites also drop a relic).
  Rests heal 30% or permanently upgrade a card; shops sell cards and tonics;
  events trade risk for power; treasure holds a relic and gold.
- 24 distinct cards (multi-hit, AoE, draw, energy, exhaust, powers), 7 foe
  kinds including elites and the boss, and 8 passive relics.

## Layout

```
game/index.html        entry page (1280×720 canvas)
game/src/config.js     cards, foes, relics, room kinds (data-driven)
game/src/random.js     seeded deterministic RNG
game/src/world.js      run state + rules: map, combat, draft, rest, shop
game/src/render.js     all canvas painting (scene, keeper, foes, cards)
game/src/audio.js      WebAudio synth: fire bed, drones, effects (no files)
game/src/input.js      pointer/keyboard → stage coordinates
game/src/shots.js      staged screenshot scenes (?shot=combat|map|draft|boss)
game/src/main.js       boot, loop, action dispatch
main.ts                hands the game in: copies game/ + screenshots/, writes dossier.json
serve.ts               tiny local static server
screenshots/           4 staged renders of the game's own code
vendor/makefun-game.ts vendored make.fun dossier library (unchanged)
```

Art and sound are 100% procedural — every shelf, lantern, foe, and card
vignette is drawn in code, and every sound is synthesized with WebAudio.

MIT licensed. Built for the make.fun
[best roguelike deckbuilder game](https://make.fun/competitions/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
bounty.
