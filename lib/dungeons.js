// ══════════════════════════════════════════════════════════════════════════
//  dungeons — one party's run through a dungeon (docs/DUNGEONS.md §3).
//
//  Built so far (build order §9.6 steps 1 to 3): a party of exactly four
//  walks a branching path of rooms on each floor. A fight is a battle on the
//  board (a tactics_battles row that names its run, played through
//  /api/tactics); wounds and who is down carry from room to room; loot is
//  held by the run until it ends; injuries are rolled once, at the end.
//
//  How a run ends (§3.2):
//    cleared     boss beaten      all loot kept, plus the clear reward
//    left        turned back      all loot kept
//    fled        left a fight     half the loot kept (FLEE_KEEP)
//    defeat      a battle lost    all loot lost; every citizen rolls
//    timed_out   left idle        as turned back; idle in a fight costs what
//                                 fleeing costs, so waiting gains nothing
//  Injuries: on a defeat all four roll the full table. Otherwise only citizens
//  who went down roll: still down at the end, the full table; stood back up
//  before the end, the table without its fatal band.
//
//  A dungeon's rooms come from a hand-written story (lib/dungeon_defs.js) or
//  from the generator (lib/dungeon_gen.js), whose result is stored on the
//  dungeon row.
//
//  Every fight is a battle on the board (lib/tactics_battles.js keeps it,
//  lib/tactics_setup.js makes its two sides). The party fights with what
//  their classes have taught them; there are no decks. Fights with cards
//  were retired on 2026-11-23 (docs/TACTICS.md §8): a run is always
//  `combat = 'board'`, and one left over from before is closed at boot.
//
//  Event rooms, blessings, curses and keepsakes (step 6) were built on
//  2026-11-29 (lib/dungeon_events.js; DUNGEONS.md §16): what a run carries is
//  dungeon_runs.carried, and an event's fight is dungeon_runs.event.
//
//  Quest dungeons (step 7) were built on 2026-11-30 (lib/dungeon_quests.js;
//  DUNGEONS.md §19): a dungeon taken from the tavern's board is a row with
//  source 'quest', for one town (dungeons.settlement_id), a set walk
//  (quest.tiles) and a reward paid on a clear (quest.reward).
//
//  The run routes are admin-only until the switch `dungeons.on` is turned on.
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const { query, withTransaction } = require('../db');
const DEFS = require('./dungeon_defs');
const EV = require('./dungeon_events');
const SUP = require('./dungeon_supplies');
const BONDS = require('./dungeon_bonds');
const LOOT = require('./dungeon_loot');
const ROAD = require('./dungeon_road');
const TU = require('./tuning');

const PARTY = 4;            // the most a party can be; the least is one
const SKILL_CAP = 10;        // as routes/combat.js COMBAT_SKILL_CAP
const err = (status, msg) => Object.assign(new Error(msg), { status });
const num = (k) => TU.value(k) ?? TU.LIFE_KEYS[k].default;
const CONFIG = {
  get BOARD_REST() { return num('DUNGEON_BOARD_REST'); }, // share of full health a rest gives back
  get FLEE_KEEP() { return num('DUNGEON_FLEE_KEEP'); },   // share of the run loot kept when fleeing a fight
  get IDLE_HOURS() { return num('DUNGEON_IDLE_HOURS'); }, // a run left alone this long ends by itself
  get WALK_SECS() { return num('DUNGEON_WALK_SECS'); },   // seconds a tile on the way to a map dungeon, and home
  get OMEN_BLESSING() { return num('DUNGEON_OMEN_BLESSING'); },   // the share of the door's cards that are blessings
  get RUMOUR_COST() { return num('DUNGEON_RUMOUR_COST'); },
  get LOOT_LUCK() { return num('DUNGEON_LOOT_LUCK'); },
  get ROAD_MEET() { return num('DUNGEON_ROAD_MEET'); },           // how likely a walk home is to hold a meeting (lib/dungeon_road.js)           // multiplies a chest's chance of the two rarest kinds (lib/dungeon_loot.js)       // wealth for a rumour at the tavern (lib/dungeon_quests.js)
};

// ── Small helpers ───────────────────────────────────────────────────────────
const arr = (v) => Array.isArray(v) ? v : (typeof v === 'string' ? (() => { try { const j = JSON.parse(v); return Array.isArray(j) ? j : []; } catch (e) { return []; } })() : []);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
const lootOf = (v) => { const l = obj(v); return { wealth: Math.max(0, Math.round(Number(l.wealth) || 0)), items: arr(l.items).filter(i => i && i.item && i.qty > 0).map(i => ({ item: String(i.item), qty: Math.round(i.qty) })) }; };
function addLoot(a, b) {
  const out = lootOf(a), add = lootOf(b);
  out.wealth += add.wealth;
  for (const i of add.items) {
    const have = out.items.find(x => x.item === i.item);
    if (have) have.qty += i.qty; else out.items.push({ ...i });
  }
  return out;
}
// Fleeing: the party keeps `keep` of the wealth and of each kind of item,
// rounded down. → [kept, lost]
function splitLoot(loot, keep) {
  const l = lootOf(loot), kept = { wealth: Math.floor(l.wealth * keep), items: [] }, lost = { wealth: 0, items: [] };
  lost.wealth = l.wealth - kept.wealth;
  for (const i of l.items) {
    const k = Math.floor(i.qty * keep);
    if (k > 0) kept.items.push({ item: i.item, qty: k });
    if (i.qty - k > 0) lost.items.push({ item: i.item, qty: i.qty - k });
  }
  return [kept, lost];
}
function normal(run) {
  run.party_ids = arr(run.party_ids).map(Number);
  run.path_taken = arr(run.path_taken);
  run.party_state = obj(run.party_state);
  run.loot = lootOf(run.loot);
  run.board_battle_id = run.board_battle_id == null ? null : Number(run.board_battle_id);
  run.carried = arr(run.carried);                                   // blessings, curses and keepsakes (lib/dungeon_events.js)
  run.pack = obj(run.pack);                                         // supplies the party carries (lib/dungeon_supplies.js)
  // The cards drawn at the door of each floor (lib/dungeon_bonds.js): { floors: { "0": { picked, cards }, … } }.
  // (A run from before 2026-12-01 has the first floor's alone, as { picked, cards }.)
  run.omen = run.omen && typeof run.omen === 'object' ? (run.omen.floors ? run.omen : { floors: { 0: { picked: run.omen.picked, cards: run.omen.cards || [] } } }) : null;
  run.event = run.event && typeof run.event === 'object' ? run.event : null;      // an event's fight, while it is being fought
  run.chests = arr(run.chests);                                     // the chests found, each with what it held (lib/dungeon_loot.js)
  return run;
}
// A chest found in a room (lib/dungeon_loot.js): what it holds is settled now, by the dungeon, the town and the
// room, and goes into what the run carries; the screen opens it afterwards. → the chest, or null.
async function chestFor(q, run, d, story, kind, room) {
  const tpls = (await q('SELECT item_key, name, icon, description, equip_slot, stat_bonuses FROM item_templates WHERE item_key = ANY($1::text[])', [LOOT.ALL_KEYS])).rows;
  const have = new Set(tpls.map(t => t.item_key));
  const parts = [d.seed, run.settlement_id, run.floor, room.id, kind];
  // A boss's gilded chest is first asked whether it holds one of the boss's own named pieces (§25). That roll is this
  // run's (a town that comes back for the piece is asked afresh each time); a piece the town has never won comes first.
  let won = null;
  const boss = kind === 'gilded' ? (room.enemies || []).map(k => require('./tactics_foes').foe(k)).find(f => f && f.rank === 'boss') : null;
  if (boss && LOOT.NAMED[boss.key]) {
    const before = new Set((await q(`SELECT DISTINCT c->>'item' AS item FROM dungeon_runs r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.chests) = 'array' THEN r.chests ELSE '[]'::jsonb END) c
                                      WHERE r.settlement_id = $1 AND c->>'item' = ANY($2::text[])`, [run.settlement_id, LOOT.NAMED[boss.key]])).rows.map(x => x.item));
    const n = LOOT.named(boss.key, story.tier, [d.seed, run.settlement_id, run.id, run.floor, room.id], have, before, CONFIG.LOOT_LUCK);
    if (n) won = { item: n.item, rarity: n.rarity, named: { boss: boss.key, name: boss.name, first: !before.has(n.item) } };
  }
  if (!won) won = LOOT.roll(kind, story.tier, parts, have, CONFIG.LOOT_LUCK);
  if (!won) return null;
  const info = k => { const t = tpls.find(x => x.item_key === k) || {}; return { name: t.name || k.replace(/_/g, ' '), icon: t.icon || '📦' }; };
  // What the piece is and does, for the bubble the screen shows over it: where it is worn, what it adds, its own words.
  const t = tpls.find(x => x.item_key === won.item) || {};
  const about = { slot: t.equip_slot || null, stats: obj(t.stat_bonuses), says: t.description || '' };
  return { id: `${run.floor}:${room.id}`, kind, floor: run.floor, room: room.id, tier: story.tier, item: won.item, ...info(won.item), rarity: won.rarity, about, ...(won.named ? { named: won.named } : {}),
    reel: LOOT.reel(parts, have, won).map(x => ({ icon: info(x.item).icon, rarity: x.rarity })), seen: false };
}
const chestView = c => ({ ...c, chest: LOOT.CHESTS[c.kind] ? { name: LOOT.CHESTS[c.kind].name, icon: LOOT.CHESTS[c.kind].icon } : null });
// A dungeon's floors and rooms: what the generator made for it (stored on
// the row), or the hand-written story it names.
function storyOf(d) {
  const story = d && d.layout && Array.isArray(d.layout.floors) ? d.layout : (d && d.story_key ? DEFS.STORIES[d.story_key] : null);
  if (!story) throw err(500, 'This dungeon has no rooms.');
  return story;
}
const standing = (run) => run.party_ids.filter(id => { const st = run.party_state[id]; return st && !st.down && st.hp > 0; });
const onFeet = standing;      // (boardResolved has a list of its own called standing)

async function allowed(user) {
  if (require('../middleware/admin').isAdminUser(user)) return true;
  return TU.switchOn('dungeons.on');
}

// ── Reading a run ───────────────────────────────────────────────────────────
// The town's unfinished run with its dungeon and story; throws 404 if none.
async function liveRun(client, userId, lock = false) {
  const s = (await client.query('SELECT * FROM settlements WHERE user_id=$1', [userId])).rows[0];
  if (!s) throw err(404, 'No settlement.');
  const run = (await client.query(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 AND status = 'active'${lock ? ' FOR UPDATE' : ''}`, [s.id])).rows[0];
  if (!run) throw err(404, 'No party of yours is in a dungeon.');
  const d = (await client.query('SELECT * FROM dungeons WHERE id=$1', [run.dungeon_id])).rows[0];
  return { s, run: normal(run), d, story: storyOf(d) };
}

// What the path screen shows. The server decides everything in it: the
// client never works out what is in a room or where the party may go.
async function view(run, d, q = (t, p) => query(t, p)) {
  normal(run);
  const story = storyOf(d), t = DEFS.tier(story.tier);
  const live = run.status === 'active';
  const floor = story.floors[run.floor] || story.floors[story.floors.length - 1];
  const cur = run.room ? DEFS.room(story, run.floor, run.room) : null;
  // The omen: at the door of a dungeon the party draws one of three cards before it goes in (lib/dungeon_bonds.js).
  // (Every floor has a door, and a draw of its own: what it holds is added to what the party carries.)
  const omenDue = live && omenIsDue(run, d, story);
  const moves = live && !run.room_open && !omenDue ? (cur ? (cur.next || []) : DEFS.firstRooms(story, run.floor).map(r => r.id)) : [];
  // Who in the party is bound to whom, and what it is worth (read from the town as it is now).
  const bondPairs = await BONDS.pairs(q, run.settlement_id, run.party_ids).catch(() => []);
  const here = run.path_taken.filter(p => p.floor === run.floor);
  const taken = new Set(here.map(p => p.room));

  const names = (await q('SELECT id, name FROM citizens WHERE id = ANY($1)', [run.party_ids])).rows;
  const enemyKeys = [...new Set(floor.rooms.flatMap(r => r.enemies || []))];
  const enemies = enemyKeys.length ? (await q('SELECT id, name, icon FROM enemy_definitions WHERE id = ANY($1::text[])', [enemyKeys]).catch(() => ({ rows: [] }))).rows : [];
  // On the board a room's creatures are the board's foes (lib/tactics_foes.js), whatever the dungeon was written with.
  const FOES = require('./tactics_foes');
  const enemyName = (k) => {
    const f = FOES.foe(k);
    if (f) return { key: f.key, name: f.name, icon: f.icon };
    const e = enemies.find(x => x.id === k); return { key: k, name: e ? e.name : k.replace(/_/g, ' '), icon: (e && e.icon) || '👹' };
  };
  const itemKeys = [...new Set(run.loot.items.map(i => i.item))];
  const tpls = itemKeys.length ? (await q('SELECT item_key, name, icon FROM item_templates WHERE item_key = ANY($1::text[])', [itemKeys])).rows : [];

  // The party as an event sees it: who is on their feet, what they do for a living, how strong, quick and clever they are.
  const membersOf = async () => {
    const rows = (await q('SELECT id, name, role, stats FROM citizens WHERE id = ANY($1)', [run.party_ids])).rows;
    return run.party_ids.map(id => { const c = rows.find(x => x.id === id) || {}, st = run.party_state[id] || {}; return { id, name: c.name || 'Citizen', role: c.role || null, stats: obj(c.stats), hp: st.hp || 0, max: st.max || 0, down: !!st.down }; });
  };
  let pending = null;
  const entry = cur ? here.slice().reverse().find(p => p.room === cur.id) : null;
  if (live && run.room_open && cur) {
    const pct = Math.round(restShare(run) * 100);
    const rest = { key: 'rest', label: 'Rest by the fire', text: `Everyone gets back ${pct}% of their full health. Anyone who is down stands up.` };
    // Or rest a little while two of them talk (lib/dungeon_bonds.js): the screen is given the topics and what is known of each.
    const upNow = standing(run).length + run.party_ids.filter(id => (run.party_state[id] || {}).down).length;
    const talkOpt = upNow >= 2 ? [{ key: 'talk', label: 'Let two of them talk', text: `Everyone rests a while (${Math.round(pct * BONDS.TALK.REST)}%) while two of the party talk by the fire. If they get along their bond grows by ${BONDS.TALK.GOOD}, and the two rest in full.` }] : [];
    const talkFor = async () => (upNow >= 2 ? BONDS.talkView(q, run.settlement_id, (await membersOf()).map(m => ({ ...m, down: false }))).catch(() => null) : null);
    if (DEFS.FIGHTS.includes(cur.type) || run.board_battle_id) pending = { kind: 'battle', board: true, battle_id: run.board_battle_id, room: cur.type, foes: run.event && run.event.fight ? run.event.fight.enemies.map(enemyName) : null };
    else if (cur.type === 'event') {
      const ev = EV.EVENTS[cur.event];
      pending = { kind: 'event', key: cur.event, title: ev.title, icon: ev.icon, text: ev.text, rope: (run.pack.rope || 0) > 0, options: EV.options(ev, { members: await membersOf(), carried: run.carried, wealth: run.loot.wealth }) };
    }
    else if (cur.type === 'rest') pending = { kind: 'rest', options: [rest].concat(talkOpt), talk: await talkFor() };
    else if (cur.type === 'landing') {
      const rested = !!(here.find(p => p.room === cur.id) || {}).rested;
      pending = { kind: 'landing', talk: rested ? null : await talkFor(), options: (rested ? [] : [rest].concat(talkOpt)).concat([{ key: 'deeper', label: 'Go deeper', text: `Down to floor ${run.floor + 2} of ${story.floors.length}. Or turn back now and keep everything found so far.` }]) };
    }
  }
  if (omenDue) pending = { kind: 'omen', cards: BONDS.OMEN.CARDS, floor: run.floor, text: run.floor === 0
    ? 'Before the party goes in, it draws an omen: one of three cards, face down. A blessing or a curse, for as long as they are inside.'
    : 'A new floor, and a new omen: one of three cards, face down. Whatever it is, it is added to what the party already carries.' };
  const nameOf = Object.fromEntries(names.map(n => [n.id, n.name])), bondsBy = BONDS.forParty(bondPairs, nameOf);
  return {
    id: run.id,
    status: run.status,
    combat: 'board',      // every fight is a tactics battle (kept for screens that ask)
    dungeon: {
      id: d.id, name: story.name, source: d.source, tier: t.key, tier_name: t.name, skull: t.skull, terrain: story.terrain || d.terrain || null,
      floors: story.floors.length, intro: story.intro || '', boss: story.boss || '', test: !!story.test || d.source === 'test',
      generated: !!story.generated, seed: d.seed,
      suggested_party: t.party,
      // A safe place (the teaching dungeon): nobody who falls there is hurt.
      safe: !!story.safe,
      // From the tavern's board (lib/dungeon_quests.js): what it is, and what a clear pays on top of what is found.
      quest: d.source === 'quest' && d.quest ? { kind: d.quest.kind, title: d.quest.title || story.name, chapter: d.quest.chapter || null, of: d.quest.of || null, tiles: d.quest.tiles || 0,
        reward: await named(d.quest.reward, q) } : null,
    },
    floor: run.floor,
    room: run.room,
    room_open: !!run.room_open,
    rooms: floor.rooms.map(r => ({
      id: r.id, step: r.step, lane: r.lane, type: r.type, icon: DEFS.ICONS[r.type] || '❓', label: DEFS.LABELS[r.type] || r.type,
      next: r.next || [], visited: taken.has(r.id), current: r.id === run.room, can_enter: moves.includes(r.id),
      enemies: (r.enemies || []).map(enemyName),
      // A room of the teaching dungeon says what it teaches (lib/dungeon_quests.js LESSON).
      ...(r.lesson ? { lesson: { title: r.lesson.title, text: r.lesson.text } } : {}),
    })),
    moves,
    party: run.party_ids.map(id => {
      const st = run.party_state[id] || {}, n = names.find(x => x.id === id);
      return { id, name: n ? n.name : 'Citizen', hp: st.hp || 0, max: st.max || 0, down: !!st.down, was_down: !!st.was_down,
        // Who of the party they are bound to, and the health it adds (lib/dungeon_bonds.js).
        bonds: bondsBy[id] || [], bond_health: Math.round(BONDS.healthOf(bondPairs, id) * 100) };
    }),
    // What the run carries besides loot: blessings, curses and keepsakes, each with what it does.
    carried: EV.carriedView(run.carried).map(c => (c.who ? { ...c, who_name: (names.find(n => n.id === c.who) || {}).name || null } : c)),
    // The party's supplies (lib/dungeon_supplies.js): used from here between rooms, or in a fight.
    pack: SUP.view(run.pack), pack_room: SUP.SLOTS * run.party_ids.length,
    can_use: live && !run.board_battle_id,
    // What came of the event in the room the party stands in (kept on the path, so a reload still says).
    happened: entry && entry.event ? entry.event : null,
    // The talk by the fire in this room, if there was one; and the card drawn at the door, with the two that were not.
    talked: entry && entry.talk ? entry.talk : null,
    // The cards of this floor's door, once one is drawn; and how many omens the run has drawn in all.
    omen: omenOf(run, run.floor) ? { picked: omenOf(run, run.floor).picked, floor: run.floor, cards: (omenOf(run, run.floor).cards || []).map(BONDS.cardView) } : null,
    omens: run.omen ? Object.keys(run.omen.floors).length : 0,
    // The chests found so far, each with what it held; one not yet opened on screen is `seen: false` (lib/dungeon_loot.js).
    chests: run.chests.map(chestView),
    bond_rule: { beside: Math.round((1 - require('./tactics_engine').RULES.BESIDE) * 100) },
    loot: { wealth: run.loot.wealth, items: run.loot.items.map(i => { const tp = tpls.find(x => x.item_key === i.item); return { item: i.item, name: tp ? tp.name : i.item.replace(/_/g, ' '), icon: (tp && tp.icon) || '📦', qty: i.qty }; }) },
    pending,
    can_leave: live && !run.board_battle_id,
    can_flee: live && !!run.board_battle_id,
    flee_keeps: CONFIG.FLEE_KEEP,
    idle_hours: CONFIG.IDLE_HOURS,
    last_action_at: run.last_action_at,
    started_at: run.started_at,
    ended_at: run.ended_at,
    // The walk (map dungeons): on the road until arrives_at; after the run, walking home with the loot until home_at.
    arrives_at: run.status === 'travelling' ? run.arrives_at : null,
    can_recall: run.status === 'travelling',
    home_at: run.home_at || null,
    walking_home: !!run.owed && !!run.home_at && new Date(run.home_at) > new Date() && !meetOpen(run),
    // Something met on the road home (lib/dungeon_road.js): while it waits for an answer the party stands still.
    meeting: meetOpen(run) && run.owed ? await meetingView(run, q) : null,
    met: meetOf(run) && meetOf(run).state === 'done' ? meetOf(run).happened : null,
    on_road: !!run.owed && (meetOpen(run) || (!!run.home_at && new Date(run.home_at) > new Date())),
    walk_secs: Number(run.walk_secs) || 0,
    result: run.result || null,
  };
}

// For the screen's first load and for resuming: the unfinished run, or the
// most recent finished one (so its ending can still be read).
async function current(userId) {
  const s = (await query('SELECT id FROM settlements WHERE user_id=$1', [userId])).rows[0];
  if (!s) return { run: null, last: null };
  await arrivals(s.id).catch(e => console.error('[dungeons] arrivals:', e.message));   // a party that has reached the door, or home
  const row = (await query(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 AND status IN ('travelling','active')`, [s.id])).rows[0];
  const lastRow = row ? null : (await query(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 AND status NOT IN ('travelling','active') ORDER BY ended_at DESC NULLS LAST LIMIT 1`, [s.id])).rows[0];
  const one = async (r) => r ? view(r, (await query('SELECT * FROM dungeons WHERE id=$1', [r.dungeon_id])).rows[0]) : null;
  // A party stopped on the road home, waiting for an answer: given whatever else the town is doing (another party may be out).
  const roadRow = (await query(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 AND owed IS NOT NULL AND meet->>'state' IN ('waiting','fighting') ORDER BY id LIMIT 1`, [s.id]).catch(() => ({ rows: [] }))).rows[0];
  return { run: await one(row), last: await one(lastRow), road: await one(roadRow) };
}

// ── Setting out ─────────────────────────────────────────────────────────────
// How long the walk is, one way: the tiles between the town and a map dungeon, at WALK_SECS a tile.
function walkSecs(s, d) {
  // A quest's dungeon is not on the map: the quest says how far off it is.
  if (d && d.source === 'quest') { const tiles = Number(obj(d.quest).tiles) || 0; return tiles > 0 ? Math.round(tiles * Math.max(0, CONFIG.WALK_SECS)) : 0; }
  if (!d || d.source !== 'map' || d.q == null || d.r == null || s.tile_q == null || s.tile_r == null) return 0;
  const tiles = require('../mapgen').hexDistanceWrapped(s.tile_q, s.tile_r, d.q, d.r);
  return tiles > 0 && tiles < 1000 ? Math.round(tiles * Math.max(0, CONFIG.WALK_SECS)) : 0;
}
async function checkParty(client, s, citizenIds) {
  const ids = [...new Set((citizenIds || []).map(Number).filter(Number.isFinite))];
  // One to four (the owner, 2026-11-26): a small town is never locked out. The dungeon does not shrink for a smaller party.
  if (ids.length < 1 || ids.length > PARTY) throw err(400, `A dungeon takes a party of one to ${PARTY} citizens.`);
  const life = require('./life');
  for (const id of ids) {
    const c = (await client.query('SELECT id, name, settlement_id, life_stage, born_at, role FROM citizens WHERE id=$1', [id])).rows[0];
    if (!c || c.settlement_id !== s.id || c.life_stage === 'deceased') throw err(400, 'Citizen not found.');
    const stage = c.born_at ? life.stageOf(c) : (c.life_stage || 'adult');
    if (stage !== 'adult' && stage !== 'elder') throw err(400, `${c.name} is too young for a dungeon.`);
    const why = await require('./outpost_state').busyReason({ ...c, life_stage: 'adult' }, s.id);
    if (why) throw err(400, why);
  }
  return ids;
}

// Send four citizens into a dungeon. Setting out uses up the town's one
// attempt at it: there is no way back to "not started".
async function start(userId, dungeonId, citizenIds, pack = null) {
  const CR = require('./combat_resolver');
  const out = await withTransaction(async client => {
    const s = (await client.query('SELECT * FROM settlements WHERE user_id=$1 FOR UPDATE', [userId])).rows[0];
    if (!s) throw err(404, 'No settlement.');
    const d = (await client.query('SELECT * FROM dungeons WHERE id=$1', [dungeonId])).rows[0];
    if (!d || (d.expires_at && new Date(d.expires_at) <= new Date())) throw err(404, 'That dungeon is gone.');
    storyOf(d);
    if (d.settlement_id != null && Number(d.settlement_id) !== Number(s.id)) throw err(404, 'That dungeon is gone.');
    if ((await client.query(`SELECT 1 FROM dungeon_runs WHERE settlement_id=$1 AND status IN ('travelling','active')`, [s.id])).rows.length) throw err(400, 'Your town already has a party in a dungeon.');
    if ((await client.query('SELECT 1 FROM dungeon_runs WHERE settlement_id=$1 AND dungeon_id=$2', [s.id, d.id])).rows.length) throw err(400, 'Your town has already been to this dungeon.');
    const ids = await checkParty(client, s, citizenIds);
    // Supplies from the stores: two a citizen at most, and they leave the stores now (lib/dungeon_supplies.js).
    const packed = SUP.clean(pack, ids.length);
    await SUP.take(client, s.id, packed);
    const deltas = await require('./careers').combatDeltas(s.id, ids).catch(() => ({}));
    const health = await CR.partyHealth(ids, CR.withParty(null, deltas));
    // Partners, kin and close friends in the party have a little more health for it (lib/dungeon_bonds.js).
    const bp = await BONDS.pairs((t, p) => client.query(t, p), s.id, ids).catch(() => []);
    const state = {};
    for (const id of ids) { const h = health.find(x => x.id === id), max = h ? Math.round(h.maxHp * (1 + BONDS.healthOf(bp, id))) : 1; state[id] = { hp: max, max, down: false, was_down: false }; }
    // A dungeon on the map is walked to (and home from): so many seconds a tile. Anything else begins at the door.
    const walk = walkSecs(s, d);
    const run = (await client.query(
      `INSERT INTO dungeon_runs (dungeon_id, settlement_id, user_id, party_ids, party_state, combat, status, walk_secs, arrives_at, pack)
       VALUES ($1,$2,$3,$4,$5,'board',$6,$7, CASE WHEN $7 > 0 THEN NOW() + make_interval(secs => $7) ELSE NULL END, $8) RETURNING *`,
      [d.id, s.id, userId, JSON.stringify(ids), JSON.stringify(state), walk > 0 ? 'travelling' : 'active', walk, JSON.stringify(packed)])).rows[0];
    return { run, d, sid: s.id };
  }).catch(e => { if (e && e.code === '23505') throw err(400, 'Your town already has a party in a dungeon.'); throw e; });
  try { require('./event_bus').publish(out.sid, { type: 'dungeon_started', run_id: out.run.id }); } catch (e) { /* offline */ }
  return { run: await view(out.run, out.d) };
}

// ── A fight room on the board: a tactics battle that names its run ──────────
// The party as it stands (health carried in; whoever is down lies on the
// board until healed) against the room's creatures, with the board's own skull numbers
// (lib/tactics_setup.js TIERS) and the room's boost. lib/tactics_battles.js
// keeps the battle; when it ends there, boardResolved (below) settles it here.
async function openBoardBattle(client, s, run, d, story, room, extra = null) {
  const SETUP = require('./tactics_setup'), CR = require('./combat_resolver');
  const q = (t, p) => client.query(t, p);
  const deltas = await require('./careers').combatDeltas(s.id, run.party_ids).catch(() => ({}));
  const start = {};
  for (const id of run.party_ids) { const st = run.party_state[id] || {}; start[id] = st.down ? { down: true } : { hp: st.hp }; }
  // What the run carries goes into the fight, frozen with it: blessings and curses change the party's stats or the
  // foes' numbers, and a keepsake (or a one-fight curse) what each side starts with (lib/dungeon_events.js).
  const pm = EV.partyMods(run.carried), fb = EV.foeBoost(run.carried), st0 = EV.starts(run.carried);
  const party = await SETUP.partyFor(run.party_ids, { mods: CR.withParty(Object.keys(pm).length ? pm : null, deltas) || (Object.keys(pm).length ? pm : null), start });
  const boost = { hp: ((room.boost && room.boost.hp) || 0) + fb.hp, str: ((room.boost && room.boost.str) || 0) + fb.str };
  const enemies = await SETUP.foesFor(room.enemies, story.tier, boost, q);
  // Bonds (lib/dungeon_bonds.js): a little more health, and the units each is bound to, for standing side by side.
  const bp = await BONDS.pairs(q, s.id, run.party_ids).catch(() => []);
  if (bp.length) {
    const nm = Object.fromEntries(party.map(u => [u.citizen_id, u.name])), by = BONDS.forParty(bp, nm);
    for (const u of party) {
      const more = BONDS.healthOf(bp, u.citizen_id);
      if (!more) continue;
      u.maxHp = Math.round(u.maxHp * (1 + more));
      u.bonds = BONDS.unitBonds(bp, u.citizen_id);
      u.bond_info = by[u.citizen_id] || [];
    }
  }
  // Each walks in with the health the run has for them. (The board capped it to their health before bonds were
  // counted, so a bound citizen at full health started every fight a little short: put right 2026-12-01.)
  // And what the run carries can change how much health a citizen has in the fight (a blessing's endurance, a curse's):
  // they walk in with the same share of it that the path showed. A citizen shown at full health begins at full health
  // (found 2026-12-01: The Wood's Favour raised their health by six and left them six short).
  for (const u of party) {
    const was = run.party_state[u.citizen_id];
    if (!was || was.down || was.hp == null || u.down) continue;
    const max0 = Math.round(Number(was.max)) || 0, hp0 = Math.round(Number(was.hp)) || 1;
    u.hp = Math.max(1, Math.min(u.maxHp, max0 > 0 && max0 !== u.maxHp ? Math.round(hp0 * u.maxHp / max0) : hp0));
  }
  for (const u of party) { if (u.hp != null && u.hp > u.maxHp) u.hp = u.maxHp; if (Object.keys(st0.party).length && !u.down) u.st0 = { ...st0.party }; }
  if (Object.keys(st0.foes).length) for (const u of enemies) u.st0 = { ...st0.foes };
  // A tonic drunk on the way: that citizen's blows are stronger in this fight.
  for (const c of run.carried) { const def = EV.MARKS[c.key]; if (def && def.edge && c.who) { const u = party.find(x => x.citizen_id === c.who); if (u) u.edge = def.edge; } }
  // The pack: every citizen on their feet can use what is in it, drawing on one pool (lib/dungeon_supplies.js).
  // (A room may be fought on a land of its own: the teaching dungeon's hill and its trees.)
  const fieldNow = SETUP.fieldOf(DEFS.battleSeed(d.seed, s.id, run.floor, room.id), room.land || story.terrain || d.terrain || 'forest', enemies);
  const dark = !!(fieldNow.lair && require('./tactics_engine').LAIRS[fieldNow.lair].dark);
  const kit = SUP.abilitiesFor(run.pack, dark);
  if (kit.abilities.length) for (const u of party) u.abilities = (u.abilities || []).concat(kit.abilities.map(a => ({ ...a, fx: { ...a.fx } })));
  const t = DEFS.tier(story.tier);
  const bSeed = DEFS.battleSeed(d.seed, s.id, run.floor, room.id), bLand = room.land || story.terrain || d.terrain || 'forest';
  const setup = {
    seed: bSeed, land: bLand, season: SETUP.seasonOf(), ...fieldNow, ...(fieldNow.lair ? {} : { sky: SETUP.skyFor(bSeed, bLand, SETUP.seasonOf()) }), place: true, tier: t.key, skull: t.skull,
    name: story.name, fight: room.type === 'fight' ? 'fight' : room.type, level: 'as_is', species: await SETUP.speciesOf(run.user_id, q),
    party, enemies, ...(Object.keys(kit.pool).length ? { pool: kit.pool } : {}), dungeon: { run: run.id, floor: run.floor, room: room.id }, carried: EV.carriedView(run.carried).map(c => ({ icon: c.icon, name: c.name, says: c.says, kind: c.kind })),
    // What this room teaches, and that nobody is hurt here (the teaching dungeon).
    ...(room.lesson ? { lesson: { title: room.lesson.title, text: room.lesson.text } } : {}), ...(story.safe ? { safe: true } : {}),
    ...(extra || {}),
  };
  // A practice battle left open gives way: a town has one battle on a board at a time.
  await q(`UPDATE tactics_battles SET status='left', ended_at=NOW(), updated_at=NOW() WHERE settlement_id=$1 AND status='active' AND source='practice'`, [s.id]);
  return (await q(
    `INSERT INTO tactics_battles (settlement_id, user_id, source, seed, land, tier, fight, setup, dungeon_run_id) VALUES ($1,$2,'dungeon',$3,$4,$5,$6,$7,$8) RETURNING *`,
    [s.id, run.user_id, setup.seed, setup.land, setup.tier, setup.fight, JSON.stringify(setup), run.id])).rows[0];
}

// ── Walking the path ────────────────────────────────────────────────────────
async function move(userId, roomId) {
  const out = await withTransaction(async client => {
    const { s, run, d, story } = await liveRun(client, userId, true);
    if (run.room_open) throw err(400, run.board_battle_id ? 'Finish the fight first.' : 'Decide what to do in this room first.');
    if (omenIsDue(run, d, story)) throw err(400, 'Draw the omen first.');
    const cur = run.room ? DEFS.room(story, run.floor, run.room) : null;
    const can = cur ? (cur.next || []) : DEFS.firstRooms(story, run.floor).map(r => r.id);
    const room = can.includes(String(roomId)) ? DEFS.room(story, run.floor, String(roomId)) : null;
    if (!room) throw err(400, 'That room is not connected to where the party stands.');
    const entry = { floor: run.floor, room: room.id };
    let found = null, board = null, open = false, loot = run.loot, carried = run.carried, keepsake = null, chest = null;
    if (DEFS.FIGHTS.includes(room.type)) {
      board = await openBoardBattle(client, s, run, d, story, room); entry.board = Number(board.id);
      open = true;
    } else if (room.type === 'treasure') {
      found = lootOf(room.loot);
      loot = addLoot(loot, found);
      // One treasure room in three holds a keepsake as well (the same rooms for every town: by the dungeon's seed).
      if (EV.rollOf([d.seed, 'chest', run.floor, room.id]) < KEEPSAKE_IN_TREASURE) {
        const k = EV.keepsakeFor([d.seed, run.floor, room.id], carried);
        if (k) { carried = EV.carry(carried, k, 'keepsake'); keepsake = keepsakeWords(k); }
      }
      // …and one in three a wooden chest, with a piece of gear in it (other rooms than those, as the seed has it).
      if (room.chest === 'wooden' || EV.rollOf([d.seed, 'wooden', run.floor, room.id]) < LOOT.WOODEN_IN) {      // (a room may be written to hold one for certain)
        chest = await chestFor((t, p) => client.query(t, p), run, d, story, 'wooden', room);
        if (chest) { loot = addLoot(loot, { items: [{ item: chest.item, qty: 1 }] }); entry.chest = chest.id; }
      }
    } else if (room.type === 'rest' || room.type === 'landing' || room.type === 'event') {
      open = true;
    } else throw err(500, 'That kind of room is not built yet.');
    const up = (await client.query(
      `UPDATE dungeon_runs SET room=$2, room_open=$3, path_taken=$4, loot=$5, board_battle_id=$6, carried=$7, chests=$8, last_action_at=NOW() WHERE id=$1 RETURNING *`,
      [run.id, room.id, open, JSON.stringify(run.path_taken.concat([entry])), JSON.stringify(loot), board ? board.id : null, JSON.stringify(carried), JSON.stringify(chest ? run.chests.concat([chest]) : run.chests)])).rows[0];
    return { run: up, d, sid: s.id, found, board, keepsake, chest };
  });
  return { run: await view(out.run, out.d), found: out.found ? { ...(await named(out.found)), ...(out.keepsake ? { keepsake: out.keepsake } : {}), ...(out.chest ? { chest: chestView(out.chest) } : {}) } : null, board_battle_id: out.board ? Number(out.board.id) : null };
}

// Rest: everyone gets back a share of their full health (DUNGEON_BOARD_REST,
// half: a fight on the board costs a party a lot); the downed stand up.
const restShare = (run) => CONFIG.BOARD_REST + (run ? EV.restBonus(run.carried) : 0);      // a Travelling Kettle adds to it
function rest(run) {
  const state = {};
  for (const id of run.party_ids) {
    const st = { ...(run.party_state[id] || {}) };
    const gain = Math.max(1, Math.round((st.max || 1) * restShare(run)));
    if (st.down) { st.down = false; st.hp = Math.min(st.max || gain, gain); }
    else st.hp = Math.min(st.max || 1, (st.hp || 0) + gain);
    state[id] = st;
  }
  return state;
}

// Answer a rest room or a landing.
async function choose(userId, option) {
  const out = await withTransaction(async client => {
    const { s, run, d, story } = await liveRun(client, userId, true);
    const cur = run.room ? DEFS.room(story, run.floor, run.room) : null;
    // The omen at the door: one of the three cards. What each holds was settled by the dungeon and the town, not by the pick.
    if (omenIsDue(run, d, story)) {
      const m = /^omen:(\d)$/.exec(String(option)), i = m ? Number(m[1]) : -1;
      if (i < 0 || i >= BONDS.OMEN.CARDS) throw err(400, 'Draw one of the three cards.');
      // A deeper floor's three are others than the party carries already, so what is drawn there stacks on what was.
      const held = run.carried.filter(c => c.kind !== 'keepsake').map(c => c.key);
      const cards = BONDS.omenCards(run.floor === 0 ? [d.seed, s.id] : [d.seed, s.id, 'floor', run.floor], CONFIG.OMEN_BLESSING, held), key = cards[i];
      const carried = EV.carry(run.carried, key, 'mark');
      const upO = await client.query('UPDATE dungeon_runs SET omen=$2, carried=$3, last_action_at=NOW() WHERE id=$1 RETURNING *', [run.id, JSON.stringify({ floors: { ...((run.omen && run.omen.floors) || {}), [run.floor]: { picked: i, cards } } }), JSON.stringify(carried)]);
      return { run: upO.rows[0], d, sid: s.id };
    }
    if (!run.room_open || !cur || run.board_battle_id) throw err(400, 'There is nothing to decide here.');
    const idx = run.path_taken.map(p => p.floor === run.floor && p.room === cur.id).lastIndexOf(true);
    let up;
    if (option === 'rest' && (cur.type === 'rest' || cur.type === 'landing')) {
      if (cur.type === 'landing' && idx >= 0 && run.path_taken[idx].rested) throw err(400, 'The party has already rested here.');
      const path = run.path_taken.slice();
      if (idx >= 0) path[idx] = { ...path[idx], rested: true };
      up = await client.query(`UPDATE dungeon_runs SET party_state=$2, path_taken=$3, room_open=$4, last_action_at=NOW() WHERE id=$1 RETURNING *`,
        [run.id, JSON.stringify(rest(run)), JSON.stringify(path), cur.type === 'landing']);
    } else if (cur.type === 'event') {
      const out = await answerEvent(client, s, run, d, story, cur, idx, String(option));
      return { run: out.run, d, sid: s.id, board: out.board };
    } else if (option === 'deeper' && cur.type === 'landing') {
      if (run.floor + 1 >= story.floors.length) throw err(400, 'There is no deeper floor.');
      up = await client.query(`UPDATE dungeon_runs SET floor = floor + 1, room = NULL, room_open = FALSE, last_action_at=NOW() WHERE id=$1 RETURNING *`, [run.id]);
    } else throw err(400, 'That is not one of the choices here.');
    return { run: up.rows[0], d, sid: s.id };
  });
  return { run: await view(out.run, out.d), board_battle_id: out.board ? Number(out.board.id) : null };
}

// ── The omen, and the talk by the fire (lib/dungeon_bonds.js) ───────────────
// A dungeon the generator made (on the map, or from Dev Tools) begins with an omen. The hand-written test dungeons
// do not, and a layout may say `omen: false`.
const omenApplies = (d, story) => !d.story_key && story.omen !== false;
// The cards drawn at a floor's door, if they have been; and whether the party stands at a door with none drawn yet.
const omenOf = (run, floor) => (run.omen && run.omen.floors && run.omen.floors[floor]) || null;
const omenIsDue = (run, d, story) => omenApplies(d, story) && !run.room && !omenOf(run, run.floor);
// At a rest, two of the party talk about a topic the player picks, in place of resting in full: everyone rests half
// as much; if the two get along their bond grows (twice a town chat's worth) and they rest in full.
async function talk(userId, aId, bId, topic) {
  const out = await withTransaction(async client => {
    const { s, run, d, story } = await liveRun(client, userId, true);
    const q = (t, p) => client.query(t, p);
    const cur = run.room ? DEFS.room(story, run.floor, run.room) : null;
    if (!run.room_open || !cur || run.board_battle_id || !(cur.type === 'rest' || cur.type === 'landing')) throw err(400, 'There is no fire to talk by here.');
    const idx = run.path_taken.map(p => p.floor === run.floor && p.room === cur.id).lastIndexOf(true);
    if (idx >= 0 && run.path_taken[idx].rested) throw err(400, 'The party has already rested here.');
    const a = Number(aId), b = Number(bId);
    if (!run.party_ids.includes(a) || !run.party_ids.includes(b) || a === b) throw err(400, 'Choose two of the party.');
    const roll = EV.rollOf([d.seed, s.id, 'talk', run.floor, cur.id]);
    const told = await BONDS.talk(q, s.id, a, b, String(topic), roll);
    // Everyone rests half as much (the fallen stand up, as at any rest); the two who got along rest in full.
    const share = restShare(run), state = {};
    for (const id of run.party_ids) {
      const st = { ...(run.party_state[id] || {}) }, full = told.got_along && (id === a || id === b);
      const gain = Math.max(1, Math.round((st.max || 1) * share * (full ? 1 : BONDS.TALK.REST)));
      if (st.down) { st.down = false; st.hp = Math.min(st.max || gain, gain); } else st.hp = Math.min(st.max || 1, (st.hp || 0) + gain);
      state[id] = st;
    }
    told.rested = Math.round(share * BONDS.TALK.REST * 100); told.rested_full = Math.round(share * 100);
    const path = run.path_taken.slice();
    if (idx >= 0) path[idx] = { ...path[idx], rested: true, talk: told };
    const up = (await q('UPDATE dungeon_runs SET party_state=$2, path_taken=$3, room_open=$4, last_action_at=NOW() WHERE id=$1 RETURNING *', [run.id, JSON.stringify(state), JSON.stringify(path), cur.type === 'landing'])).rows[0];
    return { run: up, d, sid: s.id, told, where: story.name };
  });
  // A talk that went well is remembered in the town's chronicle.
  if (out.told.got_along) {
    const first = n => String(n).split(' ')[0];
    await require('./chronicle').write(out.sid, { kind: 'quest', citizenIds: [out.told.a.id, out.told.b.id], text: `By a fire in ${out.where}, ${first(out.told.a.name)} and ${first(out.told.b.name)} talked about ${out.told.topic_label.toLowerCase()} until it burned low.` }).catch(() => {});
  }
  return { run: await view(out.run, out.d), talked: out.told };
}

// ── Supplies, between rooms (lib/dungeon_supplies.js) ───────────────────────
// A bandage or a tonic for one citizen, rations for everyone. Free: it takes no room and no turn. (In a fight a supply
// is an ability, and costs the citizen's action: the battle keeps count, and boardResolved brings the count back.)
async function useSupply(userId, key, citizenId) {
  const out = await withTransaction(async client => {
    const { s, run, d } = await liveRun(client, userId, true);
    const def = SUP.SUPPLIES[String(key)];
    if (!def) throw err(400, 'That is not something the party carries.');
    if (run.board_battle_id) throw err(400, 'In a fight, a supply is used from the battle itself.');
    if (!(run.pack[key] > 0)) throw err(400, `The party has no ${def.name.toLowerCase()} left.`);
    if (!def.path) throw err(400, def.why);
    const state = JSON.parse(JSON.stringify(run.party_state)), id = Number(citizenId), st = state[id];
    let carried = run.carried, line;
    const name = async cid => ((await client.query('SELECT name FROM citizens WHERE id=$1', [cid])).rows[0] || {}).name || 'They';
    if (def.path === 'one') {
      if (!run.party_ids.includes(id) || !st) throw err(400, 'Choose one of the party.');
      if (key === 'bandage') {
        if (!st.down && st.hp >= st.max) throw err(400, `${await name(id)} is not hurt.`);
        const gain = Math.max(1, Math.round((st.max || 1) * SUP.BANDAGE)), was = st.down;
        if (st.down) { st.down = false; st.hp = Math.min(st.max || gain, gain); } else st.hp = Math.min(st.max || 1, (st.hp || 0) + gain);
        line = was ? `${await name(id)} is bandaged and back on their feet, with ${st.hp} health.` : `${await name(id)} is bandaged: ${st.hp} of ${st.max} health.`;
      } else if (key === 'tonic') {
        if (st.down) throw err(400, `${await name(id)} is down, and cannot drink it.`);
        if (carried.some(c => c.key === 'tonic' && c.who === id)) throw err(400, `${await name(id)} has had a tonic already.`);
        carried = carried.concat([{ key: 'tonic', kind: 'mark', fights: 1, who: id }]);
        line = `${await name(id)} drinks the tonic: their blows are a fifth stronger in the next fight.`;
      }
    } else {
      const up = standing(run);
      if (!up.some(cid => state[cid].hp < state[cid].max)) throw err(400, 'Nobody on their feet is hurt.');
      for (const cid of up) state[cid].hp = Math.min(state[cid].max || 1, state[cid].hp + Math.max(1, Math.round((state[cid].max || 1) * SUP.RATIONS)));
      line = 'The party eats: everyone on their feet gets a tenth of their health back.';
    }
    const pack = { ...run.pack, [key]: run.pack[key] - 1 };
    if (!pack[key]) delete pack[key];
    const up2 = (await client.query('UPDATE dungeon_runs SET party_state=$2, pack=$3, carried=$4, last_action_at=NOW() WHERE id=$1 RETURNING *', [run.id, JSON.stringify(state), JSON.stringify(pack), JSON.stringify(carried)])).rows[0];
    return { run: up2, d, line };
  });
  return { run: await view(out.run, out.d), used: { key: String(key), line: out.line } };
}
// What the town has in its stores that a party could pack, and how much a party may carry.
async function supplies(userId) {
  const s = (await query('SELECT id FROM settlements WHERE user_id=$1', [userId])).rows[0];
  if (!s) throw err(404, 'No settlement.');
  return { slots_each: SUP.SLOTS, supplies: await SUP.inStore(s.id) };
}

// ── Event rooms (lib/dungeon_events.js) ─────────────────────────────────────
const KEEPSAKE_IN_TREASURE = 34;      // of a hundred treasure rooms, how many hold a keepsake too
const KEEPSAKE_SPARE = 25;            // wealth, when the run already holds every keepsake there is
const keepsakeWords = k => { const d = EV.KEEPSAKES[k]; return d ? { key: k, name: d.name, icon: d.icon, says: d.says } : null; };
// What an outcome does to the run (changed in place: party_state, loot, carried). → the lines the screen shows.
// ctx: { room, seed: [parts], tryer: citizen id | null }
function applyOutcome(run, o, ctx) {
  const lines = [], up = standing(run), st = id => run.party_state[id], pc = v => Math.round(v * 100) + '%';
  const share = (id, v) => Math.max(1, Math.round((st(id).max || 1) * v));
  const heal = (id, v) => { const p = st(id); if (!p || p.down) return 0; const was = p.hp; p.hp = Math.min(p.max || 1, p.hp + share(id, v)); return p.hp - was; };
  const hurt = (id, v) => { const p = st(id); if (!p || p.down) return 0; const was = p.hp; p.hp = Math.max(1, p.hp - share(id, v)); return was - p.hp; };      // never the last of their health
  const name = id => (ctx.names && ctx.names[id]) || 'One of the party';
  if (o.heal) {
    if (o.heal.all) {
      // Everyone means everyone: whoever is down stands up with that share, as at a rest (the owner, 2026-12-03: two who
      // were down were left lying by "everyone drinks"). They still count as having fallen when the run ends.
      const raised = run.party_ids.filter(id => { const p = st(id); return p && p.down; });
      for (const id of up) heal(id, o.heal.all);
      for (const id of raised) { const p = st(id); p.down = false; p.hp = Math.min(p.max || 1, share(id, o.heal.all)); }
      lines.push(`Everyone gets back ${pc(o.heal.all)} of their health.`);
      if (raised.length) lines.push(`${list(raised.map(name))} ${raised.length === 1 ? 'is' : 'are'} on their feet again.`);
    }
    if (o.heal.worst && up.length) { const id = up.slice().sort((a, b) => st(a).hp / (st(a).max || 1) - st(b).hp / (st(b).max || 1))[0]; lines.push(`${name(id)} gets back ${heal(id, o.heal.worst)} health.`); }
    if (o.heal.tryer && ctx.tryer) lines.push(`${name(ctx.tryer)} gets back ${heal(ctx.tryer, o.heal.tryer)} health.`);
  }
  if (o.hurt) {
    if (o.hurt.all) { for (const id of up) hurt(id, o.hurt.all); lines.push(`Everyone loses ${pc(o.hurt.all)} of their health.`); }
    if (o.hurt.tryer && ctx.tryer) lines.push(`${name(ctx.tryer)} loses ${hurt(ctx.tryer, o.hurt.tryer)} health.`);
    if (o.hurt.one && up.length) { const id = up[EV.rollOf(ctx.seed.concat(['who'])) % up.length]; lines.push(`${name(id)} loses ${hurt(id, o.hurt.one)} health.`); }
    if (o.hurt.healthiest && up.length) { const id = up.slice().sort((a, b) => st(b).hp - st(a).hp)[0]; lines.push(`${name(id)} loses ${hurt(id, o.hurt.healthiest)} health.`); }
  }
  if (o.wealth) { run.loot = { ...run.loot, wealth: Math.max(0, run.loot.wealth + o.wealth) }; lines.push(o.wealth > 0 ? `The party gains ${o.wealth} wealth.` : `The party is ${-o.wealth} wealth poorer.`); }
  if (o.loot === 'room' && ctx.room && ctx.room.loot) { run.loot = addLoot(run.loot, ctx.room.loot); lines.push('The treasure of the room is the party\'s.'); }
  if (o.mark && EV.MARKS[o.mark]) { run.carried = EV.carry(run.carried, o.mark, 'mark'); const m = EV.MARKS[o.mark]; lines.push(`${m.kind === 'curse' ? 'A curse' : 'A blessing'}: ${m.icon} ${m.name}. ${m.says}`); }
  if (o.keepsake) {
    const k = EV.keepsakeFor(ctx.seed, run.carried);
    if (k) { run.carried = EV.carry(run.carried, k, 'keepsake'); const d = EV.KEEPSAKES[k]; lines.push(`A keepsake: ${d.icon} ${d.name}. ${d.says}`); }
    else { run.loot = { ...run.loot, wealth: run.loot.wealth + KEEPSAKE_SPARE }; lines.push(`The party has every keepsake there is: ${KEEPSAKE_SPARE} wealth in its place.`); }
  }
  return lines;
}
// An option of the event in the room the party stands in. Certain, a try or a gamble: the roll is the dungeon's,
// the town's and the room's, so asked twice it is the same.
async function answerEvent(client, s, run, d, story, cur, idx, key) {
  const ev = EV.EVENTS[cur.event];
  if (!ev) throw err(500, 'This room\'s event is not one the game knows.');
  if (idx >= 0 && run.path_taken[idx].event) throw err(400, 'The party has already made its choice here.');
  const rows = (await client.query('SELECT id, name, role, stats FROM citizens WHERE id = ANY($1)', [run.party_ids])).rows;
  const members = run.party_ids.map(id => { const c = rows.find(x => x.id === id) || {}, st = run.party_state[id] || {}; return { id, name: c.name || 'Citizen', role: c.role || null, stats: obj(c.stats), hp: st.hp || 0, max: st.max || 0, down: !!st.down }; });
  const seed = [d.seed, s.id, 'event', run.floor, cur.id];
  const res = EV.resolve(ev, key, { members, carried: run.carried, wealth: run.loot.wealth, seed });
  if (!res) throw err(400, 'That is not one of the choices here.');
  if (res.refused) throw err(400, res.refused);
  const names = Object.fromEntries(members.map(m => [m.id, m.name]));
  // A rope (lib/dungeon_supplies.js): a try that misses costs nothing, and the rope is used up in its place.
  const roped = res.kind === 'try' && res.won === false && (run.pack.rope || 0) > 0;
  const o = roped ? { text: `${res.who ? res.who.name : 'They'} missed it, and the rope held: nothing is lost but the rope.` } : (res.outcome || {});
  run.party_state = JSON.parse(JSON.stringify(run.party_state));
  if (roped) { run.pack = { ...run.pack, rope: run.pack.rope - 1 }; if (!run.pack.rope) delete run.pack.rope; }
  else if (res.option.cost && res.option.cost.wealth) run.loot = { ...run.loot, wealth: Math.max(0, run.loot.wealth - res.option.cost.wealth) };
  const lines = applyOutcome(run, o, { room: cur, seed, tryer: res.who ? res.who.id : null, names });
  if (roped) lines.push('🪢 A rope is used up.');
  const happened = { key: cur.event, title: ev.title, icon: ev.icon, option: res.option.key, label: res.option.label, kind: res.kind, won: res.won, chance: res.chance, roll: res.roll,
    who: res.who ? { id: res.who.id, name: res.who.name, role: res.who.role } : null, paid: roped ? 0 : ((res.option.cost && res.option.cost.wealth) || 0), text: o.text || '', lines, fight: !!o.fight, ...(roped ? { rope: true } : {}) };
  const path = run.path_taken.slice();
  if (idx >= 0) path[idx] = { ...path[idx], event: happened };
  // An option that wakes something: a battle on the board against the room's small band or its guard; what the option
  // promised beyond it (`after`) is paid when the battle is won (boardResolved).
  let board = null, event = null;
  if (o.fight) {
    const group = (cur.groups && cur.groups[o.fight === 'hard' ? 'hard' : 'small']) || [];
    if (!group.length) throw err(500, 'This event has nobody to fight.');
    event = { fight: { enemies: group, kind: o.fight, boost: o.fight === 'hard' ? (cur.groups.hard_boost || null) : null }, after: o.after || null };
    run.path_taken = path;
    board = await openBoardBattle(client, s, run, d, story, { id: cur.id, type: 'event', enemies: group, boost: event.fight.boost });
    if (idx >= 0) path[idx] = { ...path[idx], board: Number(board.id) };
  }
  const up = (await client.query(
    `UPDATE dungeon_runs SET party_state=$2, loot=$3, carried=$4, path_taken=$5, event=$6, room_open=$7, board_battle_id=$8, pack=$9, last_action_at=NOW() WHERE id=$1 RETURNING *`,
    [run.id, JSON.stringify(run.party_state), JSON.stringify(run.loot), JSON.stringify(run.carried), JSON.stringify(path), event ? JSON.stringify(event) : null, !!board, board ? board.id : null, JSON.stringify(run.pack)])).rows[0];
  return { run: up, board };
}

// ── Endings ─────────────────────────────────────────────────────────────────
// Inside the transaction: settle the loot and close the run. Returns what
// afterEnd needs (injuries are written after the commit: their writers use
// their own connections).
async function finishTx(client, s, run, d, story, ending, { half = false, idle = false } = {}) {
  let kept = lootOf(run.loot), lost = { wealth: 0, items: [] };
  if (ending === 'defeat') { lost = kept; kept = { wealth: 0, items: [] }; }
  else if (half) [kept, lost] = splitLoot(run.loot, CONFIG.FLEE_KEEP);
  // A quest's dungeon pays its reward on a clear, on top of what was found (lib/dungeon_quests.js).
  const quest = d.source === 'quest' ? obj(d.quest) : null;
  const pay = quest && ending === 'cleared' ? lootOf(quest.reward) : null;
  if (pay) kept = addLoot(kept, pay);
  // Supplies that were not used come home with the party (all of them, even fleeing); on a defeat they are lost with the loot.
  const spare = SUP.items(run.pack);
  if (spare.length) { if (ending === 'defeat') lost = addLoot(lost, { items: spare }); else kept = addLoot(kept, { items: spare }); }
  // A party that walked there walks home, carrying what it kept: the stores get it when they arrive (settle).
  const walk = Math.max(0, Number(run.walk_secs) || 0);
  // …and may meet something on the way (lib/dungeon_road.js): settled now, shown when they reach it.
  const meet = meetingFor(run, d, s.id, ending, walk, kept, idle);
  const closed = await client.query(
    `UPDATE dungeon_runs SET status=$2, room_open=FALSE, battle_run_id=NULL, board_battle_id=NULL, ended_at=NOW(), last_action_at=NOW(),
            home_at = CASE WHEN $3 > 0 THEN NOW() + make_interval(secs => $3) ELSE NULL END, meet=$4
      WHERE id=$1 AND status='active' RETURNING id, home_at`, [run.id, ending, walk, meet ? JSON.stringify(meet) : null]);
  if (!closed.rowCount) return null;   // someone else ended it first
  let wealthAfter = s.wealth, items;
  if (walk > 0) items = (await named(kept, (t, p) => client.query(t, p))).items;
  else {
    if (kept.wealth > 0) wealthAfter = (await client.query('UPDATE settlements SET wealth = wealth + $2 WHERE id=$1 RETURNING wealth', [s.id, kept.wealth])).rows[0].wealth;
    items = kept.items.length ? await require('./spoils').grantItems(client, s.id, kept.items, 'dungeon') : [];
  }
  // Who rolls for injury, and how (the header explains the rule).
  // In a safe place (the teaching dungeon) nobody rolls: whoever fell is on their feet again at the door.
  const rolls = [];
  for (const id of story.safe ? [] : run.party_ids) {
    const st = run.party_state[id] || {};
    if (ending === 'defeat') rolls.push({ citizenId: id, noFatal: false });
    else if (st.was_down) rolls.push({ citizenId: id, noFatal: !st.down });
  }
  const fights = run.path_taken.filter(p => p.battle || p.board);
  const result = {
    ending, idle: !!idle, half: !!half,
    kept: { wealth: kept.wealth, items },
    lost: await named(lost, (t, p) => client.query(t, p)),
    rooms: run.path_taken.length, fights: fights.length,
    rolled: rolls.map(r => ({ id: r.citizenId, no_fatal: !!r.noFatal })),   // who rolled for injury, and on which table
    injuries: [], upgraded: [],
  };
  if (quest) result.quest = { kind: quest.kind, title: quest.title || story.name, chapter: quest.chapter || null, of: quest.of || null,
    paid: pay ? await named(pay, (t, p) => client.query(t, p)) : null, outro: pay ? (quest.outro || null) : null, honour: pay ? (quest.honour || null) : null };
  await client.query('UPDATE dungeon_runs SET result=$2, owed=$3 WHERE id=$1', [run.id, JSON.stringify(result), walk > 0 ? JSON.stringify({ wealth: kept.wealth, items: kept.items }) : null]);
  return { runId: run.id, sid: s.id, ending, rolls, result, wealthAfter, d, story, partyIds: run.party_ids, state: run.party_state, walking: walk > 0,
    lastBattle: fights.length ? (fights[fights.length - 1].battle || null) : null, enemy: run.last_enemy || null };
}

// After the commit: the single injury roll, a little combat skill for those
// still on their feet, the chronicle, the news, and the live event.
async function afterEnd(fin) {
  if (!fin) return null;
  const CR = require('./combat_resolver');
  const { result } = fin;
  try {
    result.injuries = await CR.applyRunAftermath({ settlementId: fin.sid, questRunId: fin.lastBattle, enemy: fin.enemy, rolls: fin.rolls });
  } catch (e) { console.error('[dungeons] injuries failed:', e.message); }
  const names = (await query('SELECT id, name, skills, life_stage FROM citizens WHERE id = ANY($1)', [fin.partyIds])).rows;
  // Combat skill, once per run (not once per room): a kept ending, standing citizens.
  if (['cleared', 'left', 'timed_out'].includes(fin.ending) && !result.half) {
    for (const c of names) {
      const st = fin.state[c.id] || {};
      if (st.down || c.life_stage === 'deceased' || Math.random() > 0.5) continue;
      const skills = c.skills || {}, curSkill = skills.combat || 1;
      if (curSkill >= SKILL_CAP) continue;
      skills.combat = curSkill + 1;
      await query('UPDATE citizens SET skills=$1 WHERE id=$2', [skills, c.id]).catch(() => {});
      result.upgraded.push({ id: c.id, name: c.name, combat: skills.combat });
    }
  }
  const party = list(fin.partyIds.map(id => (names.find(n => n.id === id) || {}).name).filter(Boolean));
  const where = fin.story.name, wealth = result.kept.wealth;
  // A dungeon on the map is everyone's: the first town to clear it takes a trophy from its boss home, and a
  // little wealth (lib/dungeon_trophies.js). One trophy a dungeon, so a tie has one winner.
  if (fin.ending === 'cleared') {
    try {
      const d = (await query(`SELECT d.* FROM dungeons d JOIN dungeon_runs r ON r.dungeon_id = d.id WHERE r.id=$1 AND d.source='map'`, [fin.runId])).rows[0];
      const trophy = d ? await require('./dungeon_trophies').award((t, p) => query(t, p), { dungeon: d, settlementId: fin.sid, runId: fin.runId, carried: fin.walking, party: fin.partyIds.map(id => (names.find(n => n.id === id) || {}).name).filter(Boolean) }) : null;
      if (trophy) {
        result.first_clear = true;
        result.trophy = trophy;
        // The towns that knew of the dungeon hear who got there first.
        const town = (await query('SELECT name FROM settlements WHERE id=$1', [fin.sid])).rows[0];
        const others = (await query('SELECT settlement_id FROM dungeon_sightings WHERE dungeon_id=$1 AND settlement_id <> $2', [d.id, fin.sid])).rows.map(r => r.settlement_id);
        if (town && others.length) {
          const told = `💀 ${town.name} was the first town to clear ${where}, and took ${trophy.name} home.`;
          await query(`INSERT INTO settlement_events (settlement_id, type, message) SELECT s, 'dungeon', $2 FROM unnest($1::int[]) AS s`, [others, told]).catch(() => {});
          for (const sid of others) { try { require('./event_bus').publish(sid, { type: 'dungeon_found', dungeon_id: d.id, message: told }); } catch (e) { /* offline */ } }
        }
      }
    } catch (e) { console.error('[dungeons] first clear:', e.message); }
  }
  const lines = {
    cleared: `💀 ${party} cleared ${where}${result.first_clear ? ', the first of any town to do it,' : ''} and came home with everything they found${wealth ? ` (+${wealth} wealth)` : ''}.${result.trophy ? ` 🏆 ${result.trophy.title} hangs in the trophy hall (+${result.trophy.wealth} wealth).` : ''}`,
    left: `💀 ${party} turned back from ${where} and kept what they had found${wealth ? ` (+${wealth} wealth)` : ''}.`,
    fled: `💀 ${party} fled a fight in ${where} and dropped half of what they carried.`,
    defeat: `💀 ${party} were driven out of ${where}. Everything they had found was lost.`,
    timed_out: result.half
      ? `💀 ${party} waited too long in the middle of a fight in ${where} and came home with half of what they carried.`
      : `💀 ${party} waited too long in ${where} and came home with what they had found.`,
  };
  // A quest's dungeon: the town's news says what it paid, and a story's chapter is told in its own words.
  const rq = result.quest;
  if (rq && rq.paid) {
    const got = [rq.paid.wealth ? `${rq.paid.wealth} wealth` : null, ...rq.paid.items.map(i => `${i.icon} ${i.name}${i.qty > 1 ? ' ×' + i.qty : ''}`)].filter(Boolean);
    lines.cleared += rq.kind === 'story' ? ` 📜 ${rq.title}${rq.of ? ` (chapter ${rq.chapter} of ${rq.of})` : ''} is done${got.length ? ': ' + got.join(', ') : ''}.`
      : rq.kind === 'lesson' ? ` 📖 The first lesson is learned${got.length ? ': ' + got.join(', ') : ''}.` : ` 📜 The contract paid ${got.join(', ')}.`;
    if (rq.honour) lines.cleared += ` From this day the town's chronicle calls them ${rq.honour}.`;
  }
  await query('UPDATE dungeon_runs SET result=$2 WHERE id=$1', [fin.runId, JSON.stringify(result)]).catch(() => {});
  const told = fin.ending === 'cleared' || fin.ending === 'defeat' ? {
      kind: 'quest', citizenIds: fin.partyIds,
      text: fin.ending === 'cleared' && rq && rq.paid && rq.kind === 'story' ? `${party} ${rq.outro || `went down into ${where} and came back having cleared it.`}${rq.honour ? ` From that day the town called them ${rq.honour}.` : ''}`
          : fin.ending === 'cleared' && rq && rq.paid && rq.kind === 'lesson' ? `${party} ${rq.outro || `went down into ${where} and learned how a dungeon is fought.`}`
          : fin.ending === 'cleared' ? `${party} went down into ${where} and came back having cleared it${result.first_clear ? ', before any other town had' : ''}.` : `${party} were driven out of ${where} and came home with nothing.`,
  } : null;
  if (fin.walking) {
    // On the road home: the town's news and chronicle are written when the party arrives (settle), with the loot.
    await query(`UPDATE dungeon_runs SET owed = owed || $2::jsonb WHERE id=$1 AND owed IS NOT NULL`, [fin.runId, JSON.stringify({ news: lines[fin.ending], chronicle: told, party: fin.partyIds })]).catch(e => console.error('[dungeons] owed:', e.message));
  } else {
    await query("INSERT INTO settlement_events (settlement_id, type, message, citizen_ids) VALUES ($1,'dungeon',$2,$3)", [fin.sid, lines[fin.ending], JSON.stringify(fin.partyIds)]).catch(() => {});
    if (told) await require('./chronicle').write(fin.sid, told);
  }
  try { require('./event_bus').publish(fin.sid, { type: 'dungeon_ended', run_id: fin.runId, ending: fin.ending, message: lines[fin.ending] }); } catch (e) { /* offline */ }
  try { require('./game_events').emit('dungeon_ended', { settlementId: fin.sid, runId: fin.runId, ending: fin.ending, citizenIds: fin.partyIds }); } catch (e) { /* none */ }
  return result;
}
const list = (a) => a.length <= 1 ? (a[0] || 'The party') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
// Loot with names and icons, for showing.
async function named(loot, q = (t, p) => query(t, p)) {
  const l = lootOf(loot);
  const tpls = l.items.length ? (await q('SELECT item_key, name, icon FROM item_templates WHERE item_key = ANY($1::text[])', [l.items.map(i => i.item)])).rows : [];
  return { wealth: l.wealth, items: l.items.map(i => { const t = tpls.find(x => x.item_key === i.item); return { item_key: i.item, name: t ? t.name : i.item.replace(/_/g, ' '), icon: (t && t.icon) || '📦', qty: i.qty }; }) };
}
async function ended(runId) {
  const r = (await query('SELECT * FROM dungeon_runs WHERE id=$1', [runId])).rows[0];
  return r ? view(r, (await query('SELECT * FROM dungeons WHERE id=$1', [r.dungeon_id])).rows[0]) : null;
}

// ── Something met on the road home (lib/dungeon_road.js; DUNGEONS.md §24) ───
// dungeon_runs.meet: { key, state, at, left, since, battle_id, pending, happened }.
//   ahead     the walk home holds a meeting, at `at`; nothing shows yet
//   waiting   the party has stopped and waits for the player's choice
//   fighting  the choice led to a battle on the board (battle_id), which is not over
//   done      it is settled (`happened`), and the party walks on: home in `left` seconds from then
// While it is waiting or fighting the party is not walking: nothing reaches the stores until it is done.
const meetOf = (run) => (run && run.meet && typeof run.meet === 'object' ? run.meet : null);
const meetOpen = (run) => { const m = meetOf(run); return !!m && (m.state === 'waiting' || m.state === 'fighting'); };
// Whether this walk home holds a meeting, and which: settled as the run ends, by the dungeon, the town and the run.
function meetingFor(run, d, sid, ending, walk, kept, idle) {
  if (idle || !(walk > 0) || !['cleared', 'left', 'fled', 'timed_out'].includes(ending)) return null;
  const pace = Math.max(0, CONFIG.WALK_SECS), tiles = pace > 0 ? walk / pace : 0;
  const chance = ROAD.chanceFor(CONFIG.ROAD_MEET, tiles, ROAD.worthOf(kept)), seed = [d.seed, sid, 'road', run.id];
  if (!(EV.rollOf(seed) < Math.round(chance * 100))) return null;
  const before = Math.round(walk * ROAD.AT);
  return { key: ROAD.pick(seed), state: 'ahead', at: new Date(Date.now() + before * 1000).toISOString(), left: walk - before };
}
// The party as a meeting sees it: who they are and whether they are on their feet (as the run left them).
async function membersOf(q, run) {
  const rows = (await q('SELECT id, name, role, stats FROM citizens WHERE id = ANY($1)', [run.party_ids])).rows;
  return run.party_ids.map(id => { const c = rows.find(x => x.id === id) || {}, st = run.party_state[id] || {}; return { id, name: c.name || 'Citizen', role: c.role || null, stats: obj(c.stats), hp: st.hp || 0, max: st.max || 0, down: !!st.down }; });
}
// For the screen: the meeting, its choices with their odds, and what the party is carrying.
async function meetingView(run, q) {
  const meet = meetOf(run), m = meet && ROAD.MEETINGS[meet.key];
  if (!m) return null;
  return { key: meet.key, title: m.title, icon: m.icon, text: m.text, state: meet.state, since: meet.since || null, battle_id: meet.state === 'fighting' ? Number(meet.battle_id) || null : null,
    options: meet.state === 'waiting' ? ROAD.options(m, { members: await membersOf(q, run) }) : [], safe: ROAD.cautious(m), idle_hours: CONFIG.IDLE_HOURS,
    carrying: await named({ wealth: (run.owed || {}).wealth, items: (run.owed || {}).items }, q) };
}
// A meeting is settled: what came of it is taken from, or added to, what the party carries, and they walk on.
async function finishMeeting(client, run, d, sid, o, happened) {
  const q = (t, p) => client.query(t, p), meet = meetOf(run), owedWas = obj(run.owed);
  const ap = ROAD.apply({ wealth: owedWas.wealth, items: owedWas.items }, o, [d.seed, sid, 'meet-apply', run.id]);
  const told = { ...happened, lines: (happened.lines || []).concat(ap.lines) };
  let left = Math.max(0, Math.round(Number(meet.left) || 0));
  if (ap.swift) left = 0; else if (ap.slow) left = Math.round(left * (1 + ap.slow));
  const said = [told.text, told.after_text].filter(Boolean).join(' ');
  const owed = { ...owedWas, wealth: ap.owed.wealth, items: ap.owed.items,
    news: `${owedWas.news || ''} 🚶 On the road home: ${told.title}. ${said}${told.lines.length ? ` (${told.lines.join(', ')})` : ''}`.trim() };
  const result = { ...obj(run.result), road: told, kept: await named({ wealth: owed.wealth, items: owed.items }, q) };
  const up = (await q(
    `UPDATE dungeon_runs SET owed=$2, result=$3, meet=$4, home_at = NOW() + make_interval(secs => $5), last_action_at=NOW() WHERE id=$1 RETURNING *`,
    [run.id, JSON.stringify(owed), JSON.stringify(result), JSON.stringify({ key: meet.key, state: 'done', left, happened: told }), left])).rows[0];
  return { run: up, told };
}
// The player's answer to the meeting their party waits at. `idle`: nobody answered, and the cautious way is taken.
async function answerMeeting(userId, key, { idle = false } = {}) {
  const out = await withTransaction(async client => {
    const q = (t, p) => client.query(t, p);
    const s = (await q('SELECT * FROM settlements WHERE user_id=$1', [userId])).rows[0];
    if (!s) throw err(404, 'No settlement.');
    const row = (await q(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 AND owed IS NOT NULL AND meet->>'state' = 'waiting' ORDER BY id LIMIT 1 FOR UPDATE`, [s.id])).rows[0];
    if (!row) throw err(400, 'No party of yours is waiting on the road.');
    const run = normal(row), meet = meetOf(run), m = ROAD.MEETINGS[meet.key];
    if (!m) throw err(500, 'This meeting is not one the game knows.');
    const d = (await q('SELECT * FROM dungeons WHERE id=$1', [run.dungeon_id])).rows[0], story = storyOf(d);
    const res = ROAD.resolve(m, String(key), { members: await membersOf(q, run), seed: [d.seed, s.id, 'meet', run.id] });
    if (!res) throw err(400, 'That is not one of the choices here.');
    if (res.refused) throw err(400, res.refused);
    const o = res.outcome || {};
    const happened = { key: meet.key, title: m.title, icon: m.icon, option: res.option.key, label: res.option.label, kind: res.kind, won: res.won, chance: res.chance, roll: res.roll,
      who: res.who ? { id: res.who.id, name: res.who.name, role: res.who.role } : null, text: o.text || '', lines: [], fight: !!o.fight, ...(idle ? { idle: true } : {}) };
    if (o.fight) {
      // A battle on the board: the party as the run left them, against whoever the meeting says, at the dungeon's skull.
      const foes = ROAD.FOES[o.fight] || ROAD.FOES.brigands;
      const board = await openBoardBattle(client, s, { ...run, pack: {}, carried: [] }, d, story, { id: 'road', type: 'road', enemies: foes.enemies }, { road: true, name: `The road home: ${m.title}` });
      await q(`UPDATE dungeon_runs SET meet=$2, last_action_at=NOW() WHERE id=$1`, [run.id, JSON.stringify({ ...meet, state: 'fighting', battle_id: Number(board.id), pending: { after: o.after || null, beaten: o.beaten || null }, happened })]);
      return { board, sid: s.id };
    }
    await finishMeeting(client, run, d, s.id, o, happened);
    return { board: null, sid: s.id };
  });
  try { require('./event_bus').publish(out.sid, { type: 'dungeon_road', state: out.board ? 'fighting' : 'done' }); } catch (e) { /* offline */ }
  return { ...(await current(userId)), board_battle_id: out.board ? Number(out.board.id) : null };
}
// A road fight is over (lib/tactics_battles.js, through boardResolved): won, what the meeting promised; lost,
// what it threatened. Whoever fell rolls for injury afterwards (afterBoard).
async function roadResolved(client, bt, battleState) {
  const q = (t, p) => client.query(t, p);
  const row = (await q(`SELECT * FROM dungeon_runs WHERE id=$1 AND meet->>'state' = 'fighting' FOR UPDATE`, [bt.dungeon_run_id])).rows[0];
  if (!row || Number(obj(row.meet).battle_id) !== Number(bt.id)) return { stale: true, runId: bt.dungeon_run_id };
  const run = normal(row), meet = meetOf(run), won = battleState.status === 'victory';
  const s = (await q('SELECT * FROM settlements WHERE id=$1', [run.settlement_id])).rows[0];
  const d = (await q('SELECT * FROM dungeons WHERE id=$1', [run.dungeon_id])).rows[0], story = storyOf(d);
  run.party_state = syncBoard(run, battleState);
  await q('UPDATE dungeon_runs SET party_state=$2 WHERE id=$1', [run.id, JSON.stringify(run.party_state)]);
  const o = (won ? obj(meet.pending).after : obj(meet.pending).beaten) || {};
  const { told } = await finishMeeting(client, run, d, s.id, o, { ...obj(meet.happened), fought: true, won_fight: won, after_text: o.text || '' });
  const keys = (bt.setup.enemies || []).map(e => e.key).filter(Boolean);
  const fallen = battleState.units.filter(u => u.side === 'player' && u.citizen_id && u.down).map(u => u.citizen_id);
  const standing = battleState.units.filter(u => u.side === 'player' && !u.down).map(u => u.citizen_id).filter(Boolean);
  const units = battleState.units.filter(u => u.side === 'player' && u.citizen_id).map(u => ({ citizen_id: u.citizen_id, cls: u.cls, down: !!u.down }));
  // A fight won, the party picks its fallen up: a scar at most (as inside). A fight lost, they roll on the whole table.
  return { fin: null, found: null, gained: [], runId: run.id, sid: s.id, userId: run.user_id, won, enemyCount: keys.length, standing, units, keys, tier: story.tier,
    road: { told, enemy: enemyWords(keys[0]) || null, rolls: fallen.map(id => ({ citizenId: id, noFatal: won })) } };
}
// After that transaction: the injury rolls of a road fight, kept with the run so its last screen can show them.
async function afterRoad(hook, rewards) {
  const CR = require('./combat_resolver');
  let injuries = [];
  if (hook.road.rolls.length) {
    try { injuries = await CR.applyRunAftermath({ settlementId: hook.sid, questRunId: null, enemy: hook.road.enemy, rolls: hook.road.rolls }); } catch (e) { console.error('[dungeons] road injuries failed:', e.message); }
  }
  const names = hook.road.rolls.length ? (await query('SELECT id, name FROM citizens WHERE id = ANY($1)', [hook.road.rolls.map(r => r.citizenId)])).rows : [];
  const rolls = hook.road.rolls.map(r => {
    const ev = injuries.find(x => Number(x.citizen_id) === Number(r.citizenId));
    return { citizen_id: r.citizenId, name: (names.find(n => n.id === r.citizenId) || {}).name || 'Citizen', no_fatal: !!r.noFatal,
      severity: ev ? (ev.event_type === 'death' ? 'fatal' : ev.severity) : 'none', body_part: ev ? ev.body_part : null, narrative: ev ? ev.narrative : null };
  });
  if (injuries.length) await query(`UPDATE dungeon_runs SET result = jsonb_set(result, '{road,injuries}', $2::jsonb) WHERE id=$1 AND result ? 'road'`, [hook.runId, JSON.stringify(injuries)]).catch(() => {});
  try { require('./event_bus').publish(hook.sid, { type: 'dungeon_road', state: 'done' }); } catch (e) { /* offline */ }
  return { run: await ended(hook.runId), found: null, ended: false, injuries, rolls, rewards, road: { won: hook.won, title: hook.road.told.title, text: [hook.road.told.after_text].filter(Boolean).join(' '), lines: hook.road.told.lines || [] } };
}
// Nobody came back to a road fight: it is given up as lost, and the party walks on with what that leaves.
async function forfeitRoad(runId) {
  return withTransaction(async client => {
    const q = (t, p) => client.query(t, p);
    const row = (await q(`SELECT * FROM dungeon_runs WHERE id=$1 AND meet->>'state' = 'fighting' FOR UPDATE`, [runId])).rows[0];
    if (!row) return false;
    const run = normal(row), meet = meetOf(run);
    await q(`UPDATE tactics_battles SET status='left', ended_at=NOW(), updated_at=NOW() WHERE id=$1 AND status='active'`, [Number(meet.battle_id) || 0]);
    const d = (await q('SELECT * FROM dungeons WHERE id=$1', [run.dungeon_id])).rows[0];
    const o = obj(meet.pending).beaten || {};
    await finishMeeting(client, run, d, run.settlement_id, o, { ...obj(meet.happened), fought: true, won_fight: false, after_text: o.text || '', idle: true });
    return true;
  });
}
// Dev Tools: the party walking home meets something now (a named meeting, or one picked for the run).
async function meetNow(userId, key) {
  const s = (await query('SELECT id FROM settlements WHERE user_id=$1', [userId])).rows[0];
  if (!s) throw err(404, 'No settlement.');
  const row = (await query(`SELECT r.*, d.seed FROM dungeon_runs r JOIN dungeons d ON d.id = r.dungeon_id WHERE r.settlement_id=$1 AND r.owed IS NOT NULL AND r.status <> 'recalled' AND (r.meet IS NULL OR r.meet->>'state' IN ('ahead','done')) ORDER BY r.id DESC LIMIT 1`, [s.id])).rows[0];
  if (!row) throw err(400, 'No party of yours is walking home with anything.');
  const k = ROAD.MEETINGS[key] ? key : ROAD.pick([row.seed, s.id, 'road', row.id, Date.now()]);
  const left = Math.max(5, row.home_at ? Math.round((new Date(row.home_at).getTime() - Date.now()) / 1000) : 5);
  await query(`UPDATE dungeon_runs SET meet=$2, last_action_at=NOW() WHERE id=$1`, [row.id, JSON.stringify({ key: k, state: 'waiting', since: new Date().toISOString(), left })]);
  try { require('./event_bus').publish(s.id, { type: 'dungeon_met', run_id: row.id }); } catch (e) { /* offline */ }
  return current(userId);
}

// A chest has been opened on screen: it is not shown again. (Its piece was in what the run carries from the moment it was found.)
async function seenChest(userId, runId, chestId) {
  const s = (await query('SELECT id FROM settlements WHERE user_id=$1', [userId])).rows[0];
  if (!s) throw err(404, 'No settlement.');
  const row = (await query('SELECT id, chests FROM dungeon_runs WHERE id=$1 AND settlement_id=$2', [Math.floor(Number(runId)) || 0, s.id])).rows[0];
  if (!row) throw err(404, 'No such run.');
  const chests = arr(row.chests).map(c => (String(c.id) === String(chestId) || chestId === 'all' ? { ...c, seen: true } : c));
  await query('UPDATE dungeon_runs SET chests=$2 WHERE id=$1', [row.id, JSON.stringify(chests)]);
  return current(userId);
}

// The bosses' named pieces (lib/dungeon_loot.js NAMED; §25), for the loot table's screen: each boss's two, what each
// is and does, whether this town has ever won it, and the chance by skull.
async function namedPieces(userId) {
  const s = (await query('SELECT id FROM settlements WHERE user_id=$1', [userId])).rows[0];
  const tpls = (await query('SELECT item_key, name, icon, description, equip_slot, stat_bonuses FROM item_templates WHERE item_key = ANY($1::text[])', [LOOT.NAMED_KEYS])).rows;
  const won = new Set(!s ? [] : (await query(`SELECT DISTINCT c->>'item' AS item FROM dungeon_runs r, jsonb_array_elements(CASE WHEN jsonb_typeof(r.chests) = 'array' THEN r.chests ELSE '[]'::jsonb END) c
                                               WHERE r.settlement_id = $1 AND c->>'item' = ANY($2::text[])`, [s.id, LOOT.NAMED_KEYS])).rows.map(x => x.item));
  const T = LOOT.namedTable(CONFIG.LOOT_LUCK), F = require('./tactics_foes');
  const bosses = T.bosses.map(b => {
    const f = F.foe(b.boss) || { name: b.boss, icon: '👑', lands: [] };
    const pieces = b.pieces.map(p => { const t = tpls.find(x => x.item_key === p.item); return !t ? null : { item: p.item, rarity: p.rarity, name: t.name, icon: t.icon || '📦', about: { slot: t.equip_slot || null, stats: obj(t.stat_bonuses), says: t.description || '' }, won: won.has(p.item) }; }).filter(Boolean);
    return { boss: b.boss, name: f.name, icon: f.icon || '👑', lands: f.lands || [], pieces };
  }).filter(b => b.pieces.length);
  return { odds: T.odds, weapon: T.weapon, bosses, won: won.size, of: bosses.reduce((n, b) => n + b.pieces.length, 0) };
}

// Turn back, between rooms: everything found is kept.
async function leave(userId, { idle = false } = {}) {
  const fin = await withTransaction(async client => {
    const { s, run, d, story } = await liveRun(client, userId, true);
    if (run.board_battle_id) throw err(400, 'The party is in a fight. Win it, or flee.');
    return finishTx(client, s, run, d, story, idle ? 'timed_out' : 'left', { idle });
  });
  await afterEnd(fin);
  return { run: fin ? await ended(fin.runId) : null };
}

// A foe of the board as words for a sentence: "a Boar Bruiser", "an Ogre"; a boss keeps its own name.
const enemyWords = key => require('./tactics_foes').words(key);
// The party's state after a battle on the board (lib/tactics_engine.js): each
// citizen's health as the battle left it. Whoever came in down lay on the
// board, and is still down unless someone healed them.
function syncBoard(run, battleState) {
  const state = { ...run.party_state };
  for (const u of battleState.units) {
    if (u.side !== 'player' || !u.citizen_id) continue;
    const st = { ...(state[u.citizen_id] || {}) }, down = !!u.down || u.hp <= 0;
    st.max = u.maxHp || st.max;
    st.down = down;
    st.hp = down ? 0 : Math.max(1, u.hp);
    if (down || u.fell) st.was_down = true;      // stood back up in the fight still counts as having gone down
    state[u.citizen_id] = st;
  }
  return state;
}
// A dungeon's battle has ended on the board. Called by lib/tactics_battles.js
// inside the transaction that stored the last choice: wounds and loot go to
// the run and the party is back on the path; the boss falling clears the
// dungeon; a defeat ends the run. → what afterBoard needs once it has committed.
async function boardResolved(client, bt, battleState) {
  if (bt.setup && bt.setup.road) return roadResolved(client, bt, battleState);      // a fight on the road home, after the run
  const row = (await client.query(`SELECT * FROM dungeon_runs WHERE id=$1 AND status='active' FOR UPDATE`, [bt.dungeon_run_id])).rows[0];
  if (!row || Number(row.board_battle_id) !== Number(bt.id)) return { stale: true, runId: bt.dungeon_run_id };
  const run = normal(row);
  const s = (await client.query('SELECT * FROM settlements WHERE id=$1', [run.settlement_id])).rows[0];
  const d = (await client.query('SELECT * FROM dungeons WHERE id=$1', [run.dungeon_id])).rows[0];
  const story = storyOf(d), room = DEFS.room(story, run.floor, run.room), won = battleState.status === 'victory';
  run.party_state = syncBoard(run, battleState);
  run.pack = SUP.afterFight(run.pack, battleState.pool);      // what was used in the fight is gone from the pack
  // An event's fight is against whoever the option woke, not the room's own list.
  const evFight = run.event && run.event.fight ? run.event : null;
  const keys = evFight ? evFight.fight.enemies : ((room && room.enemies) || []);
  const gained = [];      // keepsakes and marks this fight brought, in words, for the victory screen
  // Who they fought, as an injury's line will name it: "a Boar Bruiser", or a boss by its own name.
  run.last_enemy = enemyWords(keys[0]) || run.last_enemy;
  let found = null, chest = null;
  if (won) {
    // A fight's wealth: 8 for each point of its foes' reward, at the skull's share.
    const wealth = await require('./tactics_setup').rewardOf(keys, (t, p) => client.query(t, p));
    // And what they carried: each foe's own drops, rolled from the battle's seed.
    const drops = await require('./tactics_setup').dropsFor(keys, bt.seed, (t, p) => client.query(t, p));
    found = { wealth: Math.round(wealth * DEFS.tier(story.tier).wealth), items: drops };
    if (room && room.loot && room.type !== 'event') found = addLoot(found, room.loot);     // an elite's guaranteed find (an event room's treasure is its options' to give)
    if (room && room.type === 'boss' && story.clear) found = addLoot(found, story.clear);   // the boss chest
    // The boss's gilded chest, and an elite's iron-bound one: a piece of gear each (lib/dungeon_loot.js).
    const kind = evFight || !room ? null : room.type === 'boss' ? 'gilded' : room.type === 'elite' ? 'iron' : null;
    if (kind) {
      chest = await chestFor((t, p) => client.query(t, p), run, d, story, kind, room);
      if (chest) run.chests = run.chests.concat([chest]);
    }
    run.loot = addLoot(run.loot, found);
    // (Its piece is carried, but is not listed with what the fight gave: the chest is opened on the path screen.)
    if (chest) run.loot = addLoot(run.loot, { items: [{ item: chest.item, qty: 1 }] });
    // An elite always carries a keepsake (lib/dungeon_events.js).
    if (room && room.type === 'elite') {
      const k = EV.keepsakeFor([d.seed, run.floor, room.id], run.carried);
      if (k) { run.carried = EV.carry(run.carried, k, 'keepsake'); gained.push(`${EV.KEEPSAKES[k].icon} ${EV.KEEPSAKES[k].name}: ${EV.KEEPSAKES[k].says}`); }
    }
    // What the event's option promised beyond the fight.
    if (evFight && evFight.after) {
      const before = lootOf(run.loot), idx = run.path_taken.map(p => p.floor === run.floor && p.room === room.id).lastIndexOf(true);
      run.party_state = JSON.parse(JSON.stringify(run.party_state));
      const lines = applyOutcome(run, evFight.after, { room, seed: [d.seed, s.id, 'event-after', run.floor, room.id], tryer: null, names: {} });
      const after = lootOf(run.loot), extra = { wealth: after.wealth - before.wealth, items: after.items.map(i => ({ item: i.item, qty: i.qty - ((before.items.find(x => x.item === i.item) || {}).qty || 0) })).filter(i => i.qty > 0) };
      found = addLoot(found, extra);
      for (const l of lines) if (/^A (keepsake|blessing|curse)/.test(l)) gained.push(l.replace(/^A (keepsake|blessing|curse): /, ''));
      if (idx >= 0 && run.path_taken[idx].event) run.path_taken[idx] = { ...run.path_taken[idx], event: { ...run.path_taken[idx].event, fight: false, won_fight: true, after_text: evFight.after.text || '', after_lines: lines } };
    }
    // A Hearthstone: everyone standing gets a little back after a fight won.
    const back = EV.afterFightHeal(run.carried);
    if (back > 0) for (const id of onFeet(run)) { const p = run.party_state[id]; p.hp = Math.min(p.max || 1, p.hp + Math.max(1, Math.round((p.max || 1) * back))); }
  }
  // What lasted only so many fights is one fight nearer its end, won or lost.
  run.carried = EV.afterFight(run.carried);
  await client.query(
    `UPDATE dungeon_runs SET party_state=$2, loot=$3, last_enemy=$4, carried=$5, path_taken=$6, pack=$7, chests=$8, event=NULL, room_open=FALSE, board_battle_id=NULL, last_action_at=NOW() WHERE id=$1`,
    [run.id, JSON.stringify(run.party_state), JSON.stringify(run.loot), run.last_enemy, JSON.stringify(run.carried), JSON.stringify(run.path_taken), JSON.stringify(run.pack), JSON.stringify(run.chests)]);
  let fin = null;
  if (!won) fin = await finishTx(client, s, run, d, story, 'defeat');
  else if (room && room.type === 'boss') fin = await finishTx(client, s, run, d, story, 'cleared');
  const standing = battleState.units.filter(u => u.side === 'player' && !u.down).map(u => u.citizen_id).filter(Boolean);
  // For lib/tactics_xp.js: who fought (and who lay fallen at the end), against whom, at which skull.
  const units = battleState.units.filter(u => u.side === 'player' && u.citizen_id).map(u => ({ citizen_id: u.citizen_id, cls: u.cls, down: !!u.down }));
  return { fin, found, gained, chest: chest ? chestView(chest) : null, runId: run.id, sid: s.id, userId: run.user_id, won, enemyCount: keys.length, standing, units, keys, tier: story.tier };
}
// After that transaction has committed: injuries and the rest of an ending, the
// live event, career experience. → what the battle screen shows.
async function afterBoard(hook) {
  if (!hook) return null;
  if (hook.stale) { const again = await ended(hook.runId); return { run: again, found: null, ended: !!(again && again.status !== 'active'), injuries: (again && again.result && again.result.injuries) || [] }; }
  const result = await afterEnd(hook.fin);
  try { require('./event_bus').publish(hook.sid, { type: 'combat_resolved', outcome: hook.won ? 'victory' : 'defeat' }); } catch (e) { /* offline */ }
  // A fight that is won pays experience, here and now, so the screen can show it (lib/tactics_xp.js).
  // The careers' own listener is told it has been paid and only counts the battle.
  let rewards = null;
  if (hook.won) {
    const XP = require('./tactics_xp'), xp = XP.xpOf(hook.keys, hook.tier);
    try { rewards = { kept: true, xp, party: await XP.award(hook.sid, hook.units, xp) }; } catch (e) { console.error('[dungeons] experience failed:', e.message); }
    try { require('./game_events').emit('battle_won', { settlementId: hook.sid, userId: hook.userId, enemyCount: hook.enemyCount, citizenIds: hook.standing, xpGranted: !!rewards }); } catch (e) { /* no listeners */ }
  }
  if (hook.road) return afterRoad(hook, rewards);
  // When the run has ended: each citizen who rolled for injury, and what came of it, for the screen to show one by one.
  let rolls = [];
  if (hook.fin && hook.fin.rolls.length) {
    const names = (await query('SELECT id, name FROM citizens WHERE id = ANY($1)', [hook.fin.rolls.map(r => r.citizenId)])).rows;
    rolls = hook.fin.rolls.map(r => {
      const ev = ((result && result.injuries) || []).find(x => Number(x.citizen_id) === Number(r.citizenId));
      return { citizen_id: r.citizenId, name: (names.find(n => n.id === r.citizenId) || {}).name || 'Citizen', no_fatal: !!r.noFatal,
        severity: ev ? (ev.event_type === 'death' ? 'fatal' : ev.severity) : 'none', body_part: ev ? ev.body_part : null, narrative: ev ? ev.narrative : null };
    });
  }
  return { run: await ended(hook.runId), found: hook.found ? { ...(await named(hook.found)), ...(hook.gained && hook.gained.length ? { gained: hook.gained } : {}),
      // A chest, still shut: the battle's last screen says there is one, not what is in it.
      ...(hook.chest ? { chest: { kind: hook.chest.kind, name: hook.chest.chest ? hook.chest.chest.name : 'A chest', icon: hook.chest.chest ? hook.chest.chest.icon : '📦' } } : {}) } : null, ended: !!hook.fin, injuries: result ? result.injuries : [], rewards, rolls };
}

// Flee a fight: the run ends, half the loot is dropped, and everyone who
// went down rolls for injury. A run left idle in a fight ends the same way.
async function flee(userId, { idle = false } = {}) {
  const fin = await withTransaction(async client => {
    const { s, run, d, story } = await liveRun(client, userId, true);
    if (!run.board_battle_id) throw err(400, 'The party is not in a fight. Turn back instead.');
    // The party leaves as it stands now, and the battle is closed.
    const bt = (await client.query('SELECT * FROM tactics_battles WHERE id=$1 FOR UPDATE', [run.board_battle_id])).rows[0];
    if (bt && bt.status === 'active') {
      const { state } = require('./tactics_engine').replay(bt.setup, bt.actions);
      run.party_state = syncBoard(run, state);
      run.pack = SUP.afterFight(run.pack, state.pool);
      run.last_enemy = enemyWords((bt.setup.enemies[0] || {}).key) || run.last_enemy;
      await client.query(`UPDATE tactics_battles SET status='left', ended_at=NOW(), updated_at=NOW() WHERE id=$1`, [bt.id]);
      await client.query('UPDATE dungeon_runs SET party_state=$2, last_enemy=$3, pack=$4 WHERE id=$1', [run.id, JSON.stringify(run.party_state), run.last_enemy, JSON.stringify(run.pack)]);
    }
    return finishTx(client, s, run, d, story, idle ? 'timed_out' : 'fled', { half: true, idle });
  });
  await afterEnd(fin);
  try { require('./event_bus').publish(fin.sid, { type: 'combat_resolved', outcome: 'defeat' }); } catch (e) { /* offline */ }
  return { run: fin ? await ended(fin.runId) : null };
}

// Something was done in a run's battle: the run is not idle.
async function touch(runId) {
  if (runId) await query(`UPDATE dungeon_runs SET last_action_at = NOW() WHERE id=$1 AND status='active'`, [runId]).catch(() => {});
}

// Which of these citizens are in an unfinished dungeon run (they are busy
// from setting out until the run ends, between rooms too).
async function busyCitizenIds(ids, db) {
  const list = (ids || []).map(Number).filter(Number.isFinite);
  if (!list.length) return [];
  const q = db && db.query ? (t, p) => db.query(t, p) : (t, p) => query(t, p);
  const r = await q(
    `SELECT DISTINCT e.value::int AS id FROM dungeon_runs dr, jsonb_array_elements_text(dr.party_ids) e
      WHERE (dr.status IN ('travelling','active') OR dr.owed IS NOT NULL) AND e.value::int = ANY($1::int[])`, [list]).catch(() => ({ rows: [] }));
  return r.rows.map(x => x.id);
}

// ── Left alone ──────────────────────────────────────────────────────────────
// A run nobody has touched for IDLE_HOURS ends by itself: between rooms as
// turned back; in a fight at the price of fleeing (§3.3).
async function sweep() {
  // Left alone too long; or the dungeon itself has gone from the map and the hours a party inside is given to finish are up (lib/dungeon_map.js).
  const rows = (await query(
    `SELECT r.id, r.user_id, r.board_battle_id AS battle_run_id FROM dungeon_runs r JOIN dungeons d ON d.id = r.dungeon_id
      WHERE r.status='active' AND (r.last_action_at < NOW() - make_interval(secs => $1) OR (d.source='map' AND d.expires_at IS NOT NULL AND d.expires_at < NOW() - make_interval(hours => $2)))`,
    [CONFIG.IDLE_HOURS * 3600, require('./dungeon_map').GRACE_H])).rows;
  let n = 0;
  for (const r of rows) {
    try { if (r.battle_run_id) await flee(r.user_id, { idle: true }); else await leave(r.user_id, { idle: true }); n++; }
    catch (e) { console.error('[dungeons] idle run', r.id, e.message); }
  }
  // A party stopped on the road home that nobody has answered: it takes the cautious way and walks on; a road
  // fight nobody came back to is given up as lost.
  const stopped = (await query(`SELECT id, user_id, meet FROM dungeon_runs WHERE owed IS NOT NULL AND meet->>'state' IN ('waiting','fighting') AND last_action_at < NOW() - make_interval(secs => $1)`, [CONFIG.IDLE_HOURS * 3600]).catch(() => ({ rows: [] }))).rows;
  for (const r of stopped) {
    try {
      if (obj(r.meet).state === 'fighting') await forfeitRoad(r.id);
      else await answerMeeting(r.user_id, ROAD.cautious(ROAD.MEETINGS[obj(r.meet).key]), { idle: true });
      n++;
    } catch (e) { console.error('[dungeons] idle meeting', r.id, e.message); }
  }
  // Test dungeons nobody is in any more (their town was deleted, or the start failed half-way).
  await query(`DELETE FROM dungeons d WHERE d.source = 'test' AND d.created_at < NOW() - interval '1 day'
                AND NOT EXISTS (SELECT 1 FROM dungeon_runs r WHERE r.dungeon_id = d.id)`).catch(() => {});
  // A contract from the tavern's board that nobody took, a day after the board turned over.
  await query(`DELETE FROM dungeons d WHERE d.source = 'quest' AND d.expires_at IS NOT NULL AND d.expires_at < NOW() - interval '1 day'
                AND NOT EXISTS (SELECT 1 FROM dungeon_runs r WHERE r.dungeon_id = d.id)`).catch(() => {});
  return n;
}
// ── The walk (map dungeons) ─────────────────────────────────────────────────
// Parties that have reached the door go in; parties that have reached home
// hand over what they carried. For one town (when its screen asks), or all
// (the worker). → how many arrived.
async function arrivals(sid = null) {
  const cond = sid ? ' AND settlement_id = $1' : '', args = sid ? [sid] : [];
  const at = (await query(`UPDATE dungeon_runs SET status='active', last_action_at=NOW() WHERE status='travelling' AND (arrives_at IS NULL OR arrives_at <= NOW())${cond} RETURNING id, settlement_id`, args)).rows;
  for (const r of at) { try { require('./event_bus').publish(r.settlement_id, { type: 'dungeon_arrived', run_id: r.id }); } catch (e) { /* offline */ } }
  // A party walking home that has come to its meeting stops there, and waits to be told what to do.
  const met = (await query(`UPDATE dungeon_runs SET meet = meet || jsonb_build_object('state', 'waiting', 'since', to_jsonb(NOW())), last_action_at=NOW()
                             WHERE owed IS NOT NULL AND meet->>'state' = 'ahead' AND (meet->>'at')::timestamptz <= NOW()${cond} RETURNING id, settlement_id, meet`, args).catch(() => ({ rows: [] }))).rows;
  for (const r of met) {
    const m = ROAD.MEETINGS[obj(r.meet).key] || {};
    try { require('./event_bus').publish(r.settlement_id, { type: 'dungeon_met', run_id: r.id, message: `🚶 On the road home your party has met something: ${m.title || 'a stranger'}. They are waiting for you.` }); } catch (e) { /* offline */ }
  }
  const home = (await query(`SELECT id FROM dungeon_runs WHERE owed IS NOT NULL AND (home_at IS NULL OR home_at <= NOW()) AND (meet IS NULL OR meet->>'state' = 'done')${cond}`, args)).rows;
  let n = at.length;
  for (const r of home) { try { if (await settle(r.id)) n++; } catch (e) { console.error('[dungeons] settle', r.id, e.message); } }
  return n;
}
// The party is home: what it carried goes into the stores, and the town is told. Once (owed is cleared).
async function settle(runId) {
  const out = await withTransaction(async client => {
    const run = (await client.query('SELECT * FROM dungeon_runs WHERE id=$1 AND owed IS NOT NULL FOR UPDATE', [runId])).rows[0];
    if (!run || (run.home_at && new Date(run.home_at) > new Date())) return null;
    if (run.meet && run.meet.state !== 'done') return null;      // a meeting on the road is not settled yet
    const owed = run.owed || {};
    // Called back on the road: they never went in, so the town keeps its go at that dungeon.
    if (run.status === 'recalled') {
      if ((owed.items || []).length) await require('./spoils').grantItems(client, run.settlement_id, owed.items, 'dungeon');      // the supplies they set out with
      await client.query('DELETE FROM dungeon_runs WHERE id=$1', [run.id]); return { run, owed };
    }
    if (owed.wealth > 0) await client.query('UPDATE settlements SET wealth = wealth + $2 WHERE id=$1', [run.settlement_id, Math.floor(owed.wealth)]);
    if ((owed.items || []).length) await require('./spoils').grantItems(client, run.settlement_id, owed.items, 'dungeon');
    await client.query('UPDATE dungeon_runs SET owed=NULL WHERE id=$1', [run.id]);
    return { run, owed };
  });
  if (!out) return false;
  const { run, owed } = out;
  if (owed.news) await query("INSERT INTO settlement_events (settlement_id, type, message, citizen_ids) VALUES ($1,'dungeon',$2,$3)", [run.settlement_id, owed.news, JSON.stringify(owed.party || run.party_ids || [])]).catch(() => {});
  if (owed.chronicle) await require('./chronicle').write(run.settlement_id, owed.chronicle).catch(() => {});
  try { require('./event_bus').publish(run.settlement_id, { type: 'dungeon_home', run_id: run.id, ending: run.status, message: owed.news || null }); } catch (e) { /* offline */ }
  return true;
}
// Call a party back while it is still on the road. It walks home the way it came, and the dungeon is not used up.
async function recall(userId) {
  const out = await withTransaction(async client => {
    const s = (await client.query('SELECT id FROM settlements WHERE user_id=$1', [userId])).rows[0];
    if (!s) throw err(404, 'No settlement.');
    const run = (await client.query(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 AND status='travelling' FOR UPDATE`, [s.id])).rows[0];
    if (!run) throw err(400, 'No party of yours is on the road to a dungeon.');
    const d = (await client.query('SELECT * FROM dungeons WHERE id=$1', [run.dungeon_id])).rows[0];
    const walked = Math.max(1, Math.min(Number(run.walk_secs) || 1, Math.round((Date.now() - new Date(run.started_at).getTime()) / 1000)));
    const names = (await client.query('SELECT id, name FROM citizens WHERE id = ANY($1)', [run.party_ids])).rows;
    const party = list(run.party_ids.map(id => (names.find(n => n.id === id) || {}).name).filter(Boolean));
    const up = (await client.query(
      `UPDATE dungeon_runs SET status='recalled', ended_at=NOW(), last_action_at=NOW(), home_at = NOW() + make_interval(secs => $2), owed=$3, result=$4 WHERE id=$1 RETURNING *`,
      [run.id, walked, JSON.stringify({ wealth: 0, items: SUP.items(obj(run.pack)), news: `💀 ${party} were called back on the road to ${storyOf(d).name}.`, party: run.party_ids }), JSON.stringify({ ending: 'recalled', kept: { wealth: 0, items: [] }, injuries: [], upgraded: [], rolled: [] })])).rows[0];
    return { run: up, d, sid: s.id };
  });
  try { require('./event_bus').publish(out.sid, { type: 'dungeon_ended', run_id: out.run.id, ending: 'recalled' }); } catch (e) { /* offline */ }
  return { run: await view(out.run, out.d) };
}

let _last = 0;
async function tick() {
  // Every pass of the worker: who has arrived. Every five minutes: runs left alone.
  try { await arrivals(); } catch (e) { console.error('[dungeons] arrivals:', e.message); }
  if (Date.now() - _last < 5 * 60 * 1000) return;
  _last = Date.now();
  try { await sweep(); } catch (e) { console.error('[dungeons]', e.message); }
}

// ── Generated dungeons (lib/dungeon_gen.js; build step 3) ───────────────────
// Make a dungeon from a seed and store it. `source` is 'map', 'quest' or
// 'test'. The creature list is read now and the result kept on the row.
// `avoidNames`: names already in use nearby; with no seed given, a few seeds are tried for a name that is not one of them.
async function createGenerated({ tier, terrain, seed, source = 'map', q = null, r = null, expiresAt = null, avoidNames = null, settlementId = null, quest = null, questKey = null } = {}) {
  const GEN = require('./dungeon_gen');
  if (!DEFS.TIERS[tier]) throw err(400, 'No such skull.');
  if (!GEN.LANDS.includes(terrain)) throw err(400, 'No such land.');
  const fresh = () => Math.floor(Math.random() * 0x7ffffffe) + 1;
  let s = Math.max(1, Math.min(0x7ffffffe, Math.floor(Number(seed)) || fresh()));
  // Loot is chosen from the items this database really has, so nothing a dungeon promises is missing when it is paid.
  const items = (await query('SELECT item_key FROM item_templates WHERE item_key = ANY($1::text[])', [GEN.LOOT_KEYS])).rows.map(x => x.item_key);
  // The foes of one band, picked by the seed from those that live in this land (lib/tactics_foes.js).
  const make = () => GEN.generate({ seed: s, tier, terrain, creatures: require('./tactics_foes').castFor(terrain, s).creatures, items });
  let layout = make();
  for (let tries = 0; tries < 8 && !seed && avoidNames && avoidNames.includes(layout.name); tries++) { s = fresh(); layout = make(); }
  const problems = GEN.check(layout);
  if (problems.length) throw err(500, 'The generator made a dungeon that breaks its own rules: ' + problems.slice(0, 3).join('; '));
  return (await query(
    `INSERT INTO dungeons (source, q, r, terrain, tier, seed, layout, expires_at, settlement_id, quest, quest_key) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [source, q, r, terrain, tier, s, JSON.stringify(layout), expiresAt, settlementId, quest ? JSON.stringify(quest) : null, questKey])).rows[0];
}

// ── Dev Tools ───────────────────────────────────────────────────────────────
function stories() {
  return Object.entries(DEFS.STORIES).map(([key, s]) => { const t = DEFS.tier(s.tier); return { key, name: s.name, tier: t.key, tier_name: t.name, skull: t.skull, floors: s.floors.length, intro: s.intro || '' }; });
}
// Up to four adults with nothing else to do, for "start with whoever is free".
async function freeAdults(s) {
  const life = require('./life'), OS = require('./outpost_state');
  const cits = (await query(`SELECT id, name, settlement_id, life_stage, born_at, role FROM citizens WHERE settlement_id=$1 AND COALESCE(life_stage,'adult') <> 'deceased' ORDER BY id`, [s.id])).rows;
  const out = [];
  for (const c of cits) {
    const stage = c.born_at ? life.stageOf(c) : (c.life_stage || 'adult');
    if (stage !== 'adult' && stage !== 'elder') continue;
    if (await OS.busyReason({ ...c, life_stage: 'adult' }, s.id)) continue;
    out.push(c.id);
    if (out.length === PARTY) break;
  }
  return out;
}
// A fresh copy of a test dungeon, and a party sent into it. Each start makes
// a new dungeon, so a test can be played again and again.
async function startTest(userId, storyKey, citizenIds, pack = null) {
  const story = DEFS.STORIES[storyKey];
  if (!story) throw err(400, 'No such test dungeon.');
  const s = (await query('SELECT * FROM settlements WHERE user_id=$1', [userId])).rows[0];
  if (!s) throw err(404, 'No settlement.');
  const ids = (citizenIds && citizenIds.length) ? citizenIds : await freeAdults(s);
  if (!ids.length) throw err(400, 'No adult is free to go.');
  const d = (await query(`INSERT INTO dungeons (source, terrain, tier, seed, story_key) VALUES ('test',$1,$2,$3,$4) RETURNING *`,
    [story.terrain || null, story.tier, Math.floor(Math.random() * 0x7fffffff) + 1, storyKey])).rows[0];
  try { return await start(userId, d.id, ids, pack); }
  catch (e) { await query('DELETE FROM dungeons WHERE id=$1', [d.id]).catch(() => {}); throw e; }
}

// Win the open fight outright, as it stands (Dev Tools: to walk a path without
// playing every battle). The party keeps the health it has in the fight now.
async function adminWin(userId) {
  const { run } = await liveRun({ query: (t, p) => query(t, p) }, userId);
  if (!run.board_battle_id) throw err(400, 'The party is not in a fight.');
  // The foes are struck down where they stand, and the battle settles as a win.
  const E = require('./tactics_engine');
  const hook = await withTransaction(async client => {
    const bt = (await client.query(`SELECT * FROM tactics_battles WHERE id=$1 AND status='active' FOR UPDATE`, [run.board_battle_id])).rows[0];
    if (!bt) throw err(400, 'The party is not in a fight.');
    const { state } = E.replay(bt.setup, bt.actions);
    for (const u of state.units) if (u.side === 'enemy') { u.hp = 0; u.down = true; }
    state.status = 'victory';
    await client.query(`UPDATE tactics_battles SET status='victory', result=$2, ended_at=NOW(), updated_at=NOW() WHERE id=$1`, [bt.id, JSON.stringify({ ...E.resultOf(state), by: 'dev tools' })]);
    return boardResolved(client, bt, state);
  });
  const r = await afterBoard(hook);
  return { run: r.run, found: r.found, ended: r.ended };
}

// A fresh generated dungeon of this skull and land (and seed, if given), and
// a party sent into it (Dev Tools).
async function startGenerated(userId, { tier, terrain, seed } = {}, citizenIds, pack = null) {
  const s = (await query('SELECT * FROM settlements WHERE user_id=$1', [userId])).rows[0];
  if (!s) throw err(404, 'No settlement.');
  const ids = (citizenIds && citizenIds.length) ? citizenIds : await freeAdults(s);
  if (!ids.length) throw err(400, 'No adult is free to go.');
  const d = await createGenerated({ tier, terrain, seed, source: 'test' });
  try { return await start(userId, d.id, ids, pack); }
  catch (e) { await query('DELETE FROM dungeons WHERE id=$1', [d.id]).catch(() => {}); throw e; }
}

module.exports = {
  PARTY, CONFIG, allowed, current, start, move, choose, leave, flee, recall, arrivals, settle, walkSecs, boardResolved, afterBoard, touch, busyCitizenIds,
  sweep, tick, stories, startTest, freeAdults, adminWin, createGenerated, startGenerated, useSupply, supplies, talk, omenApplies, storyOf, named, seenChest, namedPieces, answerMeeting, meetNow, _meetingFor: meetingFor,
  _addLoot: addLoot, _splitLoot: splitLoot, _rest: rest, _applyOutcome: applyOutcome,
};
