// Dungeons fought on the board (docs/TACTICS.md §9, Phase 3): a run whose
// fights are tactics battles kept by the server, with health and who is down
// carried between them.
//   DATABASE_URL=… QUEST_TEST_BASE=http://localhost:3999 CRAFTING_TEST_ADMIN_ID=990001 node scripts/dungeon_board_test.js
'use strict';
const jwt = require('jsonwebtoken');
let pass = 0, fail = 0;
const check = (ok, name, extra) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra ? ' — ' + extra : '')); ok ? pass++ : fail++; };

async function main() {
  const BASE = process.env.QUEST_TEST_BASE || 'http://localhost:3000';
  const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
  const { pool } = require('../db');
  const q = (t, p) => pool.query(t, p);
  const E = require('../lib/tactics_engine');
  const D = require('../lib/dungeons');
  const TU = require('../lib/tuning');
  const RUN = Date.now().toString(36);
  let seq = 0;
  // A town with six grown-ups; `strong` ones win their fights, weak ones lose them.
  async function player(name, strong = true) {
    const username = `${name}_${RUN}_${seq++}`;
    const u = (await q("INSERT INTO users (username, email, password_hash, species) VALUES ($1,$2,'x','Mice') RETURNING id", [username, `${username}@t.l`])).rows[0];
    const s = (await q(`INSERT INTO settlements (user_id, name, world_version, tier, wealth, food, timber, stone, metal, tile_q, tile_r, last_tick)
                        VALUES ($1,$2,2,'village',1000,1000,1000,1000,1000,$3,0,NOW()) RETURNING id`, [u.id, username, 9000 + (Date.now() % 100000) + seq * 40])).rows[0];
    const stats = strong ? { strength: 30, agility: 14, endurance: 20, intelligence: 12, charisma: 10 } : { strength: 1, agility: 1, endurance: 1, intelligence: 1, charisma: 1 };
    const roles = ['soldier', 'archer', 'idle', 'idle', 'idle', 'idle'], cits = [];
    for (let i = 0; i < 6; i++) cits.push((await q(
      `INSERT INTO citizens (settlement_id, name, gender, role, stats, skills, life_stage) VALUES ($1,$2,'female',$3,$4,$5,'adult') RETURNING id`,
      [s.id, `${name}${i}${RUN}`, roles[i], JSON.stringify(stats), JSON.stringify({ combat: strong ? 8 : 1 })])).rows[0].id);
    return { id: u.id, sid: s.id, cits, token: jwt.sign({ userId: u.id, username, species: 'Mice' }, SECRET) };
  }
  const api = async (p, method, pth, body) => {
    const r = await fetch(BASE + pth, { method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const wealth = async p => Number((await q('SELECT wealth FROM settlements WHERE id=$1', [p.sid])).rows[0].wealth);
  // Fight a battle on the board through the routes, the engine's mind choosing for the party.
  // → the last answer (which carries `dungeon` once the battle has ended).
  async function fight(p, battleId, { until = null } = {}) {
    let bt = (await api(p, 'GET', '/api/tactics/battles/' + battleId)).body.battle, last = null;
    const st = E.replay(bt.setup, bt.actions).state;
    let n = bt.count;
    // Every played battle begins with the party being placed; the bot keeps the places it was given.
    if (st.status === 'placing') { E.apply(st, { t: 'place', at: {} }); last = await api(p, 'POST', `/api/tactics/battles/${battleId}/act`, { n: n++, action: { t: 'place', at: {} } }); }
    for (let g = 0; g < 500 && st.status === 'active'; g++) {
      if (until && until(st)) break;
      const u = E.current(st), keep = st.r, plan = E.plan(st); st.r = keep;
      const acts = [];
      if (plan && plan.to && (plan.to.x !== u.x || plan.to.y !== u.y)) acts.push({ t: 'move', x: plan.to.x, y: plan.to.y });
      if (plan && plan.ability) acts.push({ t: 'use', key: plan.ability, x: plan.x, y: plan.y });
      acts.push({ t: 'end' });
      for (const a of acts) {
        if (st.status !== 'active' || !E.apply(st, a)) continue;
        last = await api(p, 'POST', `/api/tactics/battles/${battleId}/act`, { n: n++, action: a });
        if (last.status !== 200) return { last, st, broke: true };
      }
    }
    return { last, st };
  }
  const wasOn = await TU.switchOn('dungeons.on');
  await TU.setSwitch('dungeons.on', true);
  try {
    console.log('A dungeon on the board');
    const a = await player('Board');
    const party = a.cits.slice(0, 4);
    let r = await D.startTest(a.id, 'test_green', party);
    let v = r.run;
    check(v.status === 'active' && v.combat === 'board' && v.pending === null && v.moves.join() === 'a' && v.party.every(m => !('deck' in m)),
      'a run on the board starts at the door: no decks, no card to choose, the way in open');
    r = await api(a, 'POST', '/api/dungeons/run/move', { room: 'a' });
    v = r.body.run;
    const b1 = r.body.board_battle_id;
    check(r.status === 200 && b1 > 0 && v.pending.kind === 'battle' && v.pending.board === true && v.pending.battle_id === b1 && v.can_flee && !v.can_leave,
      'entering a fight room opens a battle on the board, not a card battle');
    let bt = (await api(a, 'GET', '/api/tactics/battles/' + b1)).body.battle;
    check(bt.source === 'dungeon' && bt.dungeon_run_id === v.id && bt.setup.party.length === 4 && bt.setup.party.map(u => u.cls).join() === 'guard,archer,villager,villager'
      && bt.setup.enemies.map(e => e.key).join() === 'wolf_raider,boar_bruiser,wolf_raider' && bt.setup.land === 'forest' && bt.setup.fight === 'fight',
      'the battle is the room: the party in their own classes, the board\'s foes in place of the room\'s creatures, the dungeon\'s land');
    check(bt.setup.party.every((u, i) => u.maxHp === v.party[i].max && (u.hp == null || u.hp === v.party[i].hp)), 'each citizen comes in with the health the run has for them');
    check((await api(a, 'POST', '/api/dungeons/run/move', { room: 'b1' })).status === 400 && (await api(a, 'POST', '/api/dungeons/run/leave')).status === 400, 'the party cannot walk on or turn back until the fight is over');
    check((await api(a, 'POST', '/api/tactics/battles', { tier: 'green' })).status !== 200, 'a practice battle cannot push a dungeon\'s battle aside');
    const lootBefore = v.loot.wealth;
    let f = await fight(a, b1);
    const d1 = f.last.body.dungeon;
    check(f.st.status === 'victory' && f.last.body.battle.status === 'victory' && d1 && d1.ended === false && d1.run.pending === null && d1.run.moves.join() === 'b1,b2',
      'winning it on the board puts the party back on the path, the ways on open', `${f.st.round} rounds`);
    const after = E.resultOf(f.st).party;
    check(d1.run.party.every(m => { const u = after.find(x => x.citizen_id === m.id); return u && m.hp === Math.max(u.down ? 0 : 1, u.hp) && m.down === u.down; }),
      'the run now has each citizen\'s health as the battle left it', d1.run.party.map(m => `${m.hp}/${m.max}`).join(' '));
    check(d1.run.loot.wealth > lootBefore && d1.found && d1.found.wealth > 0, 'the fight\'s wealth joins the run\'s loot', `+${d1.found.wealth}`);
    // What the fight taught: paid at once, into each citizen's class, and told to the screen.
    {
      const XP = require('../lib/tactics_xp'), rw = f.last.body.rewards, worth = XP.xpOf(bt.setup.enemies.map(e => e.key), 'green');
      const rows = (rw && rw.party) || [], guard = rows.find(x => x.cls === 'guard'), archer = rows.find(x => x.cls === 'archer'), others = rows.filter(x => x.cls === 'villager');
      check(rw && rw.kept === true && rw.xp === worth && rows.length === 4 && guard && guard.own && guard.class_key === 'soldier' && guard.gain === (guard.down ? Math.round(worth / 2) : worth)
        && archer && archer.own && archer.class_key === 'archer' && others.length === 2 && others.every(x => !x.own && x.class_key === 'soldier' && x.class_label === 'Guard' && x.gain === Math.max(1, Math.round(worth * 0.5 * (x.down ? 0.5 : 1)))),
        'a fight that is won pays experience: a Guard and an Archer in their own class, a villager half as much as Guard training', rows.map(x => `${x.cls} +${x.gain} ${x.class_label}`).join(', '));
      await new Promise(done => setTimeout(done, 600));      // let the careers' own listener run: it must only count the battle
      const now = (await q('SELECT citizen_id, class_key, xp, level FROM citizen_classes WHERE citizen_id = ANY($1::int[])', [rows.map(x => x.citizen_id)])).rows;
      check(rows.every(x => { const row = now.find(y => y.citizen_id === x.citizen_id && y.class_key === x.class_key); return row && Math.abs(Number(row.xp) - x.after.xp) < 1 && row.level === x.after.level; }) && rows.every(x => x.after.xp >= x.before.xp + x.gain - 0.01),
        'it is in their class rows, once (the careers\' listener does not pay it a second time), with the level it brings', rows.map(x => `${x.before.level}→${x.after.level}`).join(' '));
      check(guard.levels > 0 && guard.learned.map(x => x.key).join() === 'g_cover' && archer.learned.map(x => x.key).join() === 'a_part' && others.every(x => x.learned.length === 0),
        'the levels gained teach: the Guard learns Cover and the Archer Parting Shot at level 2; Guard training teaches a villager nothing', `${guard.before.level}→${guard.after.level}`);
      const kit1 = bt.setup.party.find(u => u.cls === 'guard');
      check(kit1.abilities.map(x => x.key).join() === 'g_strike,g_shield' && kit1.class_level === 1 && kit1.next.key === 'g_cover' && kit1.next.at === 2 && kit1.school === 'arms',
        'they went in knowing two abilities each, at class level 1, the next to learn named');
      const again = (await api(a, 'GET', '/api/tactics/battles/' + b1)).body.battle;
      check(rows.every(x => x.levels === x.after.level - x.before.level) && rows.some(x => x.levels > 0) && again.result.rewards && again.result.rewards.kept === true && again.result.rewards.party.length === 4,
        'the levels gained are said, and the rewards are kept with the battle\'s record to be read again');
    }
    // What the foes carried: rolled from the battle's seed, so it can be worked out again here.
    const SETUP = require('../lib/tactics_setup');
    const dropped = await SETUP.dropsFor(bt.setup.enemies.map(e => e.key), bt.seed);
    check(dropped.every(x => (d1.found.items || []).some(i => (i.item_key || i.item) === x.item && i.qty >= x.qty && i.name)) && (d1.found.items || []).length === dropped.length,
      'what its foes carried joins the loot too, the same for the same battle', dropped.map(x => `${x.qty} ${x.item}`).join(', ') || 'nothing this time');
    const sure = await SETUP.dropsFor(['redtooth', 'hollow_king'], 99);
    check(sure.some(x => x.item === 'ancient_coin' && x.qty >= 3) && JSON.stringify(sure) === JSON.stringify(await SETUP.dropsFor(['redtooth', 'hollow_king'], 99)), 'a boss always leaves its coin', JSON.stringify(sure));
    // One citizen is carried on down (set here: the mind rarely loses anyone at green).
    const fallen = d1.run.party[3].id;
    await q(`UPDATE dungeon_runs SET party_state = jsonb_set(jsonb_set(party_state, ARRAY[$2::text,'down'], 'true'), ARRAY[$2::text,'hp'], '0') WHERE id=$1`, [d1.run.id, String(fallen)]);
    d1.run.party[3].down = true; d1.run.party[3].hp = 0;
    // The second fight starts from the first one's wounds.
    r = await api(a, 'POST', '/api/dungeons/run/move', { room: 'b2' });
    const b2 = r.body.board_battle_id;
    bt = (await api(a, 'GET', '/api/tactics/battles/' + b2)).body.battle;
    const carried = bt.setup.party.every(u => { const m = d1.run.party.find(x => x.id === u.citizen_id); return (u.hp == null ? u.maxHp : u.hp) === m.hp; });
    const kit2 = bt.setup.party.find(u => u.cls === 'guard');
    check(kit2.class_level >= 2 && kit2.abilities.some(x => x.key === 'g_cover'), 'and the next fight is fought with what the last one taught', `class level ${kit2.class_level}: ${kit2.abilities.map(x => x.name).join(', ')}`);
    const lying = bt.setup.party.find(u => u.citizen_id === fallen), begun = E.replay(bt.setup, [{ t: 'place', at: {} }]).state, body = begun.units.find(u => u.citizen_id === fallen);
    check(b2 > b1 && carried && bt.setup.party.length === 4 && lying && lying.down === true, 'the next fight begins with those wounds, and whoever is down is carried in');
    check(body.down && body.hp === 0 && !begun.order.includes(body.id) && !!E.bodyAt(begun, body.x, body.y) && !E.unitAt(begun, body.x, body.y),
      'they lie on the board where they would have stood, and take no turn');
    // Leave the page in the middle of it: the battle is still there, part-played.
    f = await fight(a, b2, { until: st => st.round >= 2 });
    const mid = (await api(a, 'GET', '/api/tactics/battles/current')).body.battle;
    check(mid && mid.id === b2 && mid.count > 0 && mid.status === 'active' && (await api(a, 'GET', '/api/dungeons/run')).body.run.pending.battle_id === b2, 'a battle left part-played is still the run\'s open fight, with its choices kept');
    f = await fight(a, b2);
    check(f.last.body.dungeon && f.last.body.dungeon.run.moves.join() === 'c1,c2', 'picked up and won');
    const stood = !f.st.units.find(u => u.citizen_id === fallen).down, m3 = f.last.body.dungeon.run.party.find(m => m.id === fallen);
    check(m3.down === !stood && m3.was_down === true && (stood ? m3.hp > 0 : m3.hp === 0), 'after it they are down still, unless someone healed them back up; either way they went down', stood ? 'healed back up in the fight' : 'still down');
    // Rest, then the boss.
    r = await api(a, 'POST', '/api/dungeons/run/move', { room: 'c2' });
    check(r.body.run.pending.kind === 'rest' && r.body.run.pending.options.map(o => o.key).join() === 'rest,talk', 'a rest room on the board offers a rest, or a talk (there are no cards to hone)');
    const hurt = r.body.run.party.map(m => m.hp), half = D.CONFIG.BOARD_REST;
    check(half === 0.5 && D.CONFIG.REST === undefined && /gets back 50% of their full health/.test(r.body.run.pending.options[0].text), 'a rest gives back half of full health (the board\'s own share)');
    r = await api(a, 'POST', '/api/dungeons/run/choose', { option: 'rest' });
    check(r.body.run.party.every((m, i) => !m.down && m.hp === Math.min(m.max, (hurt[i] || 0) + Math.max(1, Math.round(m.max * half)))), 'resting gives each of them that much, and stands the fallen up',
      r.body.run.party.map((m, i) => `${hurt[i]}→${m.hp}/${m.max}`).join(' '));
    await api(a, 'POST', '/api/dungeons/run/move', { room: 'd2' });
    r = await api(a, 'POST', '/api/dungeons/run/move', { room: 'boss' });
    const b3 = r.body.board_battle_id, w0 = await wealth(a);
    bt = (await api(a, 'GET', '/api/tactics/battles/' + b3)).body.battle;
    check(bt.setup.fight === 'boss' && r.body.run.pending.room === 'boss', 'the last room is the boss, on the board');
    f = await fight(a, b3);
    const end = f.last.body.dungeon;
    check(f.st.status === 'victory' && end.ended === true && end.run.status === 'cleared' && end.run.result.fights === 3 && end.run.result.kept.wealth > 0 && (await wealth(a)) === w0 + end.run.result.kept.wealth,
      'the boss falling clears the dungeon: the loot is paid and the run is over', `kept ${end.run.result.kept.wealth}`);
    check((await q(`SELECT COUNT(*)::int AS n FROM tactics_battles WHERE dungeon_run_id=$1 AND status='victory'`, [end.run.id])).rows[0].n === 3 && (await q(`SELECT COUNT(*)::int AS n FROM settlement_quests WHERE dungeon_run_id=$1`, [end.run.id])).rows[0].n === 0,
      'three battles on the board, and no card battle, were fought for it');

    console.log('Losing, fleeing, and the shortcuts');
    const weak = await player('Weak', false);
    await D.startTest(weak.id, 'test_orange', weak.cits.slice(0, 4));
    r = await api(weak, 'POST', '/api/dungeons/run/move', { room: 'a' });
    f = await fight(weak, r.body.board_battle_id);
    const lost = f.last.body.dungeon;
    {
      const rolls = f.last.body.rolls || [], kinds = ['none', 'scratch', 'wound', 'scar', 'crippling', 'fatal'];
      check(f.last.body.rewards == null && rolls.length === 4 && rolls.every(x => x.citizen_id && x.name && kinds.includes(x.severity) && x.no_fatal === false && (x.severity === 'none' ? !x.narrative : !!x.narrative))
        && rolls.filter(x => x.severity !== 'none').length === lost.injuries.length,
        'a defeat teaches nothing, and the answer lists each citizen\'s injury roll for the screen to show: who, how bad, and the line about it', rolls.map(x => x.severity).join(', '));
      const tale = (rolls.find(x => x.narrative) || {}).narrative || '';
      check(!tale || (/\b[Aa]n? [A-Z]/.test(tale) && !/night wolf|mountain harpy|thornback boar/.test(tale) && /^[A-Z]/.test(tale)), 'an injury\'s line names the foe of the board ("a Wolf Raider"), not the creature it stands in for', tale || 'nobody was hurt this time');
    }
    check(f.st.status === 'defeat' && lost.ended === true && lost.run.status === 'defeat' && lost.run.result.rolled.length === 4, 'a defeat on the board ends the run, and everyone rolls for injury', JSON.stringify({ st: f.st.status, ended: lost && lost.ended, run: lost && lost.run && lost.run.status, rolled: lost && lost.run && lost.run.result && lost.run.result.rolled }));
    const fl = await player('Flee');
    await D.startTest(fl.id, 'test_green', fl.cits.slice(0, 4));
    r = await api(fl, 'POST', '/api/dungeons/run/move', { room: 'a' });
    await fight(fl, r.body.board_battle_id);
    r = await api(fl, 'POST', '/api/dungeons/run/move', { room: 'b2' });
    const fb = r.body.board_battle_id, carriedLoot = r.body.run.loot.wealth;
    await fight(fl, fb, { until: st => st.round >= 2 });
    r = await api(fl, 'POST', '/api/dungeons/run/flee');
    check(r.status === 200 && r.body.run.status === 'fled' && r.body.run.result.kept.wealth === Math.floor(carriedLoot * D.CONFIG.FLEE_KEEP) || r.body.run.result.kept.wealth === Math.round(carriedLoot * D.CONFIG.FLEE_KEEP),
      'fleeing a fight on the board ends the run with half the loot', `${carriedLoot} → ${r.body.run && r.body.run.result.kept.wealth}`);
    check((await api(fl, 'GET', '/api/tactics/battles/' + fb)).body.battle.status === 'left' && (await api(fl, 'POST', `/api/tactics/battles/${fb}/act`, { n: 0, action: { t: 'end' } })).status !== 200, 'and the battle is closed: it takes no more choices');
    const wo = await player('Walk');
    await D.startTest(wo.id, 'test_green', wo.cits.slice(0, 4));
    r = await api(wo, 'POST', '/api/dungeons/run/move', { room: 'a' });
    r = await api(wo, 'POST', `/api/tactics/battles/${r.body.board_battle_id}/leave`);
    check(r.status === 200 && r.body.battle.status === 'left' && r.body.dungeon && r.body.dungeon.run.status === 'fled', 'walking out of a dungeon\'s battle is fleeing the dungeon');
    const win = await player('DevWin');
    await D.startTest(win.id, 'test_green', win.cits.slice(0, 4));
    r = await api(win, 'POST', '/api/dungeons/run/move', { room: 'a' });
    const wb = r.body.board_battle_id;
    const won = await D.adminWin(win.id);
    check(won.run.pending === null && won.run.moves.join() === 'b1,b2' && (await q('SELECT status FROM tactics_battles WHERE id=$1', [wb])).rows[0].status === 'victory', 'Dev Tools can win the open fight on the board');
    // Idle for a day in a fight: the run ends by itself.
    await api(win, 'POST', '/api/dungeons/run/move', { room: 'b2' });
    await q(`UPDATE dungeon_runs SET last_action_at = NOW() - make_interval(hours => $2) WHERE settlement_id=$1 AND status='active'`, [win.sid, D.CONFIG.IDLE_HOURS + 1]);
    await D.sweep();
    const idle = (await q('SELECT status, board_battle_id FROM dungeon_runs WHERE settlement_id=$1 ORDER BY id DESC LIMIT 1', [win.sid])).rows[0];
    check(idle.status === 'timed_out' && idle.board_battle_id === null, 'a run left idle in a fight on the board ends by itself');

    console.log('Generated dungeons, and no cards');
    const g = await player('Gen');
    r = await D.startGenerated(g.id, { tier: 'yellow', terrain: 'hills', seed: 4321 }, g.cits.slice(0, 4));
    let gv = r.run, rooms = 0, fights = 0;
    for (let guard = 0; gv && gv.status === 'active' && guard < 60; guard++) {
      if (gv.pending && gv.pending.kind === 'battle') { const x = await fight(g, gv.pending.battle_id); fights++; gv = x.last.body.dungeon.run; }
      else if (gv.pending) gv = (await api(g, 'POST', '/api/dungeons/run/choose', { option: (pd => (pd.kind === 'omen' ? 'omen:0' : pd.kind === 'event' ? (pd.options.find(o => o.kind === 'certain' && !o.disabled && !/fight/.test(o.text)) || pd.options.find(o => !o.disabled)).key : pd.options.some(o => o.key === 'rest') ? 'rest' : 'deeper'))(gv.pending) }      /* an event room: its plain option */)).body.run;
      else { gv = (await api(g, 'POST', '/api/dungeons/run/move', { room: gv.moves[0] })).body.run; rooms++; }
    }
    check(gv && (gv.status === 'cleared' || gv.status === 'defeat') && fights >= 2, 'a generated dungeon is walked to its end on the board', `${gv && gv.status}, ${fights} fights in ${rooms} rooms`);
    const lay = (await q('SELECT layout FROM dungeons WHERE id=$1', [r.run.dungeon_id || (await q('SELECT dungeon_id FROM dungeon_runs WHERE id=$1', [r.run.id])).rows[0].dungeon_id])).rows[0].layout;
    const F = require('../lib/tactics_foes'), keys = lay.floors.flatMap(fl => fl.rooms.flatMap(x => x.enemies || []));
    check(lay.combat === 'board' && fights <= 4 && lay.floors.length === 1 && keys.every(k => F.FOES[k]) && F.FOES[lay.floors[0].rooms.find(x => x.type === 'boss').enemies.slice(-1)[0]].rank === 'boss',
      'it was made for the board: one floor, four fights at most on a route, the board\'s own foes, a real boss at the end', [...new Set(keys)].join(' '));
    // Fights with cards are gone from dungeons: every run is on the board, and the card routes are no more.
    const c = await player('NoCards');
    r = await D.startTest(c.id, 'test_green', c.cits.slice(0, 4));
    check(r.run.combat === 'board' && r.run.pending === null && r.run.moves.join() === 'a' && r.run.party.every(m => !('deck' in m))
      && (await api(c, 'POST', '/api/dungeons/run/pick', {})).status === 404 && (await api(c, 'GET', '/api/dungeons/cards')).status === 404,
      'every run is fought on the board: no decks, no card to pick at the door, and the card routes are gone');
    await api(c, 'POST', '/api/dungeons/run/leave').catch(() => {});
    // Only the town whose battle it is.
    check((await api(weak, 'GET', '/api/tactics/battles/' + b1)).status === 404, 'another town cannot see or play this town\'s battle');
    await TU.setSwitch('dungeons.on', false);
    check((await api(a, 'GET', '/api/tactics/battles/' + b1)).status === 403, 'with dungeons switched off for players, a player cannot reach the battle routes');
  } finally { await TU.setSwitch('dungeons.on', wasOn); }
}

(async () => {
  if (!process.env.DATABASE_URL) { console.log('(no DATABASE_URL: skipped)'); process.exit(0); }
  try { await main(); } catch (e) { console.error(e); check(false, 'crashed: ' + e.message); }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
