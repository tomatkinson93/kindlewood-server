// Supplies: what a party packs from the town's stores and uses in a dungeon (docs/DUNGEONS.md §17; lib/dungeon_supplies.js).
//   node scripts/dungeon_supplies_test.js                         the catalogue and the rules (no database)
//   DATABASE_URL=… QUEST_TEST_BASE=http://localhost:3999 node scripts/dungeon_supplies_test.js      and whole runs through the routes
'use strict';
const jwt = require('jsonwebtoken');
let pass = 0, fail = 0;
const check = (ok, name, extra) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra != null && extra !== '' ? ' — ' + extra : '')); ok ? pass++ : fail++; };

const SUP = require('../lib/dungeon_supplies');
const EV = require('../lib/dungeon_events');
const E = require('../lib/tactics_engine');
const throwsWith = (fn, re) => { try { fn(); return false; } catch (e) { return e.status === 400 && re.test(e.message); } };

function part1() {
  console.log('The pack');
  check(SUP.KEYS.join() === 'bandage,field_rations,tonic,torch,rope' && SUP.SLOTS === 2 && SUP.KEYS.every(k => SUP.SUPPLIES[k].name && SUP.SUPPLIES[k].icon && SUP.SUPPLIES[k].says), 'five supplies to begin with, two to a citizen', SUP.KEYS.map(k => SUP.SUPPLIES[k].name).join(', '));
  check(JSON.stringify(SUP.clean({ bandage: 2, rope: 1, torch: 0 }, 4)) === '{"bandage":2,"rope":1}' && JSON.stringify(SUP.clean(null, 4)) === '{}' && SUP.count(SUP.clean({ bandage: 4, tonic: 4 }, 4)) === 8
    && throwsWith(() => SUP.clean({ bandage: 5, tonic: 4 }, 4), /carries 8 supplies at most/) && throwsWith(() => SUP.clean({ bandage: 3 }, 1), /carries 2 supplies/) && throwsWith(() => SUP.clean({ sword: 1 }, 4), /not something a party can pack/)
    && throwsWith(() => SUP.clean({ bandage: 1.5 }, 4), /whole number/) && throwsWith(() => SUP.clean({ bandage: -1 }, 4), /whole number/),
    'a pack holds only supplies, whole numbers of them, and no more than two for each of the party');
  const lit = SUP.abilitiesFor({ bandage: 2, field_rations: 1, tonic: 1, torch: 1, rope: 3 }, false), dark = SUP.abilitiesFor({ bandage: 2, torch: 1 }, true);
  check(lit.abilities.map(a => a.key).join() === 's_bandage,s_rations,s_tonic' && JSON.stringify(lit.pool) === '{"bandage":2,"field_rations":1,"tonic":1}' && dark.abilities.map(a => a.key).join() === 's_bandage,s_torch' && dark.pool.torch === 1
    && lit.abilities.every(a => a.item && a.pool && a.school === 'supplies' && a.name && a.icon && a.desc) && SUP.abilitiesFor({}, true).abilities.length === 0,
    'in a fight each kind in the pack is an ability drawing on the party\'s one pool: a torch only where it is dark, a rope never');
  check(JSON.stringify(SUP.afterFight({ bandage: 2, tonic: 1, rope: 3 }, { bandage: 1, tonic: 0 })) === '{"bandage":1,"rope":3}' && JSON.stringify(SUP.items({ bandage: 1, rope: 3 })) === '[{"item":"bandage","qty":1},{"item":"rope","qty":3}]',
    'after a fight the pack is what the pool has left; what was not in the fight (the rope) is untouched');
  const v = SUP.view({ bandage: 2, torch: 1, rope: 1 });
  check(v.length === 3 && v[0].use === 'one' && v[0].qty === 2 && v[1].use === null && /lit in a fight/.test(v[1].why) && /by itself/.test(v[2].why) && SUP.view({ field_rations: 1 })[0].use === 'all', 'the screen is told how each is used between rooms: on one citizen, on everyone, or not there (and why)');

  console.log('Supplies on the board');
  const ab = (key, o = {}) => ({ key, name: key, icon: '•', kind: 'attack', target: 'enemy', min: 1, max: 1, shape: 'single', dmg: 20, block: 0, heal: 0, fx: {}, cooldown: 0, quick: false, uses: null, ...o });
  const kit = SUP.abilitiesFor({ bandage: 1, field_rations: 1, tonic: 1, torch: 1 }, true);
  const u = (id, o) => ({ id, name: id, cls: 'guard', maxHp: 90, armour: 0, agility: 50, move: 3, jump: 1, abilities: [ab('hit')].concat(kit.abilities.map(a => ({ ...a, fx: { ...a.fx } }))), ...(o || {}) });
  const flat = () => ({ w: 7, h: 7, land: 'plains', tiles: Array.from({ length: 49 }, () => ({ h: 0, t: 'grass' })) });
  const mk = (pool, more) => {
    const st = E.createBattle({ seed: 3, land: 'plains', map: flat(), pool, party: [u('a', { hp: 30, agility: 90 }), u('b', { down: true }), u('c', { hp: 50, agility: 80 })], enemies: [u('x', { agility: 1, abilities: [ab('hit'), ab('shoot', { min: 2, max: 6 })], maxHp: 400 })], ...(more || {}) });
    const p = { a: [3, 5], b: [4, 5], c: [0, 6], x: [3, 1] };
    for (const q of st.units) { q.x = p[q.id][0]; q.y = p[q.id][1]; }
    return st;
  };
  let st = mk({ bandage: 1, field_rations: 1, tonic: 1, torch: 1 });
  const A = () => E.unit(st, 'a'), B = () => E.unit(st, 'b'), C = () => E.unit(st, 'c'), X = () => E.unit(st, 'x'), kitOf = k => A().abilities.find(a => a.key === k);
  const fore = E.forecast(st, A(), kitOf('s_bandage'), 4, 5)[0];
  let ev = E.use(st, 's_bandage', 4, 5);
  check(fore.heal === 30 && fore.raise === true && ev.some(e => e.type === 'raise' && e.id === 'b') && !B().down && B().hp === 30 && st.pool.bandage === 0 && st.turn.acted,
    'a bandage on a fallen citizen beside you: they are up with a third of their health; it is the citizen\'s action, and the pack has one fewer');
  check(E.canUse(st, C(), C().abilities.find(a => a.key === 's_bandage')).why === 'spent' && E.use(st, 's_tonic', 3, 5) === null, 'the pool is the party\'s: with the last bandage gone nobody has one; and a citizen acts once a turn');
  E.endTurn(st);
  check(E.current(st).id === 'c', '(the next citizen)');
  const hpA = A().hp, hpC = C().hp, hpB = B().hp;
  ev = E.use(st, 's_rations', C().x, C().y);
  check(A().hp === hpA + 9 && C().hp === hpC + 9 && B().hp === hpB + 9 && X().hp === 400 && st.pool.field_rations === 0, 'field rations: everyone of the party on their feet gets a tenth of their health back, wherever they stand', `${hpA} → ${A().hp}`);
  // Rations do not stand the fallen up; a bandage on yourself heals you.
  st = mk({ bandage: 2, field_rations: 1 });
  E.use(st, 's_rations', 3, 5);
  check(B().down && B().hp === 0, 'rations do not stand a fallen citizen up');
  E.endTurn(st);
  const before = C().hp;
  E.use(st, 's_bandage', C().x, C().y);
  check(C().hp === before + 30 && st.pool.bandage === 1 && E.touched(st, C(), C().abilities.find(a => a.key === 's_bandage'), 3, 5).length === 0, 'a bandage works on yourself or someone beside you, no further');
  // A tonic: blows a fifth stronger for the rest of the battle.
  st = mk({ tonic: 1 });
  A().x = 3; A().y = 2;
  const plain = E.hitOf(st, A(), A().abilities[0], X(), 1).dmg;
  ev = E.use(st, 's_tonic', 3, 2);
  const strong = E.hitOf(st, A(), A().abilities[0], X(), 1).dmg;
  check(ev.some(e => e.type === 'edge' && e.id === 'a') && A().edge === 1.2 && strong === Math.round(plain * 1.2) && E.hitOf(st, C(), C().abilities[0], X(), 1).dmg === E.hitOf(mk({}), E.unit(mk({}), 'c'), ab('hit'), X(), 1).dmg, 'a tonic: the one who drinks it strikes a fifth harder for the rest of the fight, and only they', `${plain} → ${strong}`);
  const pre = E.createBattle({ seed: 3, land: 'plains', map: flat(), party: [{ ...u('a'), edge: 1.2 }], enemies: [u('x', { agility: 1 })] });
  check(E.unit(pre, 'a').edge === 1.2, 'a tonic drunk before the fight is on the citizen as the fight begins');
  // A torch lights a dark lair.
  st = mk({ torch: 1 });
  st.dark = 3;
  const bow = ab('shoot', { min: 2, max: 6 });
  C().abilities.push(bow); C().x = 3; C().y = 6;      // five tiles from the foe: in the bow's reach, past what the dark allows
  const blind = E.touched(st, C(), bow, 3, 1).length;
  ev = E.use(st, 's_torch', 3, 5);
  check(blind === 0 && ev.some(e => e.type === 'light') && st.dark === 0 && E.touched(st, C(), bow, 3, 1).length === 1 && st.pool.torch === 0, 'a torch lit in a dark lair: the whole party can see to aim for the rest of the fight');
  // The mind leaves supplies alone; a stored battle plays back with its pool.
  const auto = E.autoplay({ seed: 9, land: 'plains', pool: { bandage: 2, field_rations: 2, tonic: 2 }, party: [u('a', { hp: 20 }), u('c', { hp: 20 })], enemies: [u('x', { agility: 1, maxHp: 60, abilities: [ab('hit')] })] }, 400);
  check(E.over(auto) && auto.pool.bandage === 2 && auto.pool.field_rations === 2 && auto.pool.tonic === 2, 'left to the mind, a battle uses none of the party\'s supplies (they are the player\'s to spend)');
  const setup = { seed: 3, land: 'plains', pool: { bandage: 1 }, party: [u('a', { hp: 30, agility: 90 })], enemies: [u('x', { agility: 1 })] };
  const r0 = E.replay(setup, []).state, who = E.current(r0), acts = [{ t: 'use', key: 's_bandage', x: who.x, y: who.y }];
  const r1 = E.replay(setup, acts), r2 = E.replay(setup, acts);
  check(r1.bad === -1 && r1.state.pool.bandage === 0 && E.checksum(r1.state) === E.checksum(r2.state) && E.checksum(r1.state) !== E.checksum(E.replay(setup, []).state) && E.replay(setup, acts.concat(acts)).bad === 1, 'a stored battle plays back with its pool, and a supply that is gone cannot be used again');
  check(EV.MARKS.tonic && EV.MARKS.tonic.fights === 1 && EV.MARKS.tonic.edge === SUP.TONIC && EV.afterFight([{ key: 'tonic', kind: 'mark', fights: 1, who: 7 }]).length === 0 && EV.carriedView([{ key: 'tonic', kind: 'mark', fights: 1, who: 7 }])[0].who === 7,
    'a tonic drunk between rooms is carried as that citizen\'s, for one fight');
}

async function part2() {
  const BASE = process.env.QUEST_TEST_BASE || 'http://localhost:3000';
  const SECRET = process.env.JWT_SECRET || 'dev-secret-change-in-production';
  const { pool } = require('../db');
  const q = (t, p) => pool.query(t, p);
  const D = require('../lib/dungeons');
  const TU = require('../lib/tuning');
  const RUN = Date.now().toString(36);
  let seq = 0;
  async function player(name, strong = true) {
    const username = `${name}_${RUN}_${seq++}`;
    const usr = (await q("INSERT INTO users (username, email, password_hash, species) VALUES ($1,$2,'x','Mice') RETURNING id", [username, `${username}@t.l`])).rows[0];
    const s = (await q(`INSERT INTO settlements (user_id, name, world_version, tier, wealth, food, timber, stone, metal, tile_q, tile_r, last_tick)
                        VALUES ($1,$2,2,'village',1000,1000,1000,1000,1000,$3,0,NOW()) RETURNING id`, [usr.id, username, 9000 + (Date.now() % 100000) + seq * 40])).rows[0];
    const roles = ['soldier', 'archer', 'farmer', 'farmer'], cits = [];
    const stats = strong ? { strength: 30, agility: 14, endurance: 20, intelligence: 1, charisma: 1 } : { strength: 1, agility: 1, endurance: 1, intelligence: 1, charisma: 1 };
    for (let i = 0; i < 4; i++) cits.push((await q(`INSERT INTO citizens (settlement_id, name, gender, role, stats, skills, life_stage) VALUES ($1,$2,'female',$3,$4,$5,'adult') RETURNING id`,
      [s.id, `${name}${i}${RUN}`, roles[i], JSON.stringify(stats), JSON.stringify({ combat: strong ? 8 : 1 })])).rows[0].id);
    return { id: usr.id, sid: s.id, cits, token: jwt.sign({ userId: usr.id, username, species: 'Mice' }, SECRET) };
  }
  const api = async (p, method, pth, body) => {
    const r = await fetch(BASE + pth, { method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  const stock = async (p, list) => require('../lib/spoils').grantItems(pool, p.sid, list, 'test');
  const have = async p => Object.fromEntries((await q(`SELECT item_key, SUM(quantity)::int AS n FROM inventory_items WHERE settlement_id=$1 AND item_key = ANY($2::text[]) GROUP BY 1`, [p.sid, SUP.KEYS])).rows.map(r => [r.item_key, r.n]));
  const LOOT = { wealth: 50, items: [] }, G = { small: ['rat_cutpurse'], hard: ['fox_footpad', 'rat_cutpurse'] };
  async function dungeon(rooms, seed) {
    const line = rooms.concat([{ id: 'boss', type: 'boss', enemies: ['rat_cutpurse'] }]).map((r, i, all) => ({ ...r, step: i + 1, lane: 2, next: all[i + 1] ? [all[i + 1].id] : [] }));
    return (await q(`INSERT INTO dungeons (source, terrain, tier, seed, layout) VALUES ('test','forest','green',$1,$2) RETURNING *`, [seed, JSON.stringify({ name: 'A Test of Supplies', tier: 'green', terrain: 'forest', omen: false, intro: '', boss: 'a rat', floors: [{ rooms: line }], clear: { wealth: 10, items: [] } })])).rows[0];
  }
  const runRow = async p => (await q(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 ORDER BY id DESC LIMIT 1`, [p.sid])).rows[0];
  const setState = async (p, fn) => { const r = await runRow(p), st = r.party_state; fn(st); await q('UPDATE dungeon_runs SET party_state=$2 WHERE id=$1', [r.id, JSON.stringify(st)]); };
  const move = (p, room) => api(p, 'POST', '/api/dungeons/run/move', { room });
  const use = (p, item, citizen) => api(p, 'POST', '/api/dungeons/run/use', { item, citizen });
  async function fight(p, battleId, first) {
    const bt = (await api(p, 'GET', '/api/tactics/battles/' + battleId)).body.battle;
    const st = E.replay(bt.setup, bt.actions).state;
    let n = bt.count, last = null;
    const send = async a => { if (!E.apply(st, a)) return false; last = await api(p, 'POST', `/api/tactics/battles/${battleId}/act`, { n: n++, action: a }); return last.status === 200; };
    if (st.status === 'placing') await send({ t: 'place', at: {} });
    if (first) await first(st, send);
    for (let g = 0; g < 500 && st.status === 'active'; g++) {
      const cur = E.current(st), keep = st.r, plan = E.plan(st); st.r = keep;
      const acts = [];
      if (plan && plan.to && !st.turn.moved && (plan.to.x !== cur.x || plan.to.y !== cur.y)) acts.push({ t: 'move', x: plan.to.x, y: plan.to.y });
      if (plan && plan.ability && !st.turn.acted) acts.push({ t: 'use', key: plan.ability, x: plan.x, y: plan.y });
      acts.push({ t: 'end' });
      for (const a of acts) { if (st.status !== 'active') break; await send(a); }
    }
    return { last, st, bt };
  }

  const wasOn = await TU.switchOn('dungeons.on');
  await TU.setSwitch('dungeons.on', true);
  try {
    console.log('Packing');
    const a = await player('Sup');
    await stock(a, [{ item: 'bandage', qty: 5 }, { item: 'field_rations', qty: 2 }, { item: 'tonic', qty: 2 }, { item: 'torch', qty: 1 }, { item: 'rope', qty: 2 }]);
    let r = await api(a, 'GET', '/api/dungeons/supplies');
    check(r.status === 200 && r.body.slots_each === 2 && r.body.supplies.length === 5 && r.body.supplies.find(x => x.key === 'bandage').have === 5 && r.body.supplies.find(x => x.key === 'torch').have === 1 && r.body.supplies.every(x => x.name && x.icon && x.says),
      'the town is told what it has to pack, and that each citizen carries two');
    let d = await dungeon([{ id: 't', type: 'treasure', loot: LOOT }, { id: 'f', type: 'fight', enemies: ['rat_cutpurse'] }, { id: 'e', type: 'event', event: 'lookouts_cache', loot: LOOT, groups: G }, { id: 'e2', type: 'event', event: 'lookouts_cache', loot: LOOT, groups: G }], 6101);
    const bad = async pack => { try { await D.start(a.id, d.id, a.cits, pack); return null; } catch (e) { return e; } };
    let e1 = await bad({ bandage: 5, tonic: 2, rope: 2 }), e2 = await bad({ torch: 2 }), e3 = await bad({ sword: 1 });
    check(e1 && e1.status === 400 && /carries 8 supplies at most/.test(e1.message) && e2 && /short of torch/.test(e2.message) && e3 && e3.status === 400 && JSON.stringify(await have(a)) === JSON.stringify({ bandage: 5, field_rations: 2, rope: 2, tonic: 2, torch: 1 })
      && !(await q(`SELECT 1 FROM dungeon_runs WHERE settlement_id=$1`, [a.sid])).rows.length, 'more than the party can carry, more than the stores hold, or what is no supply: refused, nothing leaves the stores, and no party sets out', e1 && e1.message);
    await D.start(a.id, d.id, a.cits, { bandage: 3, field_rations: 1, tonic: 2, rope: 2 });
    let v = (await api(a, 'GET', '/api/dungeons/run')).body.run;
    const st0 = await have(a);
    check(st0.bandage === 2 && st0.field_rations === 1 && !st0.tonic && !st0.rope && st0.torch === 1 && v.pack.map(x => `${x.key}:${x.qty}`).join() === 'bandage:3,field_rations:1,tonic:2,rope:2' && v.pack_room === 8 && v.can_use === true && v.pack.find(x => x.key === 'rope').use === null,
      'packed, the supplies leave the stores at once and are the party\'s; the path screen lists them', JSON.stringify(st0));

    console.log('Between rooms');
    r = await use(a, 'bandage', a.cits[0]);
    check(r.status === 400 && /not hurt/.test(r.body.error), 'a bandage on someone who is not hurt is refused, and not spent', r.body.error);
    await setState(a, st => { st[a.cits[0]].hp = 10; st[a.cits[1]].hp = 0; st[a.cits[1]].down = true; st[a.cits[2]].hp = 20; });
    const max0 = (await runRow(a)).party_state[a.cits[0]].max;
    r = await use(a, 'bandage', a.cits[0]); v = r.body.run;
    check(r.status === 200 && v.party[0].hp === 10 + Math.max(1, Math.round(max0 / 3)) && v.pack.find(x => x.key === 'bandage').qty === 2 && /bandaged/.test(r.body.used.line), 'a bandage heals a third of their health', r.body.used.line);
    r = await use(a, 'bandage', a.cits[1]); v = r.body.run;
    check(r.status === 200 && !v.party[1].down && v.party[1].hp === Math.max(1, Math.round(v.party[1].max / 3)) && /back on their feet/.test(r.body.used.line), 'and stands a fallen citizen up with as much');
    const h2 = v.party.map(m => m.hp);
    r = await use(a, 'field_rations'); v = r.body.run;
    check(r.status === 200 && v.party.every((m, i) => m.hp === Math.min(m.max, h2[i] + Math.max(1, Math.round(m.max * 0.1)))) && !v.pack.some(x => x.key === 'field_rations') && (await use(a, 'field_rations')).status === 400, 'field rations give everyone on their feet a tenth back; when they are gone they are gone');
    r = await use(a, 'tonic', a.cits[0]); v = r.body.run;
    const ton = v.carried.find(c => c.key === 'tonic');
    check(r.status === 200 && ton && ton.who === a.cits[0] && ton.who_name && ton.fights === 1 && ton.kind === 'blessing' && (await use(a, 'tonic', a.cits[0])).status === 400 && v.pack.find(x => x.key === 'tonic').qty === 1,
      'a tonic is that citizen\'s, for the next fight; the same citizen cannot have two');
    check((await use(a, 'rope')).status === 400 && (await use(a, 'torch')).status === 400 && (await use(a, 'sword')).status === 400 && (await use(a, 'bandage', 999999)).status === 400, 'a rope and a torch are not used from the path; nor what the party has not got, nor on someone who is not of the party');

    console.log('In a fight');
    await move(a, 't');
    r = await move(a, 'f');
    const bid = r.body.board_battle_id;
    let bt = (await api(a, 'GET', '/api/tactics/battles/' + bid)).body.battle;
    const pu = bt.setup.party, drinker = pu.find(x => x.citizen_id === a.cits[0]);
    check(bt.setup.pool.bandage === 1 && bt.setup.pool.tonic === 1 && Object.keys(bt.setup.pool).length === 2 && pu.every(x => x.abilities.filter(k => k.item).map(k => k.key).join() === 's_bandage,s_tonic') && drinker.edge === 1.2 && pu.filter(x => x.edge).length === 1
      && !bt.setup.enemies.some(x => x.abilities.some(k => k.item)), 'the fight has the pack as a pool, every citizen can use what is in it, and the one who drank the tonic strikes a fifth harder');
    check((await use(a, 'bandage', a.cits[2])).status === 400, 'in a fight a supply is used from the battle, not the path');
    // The first citizen to act uses the bandage on themselves; then the mind fights on.
    const f = await fight(a, bid, async (st, send) => { const cur = E.current(st); cur.hp = Math.min(cur.hp, cur.maxHp); await send({ t: 'use', key: 's_bandage', x: cur.x, y: cur.y }); });
    v = f.last.body.dungeon.run;
    check(f.st.status === 'victory' && f.st.pool.bandage === 0 && f.st.pool.tonic === 1 && !v.pack.some(x => x.key === 'bandage') && v.pack.find(x => x.key === 'tonic').qty === 1 && v.pack.find(x => x.key === 'rope').qty === 2 && !v.carried.some(c => c.key === 'tonic'),
      'a bandage used in the fight is gone from the pack afterwards; what was not used is still there; the tonic drunk before it has worn off', v.pack.map(x => `${x.key}:${x.qty}`).join());

    console.log('A rope');
    r = await move(a, 'e'); v = r.body.run;
    const climb = v.pending.options.find(o => o.key === 'climb'), roll = EV.rollOf([6101, a.sid, 'event', 0, 'e', 'climb']), wins = roll < climb.chance;
    const hpBefore = v.party.map(m => m.hp), w0 = v.loot.wealth;
    r = await api(a, 'POST', '/api/dungeons/run/choose', { option: 'climb' }); v = r.body.run;
    if (wins) check(v.happened.won === true && !v.happened.rope && v.pack.find(x => x.key === 'rope').qty === 2, `(the climb came off, ${roll} against ${climb.chance}: the rope was not needed)`);
    else check(v.pending === null && v.happened.won === false && v.happened.rope === true && /rope held/.test(v.happened.text) && v.party.every((m, i) => m.hp === hpBefore[i]) && v.pack.find(x => x.key === 'rope').qty === 1 && v.loot.wealth === w0,
      `a try that misses (${roll} against ${climb.chance}) costs nothing with a rope in the pack: nobody is hurt, and the rope is used up`, v.happened.lines.join(' '));
    check(v.pending === null && v.moves.join() === 'e2' && r.body.run.rooms.find(x => x.id === 'e').visited, 'either way the party walks on');
    r = await move(a, 'e2');
    check(r.body.run.pending.rope === true, 'the event\'s panel is told there is a rope in the pack');

    console.log('Going home');
    const before = await have(a);
    r = await api(a, 'POST', '/api/dungeons/run/choose', { option: 'pass' });
    r = await api(a, 'POST', '/api/dungeons/run/leave'); v = r.body.run;
    const after = await have(a), ropes = (await runRow(a)).pack.rope || 0;
    check(r.status === 200 && v.status === 'left' && (after.tonic || 0) === (before.tonic || 0) + 1 && (after.rope || 0) === (before.rope || 0) + ropes && v.result.kept.items.some(i => i.item_key === 'tonic' && i.qty === 1),
      'turning back, the supplies that were not used come home to the stores, and the ending lists them', JSON.stringify(after));
    // A defeat loses them.
    const b = await player('Supd', false);
    await stock(b, [{ item: 'bandage', qty: 2 }]);
    d = await dungeon([{ id: 'f', type: 'fight', enemies: ['grum', 'redtooth', 'fox_footpad'] }], 6202);
    await D.start(b.id, d.id, b.cits, { bandage: 2 });
    await setState(b, st => { for (const id of Object.keys(st)) st[id].hp = 1; });      // (on their last legs, against two bosses)
    r = await move(b, 'f');
    const lost = await fight(b, r.body.board_battle_id);
    const end = lost.last.body.dungeon;
    check(lost.st.status === 'defeat' && end.ended && end.run.status === 'defeat' && !(await have(b)).bandage && end.run.result.lost.items.some(i => i.item_key === 'bandage' && i.qty === 2), 'a party that is beaten loses its supplies with its loot');
    // Called back on the road: the pack comes home.
    const c = await player('Supr');
    await stock(c, [{ item: 'rope', qty: 2 }]);
    d = await dungeon([{ id: 'f', type: 'fight', enemies: ['rat_cutpurse'] }], 6303);
    await q(`UPDATE dungeons SET source='map', q=$2, r=3 WHERE id=$1`, [d.id, 9000 + (Date.now() % 100000) + seq * 40]);
    await q(`UPDATE settlements SET tile_r=0 WHERE id=$1`, [c.sid]);
    r = await D.start(c.id, d.id, c.cits, { rope: 2 }).catch(e => ({ error: e.message }));
    if (r.run && r.run.status === 'travelling') {
      const gone = !(await have(c)).rope;
      await D.recall(c.id);
      await q(`UPDATE dungeon_runs SET home_at = NOW() - INTERVAL '1 second', meet = NULL WHERE settlement_id=$1`, [c.sid]);
      await D.arrivals(c.sid);
      check(gone && (await have(c)).rope === 2 && !(await q(`SELECT 1 FROM dungeon_runs WHERE settlement_id=$1`, [c.sid])).rows.length, 'a party called back on the road brings its pack home with it');
    } else check(false, 'a party called back on the road brings its pack home with it', 'the test dungeon was not walked to: ' + JSON.stringify(r.error || (r.run && r.run.status)));
  } finally {
    await TU.setSwitch('dungeons.on', wasOn);
    await pool.end();
  }
}

(async () => {
  part1();
  if (process.env.DATABASE_URL) {
    try { await part2(); } catch (e) { fail++; console.error('  FAIL part 2 crashed:', e); }
  } else console.log('\n(Part 2 skipped — set DATABASE_URL)');
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
