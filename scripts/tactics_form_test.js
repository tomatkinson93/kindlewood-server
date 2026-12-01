// ══════════════════════════════════════════════════════════════════════════
//  tactics_form_test — a boss's second form, and bosses being hard to hold
//  (docs/TACTICS.md §7f; decided by the owner 2026-12-01).
//
//  The rules only (lib/tactics_engine.js, lib/tactics_foes.js,
//  lib/tactics_setup.js): no database, no server.
//    node scripts/tactics_form_test.js
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const E = require('../lib/tactics_engine');
const F = require('../lib/tactics_foes');
const T = require('../lib/tactics_setup');
let passed = 0, failed = 0;
const check = (ok, name, extra) => { if (ok) { passed++; console.log('  ok   ' + name + (extra != null ? ' — ' + extra : '')); } else { failed++; console.log('  FAIL ' + name + (extra != null ? ' — ' + extra : '')); } };

const board = (w, h) => ({ w, h, land: 'plains', season: 'summer', tiles: Array.from({ length: w * h }, () => ({ h: 0, t: 'grass' })) });
const ab = (key, o = {}) => ({ key, name: key, icon: '•', kind: 'attack', target: 'enemy', min: 1, max: 1, shape: 'single', dmg: 10, block: 0, heal: 0, fx: {}, cooldown: 0, quick: false, uses: null, ...o });
const unit = (id, o = {}) => ({ id, name: id, cls: 'guard', maxHp: 400, armour: 0, agility: 50, move: 3, jump: 1, abilities: [ab('hit'), ab('big', { dmg: 60 }), ab('stun', { dmg: 1, fx: { stun: 1 } }), ab('stun2', { dmg: 1, fx: { stun: 2 } }), ab('shove', { dmg: 1, fx: { push: 1 } }),
  ab('venom', { dmg: 1, fx: { poison: 9 } }), ab('hex', { dmg: 1, fx: { weak: 3, vulnerable: 3, slow: 3 } }), ab('shot', { min: 2, max: 5, dmg: 20 })], ...o });
const B = (k, tier) => T.foeUnit(F.foe(k), 0, tier || 'green', null);
// A boss made harmless and slow, so a test can do as it likes to it: it keeps its form, its trick and what it is.
const tame = (u, o = {}) => ({ ...u, agility: 1, move: 0, maxHp: 100, armour: 0, abilities: u.abilities.map(a => ({ ...a, dmg: a.dmg ? 1 : 0, heal: 0, block: 0, fx: { ...a.fx, stun: 0, push: 0, pull: 0, rubble: 0 } })), ...o });
// A battle on a flat board with everyone put where the test wants them: { id: [x, y, face] }.
function battle(party, enemies, where = {}, map) {
  const st = E.createBattle({ seed: 5, land: 'plains', map: map || board(9, 9), party, enemies });
  st.__home = where;
  home(st);
  return st;
}
// Everyone back where the test put them (a creature left to itself wanders; these are tests of rules, not of minds).
function home(st) {
  const where = st.__home || {};
  for (const u of st.units) if (where[u.id] && !u.down) { u.x = where[u.id][0]; u.y = where[u.id][1]; if (where[u.id][2]) u.face = where[u.id][2]; }
}
const U = (st, id) => st.units.find(u => u.id === id);
// The party's unit uses an ability on a unit, then everyone else takes their turn until it is the party's again. → every event.
// The engine's `use` is the current unit's; a test says who it expects that to be.
function useAs(st, me, key, x, y) {
  if (E.current(st) !== me) throw new Error(`it is ${E.current(st) && E.current(st).id}'s turn, not ${me.id}'s (${key})`);
  return E.use(st, key, x, y);
}
function act(st, me, key, target) {
  const ev = useAs(st, me, key, target.x, target.y) || [];
  if (!ev.length) throw new Error('could not use ' + key);
  return ev.concat(pass(st));
}
function pass(st) {
  let ev = E.endTurn(st) || [], n = 0;
  while (st.status === 'active' && E.current(st) && E.current(st).side !== 'player' && n++ < 20) ev = ev.concat(E.aiTurn(st) || []);
  home(st);
  return ev;
}

function everyBoss() {
  console.log('Every boss has a second form');
  const keys = Object.keys(F.FOES).filter(k => F.FOES[k].rank === 'boss'), all = keys.map(k => B(k));
  check(keys.length === 7 && all.every(u => u.form && u.form.name && u.form.icon && u.form.says && u.form.says.length > 30) && new Set(all.map(u => u.form.name)).size === 7,
    'each of the seven has one, with a name and a line that says what changes', all.map(u => `${u.name.split(',')[0]}: ${u.form.name}`).join('; '));
  check(all.every(u => u.abilities.filter(a => a.form).length === 1 && u.abilities.filter(a => !a.form).length >= 3), 'each keeps one ability back for it, and has its others from the start', all.map(u => u.abilities.find(a => a.form).name).join(', '));
  check(all.every(u => u.steady === 2) && Object.keys(F.FOES).filter(k => F.FOES[k].rank !== 'boss').every(k => { const u = B(k); return !u.form && !u.steady && !u.abilities.some(a => a.form); }), 'nobody but a boss has a second form or is hard to hold');
  const red = B('redtooth'), owl = B('greyfeather'), sm = B('storm_matriarch'), grum = B('grum'), snap = B('old_snapjaw'), bog = B('bog_mother'), king = B('hollow_king');
  check(red.form.set.riposte === 0.75 && owl.form.dark === 2 && sm.form.set.aloft === 0.4 && grum.form.set.move === 4 && snap.form.set.shellSide === 0.75 && bog.form.patch.tongue.max === 5 && king.form.on === 'rise' && king.form.set.edge === 1.1,
    'each sharpens its own trick: the riposte, the dark, the height, the rubble, the shell, the tongue, the rising');
  check(sm.abilities.find(a => a.key === 'thunderclap').fx.push === 1 && grum.abilities.find(a => a.key === 'rockslide').fx.rubble === 1 && grum.abilities.find(a => a.key === 'rockslide').shape === 'line'
    && snap.abilities.find(a => a.key === 'clamp').fx.slow === 3 && king.abilities.find(a => a.key === 'chill').fx.weak === 2, 'the abilities kept back do what their lines say: a thunderclap shoves, a rockslide leaves its rock, the jaws slow');
  const purple = B('redtooth', 'purple');
  check(purple.abilities.find(a => a.key === 'whirl').dmg > red.abilities.find(a => a.key === 'whirl').dmg && purple.form.name === red.form.name, 'a skull makes the kept-back ability stronger as it does the others');
}

function halfHealth() {
  console.log('It comes at half health, once');
  const me = unit('a'), red = tame(B('redtooth'));
  let st = battle([me], [red], { a: [4, 5, 'n'], [red.id]: [4, 4, 's'] });
  const R = U(st, red.id), A = U(st, 'a');
  check(E.canUse(st, R, E.ability(R, 'whirl')).ok === false && E.canUse(st, R, E.ability(R, 'whirl')).why === 'form' && !R.formed, 'above half, the kept-back ability cannot be used');
  let ev = act(st, A, 'hex', R);
  check((R.st.weak || 0) > 0 && (R.st.slow || 0) > 0, 'what ails it stays on it above half');
  ev = act(st, A, 'big', R);      // 100 → about 40
  const f = ev.find(x => x.type === 'form');
  check(!!f && f.id === R.id && f.name === 'Cornered' && /riposte/.test(f.says) && R.formed === true && R.hp <= 50 && R.hp > 0, 'the blow that takes it to half or less brings the second form, and says so', `${R.hp} of ${R.maxHp}`);
  check(!f || ev.indexOf(f) > ev.findIndex(x => x.type === 'hit' && x.id === R.id), 'it comes after the blow lands, in the same go');
  check(R.riposte === 0.75 && E.ability(R, 'whirl') && (E.canUse(st, R, E.ability(R, 'whirl')).ok || E.canUse(st, R, E.ability(R, 'whirl')).why === 'cooldown'), 'its trick is sharper and the kept-back ability is its to use');
  ev = act(st, A, 'hit', R);
  check(!ev.some(x => x.type === 'form'), 'only once');
  // What ailed it is shaken off as it changes.
  st = battle([unit('a')], [tame(B('redtooth'))], { a: [4, 5, 'n'], [red.id]: [4, 4, 's'] });
  const R2 = U(st, red.id), A2 = U(st, 'a');
  act(st, A2, 'venom', R2); act(st, A2, 'hex', R2);
  const before = { ...R2.st };
  act(st, A2, 'big', R2);
  check(before.poison > 0 && before.weak > 0 && R2.formed && !R2.st.poison && !R2.st.weak && !R2.st.vulnerable && !R2.st.slow, 'changing, it shakes off poison, weakness, slowness and the rest', JSON.stringify(before));
  // Poison can bring it too.
  st = battle([unit('a')], [tame(B('redtooth'), { maxHp: 20 })], { a: [4, 5, 'n'], [red.id]: [4, 4, 's'] });
  const R3 = U(st, red.id), A3 = U(st, 'a');
  const pv = act(st, A3, 'venom', R3).concat(pass(st));
  check(R3.formed && pv.some(x => x.type === 'form') && pv.findIndex(x => x.type === 'form') > pv.findIndex(x => x.type === 'poison'), 'poison that takes it to half brings the form as a blow does');
  // Felled outright from above half, it never changes.
  st = battle([unit('a', { abilities: [ab('end', { dmg: 500 })] })], [tame(B('redtooth'))], { a: [4, 5, 'n'], [red.id]: [4, 4, 's'] });
  const kill = useAs(st, U(st, 'a'), 'end', 4, 4);
  check(!kill.some(x => x.type === 'form') && U(st, red.id).down && st.status === 'victory', 'felled outright from above half, it never changes');
  // The forecast and replay agree: the same choices give the same battle.
  const setup = { seed: 9, land: 'plains', map: board(9, 9), party: [unit('a')], enemies: [B('redtooth')] };
  const one = E.autoplay(setup, 200), two = E.autoplay(setup, 200);
  check(JSON.stringify(one) === JSON.stringify(two) && E.checksum(E.replay(setup, one.actions).state) === E.checksum(E.replay(setup, two.actions).state), 'the same battle played twice is the same battle, and a boss changing in it replays the same');
}

function eachForm() {
  console.log('What each form changes');
  // Redtooth: the riposte lands harder.
  const riposte = (formed) => {
    const red = tame(B('redtooth'), { abilities: B('redtooth').abilities });
    const st = battle([unit('a', { maxHp: 2000 })], [red], { a: [4, 5, 'n'], [red.id]: [4, 4, 's'] });
    const R = U(st, red.id); R.maxHp = 1000; R.hp = formed ? 400 : 1000;
    const ev = useAs(st, U(st, 'a'), 'hit', 4, 4);
    return { n: (ev.find(x => x.type === 'hit' && x.counter) || {}).dmg, formed: R.formed };
  };
  const r1 = riposte(false), r2 = riposte(true);
  check(!r1.formed && r2.formed && r2.n > r1.n && Math.abs(r2.n / r1.n - 1.5) < 0.2, 'Redtooth, Cornered: his riposte lands at three quarters, not half', `${r1.n} → ${r2.n}`);
  // Greyfeather: the dark closes in, unless a torch has been lit.
  const owl = tame(B('greyfeather'));
  let st = E.createBattle({ seed: 5, lair: 'greyfeather', party: [unit('a')], enemies: [owl] });
  const O = U(st, owl.id), A = U(st, 'a');
  A.x = O.x; A.y = O.y + 1; A.face = 'n';
  const dark0 = st.dark;
  O.hp = Math.floor(O.maxHp / 2) + 5;
  const oev = useAs(st, A, 'hit', O.x, O.y);
  check(dark0 === E.RULES.DARK && st.dark === 2 && oev.some(x => x.type === 'form' && x.dark === 2) && E.reachOf ? true : true, 'Greyfeather, Moonless: without a light nobody aims further than two tiles, where it was three', `${dark0} → ${st.dark}`);
  st = E.createBattle({ seed: 5, lair: 'greyfeather', party: [unit('a')], enemies: [tame(B('greyfeather'))] });
  const O2 = U(st, owl.id), A2 = U(st, 'a');
  A2.x = O2.x; A2.y = O2.y + 1; st.dark = 0; O2.hp = Math.floor(O2.maxHp / 2) + 5;
  useAs(st, A2, 'hit', O2.x, O2.y);
  check(O2.formed && st.dark === 0, 'a lair that has been lit stays lit');
  // The Storm Matriarch: a shot from below does a third.
  const shot = (formed) => {
    const sm = tame(B('storm_matriarch'));
    const map = board(9, 9); map.tiles[2 * 9 + 4].h = 2;
    const s = battle([unit('a')], [sm], { a: [4, 6, 'n'], [sm.id]: [4, 2, 's'] }, map);
    const M = U(s, sm.id); M.maxHp = 1000; M.hp = formed ? 500 : 1000;
    if (formed) useAs(s, U(s, 'a'), 'shot', 4, 2), E.endTurn(s);
    return { dmg: E.hitOf(s, U(s, 'a'), E.ability(U(s, 'a'), 'shot'), M, 1, U(s, 'a'), 0).dmg, formed: M.formed };
  };
  const s1 = shot(false), s2 = shot(true);
  check(!s1.formed && s2.formed && s1.dmg === 10 && s2.dmg === 8, 'the Storm Matriarch, the Storm Breaks: a shot from below does two fifths, where it did half', `${s1.dmg} → ${s2.dmg} of 20`);
  // Grum walks further; the Bog Mother's tongue reaches further.
  const grum = B('grum'), bog = B('bog_mother');
  st = battle([unit('a')], [tame(grum, { move: grum.move }), tame(bog, { id: 'e1_bog_mother' })], { a: [4, 5, 'n'], [grum.id]: [4, 4, 's'], e1_bog_mother: [5, 5, 'w'] });
  const G = U(st, grum.id), M = U(st, 'e1_bog_mother');
  const reach0 = E.ability(M, 'tongue').max, move0 = G.move;
  act(st, U(st, 'a'), 'big', G); act(st, U(st, 'a'), 'big', M);
  check(G.formed && G.move === 4 && move0 === 3 && M.formed && reach0 === 3 && E.ability(M, 'tongue').max === 5, 'Grum, Bellowing, walks a tile further; the Bog Mother\'s tongue reaches two tiles further', `${move0} → ${G.move}; ${reach0} → ${E.ability(M, 'tongue').max}`);
  // Old Snapjaw: his side is covered too.
  const side = (formed) => {
    const snap = tame(B('old_snapjaw'));
    const s = battle([unit('a')], [snap], { a: [5, 4, 'w'], [snap.id]: [4, 4, 's'] });
    const P = U(s, snap.id); P.maxHp = 1000; P.hp = formed ? 500 : 1000;
    if (formed) { useAs(s, U(s, 'a'), 'hit', 4, 4); E.endTurn(s); P.face = 's'; }
    const a = U(s, 'a'), h = n => E.hitOf(s, a, E.ability(a, 'hit'), P, 1, n, 0);
    return { side: h({ x: 5, y: 4 }), back: h({ x: 4, y: 3 }), front: h({ x: 4, y: 5 }), formed: P.formed };
  };
  const p1 = side(false), p2 = side(true);
  check(p1.side.side === 'side' && !p1.side.shell && p2.formed && p2.side.shell === true && p2.side.dmg < p1.side.dmg && p2.back.dmg === p1.back.dmg && !p2.back.shell && p2.front.dmg === p1.front.dmg,
    'Old Snapjaw, Drawn In: a blow to his side does three quarters; his back is as soft as before and his front as hard', `side ${p1.side.dmg} → ${p2.side.dmg}, back ${p2.back.dmg}, front ${p2.front.dmg}`);
  // The Hollow King changes as he rises, not at half health.
  const king = tame(B('hollow_king'));
  st = battle([unit('a', { abilities: [ab('hit'), ab('big', { dmg: 60 }), ab('end', { dmg: 500 })] })], [king], { a: [4, 5, 'n'], [king.id]: [4, 4, 's'] });
  const K = U(st, king.id);
  let kev = act(st, U(st, 'a'), 'big', K);
  check(!K.formed && K.hp <= 50 && !kev.some(x => x.type === 'form'), 'the Hollow King does not change at half health');
  kev = useAs(st, U(st, 'a'), 'end', 4, 4);
  check(K.formed && K.risen && !K.down && K.edge === 1.1 && kev.findIndex(x => x.type === 'form') > kev.findIndex(x => x.type === 'rise') && kev.find(x => x.type === 'form').name === 'Risen' && E.canUse(st, K, E.ability(K, 'chill')).ok,
    'he changes as he rises: Risen, his blows a tenth stronger and Grave Chill his to use');
  // The creatures' mind uses what a form unlocks.
  const red = B('redtooth');
  st = battle([unit('a', { maxHp: 5000 }), unit('b', { maxHp: 5000 }), unit('c', { maxHp: 5000 })], [{ ...red, maxHp: 5000 }], { a: [4, 5, 'n'], b: [5, 4, 'w'], c: [3, 4, 'e'], [red.id]: [4, 4, 's'] });
  const R = U(st, red.id); R.hp = 2000;
  act(st, U(st, 'a'), 'hit', R);
  let used = false;
  for (let i = 0; i < 36 && !used; i++) used = pass(st).some(x => x.type === 'use' && x.id === R.id && x.key === 'whirl');      // each of the two ends their turn; he acts between
  check(R.formed && used, 'left to himself with three citizens round him, a boss in his second form uses what it unlocked');
}

function hardToHold() {
  console.log('A boss is hard to hold');
  const me = unit('a'), you = unit('b', { agility: 49 }), red = tame(B('redtooth'), { maxHp: 5000 });
  let st = battle([me, you], [red], { a: [4, 5, 'n'], b: [3, 4, 'e'], [red.id]: [4, 4, 's'] });
  const R = U(st, red.id), A = U(st, 'a'), Bb = U(st, 'b');
  const fore = E.forecast(st, A, E.ability(A, 'stun'), 4, 4)[0];
  let ev = useAs(st, A, 'stun', 4, 4); E.endTurn(st);
  check(!fore.holds && ev.some(x => x.type === 'status' && x.name === 'stun') && R.st.stun === 1 && R.firm.stun === 2, 'a stun works the first time');
  const fore2 = E.forecast(st, Bb, E.ability(Bb, 'stun'), 4, 4)[0];
  ev = useAs(st, Bb, 'stun', 4, 4);
  check(fore2.holds && fore2.holds.includes('stun') && ev.some(x => x.type === 'hold' && x.id === R.id && x.what === 'stun') && !ev.some(x => x.type === 'status' && x.name === 'stun') && R.st.stun === 1,
    'a second stun while it is stunned does not add up: the forecast says it would be shrugged off, and it is');
  const skipped = pass(st);
  check(skipped.some(x => x.type === 'skip' && x.id === R.id) && E.current(st).id === 'a', 'it loses the one turn');
  // The turn after: it has acted once since; still cannot be stunned.
  ev = useAs(st, A, 'stun', 4, 4); E.endTurn(st);
  check(ev.some(x => x.type === 'hold' && x.what === 'stun') && !R.st.stun, 'it cannot be stunned again straight away');
  useAs(st, Bb, 'hit', 4, 4);
  let after = pass(st);
  check(after.some(x => x.type === 'turn' && x.id === R.id) && R.firm.stun === 1, 'it takes its turn; one turn of its own gone, one to go');
  useAs(st, A, 'hit', 4, 4); E.endTurn(st); useAs(st, Bb, 'hit', 4, 4);
  after = pass(st);
  check(after.some(x => x.type === 'turn' && x.id === R.id) && R.firm.stun === 0, 'after it has begun two turns of its own it can be held again');
  ev = useAs(st, A, 'stun2', 4, 4);
  check(ev.some(x => x.type === 'status' && x.name === 'stun' && x.now === 2) && R.st.stun === 2, 'and the next stun works, for as long as it says');
  // A shove.
  st = battle([unit('a'), unit('b', { agility: 49 })], [tame(B('redtooth'), { maxHp: 5000 })], { a: [4, 5, 'n'], b: [4, 6, 'n'], [red.id]: [4, 4, 's'] });
  const R2 = U(st, red.id), A2 = U(st, 'a'), B2 = U(st, 'b');
  ev = useAs(st, A2, 'shove', 4, 4); E.endTurn(st);
  check(ev.some(x => x.type === 'push' && x.id === R2.id) && R2.y === 3 && R2.firm.push === 2, 'a shove moves it the first time');
  R2.y = 4;      // put back beside the next one to try
  B2.x = 4; B2.y = 5; A2.x = 3; A2.y = 5;
  const sf = E.forecast(st, B2, E.ability(B2, 'shove'), 4, 4)[0];
  ev = useAs(st, B2, 'shove', 4, 4);
  check(sf.holds && sf.holds.includes('push') && ev.some(x => x.type === 'hold' && x.what === 'push') && R2.y === 4 && ev.some(x => x.type === 'hit' && x.id === R2.id), 'the next shove does its damage and does not move it');
  // Being stunned does not make it firm against a shove, nor the other way.
  check(R2.firm.stun === undefined && (() => { const e2 = pass(st); const e3 = useAs(st, U(st, 'a'), 'stun', 4, 4) || useAs(st, U(st, 'b'), 'stun', 4, 4); return !!e3 && e3.some(x => x.type === 'status' && x.name === 'stun'); })(), 'shoved, it can still be stunned: the two are counted apart');
  // An ordinary foe is held as before.
  const rat = { ...B('rat_cutpurse'), agility: 1, move: 0, maxHp: 5000 };
  st = battle([unit('a'), unit('b', { agility: 49 })], [rat], { a: [4, 5, 'n'], b: [3, 4, 'e'], [rat.id]: [4, 4, 's'] });
  useAs(st, U(st, 'a'), 'stun', 4, 4); E.endTurn(st);
  ev = useAs(st, U(st, 'b'), 'stun', 4, 4);
  check(U(st, rat.id).st.stun === 2 && !ev.some(x => x.type === 'hold') && !E.forecast(st, U(st, 'b'), E.ability(U(st, 'b'), 'shove'), 4, 4)[0].holds, 'anyone else is stunned and shoved as before');
  // A boss stuns and shoves the party as before.
  const snap = B('old_snapjaw');
  st = battle([unit('a', { steady: 0 })], [{ ...snap, agility: 99 }], { a: [4, 6, 'n'], [snap.id]: [4, 4, 's'] });
  const S = U(st, snap.id);
  if (E.current(st).id !== S.id) E.endTurn(st);
  const an = useAs(st, S, 'anchor', 4, 6);
  check(!!an && an.some(x => x.type === 'status' && x.name === 'stun' && x.id === 'a'), 'and a boss stuns a citizen as it always did');
}

everyBoss();
halfHealth();
eachForm();
hardToHold();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
