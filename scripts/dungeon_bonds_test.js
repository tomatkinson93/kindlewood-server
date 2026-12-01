// Bonds in a dungeon party, the talk by the fire at a rest, and the omen drawn at the door
// (docs/DUNGEONS.md §18; lib/dungeon_bonds.js).
//   node scripts/dungeon_bonds_test.js                         the rules (no database)
//   DATABASE_URL=… QUEST_TEST_BASE=http://localhost:3999 node scripts/dungeon_bonds_test.js      and whole runs through the routes
'use strict';
const jwt = require('jsonwebtoken');
let pass = 0, fail = 0;
const check = (ok, name, extra) => { console.log((ok ? '  ok   ' : '  FAIL ') + name + (extra != null && extra !== '' ? ' — ' + extra : '')); ok ? pass++ : fail++; };

const B = require('../lib/dungeon_bonds');
const EV = require('../lib/dungeon_events');
const S = require('../lib/social');
const E = require('../lib/tactics_engine');

function part1() {
  console.log('Side by side');
  const ab = (key, o = {}) => ({ key, name: key, icon: '•', kind: 'attack', target: 'enemy', min: 1, max: 1, shape: 'single', dmg: 40, block: 0, heal: 0, fx: {}, cooldown: 0, quick: false, uses: null, ...o });
  const u = (id, o) => ({ id, name: id, cls: 'guard', maxHp: 200, armour: 0, agility: 50, move: 3, jump: 1, abilities: [ab('hit')], ...(o || {}) });
  const flat = { w: 7, h: 7, land: 'plains', tiles: Array.from({ length: 49 }, () => ({ h: 0, t: 'grass' })) };
  const st = E.createBattle({ seed: 3, land: 'plains', map: flat, party: [u('a', { bonds: ['b'] }), u('b', { bonds: ['a'] }), u('c')], enemies: [u('x', { agility: 99 }), u('y', { bonds: ['x'] })] });
  const at = { a: [3, 4, 'n'], b: [4, 4, 'n'], c: [0, 6, 'n'], x: [3, 3, 's'], y: [6, 0, 's'] };
  for (const q of st.units) { q.x = at[q.id][0]; q.y = at[q.id][1]; q.face = at[q.id][2]; }
  const X = E.unit(st, 'x'), A = E.unit(st, 'a'), Bq = E.unit(st, 'b'), C = E.unit(st, 'c');
  const beside = E.hitOf(st, X, X.abilities[0], A, 1);
  Bq.x = 6; Bq.y = 6;
  const apart = E.hitOf(st, X, X.abilities[0], A, 1);
  Bq.x = 4; Bq.y = 4; Bq.down = true;
  const fallen = E.hitOf(st, X, X.abilities[0], A, 1);
  Bq.down = false; C.x = 2; C.y = 4; Bq.x = 6; Bq.y = 6;
  const stranger = E.hitOf(st, X, X.abilities[0], A, 1);
  check(beside.beside === true && beside.dmg === Math.round(40 * E.RULES.BESIDE) && apart.beside === false && apart.dmg === 40 && fallen.beside === false && stranger.beside === false && E.RULES.BESIDE === 0.9,
    'standing beside someone they are bound to, a citizen takes a tenth less; not when they are apart, when the other is down, or beside a stranger', `${apart.dmg} → ${beside.dmg}`);
  Bq.x = 4; Bq.y = 4;
  check(E.besideBond(st, A) === Bq && E.besideBond(st, Bq) === A && E.besideBond(st, C) === null && E.forecast(st, X, X.abilities[0], 3, 4)[0].beside === true, 'the forecast says so, and the board can ask who stands beside whom');
  const ev = E.use(st, 'hit', 3, 4).find(e => e.type === 'hit');
  check(ev.beside === true && ev.dmg === 36 && A.hp === 164, 'the hit lands a tenth lighter, and says why');

  console.log('Bonds and what they are worth');
  const ps = [{ a: 1, b: 2, kind: 'partners', tie: 'partner' }, { a: 1, b: 3, kind: 'kin', tie: 'parent-child' }, { a: 3, b: 4, kind: 'kin', tie: 'sibling' }, { a: 1, b: 5, kind: 'close', tie: 'friend' }, { a: 1, b: 4, kind: 'kin', tie: 'parent-child' }];
  check(B.healthOf(ps, 2) === 0.06 && B.healthOf(ps, 3) === 0.08 && B.healthOf(ps, 5) === 0.03 && B.healthOf(ps, 1) === B.CAP && B.healthOf(ps, 9) === 0 && B.CAP === 0.12,
    'in the party a partner is worth 6% more health, kin 4%, a close friend 3%: 12% at most for anyone');
  check(B.labelOf(ps[0], 1) === 'partner' && B.labelOf(ps[1], 1) === 'child' && B.labelOf(ps[1], 3) === 'parent' && B.labelOf(ps[2], 3) === 'sibling' && B.labelOf(ps[3], 5) === 'close friend'
    && B.labelOf({ a: 7, b: 8, kind: 'kin', tie: 'child-parent' }, 7) === 'parent' && B.labelOf({ a: 7, b: 8, kind: 'kin', tie: 'child-parent' }, 8) === 'child', 'each is told what the other is to them: partner, parent, child, sibling, close friend');
  const fp = B.forParty(ps, { 1: 'Ash', 2: 'Bram', 3: 'Cob', 4: 'Dee', 5: 'Elm' });
  check(B.unitBonds(ps, 3).sort().join() === 'c1,c4' && fp[2].length === 1 && fp[2][0].name === 'Ash' && fp[2][0].kind === 'partners' && fp[2][0].health === 6 && fp[2][0].icon && fp[1].length === 4 && !fp[9], 'the screen is given each citizen\'s bonds by name, with what each is worth');

  console.log('The omen');
  const c1 = B.omenCards([77, 5], 0.6), c2 = B.omenCards([77, 5], 0.6), all = B.omenCards([77, 5], 1), none = B.omenCards([77, 5], 0);
  let bless = 0, n = 0;
  for (let i = 0; i < 400; i++) for (const k of B.omenCards([i, 9], 0.6)) { n++; if (EV.MARKS[k].kind === 'blessing') bless++; }
  check(c1.length === 3 && new Set(c1).size === 3 && c1.join() === c2.join() && c1.every(k => EV.MARKS[k]) && all.every(k => EV.MARKS[k].kind === 'blessing') && none.every(k => EV.MARKS[k].kind === 'curse') && bless / n > 0.54 && bless / n < 0.66
    && B.omenCards([78, 5], 0.6).join() !== c1.join(), 'three cards, no mark twice, the same for the same door and town; the share that are blessings is the tunable\'s', `${Math.round(100 * bless / n)}% blessings at 0.6`);
  check(B.OMEN.BLESSINGS.concat(B.OMEN.CURSES).every(k => EV.MARKS[k] && !EV.MARKS[k].fights) && B.OMEN.BLESSINGS.every(k => EV.MARKS[k].kind === 'blessing') && B.OMEN.CURSES.every(k => EV.MARKS[k].kind === 'curse') && B.cardView('sodden').kind === 'curse' && B.cardView('sodden').says,
    'every card is a blessing or a curse that lasts the run');
  check(require('../lib/tuning').LIFE_KEYS.DUNGEON_OMEN_BLESSING.default === 0.6 && require('../lib/tuning').LIFE_KEYS.DUNGEON_OMEN_BLESSING.group === 'Dungeons', 'the odds are a number Dev Tools can change (three in five to begin with)');

  console.log('A few lines of a talk');
  const good = B.linesOf('fishing', { id: 1 }, { id: 2 }, { speaker: 'likes', listener: 'likes' }, true, 4), bad = B.linesOf('fishing', { id: 1 }, { id: 2 }, { speaker: 'fine', listener: 'dull' }, false, 4);
  check(good.length === 3 && good[0].who === 1 && good[1].who === 2 && good[2].who === 1 && /pike/.test(good[0].text) && good[1].text !== bad[1].text && /Never mind/.test(bad[2].text) && S.TOPICS.every(t => B.linesOf(t.key, { id: 1 }, { id: 2 }, { speaker: 'fine', listener: 'fine' }, true, 0)[0].text.length > 10),
    'every topic has something to open with, and the answer shows how the listener took it');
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
  // Four grown-ups: 0 and 1 are partners, 2 is the child of 0, 3 is a stranger to them all.
  async function player(name) {
    const username = `${name}_${RUN}_${seq++}`;
    const usr = (await q("INSERT INTO users (username, email, password_hash, species) VALUES ($1,$2,'x','Mice') RETURNING id", [username, `${username}@t.l`])).rows[0];
    const s = (await q(`INSERT INTO settlements (user_id, name, world_version, tier, wealth, food, timber, stone, metal, tile_q, tile_r, last_tick)
                        VALUES ($1,$2,2,'village',1000,1000,1000,1000,1000,$3,0,NOW()) RETURNING id`, [usr.id, username, 9000 + (Date.now() % 100000) + seq * 40])).rows[0];
    const cits = [];
    for (let i = 0; i < 4; i++) cits.push((await q(`INSERT INTO citizens (settlement_id, name, gender, role, stats, skills, life_stage) VALUES ($1,$2,'female',$3,$4,$5,'adult') RETURNING id`,
      [s.id, `${name}${i} ${RUN}`, i === 0 ? 'soldier' : 'farmer', JSON.stringify({ strength: 30, agility: 14, endurance: 20, intelligence: 12, charisma: 10 }), JSON.stringify({ combat: 8 })])).rows[0].id);
    await q('UPDATE citizens SET partner_id=$2 WHERE id=$1', [cits[0], cits[1]]); await q('UPDATE citizens SET partner_id=$2 WHERE id=$1', [cits[1], cits[0]]);
    await q('UPDATE citizens SET parent_ids=$2 WHERE id=$1', [cits[2], JSON.stringify([cits[0]])]);
    return { id: usr.id, sid: s.id, cits, token: jwt.sign({ userId: usr.id, username, species: 'Mice' }, SECRET) };
  }
  const api = async (p, method, pth, body) => {
    const r = await fetch(BASE + pth, { method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => ({})) };
  };
  async function dungeon(rooms, seed, omen) {
    const line = rooms.concat([{ id: 'boss', type: 'boss', enemies: ['rat_cutpurse'] }]).map((r, i, all) => ({ ...r, step: i + 1, lane: 2, next: all[i + 1] ? [all[i + 1].id] : [] }));
    return (await q(`INSERT INTO dungeons (source, terrain, tier, seed, layout) VALUES ('test','forest','green',$1,$2) RETURNING *`, [seed, JSON.stringify({ name: 'A Test of Bonds', tier: 'green', terrain: 'forest', ...(omen ? {} : { omen: false }), intro: '', boss: 'a rat', floors: [{ rooms: line }], clear: { wealth: 10, items: [] } })])).rows[0];
  }
  const runRow = async p => (await q(`SELECT * FROM dungeon_runs WHERE settlement_id=$1 ORDER BY id DESC LIMIT 1`, [p.sid])).rows[0];
  const setState = async (p, fn) => { const r = await runRow(p), st = r.party_state; fn(st); await q('UPDATE dungeon_runs SET party_state=$2 WHERE id=$1', [r.id, JSON.stringify(st)]); };
  const move = (p, room) => api(p, 'POST', '/api/dungeons/run/move', { room });
  const end = async p => { await q(`UPDATE dungeon_runs SET status='left', ended_at=NOW() WHERE settlement_id=$1 AND status='active'`, [p.sid]); await q(`UPDATE tactics_battles SET status='left' WHERE settlement_id=$1 AND status='active'`, [p.sid]); };
  const rel = async (a, b) => (await q('SELECT score, state FROM citizen_relationships WHERE citizen_a_id=$1 AND citizen_b_id=$2', [Math.min(a, b), Math.max(a, b)])).rows[0] || { score: 0, state: 'strangers' };

  const wasOn = await TU.switchOn('dungeons.on');
  await TU.setSwitch('dungeons.on', true);
  try {
    console.log('Bonds in the party');
    const a = await player('Bond');
    const CR = require('../lib/combat_resolver'), base = await CR.partyHealth(a.cits, CR.withParty(null, await require('../lib/careers').combatDeltas(a.sid, a.cits).catch(() => ({}))));
    const hp = id => base.find(x => x.id === id).maxHp;
    let d = await dungeon([{ id: 'f', type: 'fight', enemies: ['rat_cutpurse'] }, { id: 'r', type: 'rest' }, { id: 'r2', type: 'rest' }], 7101);
    await D.start(a.id, d.id, a.cits);
    let v = (await api(a, 'GET', '/api/dungeons/run')).body.run;
    const m = i => v.party[i];
    check(m(0).bonds.map(x => x.label).sort().join() === 'child,partner' && m(1).bonds.length === 1 && m(1).bonds[0].label === 'partner' && m(1).bonds[0].name.startsWith('Bond0') && m(2).bonds[0].label === 'parent' && m(3).bonds.length === 0
      && m(0).bond_health === 10 && m(1).bond_health === 6 && m(2).bond_health === 4 && m(3).bond_health === 0 && v.bond_rule.beside === 10, 'the path screen is told who is bound to whom: partners, a parent and her child, and one who is nobody\'s; and what each bond is worth');
    check(m(0).max === Math.round(hp(a.cits[0]) * 1.10) && m(1).max === Math.round(hp(a.cits[1]) * 1.06) && m(2).max === Math.round(hp(a.cits[2]) * 1.04) && m(3).max === hp(a.cits[3]) && v.party.every(x => x.hp === x.max),
      'they set out with that much more health: 10% for the one with a partner and a child beside her, 6%, 4%, and nothing for the stranger', v.party.map(x => x.max).join(' '));
    let r = await move(a, 'f');
    const bt = (await api(a, 'GET', '/api/tactics/battles/' + r.body.board_battle_id)).body.battle, pu = bt.setup.party;
    check(pu[0].bonds.sort().join() === ['c' + a.cits[1], 'c' + a.cits[2]].sort().join() && pu[1].bonds.join() === 'c' + a.cits[0] && !pu[3].bonds && pu[0].bond_info.length === 2 && pu[0].maxHp === m(0).max && pu.every((u, i) => u.hp === m(i).hp && u.hp === u.maxHp) && pu[3].maxHp === m(3).max,
      'in a fight each carries who they are bound to (for standing side by side) and the same health');
    await D.adminWin(a.id);

    console.log('The talk by the fire');
    await setState(a, st => { for (const id of Object.keys(st)) st[id].hp = Math.round(st[id].max * 0.2); st[a.cits[2]].hp = 0; st[a.cits[2]].down = true; });
    r = await move(a, 'r'); v = r.body.run;
    const tk = v.pending.talk;
    check(v.pending.kind === 'rest' && v.pending.options.map(o => o.key).join() === 'rest,talk' && /rests? a while \(25%\)/.test(v.pending.options[1].text) && tk && tk.topics.length === 16 && tk.members.length === 4 && tk.gain === 6 && tk.members.every(x => x.known && Array.isArray(x.known.likes)),
      'a rest offers a full rest, or a shorter one while two of them talk; the screen is given the topics and what is known of each citizen');
    const talk = (x, y, topic) => api(a, 'POST', '/api/dungeons/run/talk', { a: x, b: y, topic });
    check((await talk(a.cits[0], a.cits[0], 'fishing')).status === 400 && (await talk(a.cits[0], 999999, 'fishing')).status === 400 && (await talk(a.cits[0], a.cits[3], 'taxes')).status === 400 && (await runRow(a)).room_open === true, 'not with themselves, not with someone who is not of the party, not about what nobody talks about');
    const before = await rel(a.cits[0], a.cits[3]), hp0 = Object.fromEntries(v.party.map(x => [x.id, x]));
    const interests = await S.ensure(a.sid), want = Math.round(S.chance('fishing', interests.get(a.cits[0]), interests.get(a.cits[3]), {}) * 100), roll = EV.rollOf([7101, a.sid, 'talk', 0, 'r']);
    r = await talk(a.cits[0], a.cits[3], 'fishing'); v = r.body.run;
    const t = r.body.talked, after = await rel(a.cits[0], a.cits[3]), good = roll < want;
    check(r.status === 200 && t.chance === want && t.roll === roll && t.got_along === good && t.delta === (good ? 6 : Math.max(-2, -before.score)) && Number(after.score) === Number(before.score) + t.delta && t.lines.length === 3 && t.topic_label === 'Fishing' && t.a.name && t.b.felt,
      `the talk is the town's own, rolled once for the room: ${roll} against ${want}, so they ${good ? 'get along and their bond grows by 6 (twice a town chat)' : 'do not, and it slips by 2'}`, `${before.score} → ${after.score}`);
    const gain = (x, share) => Math.max(1, Math.round(x.max * share));
    check(v.party.every(x => { const was = hp0[x.id], full = good && (x.id === a.cits[0] || x.id === a.cits[3]); return !x.down && x.hp === Math.min(x.max, (was.down ? 0 : was.hp) + gain(x, full ? 0.5 : 0.25)); }) && v.pending === null && v.moves.join() === 'r2',
      `everyone rests half as much (the fallen stand up)${good ? ', the two who got along in full' : ''}, and the party walks on`, v.party.map(x => `${x.hp}/${x.max}`).join(' '));
    check(v.talked && v.talked.topic === 'fishing' && (await api(a, 'GET', '/api/dungeons/run')).body.run.talked.got_along === good && (await talk(a.cits[0], a.cits[3], 'music')).status === 400, 'the scene can be read again after a reload; a fire is talked by once');
    const known = (await q('SELECT known FROM citizen_interests WHERE citizen_id = ANY($1::int[])', [[a.cits[0], a.cits[3]]])).rows;
    const chron = (await q(`SELECT text FROM chronicle WHERE settlement_id=$1 AND text LIKE '%talked about fishing%'`, [a.sid]).catch(() => ({ rows: [] }))).rows;
    check(known.length === 2 && known.every(k => (k.known || []).includes('fishing')) && (good ? chron.length === 1 : chron.length === 0), `what each thinks of the topic is now known in the town${good ? ', and the chronicle remembers the talk' : ''}`);
    // A bond that grows on the run counts from the next room.
    await q(`INSERT INTO citizen_relationships (settlement_id, citizen_a_id, citizen_b_id, score, state) VALUES ($1,$2,$3,60,'close')
             ON CONFLICT (citizen_a_id, citizen_b_id) DO UPDATE SET score = 60, state = 'close'`, [a.sid, Math.min(a.cits[0], a.cits[3]), Math.max(a.cits[0], a.cits[3])]);
    v = (await api(a, 'GET', '/api/dungeons/run')).body.run;
    check(v.party[3].bonds.length === 1 && v.party[3].bonds[0].label === 'close friend' && v.party[3].bond_health === 3 && v.party[0].bond_health === 12, 'two who have become close friends are bound from then on (and nobody has more than 12%)');
    // A full rest is still there, and takes the place of the talk.
    r = await move(a, 'r2');
    r = await api(a, 'POST', '/api/dungeons/run/choose', { option: 'rest' });
    check(r.status === 200 && r.body.run.pending === null && !r.body.run.talked && (await talk(a.cits[0], a.cits[1], 'music')).status === 400, 'resting in full is still a choice, and then there is no talk');
    await end(a);

    console.log('The omen at the door');
    const b = await player('Omen');
    d = await dungeon([{ id: 'f', type: 'fight', enemies: ['rat_cutpurse'] }], 7202, true);
    await D.start(b.id, d.id, b.cits);
    v = (await api(b, 'GET', '/api/dungeons/run')).body.run;
    const cards = B.omenCards([7202, b.sid], TU.value('DUNGEON_OMEN_BLESSING') ?? 0.6);
    check(v.pending && v.pending.kind === 'omen' && v.pending.cards === 3 && v.moves.length === 0 && v.omen === null && v.carried.length === 0 && !JSON.stringify(v).includes(cards[0]), 'at the door the party must draw one of three cards, face down: nothing says what they hold');
    check((await move(b, 'f')).status === 400 && (await api(b, 'POST', '/api/dungeons/run/choose', { option: 'omen:3' })).status === 400 && (await api(b, 'POST', '/api/dungeons/run/choose', { option: 'rest' })).status === 400, 'no walking in before it is drawn, and only one of the three');
    r = await api(b, 'POST', '/api/dungeons/run/choose', { option: 'omen:1' }); v = r.body.run;
    check(r.status === 200 && v.omen.picked === 1 && v.omen.cards.map(c => c.key).join() === cards.join() && v.omen.cards.every(c => c.name && c.icon && c.says && ['blessing', 'curse'].includes(c.kind)) && v.carried.length === 1 && v.carried[0].key === cards[1]
      && v.carried[0].kind === v.omen.cards[1].kind && v.pending === null && v.moves.join() === 'f', 'the card drawn is the run\'s to carry, a blessing or a curse; the other two are shown for what they were; and the way in opens', `${v.omen.cards.map(c => c.kind).join(', ')}: drew ${v.carried[0].name}`);
    check((await api(b, 'POST', '/api/dungeons/run/choose', { option: 'omen:0' })).status === 400 && (await api(b, 'GET', '/api/dungeons/run')).body.run.omen.picked === 1, 'an omen is drawn once');
    await end(b);
    // A blessing that gives more health does not leave a citizen short of it (the owner saw "health missing", 2026-12-01).
    {
      const EVm = require('../lib/dungeon_events');
      const f = await player('Favour');
      const fd = await dungeon([{ id: 'f', type: 'fight', enemies: ['rat_cutpurse'] }], 7203, false);
      await D.start(f.id, fd.id, f.cits);
      const before = (await api(f, 'GET', '/api/dungeons/run')).body.run.party;
      const half = before[1];
      await q(`UPDATE dungeon_runs SET carried=$2, party_state = jsonb_set(party_state, $3, to_jsonb($4::int)) WHERE settlement_id=$1 AND status='active'`,
        [f.sid, JSON.stringify(EVm.carry([], 'woods_favour', 'omen')), `{${half.id},hp}`, Math.round(half.max / 2)]);
      await move(f, 'f');
      const fu = (await q(`SELECT setup FROM tactics_battles WHERE settlement_id=$1 AND status='active' ORDER BY id DESC LIMIT 1`, [f.sid])).rows[0].setup.party;
      const of = id => fu.find(u => u.citizen_id === id), was = id => before.find(x => x.id === id);
      check(before.every(x => x.hp === x.max) && fu.every(u => u.maxHp > was(u.citizen_id).max) && fu.filter(u => u.citizen_id !== half.id).every(u => u.hp === u.maxHp)
        && Math.abs(of(half.id).hp / of(half.id).maxHp - 0.5) < 0.02 && of(half.id).hp > Math.round(half.max / 2),
        'a blessing that gives more health: whoever was at full health walks into the fight at full health, and one at half walks in at half of the more',
        fu.map(u => `${u.hp}/${u.maxHp} (was ${u.citizen_id === half.id ? Math.round(half.max / 2) : was(u.citizen_id).hp}/${was(u.citizen_id).max})`).join(', '));
      await end(f);
    }
    // The hand-written test dungeons have none; a generated one has.
    const c = await player('Omeg');
    v = (await D.startTest(c.id, 'test_green', c.cits)).run;
    const noOmen = v.pending === null && v.moves.length > 0;
    await end(c);
    v = (await D.startGenerated(c.id, { tier: 'green', terrain: 'forest', seed: 4242 }, c.cits)).run;
    check(noOmen && v.pending && v.pending.kind === 'omen', 'a dungeon the generator makes begins with an omen; the hand-written test dungeons do not');
    await end(c);
    // Going deeper: every floor has a door, and a draw of its own that adds to what the party carries.
    const e = await player('Deep');
    const two = (await q(`INSERT INTO dungeons (source, terrain, tier, seed, layout) VALUES ('test','forest','green',7303,$1) RETURNING *`, [JSON.stringify({ name: 'Two Floors of Omens', tier: 'green', terrain: 'forest', floors: [
      { rooms: [{ id: 'f', step: 1, lane: 2, type: 'fight', enemies: ['rat_cutpurse'], next: ['l'] }, { id: 'l', step: 2, lane: 2, type: 'landing', next: [] }] },
      { rooms: [{ id: 'g', step: 1, lane: 2, type: 'fight', enemies: ['rat_cutpurse'], next: ['r'] }, { id: 'r', step: 2, lane: 2, type: 'rest', next: ['boss'] }, { id: 'boss', step: 3, lane: 2, type: 'boss', enemies: ['rat_cutpurse'], next: [] }] }] })])).rows[0];
    await D.start(e.id, two.id, e.cits);
    v = (await api(e, 'POST', '/api/dungeons/run/choose', { option: 'omen:0' })).body.run;
    const first = v.carried[0].key;
    await move(e, 'f'); await D.adminWin(e.id); await move(e, 'l');
    v = (await api(e, 'POST', '/api/dungeons/run/choose', { option: 'deeper' })).body.run;
    const share = TU.value('DUNGEON_OMEN_BLESSING') ?? 0.6, deep = B.omenCards([7303, e.sid, 'floor', 1], share, [first]);
    check(v.floor === 1 && v.pending && v.pending.kind === 'omen' && v.pending.floor === 1 && /added to what the party already carries/.test(v.pending.text) && v.omen === null && v.omens === 1 && v.moves.length === 0 && v.carried.length === 1
      && (await move(e, 'g')).status === 400, 'a floor deeper there is a new omen to draw before walking on: the first floor\'s cards are not shown again');
    r = await api(e, 'POST', '/api/dungeons/run/choose', { option: 'omen:2' }); v = r.body.run;
    check(r.status === 200 && deep.length === 3 && !deep.includes(first) && v.omen.floor === 1 && v.omen.picked === 2 && v.omen.cards.map(c => c.key).join() === deep.join() && v.omens === 2
      && v.carried.map(c => c.key).join() === [first, deep[2]].join() && v.moves.join() === 'g', 'its three are others than the party carries, and what is drawn is added: the two stack', v.carried.map(c => c.name).join(' + '));
    r = await move(e, 'g');
    const pm = EV.partyMods([{ key: first, kind: 'mark' }, { key: deep[2], kind: 'mark' }]), fb = EV.foeBoost([{ key: first, kind: 'mark' }, { key: deep[2], kind: 'mark' }]);
    const bt2 = (await api(e, 'GET', '/api/tactics/battles/' + r.body.board_battle_id)).body.battle;
    check(r.status === 200 && bt2.setup.carried.length === 2 && (Object.keys(pm).length + (fb.hp || fb.str ? 1 : 0)) >= 1, 'and both go into the next fight');
    await end(e);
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
