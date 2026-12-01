// The teaching dungeon: The Cellar Under the Hill (docs/DUNGEONS.md §26; lib/dungeon_quests.js LESSON).
//   node scripts/dungeon_lesson_test.js                         what it is (no database)
//   DATABASE_URL=… QUEST_TEST_BASE=http://localhost:3999 node scripts/dungeon_lesson_test.js      and whole runs through the routes
'use strict';
const jwt = require('jsonwebtoken');
let pass = 0, fail = 0;
const check = (ok, name, extra) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra != null && extra !== '' ? ' — ' + extra : '')); ok ? pass++ : fail++; };

const Q = require('../lib/dungeon_quests');
const DEFS = require('../lib/dungeon_defs');
const F = require('../lib/tactics_foes');
const T = require('../lib/tactics_setup');
const E = require('../lib/tactics_engine');

function part1() {
  console.log('What it is');
  const L = Q.LESSON, rooms = L.layout.floors[0].rooms;
  check(DEFS.checkStory(L.layout).length === 0 && L.layout.floors.length === 1 && rooms.length === 5 && L.layout.tier === 'green' && L.layout.safe === true && L.layout.story === true,
    'one floor of five rooms at the easiest skull, a safe place, and it keeps the path rules', DEFS.checkStory(L.layout).join('; '));
  check(rooms.map(r => r.type).join() === 'fight,fight,rest,treasure,boss' && rooms.every((r, i) => r.step === i + 1 && (r.next || []).length === (i === 4 ? 0 : 1)), 'a straight path: two fights, a rest, a treasure room, and the last room');
  check(rooms.every(r => r.lesson && r.lesson.title && r.lesson.text.length > 80 && r.lesson.text.length < 480) && new Set(rooms.map(r => r.lesson.title)).size === 5, 'every room teaches one thing, in a few lines', rooms.map(r => r.lesson.title).join(' · '));
  const words = rooms.map(r => r.lesson.text).join(' ');
  check(/blue tiles/.test(words) && /End turn/.test(words) && /from behind half as much again/.test(words) && /higher ground/.test(words) && /which way they face/.test(words) && /rest room mends the party once/.test(words) && /chest/.test(words) && /Defend/.test(words) && /Abilities/.test(words) && /changes at half health/.test(words),
    'between them: walking and striking, sides and backs, height, facing, resting, chests, abilities, Defend, and what a real boss adds');
  const foes = rooms.flatMap(r => r.enemies || []);
  check(foes.length === 5 && foes.every(k => F.FOES[k] && F.FOES[k].rank !== 'boss' && F.FOES[k].rank !== 'elite') && rooms.filter(r => r.enemies).every(r => r.boost && r.boost.hp < 0 && r.boost.str < 0), 'its foes are ordinary brigands, and feebler than anywhere else; no real boss is down there', foes.join(', '));
  const rat = T.foeUnit(F.foe('rat_cutpurse'), 0, 'green', null), weak = T.foeUnit(F.foe('rat_cutpurse'), 0, 'green', rooms[0].boost);
  check(weak.maxHp < rat.maxHp * 0.75 && weak.abilities[0].dmg < rat.abilities[0].dmg, 'the first rat has less health and a weaker bite than a rat of an easy dungeon', `${rat.maxHp} → ${weak.maxHp} health, ${rat.abilities[0].dmg} → ${weak.abilities[0].dmg} a bite`);
  check(rooms[1].land === 'hills' && rooms[4].land === 'forest' && rooms[3].chest === 'wooden' && E.LANDS.hills && E.LANDS.forest, 'the second fight is on a hill and the last among trees, so there is high ground and cover to learn on; the treasure room holds a chest for certain');
  check(L.tiles === 1 && L.reward.wealth === 30 && L.reward.items.map(i => `${i.item}x${i.qty}`).join() === 'bandagex2,torchx1' && L.outro && L.pitch && L.giver, 'it is a short walk off, and a clear pays a little wealth and the first supplies');
}

async function part2() {
  const BASE = process.env.QUEST_TEST_BASE || 'http://localhost:3000';
  const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
  const { pool, withTransaction } = require('../db');
  const q = (t, p) => pool.query(t, p);
  const D = require('../lib/dungeons');
  const TU = require('../lib/tuning');
  const RUN = Date.now().toString(36);
  let seq = 0;
  async function player(name) {
    const username = `${name}_${RUN}_${seq++}`;
    const u = (await q("INSERT INTO users (username, email, password_hash, species) VALUES ($1,$2,'x','Mice') RETURNING id", [username, `${username}@t.l`])).rows[0];
    const s = (await q(`INSERT INTO settlements (user_id, name, world_version, tier, wealth, food, timber, stone, metal, tile_q, tile_r, last_tick)
                        VALUES ($1,$2,2,'village',1000,1000,1000,1000,1000,$3,0,NOW()) RETURNING id`, [u.id, username, 9000 + (Date.now() % 100000) + seq * 40])).rows[0];
    const cits = [];
    for (let i = 0; i < 4; i++) cits.push((await q(`INSERT INTO citizens (settlement_id, name, gender, role, stats, skills, life_stage) VALUES ($1,$2,'female',$3,$4,$5,'adult') RETURNING id`,
      [s.id, `${name}${i}${RUN}`, i === 0 ? 'soldier' : 'idle', JSON.stringify({ strength: 30, agility: 14, endurance: 20, intelligence: 12, charisma: 10 }), JSON.stringify({ combat: 8 })])).rows[0].id);
    return { id: u.id, sid: s.id, cits, token: jwt.sign({ userId: u.id, username, species: 'Mice' }, SECRET) };
  }
  const api = async (p, method, pth, body) => {
    const r = await fetch(BASE + pth, { method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const board = async p => (await api(p, 'GET', '/api/dungeons/quests')).body;
  const accept = (p, key, ids) => api(p, 'POST', '/api/dungeons/quests/accept', { key, citizen_ids: ids });
  const arrive = async p => { await q(`UPDATE dungeon_runs SET arrives_at = NOW() - interval '1 second' WHERE settlement_id=$1 AND status='travelling'`, [p.sid]); return D.arrivals(p.sid); };
  const walkHome = async p => { await q(`UPDATE dungeon_runs SET home_at = NOW() - interval '1 second' WHERE settlement_id=$1 AND owed IS NOT NULL`, [p.sid]); return D.arrivals(p.sid); };
  const wealthOf = async p => Number((await q('SELECT wealth FROM settlements WHERE id=$1', [p.sid])).rows[0].wealth);
  const has = async (p, item) => Number((await q('SELECT COALESCE(SUM(quantity),0)::int AS n FROM inventory_items WHERE settlement_id=$1 AND item_key=$2', [p.sid, item])).rows[0].n);
  const injuries = async p => Number((await q(`SELECT (SELECT COUNT(*) FROM citizen_events WHERE settlement_id=$1 AND event_type='injury')::int + (SELECT COUNT(*) FROM citizens WHERE settlement_id=$1 AND died_at IS NOT NULL)::int AS n`, [p.sid])).rows[0].n);
  // The open fight on the board is lost: everyone of the party down, as the last blow would leave it.
  async function lose(p) {
    const hook = await withTransaction(async client => {
      const row = (await client.query(`SELECT * FROM tactics_battles WHERE settlement_id=$1 AND status='active' AND source='dungeon' ORDER BY id DESC LIMIT 1 FOR UPDATE`, [p.sid])).rows[0];
      const { state } = E.replay(row.setup, row.actions);
      for (const u of state.units) if (u.side === 'player') { u.hp = 0; u.down = true; u.fell = true; }
      state.status = 'defeat';
      await client.query(`UPDATE tactics_battles SET status='defeat', result=$2, ended_at=NOW(), updated_at=NOW() WHERE id=$1`, [row.id, JSON.stringify({ ...E.resultOf(state), by: 'test' })]);
      return { setup: row.setup, hook: await D.boardResolved(client, row, state) };
    });
    await D.afterBoard(hook.hook);
    return hook.setup;
  }

  const wasOn = await TU.switchOn('dungeons.on');
  await TU.setSwitch('dungeons.on', true);
  try {
    console.log('On the board');
    const a = await player('Learn');
    let b = await board(a);
    const les = b.lesson, card = les && les.card;
    check(b.ok && les && les.done === false && les.tried === 0 && les.title === 'The Cellar Under the Hill' && les.pitch && les.giver && les.teaches.length === 5 && card && card.kind === 'lesson' && card.state === 'open' && card.tier === 'green'
      && card.tiles === 1 && card.walk_secs === D.CONFIG.WALK_SECS && card.reward.wealth === 30 && card.reward.items.map(i => i.item_key).join() === 'bandage,torch' && card.floors === 1,
      'a new town\'s board offers the first lesson: what it teaches, how near it is and what a clear pays', card && `${card.title} · ${card.tiles} tile · +${card.reward.wealth}`);
    check(b.contracts.length === 2 && b.story.chapters[0].state === 'open', 'the contracts and the story are there beside it as before');
    const again = await board(a);
    check(again.lesson.card.dungeon_id === card.dungeon_id, 'asking again shows the same dungeon, not another');

    console.log('Driven out, and nobody hurt');
    let r = await accept(a, card.key, a.cits);
    check(r.status === 200 && r.body.run.status === 'travelling', 'a party is sent, and walks there');
    await arrive(a);
    let v = (await D.current(a.id)).run;
    check(v.status === 'active' && v.dungeon.safe === true && v.dungeon.quest && v.dungeon.quest.kind === 'lesson' && v.rooms.length === 5 && v.rooms.every(x => x.lesson && x.lesson.title && x.lesson.text) && v.pending && v.pending.kind === 'omen',
      'inside: it says it is a safe place, every room on the path says what it teaches, and an omen is drawn at the door as anywhere');
    v = (await D.choose(a.id, 'omen:0')).run;
    r = await api(a, 'POST', '/api/dungeons/run/move', { room: 'a' });
    const setup = await lose(a);
    check(setup.lesson && setup.lesson.title === 'Walking and striking' && setup.safe === true && setup.enemies.length === 1 && setup.land === 'plains', 'the first fight carries its lesson onto the board, and that nobody is hurt here');
    const lost = (await D.current(a.id)).last;
    check(lost && lost.status === 'defeat' && lost.result.rolled.length === 0 && (lost.result.injuries || []).length === 0 && (await injuries(a)) === 0, 'driven out of the cellar, nobody rolls for injury and nobody is hurt');
    await walkHome(a);
    b = await board(a);
    check(b.lesson && b.lesson.done === false && b.lesson.tried === 1 && b.lesson.card.state === 'open' && b.lesson.card.dungeon_id !== card.dungeon_id && (await D.busyCitizenIds(a.cits)).length === 0, 'it is on the board again at once: a new attempt, the same day');

    console.log('Cleared');
    const w0 = await wealthOf(a), band0 = await has(a, 'bandage'), torch0 = await has(a, 'torch');
    r = await accept(a, b.lesson.card.key, a.cits);
    await arrive(a);
    v = (await D.choose(a.id, 'omen:0')).run;
    v = (await D.move(a.id, 'a')).run; v = (await D.adminWin(a.id)).run;
    r = await api(a, 'POST', '/api/dungeons/run/move', { room: 'b' });
    const hill = (await q(`SELECT setup FROM tactics_battles WHERE settlement_id=$1 AND status='active' ORDER BY id DESC LIMIT 1`, [a.sid])).rows[0].setup;
    check(hill.land === 'hills' && hill.lesson.title === 'Sides, backs and high ground' && hill.enemies.length === 2, 'the second fight is on a hill, with its lesson');
    v = (await D.adminWin(a.id)).run;
    v = (await D.move(a.id, 'c')).run;
    check(v.pending && v.rooms.find(x => x.id === 'c').lesson.title === 'Resting', 'the rest room is a rest room like any other');
    v = (await D.choose(a.id, 'rest')).run;
    r = await api(a, 'POST', '/api/dungeons/run/move', { room: 'd' });
    check(r.status === 200 && r.body.found && r.body.found.chest && r.body.found.chest.kind === 'wooden' && r.body.run.chests.length === 1, 'the treasure room holds its wooden chest, for certain', r.body.found && r.body.found.chest && r.body.found.chest.name);
    v = (await D.move(a.id, 'boss')).run;
    const last = (await q(`SELECT setup FROM tactics_battles WHERE settlement_id=$1 AND status='active' ORDER BY id DESC LIMIT 1`, [a.sid])).rows[0].setup;
    check(last.land === 'forest' && /Defend/.test(last.lesson.text) && last.enemies.map(e => e.key).join() === 'fox_footpad,polecat_sawbones' && !last.lair, 'the last room is fought among trees against the fox and the polecat, with its lesson; no lair, no trick');
    v = (await D.adminWin(a.id)).run;
    check(v.status === 'cleared' && v.chests.length === 2 && v.chests[1].kind === 'gilded' && !v.chests[1].named && v.result.quest && v.result.quest.kind === 'lesson' && v.result.quest.paid.wealth === 30 && v.result.rolled.length === 0,
      'cleared: a gilded chest at the end like any dungeon\'s, and the lesson pays');
    await walkHome(a);
    check((await wealthOf(a)) >= w0 + 30 + 15 + 12 && (await has(a, 'bandage')) === band0 + 2 && (await has(a, 'torch')) === torch0 + 1, 'home: the wealth, two bandages and a torch are in the stores');
    const news = (await q(`SELECT message FROM settlement_events WHERE settlement_id=$1 AND type='dungeon' ORDER BY id DESC LIMIT 3`, [a.sid])).rows.map(x => x.message).join(' | ');
    const told = (await q(`SELECT text FROM chronicle WHERE settlement_id=$1 AND kind='quest' ORDER BY id DESC LIMIT 1`, [a.sid])).rows[0];
    check(/The first lesson is learned/.test(news) && told && /swept out the cellar under the hill/.test(told.text), 'the town\'s news and its chronicle say the lesson is learned');
    b = await board(a);
    check(b.lesson && b.lesson.done === true && !b.lesson.card && (await accept(a, 'lesson:2', a.cits)).status === 404, 'learned, it is off the board for good');

    console.log('Dev Tools');
    r = await api(a, 'POST', '/api/dungeons/admin/quests/reset', { story: true });
    b = await board(a);
    check((r.status === 200 || r.status === 403) && (r.status === 403 || (b.lesson.done === false && b.lesson.card && b.lesson.card.state === 'open')), 'with the story, Dev Tools puts the lesson back on the board (for one who may use them)', String(r.status));
  } finally {
    await TU.setSwitch('dungeons.on', wasOn);
  }
  await pool.end();
}

(async () => {
  part1();
  if (process.env.DATABASE_URL) await part2(); else console.log('(no DATABASE_URL: the runs through the routes were skipped)');
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
