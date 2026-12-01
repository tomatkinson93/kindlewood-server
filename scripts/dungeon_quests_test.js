// Dungeons from the tavern's board: contracts, The Lantern Road, and rumours
// (docs/DUNGEONS.md §19; lib/dungeon_quests.js).
//   node scripts/dungeon_quests_test.js                         the catalogue (no database)
//   DATABASE_URL=… QUEST_TEST_BASE=http://localhost:3999 node scripts/dungeon_quests_test.js      and whole runs through the routes
'use strict';
const jwt = require('jsonwebtoken');
let pass = 0, fail = 0;
const check = (ok, name, extra) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra != null && extra !== '' ? ' — ' + extra : '')); ok ? pass++ : fail++; };

const Q = require('../lib/dungeon_quests');
const DEFS = require('../lib/dungeon_defs');
const F = require('../lib/tactics_foes');
const EV = require('../lib/dungeon_events');
const GEN = require('../lib/dungeon_gen');

function part1() {
  console.log('The catalogue');
  check(Q.CHAPTERS.length === 3 && Q.CHAPTERS.every(c => DEFS.checkStory(c.layout).length === 0), 'The Lantern Road is three chapters, and each keeps the path rules',
    Q.CHAPTERS.map(c => DEFS.checkStory(c.layout).join('; ')).filter(Boolean).join(' | '));
  const rooms = Q.CHAPTERS.flatMap(c => c.layout.floors.flatMap(f => f.rooms));
  const foes = rooms.flatMap(r => [...(r.enemies || []), ...((r.groups && r.groups.small) || []), ...((r.groups && r.groups.hard) || [])]);
  check(foes.length > 60 && foes.every(k => F.FOES[k]) && rooms.filter(r => r.type === 'event').every(r => EV.EVENTS[r.event] && r.groups && r.groups.small.length && r.groups.hard.length && r.loot),
    'every creature in it is one the board knows, and every event room has its event, its two fights and its treasure');
  const bosses = Q.CHAPTERS.map(c => c.layout.floors[c.layout.floors.length - 1].rooms.find(r => r.type === 'boss').enemies.find(k => F.FOES[k].rank === 'boss'));
  check(bosses.join() === 'redtooth,old_snapjaw,hollow_king' && Q.CHAPTERS.map(c => c.layout.tier).join() === 'green,yellow,orange' && Q.CHAPTERS.map(c => c.layout.floors.length).join() === '1,1,2'
    && Q.CHAPTERS.every(c => F.FOES[bosses[Q.CHAPTERS.indexOf(c)]].lands.includes(c.layout.terrain)),
    'the chapters climb: an easy one, a moderate one and a hard one of two floors, each ending in the boss of its land', bosses.join(', '));
  check(Q.CHAPTERS.every((c, i) => c.reward.wealth > 0 && c.reward.items.length === 1 && c.tiles >= 3 && c.outro && c.pitch && (i === 0 || c.reward.wealth > Q.CHAPTERS[i - 1].reward.wealth) && !!c.last === (i === 2))
    && Q.STORY.honour === 'the Lantern-keepers', 'each chapter pays wealth and one fixed item, more each time; the last gives the party a name');
  const a = Q.contractFor(7, '2026-11-30', Q.SLOTS[0]), a2 = Q.contractFor(7, '2026-11-30', Q.SLOTS[0]), b = Q.contractFor(7, '2026-12-01', Q.SLOTS[0]), c = Q.contractFor(8, '2026-11-30', Q.SLOTS[0]);
  check(JSON.stringify(a) === JSON.stringify(a2) && (JSON.stringify(a) !== JSON.stringify(b) || JSON.stringify(a) !== JSON.stringify(c)), 'a day\'s contract is the same whenever it is asked for, and differs by day and by town');
  const seen = { easy: new Set(), hard: new Set() }; let far = true, lands = new Set();
  for (let i = 0; i < 400; i++) for (const s of Q.SLOTS) { const x = Q.contractFor(i, '2026-11-30', s); seen[s.key].add(x.tier); lands.add(x.terrain); if (x.tiles < Q.TILES[0] || x.tiles > Q.TILES[1] || !GEN.LANDS.includes(x.terrain)) far = false; }
  check([...seen.easy].sort().join() === 'green,yellow' && [...seen.hard].sort().join() === 'orange,purple,red' && far && lands.size === GEN.LANDS.length,
    'the easier contract is green or yellow, the harder orange, red or purple; each is three to eight tiles off, in any land');
  check(DEFS.TIER_ORDER.every((t, i) => Q.PAY[t] > 0 && (i === 0 || Q.PAY[t] > Q.PAY[DEFS.TIER_ORDER[i - 1]])) && require('../lib/tuning').LIFE_KEYS.DUNGEON_RUMOUR_COST.default === 25,
    'a contract pays more the higher its skull, and a rumour\'s price is a number Dev Tools can change');
}

async function part2() {
  const BASE = process.env.QUEST_TEST_BASE || 'http://localhost:3000';
  const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
  const { pool } = require('../db');
  const q = (t, p) => pool.query(t, p);
  const D = require('../lib/dungeons');
  const M = require('../lib/dungeon_map');
  const TU = require('../lib/tuning');
  const RUN = Date.now().toString(36);
  let seq = 0;
  async function player(name, at, wealth = 1000) {
    const username = `${name}_${RUN}_${seq++}`;
    const u = (await q("INSERT INTO users (username, email, password_hash, species) VALUES ($1,$2,'x','Mice') RETURNING id", [username, `${username}@t.l`])).rows[0];
    const s = (await q(`INSERT INTO settlements (user_id, name, world_version, tier, wealth, food, timber, stone, metal, tile_q, tile_r, last_tick)
                        VALUES ($1,$2,2,'village',$5,1000,1000,1000,1000,$3,$4,NOW()) RETURNING id`, [u.id, username, at ? at.q : 9000 + (Date.now() % 100000) + seq * 40, at ? at.r : 0, wealth])).rows[0];
    const cits = [];
    for (let i = 0; i < 6; i++) cits.push((await q(
      `INSERT INTO citizens (settlement_id, name, gender, role, stats, skills, life_stage) VALUES ($1,$2,'female',$3,$4,$5,'adult') RETURNING id`,
      [s.id, `${name}${i}${RUN}`, i === 0 ? 'soldier' : 'idle', JSON.stringify({ strength: 30, agility: 14, endurance: 20, intelligence: 12, charisma: 10 }), JSON.stringify({ combat: 8 })])).rows[0].id);
    return { id: u.id, sid: s.id, cits, username, token: jwt.sign({ userId: u.id, username, species: 'Mice' }, SECRET) };
  }
  const api = async (p, method, pth, body) => {
    const r = await fetch(BASE + pth, { method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const board = async p => (await api(p, 'GET', '/api/dungeons/quests')).body;
  const accept = (p, key, ids) => api(p, 'POST', '/api/dungeons/quests/accept', { key, citizen_ids: ids });
  const arrive = async p => { await q(`UPDATE dungeon_runs SET arrives_at = NOW() - interval '1 second' WHERE settlement_id=$1 AND status='travelling'`, [p.sid]); return D.arrivals(p.sid); };
  const walkHome = async p => { await q(`UPDATE dungeon_runs SET home_at = NOW() - interval '1 second', meet = NULL WHERE settlement_id=$1 AND owed IS NOT NULL`, [p.sid]); return D.arrivals(p.sid); };      // (a walk that meets nothing)
  const wealthOf = async p => Number((await q('SELECT wealth FROM settlements WHERE id=$1', [p.sid])).rows[0].wealth);
  const has = async (p, item) => Number((await q('SELECT COALESCE(SUM(quantity),0)::int AS n FROM inventory_items WHERE settlement_id=$1 AND item_key=$2', [p.sid, item])).rows[0].n);
  // Walk a run to its end, every fight won outright (Dev Tools' "win the open fight").
  async function clear(p) {
    let v = (await D.current(p.id)).run;
    for (let g = 0; g < 80 && v && v.status === 'active'; g++) {
      if (v.pending && v.pending.kind === 'battle') { v = (await D.adminWin(p.id)).run; continue; }
      if (v.pending && v.pending.kind === 'omen') { v = (await D.choose(p.id, 'omen:0')).run; continue; }
      if (v.pending && v.pending.kind === 'event') { v = (await D.choose(p.id, (v.pending.options.find(o => o.kind === 'certain' && !o.disabled && !/fight/.test(o.text)) || v.pending.options.find(o => !o.disabled)).key)).run; continue; }
      if (v.pending) { v = (await D.choose(p.id, (v.pending.options || []).some(o => o.key === 'deeper') ? 'deeper' : 'rest')).run; continue; }
      if (!v.moves.length) break;
      v = (await D.move(p.id, v.moves[0])).run;
    }
    return (await D.current(p.id)).last || v;
  }
  // The board turns over: today's rows become an earlier day's.
  const nextDay = async p => q(`UPDATE dungeons SET quest_key = regexp_replace(quest_key, ':\\d{4}-\\d\\d-\\d\\d', ':2000-01-0' || (1 + (random() * 8)::int)::text || 'x' || id::text), expires_at = NOW() - interval '1 minute' WHERE source='quest' AND settlement_id=$1`, [p.sid]);

  const wasOn = await TU.switchOn('dungeons.on');
  await TU.setSwitch('dungeons.on', true);
  const mine = [];
  try {
    console.log('The board');
    const a = await player('Quest'); mine.push(a);
    let b = await board(a);
    const [easy, hard] = b.contracts || [];
    check(b.ok && b.contracts.length === 2 && ['green', 'yellow'].includes(easy.tier) && ['orange', 'red', 'purple'].includes(hard.tier) && b.contracts.every(c => c.kind === 'contract' && c.state === 'open'
      && c.reward.wealth === Q.PAY[c.tier] && c.tiles >= 3 && c.tiles <= 8 && c.walk_secs === c.tiles * D.CONFIG.WALK_SECS && c.name && c.boss && c.floors >= 1 && c.who && c.band && c.suggested_party),
      'two contracts a day: an easier and a harder one, each with its skull, how far off it is, who is paying and what a clear pays', b.contracts && b.contracts.map(c => `${c.skull} ${c.name} ${c.tiles} tiles +${c.reward.wealth}`).join(' | '));
    const st = b.story, ch1 = st && st.chapters[0];
    check(st && st.title === 'The Lantern Road' && st.chapters.length === 3 && st.chapters.map(c => c.state).join() === 'open,locked,locked' && !st.done && ch1.card && ch1.card.kind === 'story' && ch1.card.tier === 'green'
      && ch1.card.title === 'The Lantern Road: The Dark Mile' && ch1.card.reward.wealth === 50 && ch1.card.reward.items[0].item_key === 'brass_lantern' && ch1.card.tiles === 4 && ch1.pitch && !st.chapters[1].card && !st.chapters[1].pitch,
      'The Lantern Road: its first chapter is on the board with what it pays; the others are named but closed');
    check(b.rumour && b.rumour.cost === 25 && b.rumour.heard === null && b.rumour.far === M.FAR && b.rotates_at && new Date(b.rotates_at) > new Date() && b.in_dungeon === null, 'and a rumour can be bought, once a day');
    const again = await board(a);
    const rows = (await q(`SELECT count(*)::int AS n FROM dungeons WHERE source='quest' AND settlement_id=$1`, [a.sid])).rows[0].n;
    check(again.contracts.map(c => c.dungeon_id).join() === b.contracts.map(c => c.dungeon_id).join() && again.story.chapters[0].card.dungeon_id === ch1.card.dungeon_id && rows === 4 && again.lesson.card.dungeon_id === b.lesson.card.dungeon_id, 'looking again makes nothing new: the same four dungeons (two contracts, the chapter, the first lesson)');
    const other = await player('Other'); mine.push(other);
    const ob = await board(other);
    check(ob.contracts.every(c => !b.contracts.some(x => x.dungeon_id === c.dungeon_id)) && (await D.start(other.id, easy.dungeon_id, other.cits.slice(0, 4)).then(() => false, e => e.status === 404))
      && (await accept(other, easy.key, other.cits.slice(0, 4))).status === 200 && (await q(`DELETE FROM dungeon_runs WHERE settlement_id=$1 RETURNING id`, [other.sid])).rowCount === 1,
      'each town has contracts of its own, and cannot walk into another town\'s');

    console.log('A contract');
    check((await accept(a, 'contract:1999-01-01:easy', a.cits.slice(0, 4))).status === 404 && (await accept(a, easy.key, [])).status === 400, 'only what is on the board today can be taken, and it needs a party');
    let r = await accept(a, easy.key, a.cits.slice(0, 4));
    let v = r.body.run;
    check(r.status === 200 && v.status === 'travelling' && v.walk_secs === easy.walk_secs && v.can_recall && v.dungeon.source === 'quest' && v.dungeon.quest && v.dungeon.quest.kind === 'contract' && v.dungeon.quest.reward.wealth === Q.PAY[easy.tier] && !v.dungeon.test,
      'the party sets out on foot: the quest says how far, and it can be called back on the road', `${v.walk_secs}s`);
    b = await board(a);
    check(b.contracts[0].state === 'underway' && b.in_dungeon === easy.dungeon_id && (await accept(a, hard.key, a.cits.slice(4))).status === 400, 'the board shows it under way, and the town sends one party at a time');
    r = await api(a, 'POST', '/api/dungeons/run/recall');
    await walkHome(a);
    b = await board(a);
    check(r.status === 200 && b.contracts[0].state === 'open' && b.in_dungeon === null, 'called back, they walk home and the contract is still on the board');
    await accept(a, easy.key, a.cits.slice(0, 4)); await arrive(a);
    v = (await D.current(a.id)).run;
    check(v.status === 'active' && v.pending && v.pending.kind === 'omen', 'at the door the party draws its omen, like any dungeon');
    const w0 = await wealthOf(a);
    r = await api(a, 'POST', '/api/dungeons/run/leave');
    v = r.body.run || (await D.current(a.id)).last;
    await walkHome(a);
    b = await board(a);
    check(v.status === 'left' && v.result.quest && v.result.quest.kind === 'contract' && v.result.quest.paid === null && await wealthOf(a) === w0 && b.contracts[0].state === 'spent' && b.contracts[0].ending === 'left'
      && (await accept(a, easy.key, a.cits.slice(0, 4))).status === 400, 'turning back pays nothing, and the contract is spent: one go at each');
    r = await accept(a, hard.key, a.cits.slice(0, 4)); await arrive(a);
    v = await clear(a);
    const paid = v.result && v.result.quest && v.result.quest.paid;
    check(v.status === 'cleared' && paid && paid.wealth === Q.PAY[hard.tier] && v.result.kept.wealth >= Q.PAY[hard.tier] && v.walking_home && await wealthOf(a) === w0, 'a clear pays the contract on top of what was found, and it is carried home with the rest', `+${paid && paid.wealth} of ${v.result.kept.wealth}`);
    await walkHome(a);
    const news = (await q(`SELECT message FROM settlement_events WHERE settlement_id=$1 AND type='dungeon' ORDER BY id DESC LIMIT 1`, [a.sid])).rows[0];
    b = await board(a);
    check(await wealthOf(a) === w0 + v.result.kept.wealth && news && /The contract paid \d+ wealth/.test(news.message) && b.contracts[1].state === 'done', 'home, the town has it, and the news says what the contract paid', news && news.message.slice(-60));

    console.log('The Lantern Road');
    r = await accept(a, ch1.card.key, a.cits.slice(0, 4));
    check(r.status === 200 && r.body.run.walk_secs === 4 * D.CONFIG.WALK_SECS && r.body.run.dungeon.name === 'The Hollow by the Dark Mile' && r.body.run.dungeon.quest.chapter === 1 && r.body.run.dungeon.quest.of === 3, 'the first chapter is four tiles off');
    await arrive(a);
    r = await api(a, 'POST', '/api/dungeons/run/leave'); await walkHome(a);
    b = await board(a);
    check(b.story.chapters[0].state === 'tomorrow' && (await accept(a, ch1.card.key, a.cits.slice(0, 4))).status === 400, 'a chapter that goes badly is closed for the day');
    await nextDay(a);
    b = await board(a);
    const retry = b.story.chapters[0];
    check(retry.state === 'open' && retry.card.dungeon_id !== ch1.card.dungeon_id && b.contracts.every(c => c.state === 'open'), 'when the board turns over the chapter is on it again, with new contracts beside it');
    const lantern0 = await has(a, 'brass_lantern'), w1 = await wealthOf(a);
    await accept(a, retry.card.key, a.cits.slice(0, 4)); await arrive(a);
    v = await clear(a);
    const sq = v.result && v.result.quest;
    check(v.status === 'cleared' && sq && sq.kind === 'story' && sq.chapter === 1 && sq.paid.wealth === 50 && sq.paid.items[0].item_key === 'brass_lantern' && /brought Maren the lamplighter home/.test(sq.outro) && !sq.honour
      && v.result.kept.items.some(i => i.item_key === 'brass_lantern'), 'cleared, it pays its wealth and its lantern, and says how the chapter ended');
    await walkHome(a);
    b = await board(a);
    const chron = (await q(`SELECT text FROM chronicle WHERE settlement_id=$1 AND text LIKE '%Maren the lamplighter home%'`, [a.sid]).catch(() => ({ rows: [] }))).rows;
    check(await has(a, 'brass_lantern') === lantern0 + 1 && await wealthOf(a) === w1 + v.result.kept.wealth && b.story.chapters.map(c => c.state).join() === 'done,open,locked' && b.story.chapters[1].card.title === 'The Lantern Road: The Drowned Lamps'
      && b.story.chapters[1].card.tier === 'yellow' && chron.length === 1, 'home, the lantern is in the stores, the chronicle tells it in the story\'s words, and the second chapter opens');
    await accept(a, b.story.chapters[1].card.key, a.cits.slice(0, 4)); await arrive(a); v = await clear(a); await walkHome(a);
    b = await board(a);
    check(v.status === 'cleared' && b.story.chapters.map(c => c.state).join() === 'done,done,open' && b.story.chapters[2].card.floors === 2 && b.story.chapters[2].card.reward.items[0].item_key === 'everburning_lantern', 'the second, and the third opens: two floors, and the Everburning Lantern');
    await accept(a, b.story.chapters[2].card.key, a.cits.slice(0, 4)); await arrive(a); v = await clear(a); await walkHome(a);
    b = await board(a);
    const last = (await q(`SELECT text FROM chronicle WHERE settlement_id=$1 AND text LIKE '%the Lantern-keepers%'`, [a.sid]).catch(() => ({ rows: [] }))).rows;
    check(v.status === 'cleared' && v.result.quest.honour === 'the Lantern-keepers' && b.story.done && b.story.chapters.every(c => c.state === 'done' && !c.card) && await has(a, 'everburning_lantern') >= 1 && last.length === 1,
      'the last chapter gives the party its name in the chronicle, and the road is done for this town', last[0] && last[0].text.slice(-70));
    await nextDay(a);
    b = await board(a);
    check(b.story.done && b.story.chapters.every(c => c.state === 'done') && (await q(`SELECT count(*)::int AS n FROM dungeons WHERE source='quest' AND settlement_id=$1 AND quest_key LIKE 'story:%' AND expires_at > NOW()`, [a.sid])).rows[0].n === 0,
      'and it stays done when the board turns over: no chapter is put up again');
    const rs = await Q.reset(a.id, { story: true });
    check(rs.story.chapters.map(c => c.state).join() === 'open,locked,locked' && !rs.story.done, 'Dev Tools can start the road again from its first chapter');

    console.log('A rumour');
    const free = (await q(
      `SELECT t.q, t.r FROM tiles t
        WHERE NOT EXISTS (SELECT 1 FROM settlements s WHERE s.tile_q=t.q AND s.tile_r=t.r)
          AND NOT EXISTS (SELECT 1 FROM npc_settlements n WHERE n.tile_q=t.q AND n.tile_r=t.r)
          AND NOT EXISTS (SELECT 1 FROM outposts o WHERE o.tile_q=t.q AND o.tile_r=t.r)
        ORDER BY md5(t.q::text || ',' || t.r::text || $1) LIMIT 1`, [RUN])).rows[0];
    const off = await player('Off'); mine.push(off);
    check((await api(off, 'POST', '/api/dungeons/quests/rumour')).status === 400 && (await board(off)).rumour.on_map === false, 'a town that is not on the map hears nothing');
    const poor = await player('Poor', null, 5); mine.push(poor);
    await q('UPDATE settlements SET tile_q=$2, tile_r=$3 WHERE id=$1', [poor.sid, free.q, free.r]);
    r = await api(poor, 'POST', '/api/dungeons/quests/rumour');
    check(r.status === 400 && /costs 25 wealth/.test(r.body.error) && await wealthOf(poor) === 5, 'a round costs 25 wealth, and a town without it is not charged');
    await q('UPDATE settlements SET tile_q=$2, tile_r=0 WHERE id=$1', [poor.sid, 9000 + poor.sid * 40]);
    const t = await player('Rum', free); mine.push(t);
    const before = (await api(t, 'GET', '/api/dungeons')).body.dungeons.map(d => d.id);
    r = await api(t, 'POST', '/api/dungeons/quests/rumour');
    const heard = r.body.dungeon;
    check(r.status === 200 && heard && heard.distance > M.REACH && heard.distance <= M.FAR && heard.in_reach && heard.rumour && heard.walk_secs === heard.distance * D.CONFIG.WALK_SECS && !before.includes(heard.id)
      && await wealthOf(t) === 975 && r.body.rumour.heard && r.body.rumour.heard.dungeon_id === heard.id && /tavern/.test(r.body.message),
      'the rumour is of a dungeon further off than word usually travels, and the town may walk there', heard && `${heard.skull} ${heard.name}, ${heard.distance} tiles`);
    const list = (await api(t, 'GET', '/api/dungeons')).body.dungeons, onList = list.find(d => d.id === heard.id);
    check(onList && onList.in_reach && onList.rumour && list.filter(d => !d.rumour).every(d => d.in_reach === (d.distance <= M.REACH)) && (await api(t, 'POST', '/api/dungeons/quests/rumour')).status === 400 && await wealthOf(t) === 975,
      'it is on the town\'s map and list from then on; there is one rumour a day');
    r = await api(t, 'POST', `/api/dungeons/${heard.id}/enter`, { citizen_ids: t.cits.slice(0, 4) });
    check(r.status === 200 && r.body.run.status === 'travelling' && r.body.run.walk_secs === heard.walk_secs, 'a party can be sent: the walk is as long as the road', `${r.body.run && r.body.run.walk_secs}s`);
    const far = await player('Far', free); mine.push(far);      // (the same tile, for the test: it has heard nothing)
    const fl = (await api(far, 'GET', '/api/dungeons')).body.dungeons.find(d => d.id === heard.id);
    check((!fl || !fl.in_reach) && (await api(far, 'POST', `/api/dungeons/${heard.id}/enter`, { citizen_ids: far.cits.slice(0, 4) })).status === 400, 'a town that did not hear it cannot walk that far');
  } finally {
    await TU.setSwitch('dungeons.on', wasOn);
    for (const p of mine) {
      await q('DELETE FROM dungeon_runs WHERE settlement_id=$1', [p.sid]).catch(() => {});
      await q(`DELETE FROM dungeons WHERE source='quest' AND settlement_id=$1`, [p.sid]).catch(() => {});
      await q('UPDATE settlements SET tile_q=$2, tile_r=0 WHERE id=$1', [p.sid, 9000 + p.sid * 40]).catch(() => {});
    }
  }
  await pool.end();
}

(async () => {
  part1();
  if (process.env.DATABASE_URL) await part2(); else console.log('\n(no DATABASE_URL: the catalogue only)');
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
