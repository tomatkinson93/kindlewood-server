// ══════════════════════════════════════════════════════════════════════════
//  dungeon_supplies — what a party carries into a dungeon from the town's
//  stores (docs/DUNGEONS.md §8.1, §17; decided by the owner 2026-11-29:
//  usable between rooms and in fights, five to begin with, two a citizen).
//
//  Supplies are items, made by a carpenter at the workshop like any other
//  (migrations/0NN_dungeons.sql). When a party sets out the player packs
//  some: they leave the stores at once. The pack is the party's, not any
//  one citizen's (dungeon_runs.pack: { bandage: 2, rope: 1 }).
//
//    Between rooms   free, from the path screen (use, below).
//    In a fight      it takes that citizen's action for the turn (they may
//                    still walk). Each citizen has an ability for each kind
//                    in the pack (abilitiesFor), drawing on one pool
//                    (the engine's "Supplies"), so the pack is shared.
//    In an event     a rope is used by itself: the first try that misses
//                    costs nothing (lib/dungeons.js answerEvent).
//
//  What is left comes home with the party on any ending but a defeat, where
//  it is lost with the loot.
//
//    SUPPLIES, SLOTS             the catalogue; how many a citizen carries
//    clean(pack, partySize)      a pack as asked for → { key: n } or an error
//    take(client, sid, pack)     out of the stores (throws if they are short)
//    inStore(sid)                what the town has to pack
//    view(pack)                  for the screen
//    abilitiesFor(pack, dark)    → { abilities, pool } for a fight
//    afterFight(pack, pool)      the pack as the fight left it
//    items(pack)                 as loot rows, to go home or be lost
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const { query } = require('../db');

const SLOTS = 2;           // supplies a citizen carries
const BANDAGE = 1 / 3;     // of the target's health
const RATIONS = 0.10;      // of each citizen's health
const TONIC = 1.2;         // a fifth stronger

// path: how it is used between rooms ('one': on a citizen, 'all': on the party, null: not there).
const SUPPLIES = {
  bandage:       { name: 'Bandage', icon: '🩹', path: 'one', says: 'Heals one citizen a third of their health, and stands a fallen one up.',
    fight: { key: 's_bandage', kind: 'heal', target: 'friend', min: 0, max: 1, shape: 'single', healPct: BANDAGE, desc: 'On yourself or someone beside you: a third of their health back. Stands a fallen citizen up.' } },
  field_rations: { name: 'Field Rations', icon: '🥖', path: 'all', says: 'Everyone on their feet gets back a tenth of their health.',
    fight: { key: 's_rations', kind: 'heal', target: 'friend', min: 0, max: 0, shape: 'around', radius: 40, healPct: RATIONS, noRaise: true, desc: 'Everyone of the party on their feet gets a tenth of their health back.' } },
  tonic:         { name: 'Tonic', icon: '🧪', path: 'one', says: 'One citizen\'s blows are a fifth stronger: for the next fight, or the rest of this one.',
    fight: { key: 's_tonic', kind: 'buff', target: 'self', min: 0, max: 0, shape: 'single', fx: { edge: TONIC }, desc: 'Your blows are a fifth stronger for the rest of this fight.' } },
  torch:         { name: 'Torch', icon: '🕯️', path: null, why: 'A torch is lit in a fight, in a dark place.', says: 'Lit in a fight, it lights a dark place for the whole party.',
    fight: { key: 's_torch', kind: 'buff', target: 'self', min: 0, max: 0, shape: 'single', fx: { light: 1 }, dark: true, desc: 'Lights the lair: the whole party can see to aim for the rest of this fight.' } },
  rope:          { name: 'Rope', icon: '🪢', path: null, why: 'A rope is used by itself, when a try in an event misses.', says: 'In an event, the first try that misses costs nothing: the rope is used up in its place.', fight: null },
};
const KEYS = Object.keys(SUPPLIES);
const err = (status, msg) => Object.assign(new Error(msg), { status });

// A pack as the player asked for it: only supplies, whole numbers, no more than the party can carry.
function clean(pack, partySize) {
  const out = {};
  const src = pack && typeof pack === 'object' && !Array.isArray(pack) ? pack : {};
  for (const k of Object.keys(src)) {
    if (!SUPPLIES[k]) throw err(400, 'That is not something a party can pack.');
    const n = Number(src[k]);
    if (!Number.isInteger(n) || n < 0 || n > 99) throw err(400, 'Pack a whole number of each.');
    if (n > 0) out[k] = n;
  }
  const total = Object.values(out).reduce((a, b) => a + b, 0), room = SLOTS * Math.max(0, partySize);
  if (total > room) throw err(400, `A party of ${partySize} carries ${room} supplies at most (${SLOTS} each).`);
  return out;
}
const count = pack => KEYS.reduce((n, k) => n + (Number((pack || {})[k]) || 0), 0);
// Out of the town's stores, inside the transaction that sends the party.
async function take(client, sid, pack) {
  const INV = require('./inventory');
  for (const k of Object.keys(pack)) {
    try { await INV.takeItemsByKey(client, sid, k, pack[k]); }
    catch (e) { throw err(400, `Your stores are short of ${SUPPLIES[k].name.toLowerCase()}: ${e.message}`); }
  }
}
// What the town has that a party could pack.
async function inStore(sid) {
  const rows = (await query(`SELECT item_key, SUM(quantity)::int AS n FROM inventory_items WHERE settlement_id=$1 AND item_key = ANY($2::text[]) AND equipped_to IS NULL AND tradeable GROUP BY 1`, [sid, KEYS])).rows;
  return KEYS.map(k => ({ key: k, name: SUPPLIES[k].name, icon: SUPPLIES[k].icon, says: SUPPLIES[k].says, have: (rows.find(r => r.item_key === k) || {}).n || 0 }));
}
function view(pack) {
  return KEYS.filter(k => (pack || {})[k] > 0).map(k => ({ key: k, name: SUPPLIES[k].name, icon: SUPPLIES[k].icon, says: SUPPLIES[k].says, qty: pack[k], use: SUPPLIES[k].path, why: SUPPLIES[k].path ? null : SUPPLIES[k].why }));
}
// For a fight: an ability for each kind in the pack that can be used in one (a torch only where it is dark), and
// the pool they draw on. Every citizen on their feet is given the abilities; the pool is the party's.
function abilitiesFor(pack, dark) {
  const abilities = [], pool = {};
  for (const k of KEYS) {
    const s = SUPPLIES[k], n = Number((pack || {})[k]) || 0;
    if (!s.fight || n <= 0 || (s.fight.dark && !dark)) continue;
    const { dark: _d, ...f } = s.fight;
    abilities.push({ name: s.name, icon: s.icon, dmg: 0, block: 0, heal: 0, radius: 0, fx: {}, cooldown: 0, quick: false, uses: null, falloff: null, ...f, fx: { ...(f.fx || {}) }, pool: k, item: true, school: 'supplies' });
    pool[k] = n;
  }
  return { abilities, pool };
}
// The pack as a fight left it: what was in the pool is what is left of those kinds.
function afterFight(pack, pool) {
  const out = { ...(pack || {}) };
  for (const k of Object.keys(pool || {})) { if (SUPPLIES[k]) { const n = Math.max(0, Number(pool[k]) || 0); if (n > 0) out[k] = n; else delete out[k]; } }
  return out;
}
const items = pack => KEYS.filter(k => (pack || {})[k] > 0).map(k => ({ item: k, qty: pack[k] }));

module.exports = { SUPPLIES, KEYS, SLOTS, BANDAGE, RATIONS, TONIC, clean, count, take, inStore, view, abilitiesFor, afterFight, items };
