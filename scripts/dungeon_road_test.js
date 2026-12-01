// Something met on the road home (docs/DUNGEONS.md §24; lib/dungeon_road.js).
//   node scripts/dungeon_road_test.js                         the catalogue (no database)
//   DATABASE_URL=… QUEST_TEST_BASE=http://localhost:3999 node scripts/dungeon_road_test.js      and whole walks home
'use strict';
const jwt = require('jsonwebtoken');
let pass = 0, fail = 0;
const check = (ok, name, extra) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra != null && extra !== '' ? ' — ' + extra : '')); ok ? pass++ : fail++; };

const R = require('../lib/dungeon_road');
const EV = require('../lib/dungeon_events');
const F = require('../lib/tactics_foes');
const D = require('../lib/dungeons');
const member = (id, o = {}) => ({ id, name: 'M' + id, role: 'farmer', stats: { strength: 8, agility: 8, endurance: 8, charisma: 8 }, hp: 10, max: 10, down: false, ...o });

function part1() {
  console.log('The meetings');
  const all = R.KEYS.map(k => R.MEETINGS[k]), outs = all.flatMap(m => m.options.flatMap(o => [o.then, o.win, o.lose])).filter(Boolean);
  const deep = outs.concat(outs.flatMap(o => [o.after, o.beaten]).filter(Boolean));
  check(R.KEYS.length === 5 && all.every(m => m.title && m.icon && m.text && m.options.length >= 2 && m.options.length <= 3 && new Set(m.options.map(o => o.key)).size === m.options.length),
    'five meetings, each with two or three choices');
  check(all.every(m => { const s = m.options.find(o => o.key === m.safe); return s && !s.try && s.odds == null && !s.then.fight; }) && R.KEYS.every(k => R.cautious(R.MEETINGS[k]) === R.MEETINGS[k].safe),
    'each has a cautious choice: a certain one, with no fight, which is what the party does if nobody answers');
  check(deep.every(o => !o.toll || (o.toll > 0 && o.toll <= R.MAX_TOLL)) && R.MAX_TOLL === 0.5, 'nothing takes more than half of the wealth carried');
  const fights = deep.filter(o => o.fight);
  check(fights.length >= 3 && fights.every(o => R.FOES[o.fight] && o.after && o.beaten && o.beaten.toll > 0) && Object.values(R.FOES).every(f => f.enemies.length === 3 && f.enemies.every(k => F.FOES[k])),
    'every fight is against creatures the board knows, and says what winning brings and what losing costs');
  check(deep.every(o => !o.items || o.items.every(i => require('../lib/dungeon_gen').SURE_KEYS.includes(i.item))), 'what a meeting gives is something every database has');

  console.log('How often');
  check(R.chanceFor(0.33, 4, 100) === 0.33 && R.chanceFor(0.33, 4, 200) === 0.43 && R.chanceFor(0.33, 6, 200) === 0.53 && R.chanceFor(0.33, 1, 200) === 0 && R.chanceFor(0.33, 4, 0) === 0 && R.chanceFor(0, 6, 500) === 0 && R.chanceFor(0.9, 6, 500) === 0.9,
    'about one walk in three; a heavy load and a long road add a tenth each; never on a walk under two tiles, or with nothing carried');
  check(R.worthOf({ wealth: 40, items: [{ item: 'hide', qty: 3 }] }) === 100 && require('../lib/tuning').LIFE_KEYS.DUNGEON_ROAD_MEET.default === 0.33, 'the chance is a number Dev Tools can change');
  const run = { id: 77 }, kept = { wealth: 80, items: [] };
  let yes = null, no = null;
  for (let seed = 1; seed < 400 && !(yes && no); seed++) { const m = D._meetingFor(run, { seed }, 5, 'cleared', 120, kept, false); if (m && !yes) yes = { seed, m }; if (!m && !no) no = seed; }
  const again = D._meetingFor(run, { seed: yes.seed }, 5, 'cleared', 120, kept, false);
  let n = 0; for (let seed = 1; seed <= 3000; seed++) if (D._meetingFor(run, { seed }, 5, 'cleared', 120, kept, false)) n++;
  check(yes && no && yes.m.state === 'ahead' && R.MEETINGS[yes.m.key] && yes.m.left === 60 && again.key === yes.m.key && Math.abs(new Date(yes.m.at).getTime() - Date.now() - 60000) < 3000 && Math.abs(n / 3000 - 0.33) < 0.04,
    'whether a walk holds a meeting is settled as the run ends, the same for the same run; it is half way home', `${Math.round(100 * n / 3000)}% of 3,000 walks`);
  const none = (ending, walk, k, idle) => D._meetingFor(run, { seed: yes.seed }, 5, ending, walk, k, idle) === null;
  check(none('defeat', 120, kept, false) && none('cleared', 0, kept, false) && none('cleared', 30, kept, false) && none('cleared', 120, { wealth: 0, items: [] }, false) && none('cleared', 120, kept, true) && !none('left', 120, kept, false) && !none('fled', 120, kept, false),
    'not for a party driven out, one with no walk or a short one, one carrying nothing, or a run that ended because nobody was there');

  console.log('Choices and what comes of them');
  const bridge = R.MEETINGS.bridge_toll, ctx = { members: [member(1), member(2, { role: 'merchant', stats: { charisma: 12 } })], seed: [9, 9] };
  const opts = R.options(bridge, ctx), talk = opts.find(o => o.key === 'talk');
  check(opts.map(o => o.kind).join() === 'certain,try,certain' && opts[0].safe && talk.chance === Math.min(95, 45 + 4 * EV.PER_POINT + EV.GOOD) && talk.who.id === 2 && talk.who.suited && /lose 30%/.test(talk.lose) && /a fight with brigands, won: 30 wealth, lost: lose 50%/.test(opts[2].text),
    'the choices are shown with their odds, who would try, and what each can bring or cost', `${talk.who.name} ${talk.chance}%`);
  const r1 = R.resolve(bridge, 'talk', ctx), r2 = R.resolve(bridge, 'talk', ctx);
  check(r1.roll === r2.roll && r1.won === (r1.roll < r1.chance) && r1.outcome === (r1.won ? bridge.options[1].win : bridge.options[1].lose) && R.resolve(bridge, 'nope', ctx) === null && R.resolve(bridge, 'pay', ctx).won === null,
    'a try is rolled once, the same whenever it is asked for');
  const flat = { members: [member(1, { down: true, hp: 0 })], seed: [1] };
  check(R.options(bridge, flat).find(o => o.key === 'fight').disabled && R.options(bridge, flat).find(o => o.key === 'talk').disabled && !R.options(bridge, flat).find(o => o.key === 'pay').disabled && R.resolve(bridge, 'fight', flat).refused,
    'with nobody on their feet there is no fighting and no trying: only the certain choices');
  const owed = { wealth: 100, items: [{ item: 'hide', qty: 2 }] };
  const a = R.apply(owed, { toll: 0.3 }, [1]), b = R.apply(owed, { toll: 0.9 }, [1]), c = R.apply({ wealth: 0, items: [{ item: 'hide', qty: 2 }] }, { toll: 0.3 }, [1]);
  const d = R.apply(owed, { wealth: 25, items: [{ item: 'wool', qty: 3 }, { item: 'hide', qty: 1 }] }, [1]), e = R.apply(owed, { drop: 1, slow: 0.5 }, [1]), f = R.apply(owed, { swift: true }, [1]);
  check(a.owed.wealth === 70 && a.lines[0] === '−30 wealth' && b.owed.wealth === 50 && c.owed.wealth === 0 && c.owed.items[0].qty === 1 && owed.wealth === 100 && owed.items[0].qty === 2,
    'a toll takes its share of the wealth, never more than half; with no wealth, one thing from the packs');
  check(d.owed.wealth === 125 && d.owed.items.find(i => i.item === 'wool').qty === 3 && d.owed.items.find(i => i.item === 'hide').qty === 3 && e.owed.items[0].qty === 1 && e.slow === 0.5 && f.swift && R.apply(owed, null, [1]).owed.wealth === 100,
    'what is given is added, what is dropped is gone, and a storm or a short cut changes how long is left');
}

async function part2() {
  const BASE = process.env.QUEST_TEST_BASE || 'http://localhost:3000';
  const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
  const { pool, withTransaction } = require('../db');
  const q = (t, p) => pool.query(t, p);
  const TU = require('../lib/tuning');
  const E = require('../lib/tactics_engine');
  const RUN = Date.now().toString(36);
  let seq = 0;
  async function player(name) {
    const username = `${name}_${RUN}_${seq++}`;
    const u = (await q("INSERT INTO users (username, email, password_hash, species) VALUES ($1,$2,'x','Mice') RETURNING id", [username, `${username}@t.l`])).rows[0];
    const s = (await q(`INSERT INTO settlements (user_id, name, world_version, tier, wealth, food, timber, stone, metal, tile_q, tile_r, last_tick)
                        VALUES ($1,$2,2,'village',1000,1000,1000,1000,1000,$3,0,NOW()) RETURNING id`, [u.id, username, 9000 + (Date.now() % 100000) + seq * 40])).rows[0];
    const cits = [];
    for (let i = 0; i < 8; i++) cits.push((await q(`INSERT INTO citizens (settlement_id, name, gender, role, stats, skills, life_stage) VALUES ($1,$2,'female',$3,$4,$5,'adult') RETURNING id`,
      [s.id, `${name}${i}${RUN}`, i === 0 ? 'soldier' : i === 1 ? 'merchant' : 'farmer', JSON.stringify({ strength: 30, agility: 14, endurance: 20, intelligence: 12, charisma: i === 1 ? 14 : 9 }), JSON.stringify({ combat: 8 })])).rows[0].id);
    return { id: u.id, sid: s.id, cits, token: jwt.sign({ userId: u.id, username, species: 'Mice' }, SECRET) };
  }
  const api = async (p, method, pth, body) => {
    const r = await fetch(BASE + pth, { method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  // A dungeon of the town's own, four tiles off (a quest's dungeon: so there is a walk), with something to carry home.
  const dungeon = async (p, seed) => (await q(`INSERT INTO dungeons (source, terrain, tier, seed, layout, settlement_id, quest, quest_key) VALUES ('quest','plains','green',$1,$2,$3,$4,$5) RETURNING *`,
    [seed, JSON.stringify({ name: 'A Test of the Road', tier: 'green', terrain: 'plains', omen: false, floors: [{ rooms: [
      { id: 't', step: 1, lane: 2, type: 'fight', enemies: ['rat_cutpurse'], next: ['boss'] }, { id: 'boss', step: 2, lane: 2, type: 'boss', enemies: ['rat_cutpurse'], next: [] }] }], clear: { wealth: 100, items: [{ item: 'hide', qty: 2 }] } }),
     p.sid, JSON.stringify({ kind: 'contract', tiles: 4, reward: { wealth: 0, items: [] } }), `test:${RUN}:${seq++}`])).rows[0];
  const runRow = async p => (await q(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 ORDER BY id DESC LIMIT 1`, [p.sid])).rows[0];
  const wealthOf = async p => Number((await q('SELECT wealth FROM settlements WHERE id=$1', [p.sid])).rows[0].wealth);
  // Send a party, bring it to the door, clear the dungeon (every fight won outright): it is walking home.
  async function home(p, ids, seed) {
    const d = await dungeon(p, seed);
    await D.start(p.id, d.id, ids);
    await q(`UPDATE dungeon_runs SET arrives_at = NOW() - interval '1 second' WHERE settlement_id=$1 AND status='travelling'`, [p.sid]); await D.arrivals(p.sid);
    await D.move(p.id, 't'); await D.adminWin(p.id); await D.move(p.id, 'boss'); await D.adminWin(p.id);
    return d;
  }
  const reach = async p => { await q(`UPDATE dungeon_runs SET meet = jsonb_set(meet, '{at}', to_jsonb(NOW() - interval '1 second')) WHERE settlement_id=$1 AND meet->>'state' = 'ahead'`, [p.sid]); return D.arrivals(p.sid); };
  const setMeet = async (p, key) => q(`UPDATE dungeon_runs SET meet = jsonb_set(meet, '{key}', to_jsonb($2::text)) WHERE settlement_id=$1 AND meet IS NOT NULL AND meet->>'state' IN ('ahead','waiting')`, [p.sid, key]);
  const arriveHome = async p => { await q(`UPDATE dungeon_runs SET home_at = NOW() - interval '1 second' WHERE settlement_id=$1 AND owed IS NOT NULL`, [p.sid]); return D.arrivals(p.sid); };
  // End a road fight as won or lost, the way the battle screen's last action would.
  async function endFight(battleId, won) {
    const hook = await withTransaction(async client => {
      const bt = (await client.query(`SELECT * FROM tactics_battles WHERE id=$1 AND status='active' FOR UPDATE`, [battleId])).rows[0];
      const { state } = E.replay(bt.setup, bt.actions);
      for (const u of state.units) if (u.side === (won ? 'enemy' : 'player')) { u.hp = 0; u.down = true; }
      state.status = won ? 'victory' : 'defeat';
      await client.query(`UPDATE tactics_battles SET status=$2, result=$3, ended_at=NOW(), updated_at=NOW() WHERE id=$1`, [bt.id, state.status, JSON.stringify({ ...E.resultOf(state), by: 'test' })]);
      return D.boardResolved(client, bt, state);
    });
    return D.afterBoard(hook);
  }
  // A seed whose roll makes this run's walk hold a meeting (the roll is the dungeon's seed, the town and the run).
  const seedFor = (sid, runId, want) => { for (let s = 1; s < 5000; s++) { const hit = EV.rollOf([s, sid, 'road', runId]) < 33; if (hit === want) return s; } return 1; };

  const wasOn = await TU.switchOn('dungeons.on');
  await TU.setSwitch('dungeons.on', true);
  try {
    console.log('A walk home that meets something');
    const a = await player('Road');
    const d0 = await dungeon(a, 1);
    await D.start(a.id, d0.id, a.cits.slice(0, 4));
    let row = await runRow(a);
    await q('UPDATE dungeons SET seed=$2 WHERE id=$1', [d0.id, seedFor(a.sid, row.id, true)]);
    await q(`UPDATE dungeon_runs SET arrives_at = NOW() - interval '1 second' WHERE id=$1`, [row.id]); await D.arrivals(a.sid);
    await D.move(a.id, 't'); await D.adminWin(a.id); await D.move(a.id, 'boss');
    let v = (await D.adminWin(a.id)).run;
    row = await runRow(a);
    const carried = v.result.kept.wealth, w0 = await wealthOf(a);
    check(v.status === 'cleared' && v.walking_home && v.meeting === null && v.met === null && row.meet && row.meet.state === 'ahead' && row.meet.left === 60 && R.MEETINGS[row.meet.key] && carried >= 100,
      'the run ends and the party walks home; the meeting ahead of them is settled, and nothing on the screen gives it away', `${row.meet.key}, carrying ${carried} wealth`);
    await arriveHome(a);
    check(await wealthOf(a) === w0 && (await runRow(a)).owed !== null, 'they cannot be home before they have come to it');
    await setMeet(a, 'bridge_toll');
    await reach(a);
    let r = await api(a, 'GET', '/api/dungeons/run');
    const mt = r.body.last.meeting;
    check(r.body.last.walking_home === false && r.body.last.on_road === true && mt && mt.key === 'bridge_toll' && mt.state === 'waiting' && mt.title === 'Brigands at the Bridge' && mt.options.length === 3 && mt.options[0].safe && mt.safe === 'pay'
      && mt.options[1].kind === 'try' && mt.options[1].chance > 0 && mt.options[1].who && mt.carrying.wealth === carried && r.body.road && r.body.road.id === r.body.last.id,
      'half way home they stop: the meeting, its choices with their odds, and what they are carrying; the party waits');
    await arriveHome(a);
    check(await wealthOf(a) === w0 && (await api(a, 'POST', '/api/dungeons/run/meet', { option: 'nope' })).status === 400 && (await runRow(a)).meet.state === 'waiting', 'nothing reaches the stores while they wait, however long; and only one of the choices can be taken');
    r = await api(a, 'POST', '/api/dungeons/run/meet', { option: 'pay' });
    v = r.body.last; row = await runRow(a);
    const toll = Math.round(carried * 0.15);
    check(r.status === 200 && v.meeting === null && v.met && v.met.option === 'pay' && v.met.lines[0] === `−${toll} wealth` && v.result.road.title === 'Brigands at the Bridge' && v.result.kept.wealth === carried - toll && row.owed.wealth === carried - toll
      && row.meet.state === 'done' && v.walking_home && Math.abs((new Date(v.home_at) - Date.now()) / 1000 - 60) < 5 && r.body.road === null,
      'paying the toll takes 15% of the wealth carried, and they walk on: the rest of the road is still ahead', `−${toll}, home in ${Math.round((new Date(v.home_at) - Date.now()) / 1000)}s`);
    check((await api(a, 'POST', '/api/dungeons/run/meet', { option: 'pay' })).status === 400, 'a meeting is answered once');
    await arriveHome(a);
    const news = (await q(`SELECT message FROM settlement_events WHERE settlement_id=$1 AND type='dungeon' ORDER BY id DESC LIMIT 1`, [a.sid])).rows[0];
    check(await wealthOf(a) === w0 + carried - toll && news && /On the road home: Brigands at the Bridge\. They count it twice and stand aside\. \(−\d+ wealth\)/.test(news.message), 'home, the town has what was left, and its news tells of the road', news && news.message.slice(-75));

    console.log('A try');
    await home(a, a.cits.slice(0, 4), 2);
    await D.meetNow(a.id, 'bridge_toll');
    row = await runRow(a);
    const d1 = (await q('SELECT * FROM dungeons WHERE id=$1', [row.dungeon_id])).rows[0];
    const members = (await q('SELECT id, name, role, stats FROM citizens WHERE id = ANY($1)', [row.party_ids])).rows.map(c => ({ ...c, hp: (row.party_state[c.id] || {}).hp, max: (row.party_state[c.id] || {}).max, down: !!(row.party_state[c.id] || {}).down }));
    const want = R.resolve(R.MEETINGS.bridge_toll, 'talk', { members: row.party_ids.map(id => members.find(m => m.id === id)), seed: [d1.seed, a.sid, 'meet', row.id] });
    const before = row.owed.wealth;
    r = await api(a, 'POST', '/api/dungeons/run/meet', { option: 'talk' });
    v = r.body.last;
    check(r.status === 200 && v.met.kind === 'try' && v.met.won === want.won && v.met.roll === want.roll && v.met.chance === want.chance && v.met.who.id === a.cits[1] && (await runRow(a)).owed.wealth === (want.won ? before : before - Math.round(before * 0.3)),
      `the one best suited tries (the merchant): ${want.roll} against ${want.chance}, so ${want.won ? 'they are talked down and nothing is lost' : 'it goes badly and they take 30%'}`);
    await arriveHome(a);

    console.log('A fight on the road');
    await home(a, a.cits.slice(0, 4), 3);
    await D.meetNow(a.id, 'bridge_toll');
    const hadW = (await runRow(a)).owed.wealth;
    r = await api(a, 'POST', '/api/dungeons/run/meet', { option: 'fight' });
    const bid = r.body.board_battle_id, bt = (await api(a, 'GET', '/api/tactics/battles/' + bid)).body.battle;
    v = r.body.last;
    check(r.status === 200 && bid && v.meeting && v.meeting.state === 'fighting' && v.meeting.battle_id === bid && v.meeting.options.length === 0 && bt.setup.road === true && bt.setup.enemies.map(e => e.key).join() === R.FOES.brigands.enemies.join()
      && bt.setup.party.length === 4 && bt.setup.tier === 'green' && !bt.setup.pool && r.body.road && (await runRow(a)).owed.wealth === hadW,
      'choosing to fight opens a battle on the board against three brigands, at the dungeon\'s skull; nothing is settled until it is over');
    await arriveHome(a);
    check((await runRow(a)).owed !== null && (await api(a, 'POST', '/api/dungeons/run/meet', { option: 'pay' })).status === 400, 'the party is in the fight: it cannot walk on, and it cannot change its mind');
    let done = await endFight(bid, true);
    row = await runRow(a);
    check(done.road && done.road.won === true && /hat was not empty/.test(done.road.text) && done.ended === false && done.rolls.length === 0 && row.meet.state === 'done' && row.owed.wealth === hadW + 30 && row.meet.happened.won_fight === true && done.rewards && done.rewards.xp > 0
      && done.run.met && done.run.walking_home, 'won: what the meeting promised (30 wealth from the hat), experience for the fight, and they walk on', `+30 → ${row.owed.wealth}`);
    await arriveHome(a);
    await home(a, a.cits.slice(0, 4), 4);
    await D.meetNow(a.id, 'wolves');
    const hadL = (await runRow(a)).owed.wealth;
    r = await api(a, 'POST', '/api/dungeons/run/meet', { option: 'fight' });
    const wolves = (await api(a, 'GET', '/api/tactics/battles/' + r.body.board_battle_id)).body.battle;
    done = await endFight(r.body.board_battle_id, false);
    row = await runRow(a);
    check(wolves.setup.enemies.map(e => e.key).join() === R.FOES.wolves.enemies.join() && done.road.won === false && row.meet.state === 'done' && row.owed.wealth === hadL - Math.round(hadL * 0.4) && row.owed.wealth >= hadL / 2
      && done.rolls.length === 4 && done.rolls.every(x => x.no_fatal === false && x.name) && row.status === 'cleared' && row.meet.happened.won_fight === false,
      'lost: they are not driven out of anything, but the wolves take 40%, and everyone who fell rolls for injury', `${hadL} → ${row.owed.wealth}`);
    await arriveHome(a);

    console.log('Nobody answers');
    const b = await player('Away');
    await home(b, b.cits.slice(0, 4), 5);
    await D.meetNow(b.id, 'storm');
    await q(`UPDATE dungeon_runs SET last_action_at = NOW() - make_interval(hours => $2) WHERE settlement_id=$1`, [b.sid, D.CONFIG.IDLE_HOURS + 1]);
    await D.sweep();
    row = await runRow(b);
    check(row.meet.state === 'done' && row.meet.happened.option === 'shelter' && row.meet.happened.idle === true && row.home_at && new Date(row.home_at) > new Date(), 'left a day, the party takes the cautious way (it shelters from the storm) and walks on');
    await arriveHome(b);
    await home(b, b.cits.slice(0, 4), 6);
    await D.meetNow(b.id, 'bridge_toll');
    const hadB = (await runRow(b)).owed.wealth;
    r = await api(b, 'POST', '/api/dungeons/run/meet', { option: 'fight' });
    await q(`UPDATE dungeon_runs SET last_action_at = NOW() - make_interval(hours => $2) WHERE settlement_id=$1`, [b.sid, D.CONFIG.IDLE_HOURS + 1]);
    await D.sweep();
    row = await runRow(b);
    const left = (await q('SELECT status FROM tactics_battles WHERE id=$1', [r.body.board_battle_id])).rows[0];
    check(row.meet.state === 'done' && row.meet.happened.won_fight === false && row.meet.happened.idle === true && row.owed.wealth === hadB - Math.round(hadB * 0.5) && left.status === 'left', 'a road fight nobody came back to is given up as lost: half the wealth, and they walk on');
    await arriveHome(b);

    console.log('Another party out at the same time');
    const c = await player('Two');
    await home(c, c.cits.slice(0, 4), 7);
    await D.meetNow(c.id, 'lost_traveller');
    const d2 = (await q(`INSERT INTO dungeons (source, terrain, tier, seed, layout) VALUES ('test','forest','green',8,$1) RETURNING *`, [JSON.stringify({ name: 'Meanwhile', tier: 'green', terrain: 'forest', omen: false, floors: [{ rooms: [{ id: 'boss', step: 1, lane: 2, type: 'boss', enemies: ['rat_cutpurse'], next: [] }] }] })])).rows[0];
    const second = await D.start(c.id, d2.id, c.cits.slice(4, 8));
    r = await api(c, 'GET', '/api/dungeons/run');
    check(second.run.status === 'active' && r.body.run && r.body.run.dungeon.name === 'Meanwhile' && r.body.road && r.body.road.meeting && r.body.road.meeting.key === 'lost_traveller' && r.body.road.dungeon.name === 'A Test of the Road',
      'the town may send another party while one waits on the road: the waiting party is still given, with its meeting');
    r = await api(c, 'POST', '/api/dungeons/run/meet', { option: 'guide' });
    row = (await q(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 AND owed IS NOT NULL`, [c.sid])).rows[0];
    check(r.status === 200 && r.body.road === null && r.body.run && r.body.run.dungeon.name === 'Meanwhile' && row.meet.state === 'done' && row.meet.left === Math.round(row.meet.left) && row.meet.happened.lines.includes('+15 wealth')
      && Math.abs((new Date(row.home_at) - Date.now()) / 1000 - row.meet.left) < 5, 'and it is answered without disturbing the party inside: the traveller is seen to the road, for 15 wealth and a longer walk', `home in ${row.meet.left}s`);
    await q(`UPDATE dungeon_runs SET status='left', ended_at=NOW() WHERE settlement_id=$1 AND status='active'`, [c.sid]);
    await arriveHome(c);

    console.log('A walk that meets nothing');
    const e = await player('Quiet');
    const d3 = await dungeon(e, 1);
    await D.start(e.id, d3.id, e.cits.slice(0, 4));
    row = await runRow(e);
    await q('UPDATE dungeons SET seed=$2 WHERE id=$1', [d3.id, seedFor(e.sid, row.id, false)]);
    await q(`UPDATE dungeon_runs SET arrives_at = NOW() - interval '1 second' WHERE id=$1`, [row.id]); await D.arrivals(e.sid);
    await D.move(e.id, 't'); await D.adminWin(e.id); await D.move(e.id, 'boss'); await D.adminWin(e.id);
    const we = await wealthOf(e), carriedE = (await runRow(e)).owed.wealth;
    await arriveHome(e);
    check((await wealthOf(e)) === we + carriedE && (await runRow(e)).meet === null, 'most walks home meet nothing, and are as they were');
    check((await api(e, 'POST', '/api/dungeons/run/meet', { option: 'pay' })).status === 400, 'with no party waiting there is nothing to answer');
  } finally {
    await TU.setSwitch('dungeons.on', wasOn);
  }
  await pool.end();
}

(async () => {
  part1();
  if (process.env.DATABASE_URL) await part2(); else console.log('\n(no DATABASE_URL: the catalogue only)');
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
