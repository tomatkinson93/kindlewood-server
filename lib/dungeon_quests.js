// ══════════════════════════════════════════════════════════════════════════
//  dungeon_quests — dungeons taken from the tavern's board
//  (docs/DUNGEONS.md §7, §19; decided by the owner 2026-11-30: contracts, a
//  story chain and rumours; a set walk for each quest; a reward on a clear).
//
//  Three things are pinned to the board, beside its solo and party quests:
//
//    Contracts   two generated dungeons a day for each town: an easier one
//                (green or yellow) and a harder one (orange, red or purple).
//                They turn over with the board. Each names how far off it is
//                (the walk) and what a clear pays on top of what is found.
//    The story   The Lantern Road: three hand-written chapters, each a
//                dungeon, each cleared once per town. Clearing one opens the
//                next. A chapter that goes badly can be tried again when the
//                board next turns over. Each pays wealth and a fixed item;
//                the last gives the party a name in the town's chronicle.
//    A rumour    once a day, for a little wealth: word of a map dungeon
//                further off than word usually travels (lib/dungeon_map.js
//                FAR). The town may walk to it. If there is none, one is put
//                on the map for it.
//
//  A quest's dungeon is a row in `dungeons` with source 'quest', for one
//  town (settlement_id), not on the map. lib/dungeons.js does the rest: the
//  walk (quest.tiles), the run, and the reward on a clear (quest.reward).
//
//    board(userId)                     what the board shows
//    accept(userId, key, ids, pack)    send a party to one of them
//    rumour(userId)                    buy the day's rumour
//    reset(userId, { story })          Dev Tools: today's contracts and rumour
//                                      again (and the story from the start)
//    CHAPTERS, PAY, SLOTS, TILES       the catalogue
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const { query, withTransaction } = require('../db');
const DEFS = require('./dungeon_defs');

const err = (status, msg) => Object.assign(new Error(msg), { status });

// ── Contracts ───────────────────────────────────────────────────────────────
// What a clear pays, by skull: about a third again of what a clear finds (docs/DUNGEON_CONTENT.md §8.2).
const PAY = { green: 40, yellow: 80, orange: 150, red: 260, purple: 420 };
// The day's two: which skulls each may be, and how often.
const SLOTS = [
  { key: 'easy', says: 'A job for a party still finding its feet.', tiers: [['green', 60], ['yellow', 40]] },
  { key: 'hard', says: 'Not a job for villagers.', tiers: [['orange', 50], ['red', 35], ['purple', 15]] },
];
const TILES = [3, 8];        // how far off a contract's dungeon is
const WHO = ['The miller', 'A carter off the east road', 'The reeve', 'A shepherd', 'Two charcoal burners', 'The ferryman', 'A tinker', 'The beekeeper', 'A widow from the next valley', 'The brewer'];
const WHY = ['wants it emptied before the next market', 'lost a cart near it and wants the road safe', 'will pay to have it quiet again', 'has had enough of what comes out of it at night', 'says the whole valley will chip in'];

// A stream of numbers from a string, the same every time (as lib/clan_quests.js seededRng).
function rngOf(str) {
  let h = 2166136261 >>> 0;
  for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length) % list.length];
function weighted(rng, pairs) {
  let roll = rng() * pairs.reduce((n, p) => n + p[1], 0);
  for (const [k, w] of pairs) { roll -= w; if (roll <= 0) return k; }
  return pairs[pairs.length - 1][0];
}
// What the day's contract in a slot is, for a town: the same whenever it is asked.
function contractFor(sid, day, slot) {
  const rng = rngOf(`dq:${sid}:${day}:${slot.key}`), LANDS = require('./dungeon_gen').LANDS;
  const tier = weighted(rng, slot.tiers), terrain = pick(rng, LANDS);
  const tiles = TILES[0] + Math.floor(rng() * (TILES[1] - TILES[0] + 1));
  return { tier, terrain, tiles, seed: Math.floor(rng() * 0x7ffffffd) + 1, who: `${pick(rng, WHO)} ${pick(rng, WHY)}.`, says: slot.says };
}

// ── The story: The Lantern Road ─────────────────────────────────────────────
// Hand-written, in the shape lib/dungeon_defs.js checks. The creatures are
// the board's (lib/tactics_foes.js) and each chapter ends with a boss that
// has a lair and a trick of its own.
const STORY = {
  key: 'lantern_road', title: 'The Lantern Road', icon: '🏮', giver: 'Maren Tallowick, the lamplighter',
  about: 'There used to be a lit lamp at every mile of the old road, so that nobody walking home was ever out of sight of one. Maren has kept them for forty years. This autumn they began to go out.',
  honour: 'the Lantern-keepers',
};
const group = (small, hard) => ({ small, hard });
const CHAPTERS = [
  {
    key: 'lantern_1', title: 'The Dark Mile', tiles: 4,
    pitch: 'The lamps on the east road have gone out one by one, and Maren has not come back from mending them. Her handcart was found at the mouth of a brigands\' hollow, with the oil gone.',
    reward: { wealth: 50, items: [{ item: 'brass_lantern', qty: 1 }] },
    outro: 'walked the dark mile of the east road, drove Redtooth\'s brigands out of their hollow and brought Maren the lamplighter home.',
    layout: {
      name: 'The Hollow by the Dark Mile', tier: 'green', terrain: 'plains', story: true,
      intro: 'A hole under the grass by the roadside, and the smell of lamp oil coming up out of it.',
      boss: 'Redtooth, the Brigand King, who has been burning the road\'s oil to light his hall',
      floors: [{ rooms: [
        { id: 'a',  step: 1, lane: 2, type: 'fight', enemies: ['rat_cutpurse', 'weasel_slinger', 'rat_cutpurse'], next: ['b1', 'b2'] },
        { id: 'b1', step: 2, lane: 1, type: 'event', event: 'old_campfire', loot: { wealth: 14, items: [{ item: 'hide', qty: 2 }] },
          groups: group(['rat_cutpurse', 'fox_footpad', 'rat_cutpurse'], ['fox_footpad', 'polecat_sawbones', 'stoat_captain']), next: ['c1'] },
        { id: 'b2', step: 2, lane: 3, type: 'fight', enemies: ['fox_footpad', 'polecat_sawbones', 'rat_cutpurse'], next: ['c1', 'c2'] },
        { id: 'c1', step: 3, lane: 1, type: 'treasure', loot: { wealth: 16, items: [{ item: 'hide', qty: 2 }] }, next: ['d1'] },
        { id: 'c2', step: 3, lane: 3, type: 'rest', next: ['d2'] },
        { id: 'd1', step: 4, lane: 1, type: 'rest', next: ['boss'] },
        { id: 'd2', step: 4, lane: 3, type: 'event', event: 'brigands_toll', loot: { wealth: 16, items: [{ item: 'wool', qty: 2 }] },
          groups: group(['weasel_slinger', 'fox_footpad', 'rat_cutpurse'], ['fox_footpad', 'fox_footpad', 'stoat_captain']), next: ['boss'] },
        { id: 'boss', step: 5, lane: 2, type: 'boss', enemies: ['weasel_slinger', 'redtooth'], next: [] },
      ] }],
      clear: { wealth: 30, items: [{ item: 'wool', qty: 1 }] },
    },
  },
  {
    key: 'lantern_2', title: 'The Drowned Lamps', tiles: 6,
    pitch: 'Maren says the oil was only the start of it. The glass of the old road-lamps has been carried off downriver, pane by pane, by something that likes a thing that shines.',
    reward: { wealth: 110, items: [{ item: 'moonsilver_charm', qty: 1 }] },
    outro: 'followed the river down to the old ford, took the lamp glass back from Old Snapjaw and saw the road lit again as far as the water.',
    layout: {
      name: 'The Ford of Drowned Lamps', tier: 'yellow', terrain: 'river', story: true,
      intro: 'Under the bank the water is full of small lights: lamp glass, set in the mud like eyes.',
      boss: 'Old Snapjaw, who keeps what shines at the bottom of the ford',
      floors: [{ rooms: [
        { id: 'a',  step: 1, lane: 2, type: 'fight', enemies: ['newt_darter', 'heron_lancer', 'newt_darter'], next: ['b1', 'b2'] },
        { id: 'b1', step: 2, lane: 1, type: 'fight', enemies: ['toad_sporecaller', 'newt_darter', 'heron_lancer'], next: ['c1'] },
        { id: 'b2', step: 2, lane: 3, type: 'event', event: 'clear_spring', loot: { wealth: 13, items: [{ item: 'hide', qty: 3 }] },
          groups: group(['heron_lancer', 'heron_lancer', 'newt_darter'], ['toad_sporecaller', 'toad_sporecaller', 'bog_witch']), next: ['c1', 'c2'] },
        { id: 'c1', step: 3, lane: 1, type: 'rest', next: ['d1'] },
        { id: 'c2', step: 3, lane: 3, type: 'elite', enemies: ['heron_lancer', 'snapper_shellback', 'toad_sporecaller'], loot: { wealth: 24, items: [{ item: 'gemstone', qty: 1 }] }, next: ['d2'] },
        { id: 'd1', step: 4, lane: 1, type: 'event', event: 'chained_chest', loot: { wealth: 20, items: [{ item: 'iron_ore', qty: 2 }] },
          groups: group(['newt_darter', 'toad_sporecaller', 'heron_lancer'], ['heron_lancer', 'toad_sporecaller', 'bog_witch']), next: ['boss'] },
        { id: 'd2', step: 4, lane: 3, type: 'rest', next: ['boss'] },
        { id: 'boss', step: 5, lane: 2, type: 'boss', enemies: ['heron_lancer', 'old_snapjaw'], next: [] },
      ] }],
      clear: { wealth: 60, items: [{ item: 'luminous_scale', qty: 1 }] },
    },
  },
  {
    key: 'lantern_3', title: 'The First Flame', tiles: 8,
    pitch: 'The road ends at a keep where nobody has lit a lamp in a hundred years. Maren says the first lantern was carried out of it, and that whatever sits there now has been calling the light back, one lamp at a time.',
    reward: { wealth: 220, items: [{ item: 'everburning_lantern', qty: 1 }] },
    outro: 'went to the old keep at the end of the road, laid the Hollow King to rest and carried the first flame home. Every lamp on the road burns tonight.',
    last: true,
    layout: {
      name: 'The Keep at the Road\'s End', tier: 'orange', terrain: 'ruins', story: true,
      intro: 'Fallen stone, a stair going down, and far below a light that does not flicker.',
      boss: 'the Hollow King, who has been calling the lamps home',
      floors: [{ rooms: [
        { id: 'a',  step: 1, lane: 2, type: 'fight', enemies: ['hollow_thrall', 'rot_shaman', 'hollow_thrall'], next: ['b1', 'b2'] },
        { id: 'b1', step: 2, lane: 1, type: 'event', event: 'whispers', loot: { wealth: 18, items: [{ item: 'iron_ore', qty: 2 }] },
          groups: group(['rot_shaman', 'hollow_thrall', 'hollow_thrall'], ['rot_shaman', 'hollow_thrall', 'husk_knight']), next: ['c1'] },
        { id: 'b2', step: 2, lane: 3, type: 'fight', enemies: ['hollow_bowman', 'hollow_thrall', 'hollow_thrall'], next: ['c1', 'c2'] },
        { id: 'c1', step: 3, lane: 1, type: 'fight', enemies: ['husk_brute', 'rot_shaman', 'hollow_thrall'], next: ['d1'] },
        { id: 'c2', step: 3, lane: 3, type: 'rest', next: ['d2'] },
        { id: 'd1', step: 4, lane: 1, type: 'rest', next: ['land'] },
        { id: 'd2', step: 4, lane: 3, type: 'treasure', loot: { wealth: 18, items: [{ item: 'iron_ore', qty: 2 }] }, next: ['land'] },
        { id: 'land', step: 5, lane: 2, type: 'landing', next: [] },
      ] }, { rooms: [
        { id: 'e',  step: 1, lane: 2, type: 'fight', enemies: ['husk_brute', 'hollow_bowman', 'hollow_thrall'], next: ['f1', 'f2'] },
        { id: 'f1', step: 2, lane: 1, type: 'treasure', loot: { wealth: 20, items: [{ item: 'ancient_coin', qty: 1 }] }, next: ['g1'] },
        { id: 'f2', step: 2, lane: 3, type: 'event', event: 'altar_of_thorns', loot: { wealth: 17, items: [{ item: 'iron_ore', qty: 2 }] },
          groups: group(['hollow_thrall', 'hollow_thrall', 'rot_shaman'], ['rot_shaman', 'hollow_thrall', 'husk_knight']), next: ['g1', 'g2'] },
        { id: 'g1', step: 3, lane: 1, type: 'elite', enemies: ['hollow_thrall', 'hollow_bowman', 'husk_knight'], loot: { wealth: 24, items: [{ item: 'ancient_coin', qty: 1 }] }, next: ['h1'] },
        { id: 'g2', step: 3, lane: 3, type: 'rest', next: ['h2'] },
        { id: 'h1', step: 4, lane: 1, type: 'rest', next: ['boss'] },
        { id: 'h2', step: 4, lane: 3, type: 'event', event: 'sealed_door', loot: { wealth: 22, items: [{ item: 'gemstone', qty: 1 }] },
          groups: group(['hollow_thrall', 'rot_shaman', 'hollow_bowman'], ['hollow_bowman', 'hollow_thrall', 'husk_knight']), next: ['boss'] },
        { id: 'boss', step: 5, lane: 2, type: 'boss', enemies: ['rot_shaman', 'hollow_bowman', 'hollow_king'], next: [] },
      ] }],
      clear: { wealth: 80, items: [{ item: 'ancient_coin', qty: 2 }] },
    },
  },
];

// ── The day ─────────────────────────────────────────────────────────────────
// The board's own day (routes/quests.js): it turns over at 00:00 UTC, by the game's clock for that player.
// ── The first lesson (docs/DUNGEONS.md §26; the owner, 2026-12-01: "a teaching dungeon") ──
// One short, safe dungeon for every town, on the board until the town has cleared it: five rooms, each of which
// teaches one thing in a few lines (shown on the path and in the fight). Nobody who falls there is hurt, the foes
// are feeble, and a party driven out may go straight back. It is a quest dungeon like the others: kind 'lesson'.
const L = (title, text) => ({ title, text });
const LESSON = {
  key: 'cellar', title: 'The Cellar Under the Hill', icon: '📖', tiles: 1,
  giver: 'Old Bram, who kept the tavern before you did',
  pitch: 'There is a cellar under the hill behind the tavern that nobody has swept in years, and something has moved in. Bram says it is the right size of trouble to learn on: nobody was ever hurt down there who did not deserve it.',
  reward: { wealth: 30, items: [{ item: 'bandage', qty: 2 }, { item: 'torch', qty: 1 }] },
  outro: 'swept out the cellar under the hill, and came up knowing how a dungeon is fought.',
  layout: {
    name: 'The Cellar Under the Hill', tier: 'green', terrain: 'plains', story: true, safe: true, omen: true,
    intro: 'Stone steps, old barrels, and a scuttling at the back. A good place to learn.',
    boss: 'a fox who has made the far cellar his own, and the polecat who patches him up',
    floors: [{ rooms: [
      { id: 'a', step: 1, lane: 2, type: 'fight', enemies: ['rat_cutpurse'], boost: { hp: -0.45, str: -0.5 }, next: ['b'],
        lesson: L('Walking and striking', 'Each of yours takes a turn: walk, and do one thing, in either order. The blue tiles are where they can walk. Walk beside the rat, choose Attack, tap the rat, and confirm. Then End turn. Nobody who falls in this cellar is hurt, so try things.') },
      { id: 'b', step: 2, lane: 2, type: 'fight', land: 'hills', enemies: ['rat_cutpurse', 'weasel_slinger'], boost: { hp: -0.45, str: -0.5 }, next: ['c'],
        lesson: L('Sides, backs and high ground', 'A blow from the side does a quarter more, and from behind half as much again: walk round them. From higher ground a blow does more and a shot reaches further. When a turn ends you choose which way they face: face whoever is coming, so your own back is not offered.') },
      { id: 'c', step: 3, lane: 2, type: 'rest', next: ['d'],
        lesson: L('Resting', 'Health does not come back between rooms. A rest room mends the party once: rest here, or let two of them talk by the fire and grow closer. Look at the path before you walk it: the rooms ahead say what they are.') },
      { id: 'd', step: 4, lane: 2, type: 'treasure', chest: 'wooden', loot: { wealth: 12, items: [] }, next: ['boss'],
        lesson: L('Chests', 'A treasure room gives what it holds at once, and now and then a chest with a piece of gear in it. An elite always guards an iron-bound chest and a boss a gilded one: the harder the dungeon, the rarer what they hold.') },
      { id: 'boss', step: 5, lane: 2, type: 'boss', land: 'forest', enemies: ['fox_footpad', 'polecat_sawbones'], boost: { hp: -0.35, str: -0.4 }, next: [],
        lesson: L('Abilities, Defend, and who to strike first', 'Abilities are what a class has learned: stronger than an Attack, and some need a turn or two before they are ready again. Defend ends a turn with a little block when there is nothing better to do. The polecat heals the fox: put the polecat down first. A tree beside you takes a quarter off a shot. A real boss also has a trick, and changes at half health.') },
    ] }],
    clear: { wealth: 15, items: [] },
  },
};

function dayOf(userId) {
  const { gameplayNow, wallNow } = require('./server_clock');
  const now = userId ? gameplayNow({ userId }) : wallNow();
  const day = new Date(now).toISOString().slice(0, 10);
  const next = new Date(`${day}T00:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
  // When it turns over, on the wall's clock (a dungeon's expires_at is compared with NOW()).
  return { day, rotates_at: new Date(wallNow() + (next.getTime() - now)) };
}
// A town stands on the map if its tile is inside the world (one not yet placed, or parked off it, hears no rumours).
async function onMap(s) {
  if (!s || s.tile_q == null || s.tile_r == null) return false;
  const [W, H] = await require('./dungeon_map').worldSize();
  return s.tile_q >= 0 && s.tile_r >= 0 && s.tile_q < W && s.tile_r < H;
}
const townOf = async (userId) => (await query('SELECT id, user_id, name, tile_q, tile_r, wealth FROM settlements WHERE user_id=$1', [userId])).rows[0] || null;

// Only what this database really has goes into a hand-written layout's loot, or a reward.
async function knownItems(keys) {
  const k = [...new Set(keys)];
  return new Set(k.length ? (await query('SELECT item_key FROM item_templates WHERE item_key = ANY($1::text[])', [k])).rows.map(r => r.item_key) : []);
}
const lootKeys = (l) => ((l && l.items) || []).map(i => i.item);
async function pruned(ch) {
  const layout = JSON.parse(JSON.stringify(ch.layout)), reward = JSON.parse(JSON.stringify(ch.reward));
  const keys = [...lootKeys(reward), ...lootKeys(layout.clear), ...layout.floors.flatMap(f => f.rooms.flatMap(r => lootKeys(r.loot)))];
  const have = await knownItems(keys), keep = (l) => { if (l && l.items) l.items = l.items.filter(i => have.has(i.item)); };
  keep(reward); keep(layout.clear); layout.floors.forEach(f => f.rooms.forEach(r => keep(r.loot)));
  return { layout, reward };
}

// ── Making the rows ─────────────────────────────────────────────────────────
const rowOf = async (sid, key) => (await query(`SELECT * FROM dungeons WHERE source='quest' AND settlement_id=$1 AND quest_key=$2`, [sid, key])).rows[0] || null;
async function ensureContract(s, day, rotatesAt, slot) {
  const key = `contract:${day}:${slot.key}`;
  const had = await rowOf(s.id, key);
  if (had) return had;
  const c = contractFor(s.id, day, slot);
  const quest = { kind: 'contract', slot: slot.key, tiles: c.tiles, reward: { wealth: PAY[c.tier], items: [] }, who: c.who, says: c.says, day };
  try {
    return await require('./dungeons').createGenerated({ tier: c.tier, terrain: c.terrain, seed: c.seed, source: 'quest', expiresAt: rotatesAt, settlementId: s.id, quest, questKey: key });
  } catch (e) { if (e && e.code === '23505') return rowOf(s.id, key); throw e; }      // made by another request in the same moment
}
async function ensureChapter(s, day, rotatesAt, ch, n) {
  const key = `story:${ch.key}:${day}`;
  const had = await rowOf(s.id, key);
  if (had) return had;
  const { layout, reward } = await pruned(ch);
  const problems = DEFS.checkStory(layout);
  if (problems.length) throw err(500, `${ch.title} breaks the path rules: ${problems.slice(0, 3).join('; ')}`);
  const quest = { kind: 'story', story: STORY.key, key: ch.key, title: `${STORY.title}: ${ch.title}`, chapter: n, of: CHAPTERS.length, tiles: ch.tiles, reward, outro: ch.outro, honour: ch.last ? STORY.honour : null, day };
  try {
    return (await query(
      `INSERT INTO dungeons (source, terrain, tier, seed, layout, expires_at, settlement_id, quest, quest_key) VALUES ('quest',$1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [layout.terrain, layout.tier, Math.floor(rngOf(`dq:${s.id}:${key}`)() * 0x7ffffffd) + 1, JSON.stringify(layout), rotatesAt, s.id, JSON.stringify(quest), key])).rows[0];
  } catch (e) { if (e && e.code === '23505') return rowOf(s.id, key); throw e; }
}

// The first lesson's row for a town: the one it has not yet tried or is in; after an attempt that went badly, a new
// one (so it can be tried again at once); null once it has been cleared.
async function ensureLesson(s) {
  const rows = (await query(
    `SELECT d.*, (SELECT r.status FROM dungeon_runs r WHERE r.dungeon_id = d.id AND r.settlement_id = d.settlement_id ORDER BY r.id DESC LIMIT 1) AS run_status
       FROM dungeons d WHERE d.source='quest' AND d.settlement_id=$1 AND d.quest_key LIKE 'lesson:%' ORDER BY d.id`, [s.id])).rows;
  if (rows.some(r => r.run_status === 'cleared')) return null;
  const last = rows[rows.length - 1];
  if (last && (!last.run_status || ['travelling', 'active', 'recalled'].includes(last.run_status))) return last;
  const key = `lesson:${rows.length + 1}`;
  const { layout, reward } = await pruned(LESSON);
  const problems = DEFS.checkStory(layout);
  if (problems.length) throw err(500, `${LESSON.title} breaks the path rules: ${problems.slice(0, 3).join('; ')}`);
  const quest = { kind: 'lesson', key: LESSON.key, title: `A first lesson: ${LESSON.title}`, tiles: LESSON.tiles, reward, outro: LESSON.outro, attempt: rows.length + 1 };
  try {
    return (await query(
      `INSERT INTO dungeons (source, terrain, tier, seed, layout, expires_at, settlement_id, quest, quest_key) VALUES ('quest',$1,$2,$3,$4,NOW() + interval '20 years',$5,$6,$7) RETURNING *`,
      [layout.terrain, layout.tier, Math.floor(rngOf(`dq:${s.id}:${key}`)() * 0x7ffffffd) + 1, JSON.stringify(layout), s.id, JSON.stringify(quest), key])).rows[0];
  } catch (e) { if (e && e.code === '23505') return rowOf(s.id, key); throw e; }
}
const lessonDone = async (sid) => !!(await query(
  `SELECT 1 FROM dungeon_runs r JOIN dungeons d ON d.id = r.dungeon_id WHERE r.settlement_id=$1 AND d.source='quest' AND d.quest_key LIKE 'lesson:%' AND r.status='cleared' LIMIT 1`, [sid])).rows.length;

// ── The board ───────────────────────────────────────────────────────────────
// A dungeon's row as a card. `mine`: this town's run there, if it has one.
async function cardOf(d, mine, key) {
  const D = require('./dungeons'), F = require('./tactics_foes');
  const story = D.storyOf(d), t = DEFS.tier(d.tier), q = d.quest || {};
  const band = F.BANDS[(F.castFor(d.terrain, d.seed) || {}).band] || null;
  const status = mine ? mine.status : null;
  return {
    key, kind: q.kind, dungeon_id: d.id, title: q.title || story.name, name: story.name,
    tier: t.key, tier_name: t.name, skull: t.skull, terrain: story.terrain || d.terrain, floors: story.floors.length,
    intro: story.intro || '', boss: story.boss || '', suggested_party: t.party, band: q.kind === 'contract' && band ? band.name : null,
    who: q.who || null, says: q.says || null,
    tiles: q.tiles || 0, walk_secs: Math.round((q.tiles || 0) * Math.max(0, D.CONFIG.WALK_SECS)),
    reward: await D.named(q.reward),
    // open: can be taken · underway: this town's party is on the road to it, inside, or walking back after being called home
    // · done: cleared · spent: it went badly
    state: !status ? 'open' : ['travelling', 'active', 'recalled'].includes(status) ? 'underway' : status === 'cleared' ? 'done' : 'spent',
    ending: status && !['travelling', 'active', 'recalled'].includes(status) ? status : null,
  };
}
async function board(userId) {
  const s = await townOf(userId);
  if (!s) throw err(404, 'No settlement.');
  const D = require('./dungeons');
  const { day, rotates_at } = dayOf(userId);
  const runs = (await query(
    `SELECT r.dungeon_id, r.status, d.quest_key FROM dungeon_runs r JOIN dungeons d ON d.id = r.dungeon_id WHERE r.settlement_id=$1 AND d.source='quest'`, [s.id])).rows;
  const runOf = (d) => runs.find(r => r.dungeon_id === d.id) || null;
  const live = (await query(`SELECT dungeon_id FROM dungeon_runs WHERE settlement_id=$1 AND status IN ('travelling','active')`, [s.id])).rows[0] || null;

  const contracts = [];
  for (const slot of SLOTS) { const d = await ensureContract(s, day, rotates_at, slot); contracts.push(await cardOf(d, runOf(d), d.quest_key)); }

  // The story: a chapter is done once any attempt at it cleared it; the first that is not done is the one on the board.
  const cleared = (ch) => runs.some(r => r.status === 'cleared' && String(r.quest_key || '').startsWith(`story:${ch.key}:`));
  const at = CHAPTERS.findIndex(ch => !cleared(ch));
  const chapters = [];
  for (let i = 0; i < CHAPTERS.length; i++) {
    const ch = CHAPTERS[i], base = { n: i + 1, key: ch.key, title: ch.title, pitch: ch.pitch };
    if (at === -1 || i < at) { chapters.push({ ...base, state: 'done' }); continue; }
    if (i > at) { chapters.push({ ...base, pitch: null, state: 'locked' }); continue; }
    const d = await ensureChapter(s, day, rotates_at, ch, i + 1), card = await cardOf(d, runOf(d), d.quest_key);
    // It went badly today: the same chapter is on the board again when it turns over.
    chapters.push({ ...base, state: card.state === 'spent' ? 'tomorrow' : card.state, card });
  }

  // The first lesson: on the board until the town has cleared it.
  const ld = await ensureLesson(s), tried = ld ? Math.max(0, (Number((ld.quest || {}).attempt) || 1) - 1) : 0;
  const lesson = ld ? { key: LESSON.key, title: LESSON.title, icon: LESSON.icon, giver: LESSON.giver, pitch: LESSON.pitch, done: false, tried,
      teaches: LESSON.layout.floors[0].rooms.map(r => r.lesson.title), card: await cardOf(ld, runOf(ld), ld.quest_key) }
    : { key: LESSON.key, title: LESSON.title, icon: LESSON.icon, done: await lessonDone(s.id) };

  const heard = (await query(
    `SELECT u.dungeon_id, d.q, d.r, d.tier, d.terrain, d.layout->>'name' AS name, d.expires_at FROM dungeon_rumours u LEFT JOIN dungeons d ON d.id = u.dungeon_id WHERE u.settlement_id=$1 AND u.day=$2`, [s.id, day])).rows[0] || null;
  const M = require('./dungeon_map');
  return {
    day, rotates_at,
    in_dungeon: live ? live.dungeon_id : null,
    contracts,
    lesson,
    story: { key: STORY.key, title: STORY.title, icon: STORY.icon, giver: STORY.giver, about: STORY.about, honour: STORY.honour, done: at === -1, chapters },
    rumour: {
      cost: D.CONFIG.RUMOUR_COST, reach: M.REACH, far: M.FAR,
      on_map: await onMap(s),
      heard: heard ? (() => { const t = DEFS.tier(heard.tier); return { dungeon_id: heard.dungeon_id, name: heard.name || 'a dungeon', skull: t.skull, tier_name: t.name, q: heard.q, r: heard.r,
        distance: heard.q != null && s.tile_q != null ? M.dist({ q: s.tile_q, r: s.tile_r }, heard) : null, gone: !heard.expires_at || new Date(heard.expires_at) <= new Date() }; })() : null,
    },
    rules: { party: D.PARTY, walk_secs: D.CONFIG.WALK_SECS },
  };
}

// Send a party to one of the board's dungeons. The board is asked again, so only what is on it today can be taken.
async function accept(userId, key, citizenIds, pack = null) {
  const b = await board(userId);
  const open = [...b.contracts, ...b.story.chapters.map(c => c.card).filter(Boolean), ...(b.lesson && b.lesson.card ? [b.lesson.card] : [])];
  const card = open.find(c => c.key === String(key));
  if (!card) throw err(404, 'That is not on the board today.');
  if (card.state === 'underway') throw err(400, 'Your party is already on its way there.');
  if (card.state !== 'open') throw err(400, card.kind === 'story' ? 'It went badly today. Maren will ask again tomorrow.' : 'Your town has already been to this dungeon.');
  return require('./dungeons').start(userId, card.dungeon_id, citizenIds, pack);
}

// ── A rumour ────────────────────────────────────────────────────────────────
// Buy a round and listen: word of a dungeon beyond the usual reach. One a day.
async function rumour(userId) {
  const s = await townOf(userId);
  if (!s) throw err(404, 'No settlement.');
  if (!(await onMap(s))) throw err(400, 'Your town is not on the map yet.');
  const D = require('./dungeons'), M = require('./dungeon_map');
  const { day } = dayOf(userId), cost = Math.max(0, Math.round(D.CONFIG.RUMOUR_COST));
  if ((await query('SELECT 1 FROM dungeon_rumours WHERE settlement_id=$1 AND day=$2', [s.id, day])).rows.length) throw err(400, 'The tavern has told all it knows today. Ask again tomorrow.');
  if (Number(s.wealth) < cost) throw err(400, `A round costs ${cost} wealth, and the town has ${Math.floor(s.wealth)}.`);
  const town = { id: s.id, q: s.tile_q, r: s.tile_r };
  // A dungeon already out there that this town has not heard of this way, has not been to, and that will last a while yet…
  const liveNow = await M.live();
  const known = new Set((await query('SELECT dungeon_id FROM dungeon_sightings WHERE settlement_id=$1 AND rumour', [s.id])).rows.map(r => r.dungeon_id));
  const been = new Set((await query('SELECT dungeon_id FROM dungeon_runs WHERE settlement_id=$1', [s.id])).rows.map(r => r.dungeon_id));
  let d = liveNow
    .filter(x => { const away = M.dist(town, x); return away > M.REACH && away <= M.FAR && !known.has(x.id) && !been.has(x.id) && new Date(x.expires_at) - Date.now() > 12 * 3600e3; })
    .sort((a, b) => M.dist(town, a) - M.dist(town, b))[0] || null;
  // …or, if there is none, one is put on the map for the rumour to be about.
  if (!d) { const [W, H] = await M.worldSize(); d = await M.place(town, M.REACH + 1, Math.min(M.FAR, M.REACH + 4), M.pickTier(Math.random, false), liveNow, W, H); }
  if (!d) throw err(400, 'Nobody at the tavern has heard of anything new. Ask again tomorrow.');
  await withTransaction(async client => {
    const paid = await client.query('UPDATE settlements SET wealth = wealth - $2 WHERE id=$1 AND wealth >= $2 RETURNING id', [s.id, cost]);
    if (!paid.rowCount) throw err(400, `A round costs ${cost} wealth.`);
    await client.query('INSERT INTO dungeon_rumours (settlement_id, day, dungeon_id) VALUES ($1,$2,$3)', [s.id, day, d.id]);
    await client.query('INSERT INTO dungeon_sightings (dungeon_id, settlement_id, rumour) VALUES ($1,$2,TRUE) ON CONFLICT (dungeon_id, settlement_id) DO UPDATE SET rumour = TRUE', [d.id, s.id]);
    await client.query('INSERT INTO fog_of_war (user_id, tile_q, tile_r) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [s.user_id, d.q, d.r]);
  }).catch(e => { if (e && e.code === '23505') throw err(400, 'The tavern has told all it knows today. Ask again tomorrow.'); throw e; });
  const b = M.brief(d, town, null, null, true);
  const message = `🍺 A traveller at the tavern spoke of a dungeon ${b.distance} tiles off: ${b.name} (${b.skull} ${b.tier_name}). It is on the map now, and a party may walk there.`;
  await query(`INSERT INTO settlement_events (settlement_id, type, message) VALUES ($1,'dungeon',$2)`, [s.id, message]).catch(() => {});
  try { require('./event_bus').publish(s.id, { type: 'dungeon_found', dungeon_id: d.id, q: d.q, r: d.r, message }); } catch (e) { /* offline */ }
  return { dungeon: b, cost, message, ...(await board(userId)) };
}

// Dev Tools: today's contracts and rumour again; with `story`, The Lantern Road from its first chapter and the first
// lesson unlearned.
// (Only where the town has no party in one of them.)
async function reset(userId, { story = false } = {}) {
  const s = await townOf(userId);
  if (!s) throw err(404, 'No settlement.');
  const gone = (await query(
    `DELETE FROM dungeons d WHERE d.source='quest' AND d.settlement_id=$1 AND ($2 OR d.quest_key LIKE 'contract:%' OR NOT EXISTS (SELECT 1 FROM dungeon_runs r WHERE r.dungeon_id = d.id AND r.status = 'cleared'))
        AND NOT EXISTS (SELECT 1 FROM dungeon_runs r WHERE r.dungeon_id = d.id AND (r.status IN ('travelling','active') OR r.owed IS NOT NULL))`, [s.id, !!story])).rowCount;
  await query('DELETE FROM dungeon_rumours WHERE settlement_id=$1', [s.id]);
  return { gone, ...(await board(userId)) };
}

module.exports = { STORY, CHAPTERS, LESSON, PAY, SLOTS, TILES, contractFor, board, accept, rumour, reset, _rngOf: rngOf, _dayOf: dayOf };
