// The loot table: what a chest in a dungeon holds (docs/DUNGEONS.md §20; lib/dungeon_loot.js), and a citizen's gold star.
//   node scripts/dungeon_loot_test.js                         the table (no database)
//   DATABASE_URL=… QUEST_TEST_BASE=http://localhost:3999 node scripts/dungeon_loot_test.js      and chests in whole runs
'use strict';
const jwt = require('jsonwebtoken');
let pass = 0, fail = 0;
const check = (ok, name, extra) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra != null && extra !== '' ? ' — ' + extra : '')); ok ? pass++ : fail++; };

const L = require('../lib/dungeon_loot');
const DEFS = require('../lib/dungeon_defs');
const TIERS = DEFS.TIER_ORDER, KINDS = Object.keys(L.CHESTS);
const share = (kind, tier, n = 20000, luck = 1) => { const c = {}; for (let i = 0; i < n; i++) { const r = L.roll(kind, tier, [i, 7, 0, 'boss', kind], null, luck).rarity; c[r] = (c[r] || 0) + 1; } return L.RARITIES.map(r => Math.round(1000 * (c[r] || 0) / n) / 10); };

function part1() {
  console.log('The table');
  check(KINDS.join() === 'wooden,iron,gilded' && KINDS.every(k => TIERS.every(t => L.ODDS[k][t].length === 5 && L.ODDS[k][t].reduce((a, b) => a + b, 0) === 100 && L.ODDS[k][t].every(x => x >= 0))),
    'three kinds of chest, five skulls, five rarities: every row is a hundred');
  const rare = o => o[2] + o[3] + o[4], top = o => o[3] + o[4];
  check(KINDS.every(k => TIERS.every((t, i) => i === 0 || (rare(L.ODDS[k][t]) > rare(L.ODDS[k][TIERS[i - 1]]) && top(L.ODDS[k][t]) >= top(L.ODDS[k][TIERS[i - 1]]) && L.ODDS[k][t][0] <= L.ODDS[k][TIERS[i - 1]][0]))),
    'a steady climb: each skull up, rare and better is likelier, the two rarest never less likely, and common never more');
  check(TIERS.every(t => rare(L.ODDS.wooden[t]) < rare(L.ODDS.iron[t]) && rare(L.ODDS.iron[t]) < rare(L.ODDS.gilded[t]) && top(L.ODDS.wooden[t]) <= top(L.ODDS.iron[t]) && top(L.ODDS.iron[t]) <= top(L.ODDS.gilded[t])),
    'and a better chest is a better chance at every skull: wooden, then iron, then gilded');
  const g = L.ODDS.gilded;
  check(g.green[1] + g.green[2] === 80 && g.green[2] >= 10 && top(g.green) === 0 && KINDS.every(k => top(L.ODDS[k].green) === 0 && L.ODDS[k].yellow[4] === 0),
    'an easy dungeon gives uncommon things and some rare ones, and nothing purple or orange; no legendary below a hard dungeon', `green boss chest: ${g.green.join(' / ')}`);
  check(g.purple[4] <= 8 && g.red[4] <= 3 && g.orange[4] <= 1 && g.purple[3] < 40 && g.orange[3] <= 11 && L.ODDS.wooden.purple[4] <= 1 && L.ODDS.wooden.red[4] === 0,
    'the orange things stay rare even at the top: 8 in a hundred from a nightmare boss, 3 from a deadly one, 1 from a hard one', `purple boss chest: ${g.purple.join(' / ')}`);
  const sg = share('gilded', 'green'), sp = share('gilded', 'purple'), so = share('gilded', 'orange');
  check(sg.every((x, i) => Math.abs(x - g.green[i]) < 1.5) && sp.every((x, i) => Math.abs(x - g.purple[i]) < 1.5) && so.every((x, i) => Math.abs(x - g.orange[i]) < 1.5), 'rolled twenty thousand times, a chest gives what its row says', `purple: ${sp.join(' / ')}`);
  const a = L.roll('gilded', 'red', [5, 9, 1, 'boss', 'gilded']), b = L.roll('gilded', 'red', [5, 9, 1, 'boss', 'gilded']), c = L.roll('gilded', 'red', [5, 10, 1, 'boss', 'gilded']);
  let differ = 0; for (let i = 0; i < 40; i++) if (L.roll('gilded', 'red', [i, 9, 1, 'boss', 'gilded']).item !== L.roll('gilded', 'red', [i, 10, 1, 'boss', 'gilded']).item) differ++;
  check(a.item === b.item && a.rarity === b.rarity && L.POOL[a.rarity].includes(a.item) && c && differ > 20, 'a chest is the room\'s own: the same whenever it is opened, and another town\'s is its own');
  check(L.RARITIES.every(r => L.POOL[r].length >= 4) && new Set(L.ALL_KEYS).size === Object.values(L.POOL).flat().length, 'each rarity has at least four pieces, and no piece is in two');
  const none = L.roll('gilded', 'purple', [1, 2, 3], new Set(['iron_sword'])), nothing = L.roll('gilded', 'purple', [1, 2, 3], new Set());
  check(none.item === 'iron_sword' && none.rarity === 'common' && nothing === null, 'where a database lacks a rarity\'s pieces the chest gives the best it has, and it is never an empty promise');
  console.log('Luck');
  const twice = L.oddsFor('gilded', 'purple', 2), never = L.oddsFor('gilded', 'purple', 0), same = L.oddsFor('gilded', 'purple', 1), low = L.oddsFor('gilded', 'green', 3);
  const sum = o => Math.round(o.reduce((x, y) => x + y, 0));
  check(twice[3] === 74 && twice[4] === 16 && sum(twice) === 100 && never[3] === 0 && never[4] === 0 && sum(never) === 100 && same.join() === g.purple.join() && low.join() === g.green.join(),
    'the luck number multiplies the two rarest and takes it from the commonest; it cannot make them where the table has none', `×2: ${twice.join(' / ')}`);
  const sl = share('gilded', 'red', 20000, 2);
  check(Math.abs(sl[3] - 46) < 1.5 && Math.abs(sl[4] - 6) < 1 && require('../lib/tuning').LIFE_KEYS.DUNGEON_LOOT_LUCK.default === 1, 'and the rolls follow it', `red ×2: ${sl.join(' / ')}`);
  console.log('The reel');
  const won = { item: 'mithril_blade', rarity: 'epic' }, r1 = L.reel([3, 4], null, won), r2 = L.reel([3, 4], null, won);
  check(r1.length >= 16 && r1.length <= 24 && r1[r1.length - 1].item === 'mithril_blade' && r1[r1.length - 1].rarity === 'epic' && JSON.stringify(r1) === JSON.stringify(r2) && r1.every((x, i) => i === 0 || x.item !== r1[i - 1].item || i === r1.length - 1)
    && r1.every(x => L.POOL[x.rarity].includes(x.item)) && new Set(r1.map(x => x.rarity)).size >= 3, 'what spins past is a mix of pieces of every kind, never the same twice running, and it stops on what was won');
  const t = L.table();
  check(t.length === 3 && t[2].kind === 'gilded' && t[2].tiers.length === 5 && t[2].tiers[4].odds.join() === g.purple.join() && t[0].name === 'Wooden chest', 'the whole table can be read out, for a screen or a doc');
}

async function part2() {
  const BASE = process.env.QUEST_TEST_BASE || 'http://localhost:3000';
  const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
  const { pool } = require('../db');
  const q = (t, p) => pool.query(t, p);
  const D = require('../lib/dungeons');
  const TU = require('../lib/tuning');
  const EV = require('../lib/dungeon_events');
  const RUN = Date.now().toString(36);
  let seq = 0;
  async function player(name) {
    const username = `${name}_${RUN}_${seq++}`;
    const u = (await q("INSERT INTO users (username, email, password_hash, species) VALUES ($1,$2,'x','Mice') RETURNING id", [username, `${username}@t.l`])).rows[0];
    const s = (await q(`INSERT INTO settlements (user_id, name, world_version, tier, wealth, food, timber, stone, metal, tile_q, tile_r, last_tick)
                        VALUES ($1,$2,2,'village',1000,1000,1000,1000,1000,$3,0,NOW()) RETURNING id`, [u.id, username, 9000 + (Date.now() % 100000) + seq * 40])).rows[0];
    const cits = [];
    for (let i = 0; i < 4; i++) cits.push((await q(`INSERT INTO citizens (settlement_id, name, gender, role, stats, skills, life_stage) VALUES ($1,$2,'female',$3,$4,$5,'adult') RETURNING id`,
      [s.id, `${name}${i}${RUN}`, i === 0 ? 'soldier' : 'farmer', JSON.stringify({ strength: 30, agility: 14, endurance: 20, intelligence: 12, charisma: 10 }), JSON.stringify({ combat: 8 })])).rows[0].id);
    return { id: u.id, sid: s.id, cits, token: jwt.sign({ userId: u.id, username, species: 'Mice' }, SECRET) };
  }
  const api = async (p, method, pth, body) => {
    const r = await fetch(BASE + pth, { method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  // A straight path: a fight, treasure rooms, an elite, the boss. Seeds are looked for so the treasure rooms do and do not hold a chest.
  const layout = (tier) => ({ name: 'A Test of Chests', tier, terrain: 'forest', omen: false, floors: [{ rooms: [
    { id: 'f', type: 'fight', enemies: ['rat_cutpurse'] }, { id: 't1', type: 'treasure', loot: { wealth: 5, items: [] } }, { id: 't2', type: 'treasure', loot: { wealth: 5, items: [] } },
    { id: 'r', type: 'rest' }, { id: 'e', type: 'elite', enemies: ['rat_cutpurse'], loot: { wealth: 9, items: [] } }, { id: 'boss', type: 'boss', enemies: ['rat_cutpurse'] },
  ].map((r, i, all) => ({ ...r, step: i + 1, lane: 2, next: all[i + 1] ? [all[i + 1].id] : [] })) }], clear: { wealth: 10, items: [] } });
  let seed = 9100;
  while (!(EV.rollOf([seed, 'wooden', 0, 't1']) < L.WOODEN_IN && EV.rollOf([seed, 'wooden', 0, 't2']) >= L.WOODEN_IN)) seed++;
  const dungeon = async (tier) => (await q(`INSERT INTO dungeons (source, terrain, tier, seed, layout) VALUES ('test','forest',$1,$2,$3) RETURNING *`, [tier, seed, JSON.stringify(layout(tier))])).rows[0];
  const move = (p, room) => api(p, 'POST', '/api/dungeons/run/move', { room });

  const wasOn = await TU.switchOn('dungeons.on');
  await TU.setSwitch('dungeons.on', true);
  try {
    console.log('Chests in a run');
    const a = await player('Loot');
    const have = new Set((await q('SELECT item_key FROM item_templates WHERE item_key = ANY($1::text[])', [L.ALL_KEYS])).rows.map(r => r.item_key));
    check(L.RARITIES.every(r => L.POOL[r].some(k => have.has(k))) && L.ALL_KEYS.every(k => have.has(k)), 'every piece in the table is an item this database has');
    const d = await dungeon('purple');
    await D.start(a.id, d.id, a.cits);
    await move(a, 'f'); let w = await D.adminWin(a.id);
    check(w.run.chests.length === 0 && !(w.found && w.found.chest), 'an ordinary fight leaves no chest');
    let r = await move(a, 't1');
    const want1 = L.roll('wooden', 'purple', [seed, a.sid, 0, 't1', 'wooden'], have);
    const c1 = r.body.found && r.body.found.chest;
    check(r.status === 200 && c1 && c1.kind === 'wooden' && c1.item === want1.item && c1.rarity === want1.rarity && c1.seen === false && c1.id === '0:t1' && c1.chest.name === 'Wooden chest' && c1.name && c1.icon
      && c1.reel.length >= 16 && c1.reel[c1.reel.length - 1].rarity === c1.rarity && c1.reel.every(x => x.icon && L.RARITIES.includes(x.rarity)) && !c1.reel.some(x => x.item)
      && r.body.run.loot.items.some(i => i.item === c1.item) && r.body.run.chests.length === 1
      && c1.about && typeof c1.about.says === 'string' && c1.about.says.length > 5 && c1.about.stats && typeof c1.about.stats === 'object' && 'slot' in c1.about,
      'one treasure room in three holds a wooden chest: what it holds is the table\'s roll for that room and town, and it is carried from that moment', c1 && `${c1.rarity} ${c1.name}`);
    r = await move(a, 't2');
    check(r.status === 200 && !r.body.found.chest && r.body.run.chests.length === 1, 'the next treasure room holds none');
    r = await api(a, 'POST', '/api/dungeons/run/chest', { run_id: r.body.run.id, id: '0:t1' });
    check(r.status === 200 && r.body.run.chests[0].seen === true && r.body.run.loot.items.some(i => i.item === c1.item) && (await api(a, 'POST', '/api/dungeons/run/chest', { run_id: 1, id: '0:t1' })).status === 404,
      'once the screen has opened it, it is marked seen; that changes nothing it holds, and another town\'s run cannot be touched');
    await move(a, 'r'); await api(a, 'POST', '/api/dungeons/run/choose', { option: 'rest' });
    await move(a, 'e'); w = await D.adminWin(a.id);
    const want2 = L.roll('iron', 'purple', [seed, a.sid, 0, 'e', 'iron'], have), c2 = w.run.chests[1];
    check(c2 && c2.kind === 'iron' && c2.item === want2.item && c2.rarity === want2.rarity && !c2.seen && w.run.loot.items.some(i => i.item === c2.item), 'an elite leaves an iron-bound chest', c2 && `${c2.rarity} ${c2.name}`);
    await move(a, 'boss'); w = await D.adminWin(a.id);
    const want3 = L.roll('gilded', 'purple', [seed, a.sid, 0, 'boss', 'gilded'], have), c3 = w.run.chests[2];
    const kept = w.run.result.kept.items.map(i => i.item_key || i.item);
    check(w.run.status === 'cleared' && c3 && c3.kind === 'gilded' && c3.item === want3.item && c3.rarity === want3.rarity && !c3.seen && [c1.item, c2.item, c3.item].every(k => kept.includes(k)) && w.run.chests.filter(c => !c.seen).length === 2,
      'the boss leaves a gilded chest, and the run ends with all three pieces among what came home; the two not yet opened still wait', c3 && `${c3.rarity} ${c3.name}`);
    r = await api(a, 'POST', '/api/dungeons/run/chest', { run_id: w.run.id, id: 'all' });
    check(r.status === 200 && r.body.last && r.body.last.chests.every(c => c.seen), 'a finished run\'s chests can still be opened and marked');
    for (const k of new Set([c1.item, c2.item, c3.item])) { const n = (await q('SELECT COALESCE(SUM(quantity),0)::int AS n FROM inventory_items WHERE settlement_id=$1 AND item_key=$2', [a.sid, k])).rows[0].n; if (n < 1) check(false, `the town has ${k} in its stores`); }
    check(true, 'and the town has the pieces in its stores');
    r = await api(a, 'GET', '/api/dungeons/loot');
    check(r.status === 200 && r.body.table.length === 3 && r.body.rarities.join() === L.RARITIES.join() && r.body.luck === 1, 'the table can be read by the game');

    console.log('A different town, the same dungeon');
    const b = await player('Other');
    await D.start(b.id, d.id, b.cits);
    await move(b, 'f'); await D.adminWin(b.id);
    r = await move(b, 't1');
    const wantB = L.roll('wooden', 'purple', [seed, b.sid, 0, 't1', 'wooden'], have);
    check(r.body.found.chest && r.body.found.chest.item === wantB.item, 'its chest is rolled for it, not copied', `${c1.name} / ${r.body.found.chest && r.body.found.chest.name}`);

    console.log('A gold star');
    const star = (p, id, on) => api(p, 'POST', `/api/citizens/${id}/star`, { on });
    r = await star(a, a.cits[2], true);
    const listed = (await api(a, 'GET', '/api/citizens')).body.citizens;
    check(r.status === 200 && r.body.starred === true && listed.find(c => c.id === a.cits[2]).starred === true && listed.filter(c => c.starred).length === 1, 'a citizen can be starred, and the town\'s list says who is');
    check((await star(a, a.cits[2], false)).body.starred === false && (await star(a, b.cits[0], true)).status === 404 && (await api(a, 'GET', '/api/citizens')).body.citizens.every(c => !c.starred), 'and unstarred; another town\'s citizen cannot be');
  } finally {
    await TU.setSwitch('dungeons.on', wasOn);
  }
  await pool.end();
}

(async () => {
  part1();
  if (process.env.DATABASE_URL) await part2(); else console.log('\n(no DATABASE_URL: the table only)');
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
