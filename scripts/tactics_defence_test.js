// ══════════════════════════════════════════════════════════════════════════
//  tactics_defence_test — block that lasts, and the defences that are not
//  block: ward, dodge, cover, a shared hurt, regen, cleanse; and what each
//  class now carries (docs/TACTICS.md §7g; decided by the owner 2026-12-03).
//
//  The rules only (lib/tactics_engine.js, lib/tactics_setup.js): no database.
//    node scripts/tactics_defence_test.js
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const E = require('../lib/tactics_engine');
const T = require('../lib/tactics_setup');
const CC = require('../lib/class_abilities');
let passed = 0, failed = 0;
const check = (ok, name, extra) => { if (ok) { passed++; console.log('  ok   ' + name + (extra != null ? ' — ' + extra : '')); } else { failed++; console.log('  FAIL ' + name + (extra != null ? ' — ' + extra : '')); } };

const board = (w, h) => ({ w, h, land: 'plains', season: 'summer', tiles: Array.from({ length: w * h }, () => ({ h: 0, t: 'grass' })) });
const ab = (key, o = {}) => ({ key, name: key, icon: '•', kind: 'attack', target: 'enemy', min: 1, max: 1, shape: 'single', dmg: 20, block: 0, heal: 0, fx: {}, cooldown: 0, quick: false, uses: null, ...o });
const help = (key, fx, o = {}) => ab(key, { kind: 'block', target: 'ally_or_self', min: 0, max: 4, dmg: 0, fx, ...o });
const KIT = [ab('hit'), ab('hex', { dmg: 10, fx: { weak: 2, slow: 2 } }), ab('shove', { dmg: 10, fx: { push: 1 } }), help('shield', {}, { target: 'self', max: 0, block: 30 }),
  help('ward', { ward: 2 }, { wardPct: 0.3 }), help('ice', { ward: 2 }, { wardPct: 0.5, wardChill: 2 }), help('side', { dodge: 1 }, { target: 'self', max: 0, dodgePct: 1 }), help('duck', { dodge: 1 }, { target: 'self', max: 0, dodgePct: 0.5 }),
  help('cover', { cover: 1 }, { target: 'ally' }), help('oath', { share: 3 }, { target: 'ally', sharePct: 0.5 }), help('warm', { regen: 5 }), help('ember', { ward: 3, cleanse: 1 }, { wardPct: 0.3 })];
const unit = (id, o = {}) => ({ id, name: id, cls: 'guard', maxHp: 200, armour: 0, agility: 50, move: 3, jump: 1, abilities: KIT.map(a => ({ ...a, fx: { ...a.fx } })), ...o });
const foe = (id, o = {}) => unit(id, { cls: 'creature', key: 'dummy', agility: 1, ...o });
// A battle on a flat board, everyone where the test wants them and kept there: { id: [x, y, face] }.
function battle(party, enemies, where) {
  const st = E.createBattle({ seed: 5, land: 'plains', map: board(9, 9), party, enemies });
  st.__home = where;
  home(st);
  return st;
}
function home(st) { for (const u of st.units) { const p = st.__home[u.id]; if (p && !u.down) { u.x = p[0]; u.y = p[1]; if (p[2]) u.face = p[2]; } } }
const U = (st, id) => st.units.find(u => u.id === id);
// The current unit uses an ability on a unit; a test says who it expects that to be.
function use(st, id, key, target) {
  if (E.current(st).id !== id) throw new Error(`it is ${E.current(st).id}'s turn, not ${id}'s (${key})`);
  const t = U(st, target), ev = E.use(st, key, t.x, t.y);
  if (!ev) throw new Error(`${id} could not use ${key} on ${target}`);
  return ev;
}
const end = st => { const ev = E.endTurn(st); home(st); return ev; };
// End turns until it is this unit's.
function until(st, id) { let ev = []; for (let i = 0; i < 12 && E.current(st).id !== id; i++) ev = ev.concat(end(st)); return ev; }

function block() {
  console.log('Block lasts');
  const st = battle([unit('a')], [foe('x')], { a: [4, 5, 'n'], x: [4, 4, 's'] });
  use(st, 'a', 'shield', 'a');
  check(U(st, 'a').block === 30, 'block is gained');
  let ev = until(st, 'x');
  check(U(st, 'a').block === 30, 'it is still there when the foe\'s turn comes');
  ev = use(st, 'x', 'hit', 'a');
  check(U(st, 'a').block === 10 && U(st, 'a').hp === 200 && ev.find(e => e.type === 'hit').blocked === 20, 'a hit uses it up, hit by hit');
  ev = until(st, 'a');
  check(U(st, 'a').block === 5 && ev.some(e => e.type === 'fade' && e.id === 'a' && e.block === 5) && E.RULES.BLOCK_KEEP === 0.5, 'at the start of the bearer\'s turn what is left is halved, not taken away');
  use(st, 'a', 'shield', 'a'); until(st, 'x'); end(st);
  check(U(st, 'a').block === 17, 'what was not struck is halved again the turn after', String(U(st, 'a').block));
  const big = battle([unit('a', { maxHp: 40 })], [foe('x')], { a: [4, 5, 'n'], x: [4, 4, 's'] });
  use(big, 'a', 'shield', 'a'); until(big, 'x'); until(big, 'a'); use(big, 'a', 'shield', 'a');
  check(U(big, 'a').block === 40, 'block never stands higher than the bearer\'s health', String(U(big, 'a').block));
  const d = battle([unit('a')], [foe('x')], { a: [4, 5, 'n'], x: [4, 4, 's'] });
  E.endTurn(d, 'n', true);
  check(U(d, 'a').block === Math.max(E.RULES.DEFEND_MIN, Math.round(200 * E.RULES.DEFEND)), 'Defend gives its block as before');
}

function ward() {
  console.log('A ward');
  const st = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [4, 5, 'n'], b: [5, 5, 'n'], x: [4, 4, 's'] });
  const ev = use(st, 'a', 'ward', 'b');
  check(U(st, 'b').st.ward === 2 && U(st, 'b').wardPct === 0.3 && ev.some(e => e.type === 'guard' && e.what === 'ward' && e.id === 'b' && e.pct === 30 && e.turns === 2), 'a ward is put on a friend, for its turns');
  const x = U(st, 'x'), b = U(st, 'b');
  const plain = E.hitOf(st, x, E.ability(x, 'hit'), { ...b, st: {} }, 1, { x: 5, y: 4 }, 0), warded = E.hitOf(st, x, E.ability(x, 'hit'), b, 1, { x: 5, y: 4 }, 0);
  check(plain.dmg === 20 && warded.dmg === 14 && warded.warded === 30 && !plain.warded, 'every hit on them does that share less', `${plain.dmg} → ${warded.dmg}`);
  until(st, 'b'); until(st, 'a');
  check(b.st.ward === 1 && b.wardPct === 0.3, 'it lasts through their next turn');
  until(st, 'b');
  check(!b.st.ward && b.wardPct === undefined && E.hitOf(st, x, E.ability(x, 'hit'), b, 1, { x: 5, y: 4 }, 0).dmg === 20, 'and then it is gone');
  // The stronger of two wards counts; an ice ward slows whoever strikes it up close.
  const s2 = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [4, 5, 'n'], b: [5, 5, 'n'], x: [4, 4, 's'] });
  use(s2, 'a', 'ward', 'a'); end(s2); use(s2, 'b', 'ice', 'a');
  check(U(s2, 'a').wardPct === 0.5 && U(s2, 'a').wardChill === 2, 'of two wards the stronger counts');
  until(s2, 'x');
  const hit = use(s2, 'x', 'hit', 'a');
  check(hit.find(e => e.type === 'hit').dmg === 10 && U(s2, 'x').st.slow === 2 && hit.some(e => e.type === 'status' && e.id === 'x' && e.name === 'slow'), 'an ice ward halves the blow, and whoever strikes it up close is slowed');
}

function dodge() {
  console.log('A dodge');
  const st = battle([unit('a')], [foe('x'), foe('y', { agility: 0 })], { a: [4, 5, 'n'], x: [4, 4, 's'], y: [5, 5, 'w'] });
  use(st, 'a', 'side', 'a');
  check(U(st, 'a').st.dodge === E.RULES.DODGE_TURNS && U(st, 'a').dodgePct === 1, 'a dodge is readied');
  until(st, 'x');
  const fore = E.forecast(st, U(st, 'x'), E.ability(U(st, 'x'), 'hex'), 4, 5)[0];
  const ev = use(st, 'x', 'hex', 'a');
  check(fore.dodged === 1 && fore.dmg === 0 && ev.some(e => e.type === 'dodge' && e.id === 'a') && !ev.some(e => e.type === 'hit') && U(st, 'a').hp === 200 && !U(st, 'a').st.weak && !U(st, 'a').st.slow,
    'the next blow misses, and nothing it carries sticks; the forecast says so beforehand');
  end(st);
  const second = use(st, 'y', 'hit', 'a');
  check(second.some(e => e.type === 'hit' && e.id === 'a' && e.dmg >= 20) && !second.some(e => e.type === 'dodge') && !U(st, 'a').st.dodge, 'only the next one: the blow after lands');
  // Half a dodge (a villager's Duck).
  const s2 = battle([unit('a')], [foe('x')], { a: [4, 5, 'n'], x: [4, 4, 's'] });
  use(s2, 'a', 'duck', 'a'); until(s2, 'x');
  const h = use(s2, 'x', 'hex', 'a').find(e => e.type === 'hit');
  check(h && h.dmg === 5 && h.dodged === 0.5 && U(s2, 'a').st.weak === 2, 'a duck halves the next blow; what it carries still sticks', String(h && h.dmg));
  // Not struck, it wears off.
  const s3 = battle([unit('a')], [foe('x')], { a: [4, 5, 'n'], x: [4, 8, 's'] });
  use(s3, 'a', 'side', 'a'); until(s3, 'x'); until(s3, 'a'); const one = U(s3, 'a').st.dodge; until(s3, 'x'); until(s3, 'a');
  check(one === 1 && !U(s3, 'a').st.dodge, 'not struck, a dodge is still there through their next turn, then gone');
}

function cover() {
  console.log('Cover');
  const where = { a: [4, 5, 'n'], b: [5, 5, 'e'], x: [5, 4, 's'] };      // b faces east: the foe to the north is on b's flank
  const st = battle([unit('a', { armour: 4 }), unit('b', { agility: 49, maxHp: 60 })], [foe('x')], where);
  const ev0 = use(st, 'a', 'cover', 'b');
  check(U(st, 'b').coverBy === 'a' && ev0.some(e => e.type === 'guard' && e.what === 'cover' && e.id === 'b' && e.by === 'a'), 'a friend is covered');
  const x = U(st, 'x'), a = U(st, 'a'), b = U(st, 'b');
  until(st, 'x');
  const bare = E.hitOf(st, x, E.ability(x, 'hex'), b, 1, x, 0);
  const fore = E.forecast(st, x, E.ability(x, 'hex'), 5, 5)[0];
  const ev = use(st, 'x', 'hex', 'b');
  const hit = ev.find(e => e.type === 'hit');
  check(bare.side === 'side' && bare.dmg === 13 && fore.coverer && fore.coverer.id === 'a' && fore.side === 'front' && fore.dmg === 8, 'the forecast shows who would take it, and their numbers: a blow to their front, their armour', `${bare.dmg} on the flank → ${fore.dmg} on the Guard's front`);
  check(ev.some(e => e.type === 'cover' && e.id === 'a' && e.for === 'b') && hit.id === 'a' && hit.covered === 'b' && hit.dmg === 8 && a.hp === 192 && b.hp === 60, 'the hit lands on the one who stepped in front; the friend loses nothing');
  check(b.st.weak === 2 && b.st.slow === 2 && !a.st.weak, 'what the hit carries besides damage still reaches the friend');
  until(st, 'a');
  check(!b.coverBy, 'when the one who gave it takes their next turn, it is over');
  // Too far to step in.
  const far = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [0, 8, 'n'], b: [5, 5, 'n'], x: [5, 4, 's'] });
  U(far, 'a').x = 4; U(far, 'a').y = 5; use(far, 'a', 'cover', 'b'); far.__home.a = [0, 8, 'n']; until(far, 'x');
  const fh = use(far, 'x', 'hit', 'b').find(e => e.type === 'hit');
  check(fh.id === 'b' && !fh.covered && E.RULES.COVER_REACH === 2, 'a coverer who is no longer within two tiles cannot step in');
  // A covering unit's block and dodge are their own.
  const s3 = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [4, 5, 'n'], b: [5, 5, 'n'], x: [5, 4, 's'] });
  use(s3, 'a', 'cover', 'b'); end(s3); use(s3, 'b', 'shield', 'b'); until(s3, 'x');
  U(s3, 'a').block = 12;
  const h3 = use(s3, 'x', 'hit', 'b').find(e => e.type === 'hit');
  check(h3.id === 'a' && h3.blocked === 12 && h3.dmg === 8 && U(s3, 'b').block === 30, 'the coverer\'s own block takes it; the friend\'s is untouched');
  // A burst catches both: each takes their own, and the covered one's lands on the coverer too.
  const s4 = battle([unit('a'), unit('b', { agility: 49 })], [foe('x', { abilities: [ab('blast', { shape: 'around', radius: 2, min: 0, max: 0 })] })], { a: [4, 5, 'n'], b: [5, 5, 'n'], x: [5, 4, 's'] });
  use(s4, 'a', 'cover', 'b'); until(s4, 'x');
  const e4 = E.use(s4, 'blast', 5, 4);
  check(e4.filter(e => e.type === 'hit' && e.id === 'a').length === 2 && !e4.some(e => e.type === 'hit' && e.id === 'b') && U(s4, 'a').hp === 160, 'caught in the same burst, the coverer takes their own and their friend\'s');
}

function share() {
  console.log('A shared hurt');
  const st = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [0, 8, 'n'], b: [5, 5, 'n'], x: [5, 4, 's'] });
  U(st, 'a').x = 4; U(st, 'a').y = 5;
  const ev0 = use(st, 'a', 'oath', 'b');
  check(U(st, 'b').st.share === 3 && U(st, 'b').shareBy === 'a' && ev0.some(e => e.type === 'guard' && e.what === 'share' && e.pct === 50), 'an oath is sworn to a friend');
  until(st, 'x');
  const fore = E.forecast(st, U(st, 'x'), E.ability(U(st, 'x'), 'hit'), 5, 5)[0];
  const ev = use(st, 'x', 'hit', 'b');
  check(fore.dmg === 10 && fore.shared === 10 && ev.find(e => e.type === 'hit').dmg === 10 && ev.some(e => e.type === 'share' && e.id === 'a' && e.for === 'b' && e.dmg === 10) && U(st, 'b').hp === 190 && U(st, 'a').hp === 190,
    'half of the hit is taken by the one who swore it, however far away they stand');
  // Their block takes their half first; it never takes their last health.
  U(st, 'a').block = 6; until(st, 'b'); until(st, 'x');
  const blockNow = U(st, 'a').block;
  const e2 = use(st, 'x', 'hit', 'b').find(e => e.type === 'share');
  check(e2.blocked === blockNow && e2.dmg === 10 - blockNow, 'their own block takes their half first', `${e2.blocked} blocked, ${e2.dmg} taken`);
  until(st, 'b'); until(st, 'x');
  const over = use(st, 'x', 'hit', 'b');
  check(!U(st, 'b').st.share && !U(st, 'b').shareBy && !over.some(e => e.type === 'share') && over.find(e => e.type === 'hit').dmg === 20, 'after three of the friend\'s turns it is over, and they take the whole of the next hit');
  const s2 = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [4, 5, 'n'], b: [5, 5, 'n'], x: [5, 4, 's'] });
  use(s2, 'a', 'oath', 'b'); U(s2, 'a').hp = 3; until(s2, 'x');
  const e3 = use(s2, 'x', 'hit', 'b');
  check(U(s2, 'a').hp === 1 && e3.find(e => e.type === 'share').dmg === 2 && e3.find(e => e.type === 'hit').dmg === 18 && !U(s2, 'a').down, 'it never takes their last health: the friend takes the rest');
}

function mend() {
  console.log('Regen and cleanse');
  const st = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [4, 5, 'n'], b: [5, 5, 'n'], x: [4, 8, 's'] });
  U(st, 'b').hp = 100;
  use(st, 'a', 'warm', 'b');
  check(U(st, 'b').st.regen === E.RULES.REGEN_TURNS && U(st, 'b').regen === 5, 'warmth is put on a friend');
  const ev = until(st, 'b');
  check(U(st, 'b').hp === 105 && ev.some(e => e.type === 'regen' && e.id === 'b' && e.amount === 5), 'a little health comes back at the start of their turn');
  until(st, 'a'); until(st, 'b'); until(st, 'a'); until(st, 'b'); until(st, 'a'); until(st, 'b');
  check(U(st, 'b').hp === 115 && !U(st, 'b').st.regen, 'for three turns, then no more', String(U(st, 'b').hp));
  const s2 = battle([unit('a'), unit('b', { agility: 49 })], [foe('x')], { a: [4, 5, 'n'], b: [5, 5, 'n'], x: [4, 8, 's'] });
  Object.assign(U(s2, 'b').st, { weak: 3, vulnerable: 2, slow: 2, poison: 4, stun: 1 });
  const e2 = use(s2, 'a', 'ember', 'b');
  const b = U(s2, 'b');
  check(!b.st.weak && !b.st.vulnerable && !b.st.slow && !b.st.poison && b.st.stun === 1 && b.st.ward === 3 && e2.some(e => e.type === 'guard' && e.what === 'cleanse' && e.gone.length === 4),
    'a cleanse burns off weakness, vulnerability, slowness and poison (not a stun), and the ward goes on with it');
}

function mind() {
  console.log('The mind uses them');
  // A wizard beside a hurt friend who is about to be struck wards them rather than doing nothing.
  const caster = unit('a', { abilities: [help('ward', { ward: 2 }, { wardPct: 0.3, max: 3 })] });
  const st = battle([caster, unit('b', { agility: 49, maxHp: 100 })], [foe('x', { maxHp: 900 })], { a: [4, 6, 'n'], b: [4, 5, 'n'], x: [4, 4, 's'] });
  U(st, 'b').hp = 30;
  const ev = E.aiTurn(st);
  check(ev.some(e => e.type === 'use' && e.key === 'ward') && U(st, 'b').st.ward > 0, 'left to itself, a caster wards the friend who is about to be struck');
  // And does not ward twice over.
  home(st); until(st, 'a');
  const again = E.aiTurn(st);
  check(!again.some(e => e.type === 'guard' && e.id === 'b' && e.what === 'ward') || U(st, 'a').st.ward > 0, 'and not the same friend twice over');
  const setup = { seed: 21, land: 'forest', party: ['guard', 'hearthkeeper', 'archer', 'wizard'].map((c, i) => T.partyUnit({ id: i + 1, name: c, role: 'soldier' }, c, 'veteran', null, 20)), enemies: ['wolf_raider', 'wolf_bowhunter', 'pack_chieftain'].map((k, i) => T.foeUnit(require('../lib/tactics_foes').foe(k), i, 'orange', null)) };
  const one = E.autoplay(setup, 600), two = E.autoplay(setup, 600);
  check(one.status !== 'active' && E.checksum(one) === E.checksum(two), 'a whole battle with the new defences plays to its end, and the same way twice', one.status);
}

function kits() {
  console.log('What each class carries');
  const of = (cls) => T.KITS[cls].abilities.map(k => ({ ...k, ...T.read(CC.ability(k.key).formula, { strength: 12, agility: 12, endurance: 12, intelligence: 12, charisma: 12, combat: 4 }) }));
  const g = of('guard'), blocks = g.filter(a => a.block && !a.dmg), blows = g.filter(a => a.dmg);
  check(blows.length === 6 && blocks.map(a => a.key).join() === 'g_shield,g_hold_line' && g.some(a => a.key === 'g_sweep' && a.shape === 'around' && a.radius === 1) && !g.some(a => a.key === 'g_stand_fast'),
    'a Guard is a fighter first: six blows (Sweep is new, in place of Stand Fast), and block only from Shield Up and, once, Hold the Line', blows.map(a => a.key).join(' '));
  check(g.find(a => a.key === 'g_cover').fx.cover === 1 && g.find(a => a.key === 'g_oath').fx.share === 3 && g.find(a => a.key === 'g_oath').sharePct === 0.5 && !g.find(a => a.key === 'g_cover').block, 'he helps the others by taking their hits: Cover, and the Oath that shares half');
  const a = of('archer'), w = of('wizard'), h = of('hearthkeeper'), v = of('villager');
  check(a.find(x => x.key === 'a_side').fx.dodge === 1 && a.find(x => x.key === 'a_side').dodgePct === 1 && !a.some(x => x.block), 'an Archer dodges: Sidestep makes the next hit miss, and nothing of theirs is block');
  check(w.find(x => x.key === 'w_ward').fx.ward === 2 && w.find(x => x.key === 'w_ward').wardPct === 0.3 && w.find(x => x.key === 'w_ice_ward').wardPct === 0.5 && w.find(x => x.key === 'w_ice_ward').wardChill === 2 && !w.some(x => x.block), 'a Wizard wards: three tenths less for two turns, and the ice ward half, with a chill for whoever strikes it');
  check(h.find(x => x.key === 'h_ward').fx.regen > 0 && Math.abs(h.find(x => x.key === 'h_steady').wardPct - 1 / 6) < 1e-9 && h.find(x => x.key === 'h_ember_ward').fx.cleanse === 1 && h.find(x => x.key === 'h_ember_ward').fx.ward === 3 && !h.some(x => x.block),
    'a Hearthkeeper mends and steadies: warmth that heals over three turns, a light ward for everyone near, and an ember ward that cleanses');
  check(v.find(x => x.key === 'v_duck').fx.dodge === 1 && v.find(x => x.key === 'v_duck').dodgePct === 0.5, 'a villager ducks: the next hit does half');
  const all = Object.keys(T.KITS).flatMap(c => of(c));
  check(all.filter(x => x.block && !x.dmg).length === 2, 'of the classes\' abilities, two still give block (there were thirteen)', all.filter(x => x.block).map(x => x.key).join(' '));
  // On a unit: the shares are carried, and a second school's ward is the weaker.
  const wiz = T.partyUnit({ id: 1, name: 'W', role: 'idle' }, 'wizard', 'veteran', null, 20), ward = wiz.abilities.find(x => x.key === 'w_ward');
  check(ward && ward.fx.ward === 2 && ward.wardPct === 0.3 && ward.kind === 'block' && ward.block === 0, 'on the board a ward is a defence with its share, and no block');
  check(Object.keys(T.SAY).includes('g_sweep') && /land on you/.test(T.SAY.g_cover) && /misses/.test(T.SAY.a_side) && /three tenths less/.test(T.SAY.w_ward) && /health back/.test(T.SAY.h_ward) && /does half/.test(T.SAY.v_duck), 'each says in words what it now does');
}

block();
ward();
dodge();
cover();
share();
mend();
mind();
kits();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
