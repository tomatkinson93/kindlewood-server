// ══════════════════════════════════════════════════════════════════════════
//  dungeon_loot — the loot table: what a chest in a dungeon holds
//  (docs/DUNGEONS.md §20; asked for by the owner 2026-11-30: a steady
//  progression, easy dungeons give uncommon things and some rare ones, harder
//  dungeons rarer ones, and the purple and orange things are hard to get).
//
//  A chest holds one piece of gear. How rare it is depends on two things:
//  the dungeon's skull, and the kind of chest.
//
//    Wooden   one treasure room in three
//    Iron     every elite
//    Gilded   the boss, so every clear
//
//  ODDS[kind][skull] is the chance of each rarity, in hundredths:
//  [common, uncommon, rare, epic, legendary]. A rarity's piece is picked
//  evenly from POOL, from the items this database has.
//
//  The roll is the room's own (the dungeon's seed, the town and the room), so
//  it is the same whenever it is asked for: nothing is gained by opening a
//  chest again. The chest is settled the moment it is found and its piece
//  goes into what the run carries; the screen's opening of it is a show
//  (the reel is for that: shadows that spin and stop on what was won).
//
//  Named pieces (§25; the owner, 2026-12-01: "a chance in the boss chest"):
//  each boss has two pieces of its own that nothing else gives and no
//  workshop makes: a worn piece (epic) and its own weapon (legendary). A
//  boss's gilded chest is first asked whether it holds one (NAMED_ODDS, by
//  skull); if it does, that is the chest's piece, in place of the table's.
//  It gives a piece the town has never won before one it has.
//
//    RARITIES, CHESTS, ODDS, POOL, NAMED, NAMED_ODDS
//    named(boss, tier, parts, have, won, luck)   → { item, rarity, boss } or null
//    oddsFor(kind, tier, luck)       the five chances, luck applied
//    roll(kind, tier, parts, have, luck)   → { rarity, item } or null
//    reel(parts, have, won)          → [{ item, rarity }] ending on what was won
//    table()                         the whole table, for a screen or a doc
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
const CHESTS = {
  wooden: { name: 'Wooden chest', icon: '📦', says: 'Found in a treasure room.' },
  iron:   { name: 'Iron-bound chest', icon: '🧰', says: 'An elite was guarding it.' },
  gilded: { name: 'Gilded chest', icon: '👑', says: 'The boss\'s own.' },
};
const WOODEN_IN = 34;      // a treasure room in three holds a wooden chest (the same rooms for every town)

//                  common uncommon rare epic legendary
const ODDS = {
  wooden: {
    green:  [60, 37,  3,  0, 0],
    yellow: [42, 48, 10,  0, 0],
    orange: [25, 52, 21,  2, 0],
    red:    [12, 48, 34,  6, 0],
    purple: [ 4, 38, 44, 13, 1],
  },
  iron: {
    green:  [40, 50, 10,  0, 0],
    yellow: [25, 53, 21,  1, 0],
    orange: [10, 48, 37,  5, 0],
    red:    [ 4, 34, 49, 12, 1],
    purple: [ 0, 22, 52, 23, 3],
  },
  gilded: {
    green:  [20, 62, 18,  0, 0],
    yellow: [ 8, 55, 34,  3, 0],
    orange: [ 0, 38, 50, 11, 1],
    red:    [ 0, 18, 56, 23, 3],
    purple: [ 0,  5, 50, 37, 8],
  },
};

// What each rarity can be. Gear a citizen wears or works with; a piece is left out where a database does not have it.
const POOL = {
  common:    ['iron_dagger', 'wooden_buckler', 'iron_sword', 'shortbow', 'oak_staff', 'ember_lantern', 'silver_ring', 'farmers_hoe', 'carpenters_plane', 'miners_pick', 'woodsmans_axe', 'smiths_hammer'],
  uncommon:  ['chainmail', 'iron_shield', 'war_hammer', 'scale_mail', 'longbow', 'rowan_staff', 'brass_lantern', 'harvest_brooch', 'scouts_charm', 'anglers_charm', 'miners_amulet', 'fishers_rod', 'obsidian_axe', 'pack_frame'],
  rare:      ['steel_sword', 'halberd', 'falchion', 'composite_bow', 'plate_armour', 'tower_shield', 'obsidian_blade', 'gem_pendant', 'moonsilver_charm', 'gemset_ring', 'healers_satchel', 'signet_ring', 'gold_chalice'],
  epic:      ['mithril_blade', 'mithril_mail', 'moonsilver_circlet', 'gilded_crown'],
  legendary: ['heartwood_bow', 'heartwood_staff', 'everburning_lantern', 'heart_of_the_mountain'],
};
// A boss's own pieces: [the worn piece (epic), its weapon (legendary)]. The items are made by the dungeons' migration.
const NAMED = {
  redtooth:        ['brigand_kings_coat', 'redtooths_cutlass'],
  greyfeather:     ['cloak_of_stars', 'greyfeathers_moon_staff'],
  storm_matriarch: ['matriarchs_circlet', 'stormfeather_bow'],
  grum:            ['cartwheel_shield', 'grums_tree'],
  old_snapjaw:     ['tollkeepers_shell', 'snapjaws_anchor'],
  bog_mother:      ['crown_of_toadstools', 'bog_mothers_lantern'],
  hollow_king:     ['rusted_crown', 'hollow_kings_blade'],
};
const NAMED_RARITY = ['epic', 'legendary'];
// The chance, in hundredths, that a boss's gilded chest holds one of its named pieces, by skull.
const NAMED_ODDS = { green: 3, yellow: 5, orange: 9, red: 14, purple: 20 };
const NAMED_WEAPON = 30;      // of those, how many in a hundred are the weapon (the legendary one)
const NAMED_KEYS = Object.values(NAMED).flat();
const ALL_KEYS = [...new Set(Object.values(POOL).flat().concat(NAMED_KEYS))];

// A stream of numbers from the parts given, the same every time.
function stream(parts) {
  let h = 2166136261 >>> 0;
  for (const ch of parts.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const kindOf = k => (ODDS[k] ? k : 'wooden');
const tierOf = t => (ODDS.wooden[t] ? t : 'green');
// The five chances for a chest. `luck` multiplies the two rarest (1: as written); what they gain or lose is
// taken from or given to the commonest rarity that has any, so the five still sum to 100.
function oddsFor(kind, tier, luck = 1) {
  const o = ODDS[kindOf(kind)][tierOf(tier)].slice();
  const l = Math.max(0, Number.isFinite(Number(luck)) ? Number(luck) : 1);
  if (l === 1) return o;
  const want = [o[3] * l, o[4] * l], room = o[0] + o[1] + o[2] + o[3] + o[4];
  const top = Math.min(want[0] + want[1], room - 1), scale = want[0] + want[1] > 0 ? top / (want[0] + want[1]) : 0;
  let delta = (want[0] * scale + want[1] * scale) - (o[3] + o[4]);
  o[3] = want[0] * scale; o[4] = want[1] * scale;
  for (let i = 0; i < 3 && delta !== 0; i++) { const take = delta > 0 ? Math.min(o[i], delta) : delta; o[i] -= take; delta -= take; }
  return o;
}
// The pieces of a rarity this database has (`have`: a Set of item keys, or null for "all").
const piecesOf = (rarity, have) => (POOL[rarity] || []).filter(k => !have || have.has(k));
// One chest. → { rarity, item }, or null where the database has none of the pool at all.
function roll(kind, tier, parts, have = null, luck = 1) {
  const rng = stream(['loot', ...parts.map(String)]);
  const o = oddsFor(kind, tier, luck);
  let pick = rng() * o.reduce((a, b) => a + b, 0), at = 0;
  for (let i = 0; i < o.length; i++) { pick -= o[i]; if (pick < 0) { at = i; break; } at = i; }
  // A rarity with nothing in it gives the next one down that has (then up), so a chest is never empty.
  const order = [...RARITIES.slice(0, at + 1).reverse(), ...RARITIES.slice(at + 1)];
  for (const r of order) { const list = piecesOf(r, have); if (list.length) return { rarity: r, item: list[Math.floor(rng() * list.length) % list.length], rolled: RARITIES[at] }; }
  return null;
}
// A boss's gilded chest: does it hold one of the boss's own named pieces? `won`: a Set of the named pieces this
// town has won before (a piece it has never won comes first). `luck` multiplies the chance, as it does the rare end
// of the table. → { item, rarity, boss } or null (not this time, or the database has neither piece).
function named(boss, tier, parts, have = null, won = null, luck = 1) {
  const pair = NAMED[boss];
  if (!pair) return null;
  const rng = stream(['named', ...parts.map(String)]);
  const l = Math.max(0, Number.isFinite(Number(luck)) ? Number(luck) : 1);
  const hit = rng() * 100 < Math.min(100, (NAMED_ODDS[tierOf(tier)] || 0) * l), weapon = rng() * 100 < NAMED_WEAPON;
  if (!hit) return null;
  const order = weapon ? [1, 0] : [0, 1];
  const here = order.filter(i => !have || have.has(pair[i]));
  if (!here.length) return null;
  const fresh = here.filter(i => !(won && won.has(pair[i])));
  const i = (fresh.length ? fresh : here)[0];
  return { item: pair[i], rarity: NAMED_RARITY[i], boss };
}
const bossOfPiece = key => Object.keys(NAMED).find(b => NAMED[b].includes(key)) || null;
// What spins past before the chest settles: `n` pieces of every rarity (the rarer ones seldom), ending on what was won.
function reel(parts, have, won, n = 24) {
  const rng = stream(['reel', ...parts.map(String)]), out = [];
  const show = [34, 32, 22, 9, 3];       // how often each rarity flickers past: the rare ones are glimpsed, to tease
  for (let i = 0; i < n - 1; i++) {
    let pick = rng() * 100, at = 0;
    for (let j = 0; j < show.length; j++) { pick -= show[j]; if (pick < 0) { at = j; break; } at = j; }
    let list = piecesOf(RARITIES[at], have);
    for (let j = at; !list.length && j >= 0; j--) list = piecesOf(RARITIES[j], have);
    if (!list.length) continue;
    const item = list[Math.floor(rng() * list.length) % list.length];
    if (out.length && out[out.length - 1].item === item) continue;       // never the same piece twice running
    out.push({ item, rarity: RARITIES.find(r => POOL[r].includes(item)) });
  }
  out.push({ item: won.item, rarity: won.rarity });
  return out;
}
// The named pieces, for the screen's table: each boss's two, and the chance by skull.
function namedTable(luck = 1) {
  const l = Math.max(0, Number.isFinite(Number(luck)) ? Number(luck) : 1);
  return { odds: Object.keys(NAMED_ODDS).map(tier => ({ tier, chance: Math.round(Math.min(100, NAMED_ODDS[tier] * l) * 10) / 10 })), weapon: NAMED_WEAPON,
    bosses: Object.keys(NAMED).map(boss => ({ boss, pieces: NAMED[boss].map((item, i) => ({ item, rarity: NAMED_RARITY[i] })) })) };
}
// The whole table, for the screen's "what can be in it" and the doc.
function table(luck = 1) {
  return Object.keys(CHESTS).map(kind => ({ kind, ...CHESTS[kind], tiers: Object.keys(ODDS[kind]).map(tier => ({ tier, odds: oddsFor(kind, tier, luck).map(x => Math.round(x * 10) / 10) })) }));
}

module.exports = { RARITIES, CHESTS, ODDS, POOL, NAMED, NAMED_ODDS, NAMED_WEAPON, NAMED_RARITY, NAMED_KEYS, ALL_KEYS, WOODEN_IN, oddsFor, roll, named, bossOfPiece, namedTable, reel, table, _stream: stream };
