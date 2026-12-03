// ══════════════════════════════════════════════════════════════════════════
//  tactics_field_test — bigger fields with a landmark, hazard ground, things
//  to break, and the sky (docs/TACTICS.md §7h; asked for by the owner
//  2026-12-03).
//
//  The rules only (lib/tactics_engine.js, lib/tactics_setup.js): no database.
//    node scripts/tactics_field_test.js
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const E = require('../lib/tactics_engine');
const T = require('../lib/tactics_setup');
let passed = 0, failed = 0;
const check = (ok, name, extra) => { if (ok) { passed++; console.log('  ok   ' + name + (extra != null ? ' — ' + extra : '')); } else { failed++; console.log('  FAIL ' + name + (extra != null ? ' — ' + extra : '')); } };

const LANDS = Object.keys(E.LANDS);
const at = (m, x, y) => m.tiles[y * m.w + x];
// A flat board with some tiles of other kinds: { 'x,y': kind }.
const board = (w, h, kinds = {}, sky) => ({ w, h, land: 'plains', season: 'summer', ground: 'grass', ...(sky ? { sky } : {}), tiles: Array.from({ length: w * h }, (_, i) => { const k = kinds[(i % w) + ',' + Math.floor(i / w)]; return { h: 0, t: k || 'grass', ...(E.BREAKS[k] ? { hp: k === 'barrel' ? E.RULES.BARREL_HP : E.RULES.CRATE_HP } : {}) }; }) });
const ab = (key, o = {}) => ({ key, name: key, icon: '•', kind: 'attack', target: 'enemy', min: 1, max: 1, shape: 'single', dmg: 20, block: 0, heal: 0, fx: {}, cooldown: 0, quick: false, uses: null, ...o });
const KIT = [ab('hit'), ab('shove', { dmg: 5, fx: { push: 1 } }), ab('shot', { min: 2, max: 6 }), ab('blast', { min: 2, max: 5, shape: 'burst', radius: 1, dmg: 10 })];
const unit = (id, o = {}) => ({ id, name: id, cls: 'guard', maxHp: 200, armour: 0, agility: 50, move: 3, jump: 1, abilities: KIT.map(a => ({ ...a, fx: { ...a.fx } })), ...o });
const foe = (id, o = {}) => unit(id, { cls: 'creature', key: 'dummy', agility: 1, ...o });
function battle(map, party, enemies, where) {
  const st = E.createBattle({ seed: 5, land: 'plains', map, party, enemies });
  for (const u of st.units) if (where[u.id]) { u.x = where[u.id][0]; u.y = where[u.id][1]; if (where[u.id][2]) u.face = where[u.id][2]; }
  return st;
}
const U = (st, id) => st.units.find(u => u.id === id);

function fields() {
  console.log('Bigger fields, each with a landmark');
  const sizes = new Set(); let badSize = 0;
  for (const land of LANDS) for (const [w, h] of E.SIZES[land]) { sizes.add(w + 'x' + h); if (w < 9 || h < 9 || w > 12 || h > 12) badSize++; }
  check(badSize === 0 && sizes.size >= 8 && [...sizes].some(k => /^12x|x12$/.test(k)), 'fields are nine to twelve tiles each way (they were seven to ten)', [...sizes].sort().join(' '));
  let linked = true, steep = 0, startsOpen = true, none = 0, wrong = 0, same = true, blockedCrossing = 0;
  const seen = {}, kinds = {};
  for (const land of LANDS) for (let seed = 1; seed <= 200; seed++) {
    const z = E.sizeFor(seed, land), m = E.makeMap(seed, land, z.w, z.h, E.SEASONS[seed % 4]);
    if (JSON.stringify(m) !== JSON.stringify(E.makeMap(seed, land, z.w, z.h, E.SEASONS[seed % 4]))) same = false;
    if (!E.connected(m)) linked = false;
    const S = E.starts(m.w, m.h);
    if (!S.player.concat(S.enemy).filter(p => p[0] >= 0 && p[0] < m.w).every(([x, y]) => E.passable(at(m, x, y)))) startsOpen = false;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const t = at(m, x, y); kinds[t.t] = (kinds[t.t] || 0) + 1;
      for (const [dx, dy] of [[1, 0], [0, 1]]) { const q = E.tileAt(m, x + dx, y + dy); if (q && E.passable(t) && E.passable(q) && Math.abs(t.h - q.h) > 1 && (t.t !== 'water' && q.t !== 'water')) steep++; }
      // Both ends of a crossing are open.
      // (A crossing is over water: a spring puddle on bare stone is slow ground, not a ford.)
      const overWater = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const q = E.tileAt(m, x + dx, y + dy); return q && (q.t === 'water' || q.t === 'ice'); });
      if (overWater && ['shallows', 'rapids', 'bridge'].includes(t.t)) for (const dy of [-1, 1]) { const q = E.tileAt(m, x, y + dy); if (q && E.BLOCKED[q.t] && q.t !== 'water') blockedCrossing++; }
    }
    if (!m.feature) none++; else { seen[land] = seen[land] || new Set(); seen[land].add(m.feature.key); if (!E.FEATURES[m.feature.key].lands.includes(land) || !m.feature.name || !m.feature.says) wrong++; }
  }
  check(same, 'the same seed makes the same field');
  check(linked && startsOpen, 'on every field the two sides can reach each other, and their starting places are open');
  check(blockedCrossing === 0, 'nothing that blocks the way stands at either end of a ford or a bridge');
  check(none === 0 && wrong === 0, 'every field out of doors has a landmark, one of its land\'s own, with a name and a line about it', `${none} without`);
  check(LANDS.every(l => seen[l] && seen[l].size >= (l === 'river' ? 1 : 2)) && seen.river.has('bridge') && seen.plains.has('camp') && seen.ruins.has('tower') && seen.marsh.has('pond') && seen.mountain.has('stones'),
    'each land has its own: a camp on the plains, a tower in the ruins, a pond in the marsh, stones on the mountain, a bridge on the river', LANDS.map(l => `${l}: ${[...seen[l]].join('/')}`).join('; '));
  check(['tent', 'fire', 'crate', 'barrel', 'pillar', 'bridge', 'rapids', 'bramble'].every(k => kinds[k] > 0), 'between them the fields hold tents, fires, crates, barrels, standing stones, bridges, rapids and brambles', Object.keys(kinds).join(' '));
  // What a landmark is made of.
  const find = (land, key) => { for (let seed = 1; seed < 400; seed++) { const z = E.sizeFor(seed, land), m = E.makeMap(seed, land, z.w, z.h, 'summer'); if (m.feature && m.feature.key === key) return m; } return null; };
  const count = (m, k) => m.tiles.filter(t => t.t === k).length;
  const camp = find('plains', 'camp'), stones = find('hills', 'stones'), tower = find('ruins', 'tower'), pond = find('marsh', 'pond'), bridge = find('river', 'bridge');
  check(camp && count(camp, 'fire') === 1 && count(camp, 'tent') >= 1 && count(camp, 'crate') + count(camp, 'barrel') >= 2 && camp.tiles.filter(t => E.BREAKS[t.t]).every(t => t.hp > 0), 'a camp: a fire, tents, and crates and a barrel that can be broken',
    camp && `${count(camp, 'tent')} tents, ${count(camp, 'crate')} crates, ${count(camp, 'barrel')} barrel`);
  check(stones && count(stones, 'pillar') >= 4 && tower && count(tower, 'pillar') >= 2, 'standing stones are a ring of pillars; a tower has its corners and walls');
  check(pond && count(pond, 'water') >= 4 && count(pond, 'bridge') === 1 && bridge && count(bridge, 'bridge') >= 1 && count(bridge, 'rapids') === 1 && count(bridge, 'shallows') === 0, 'a pond has a jetty over deep water; on a river the bridge is the dry way and the ford is rapids');
  const small = E.makeMap(3, 'plains', 8, 8, 'summer'), winter = (() => { for (let seed = 1; seed < 200; seed++) { const m = E.makeMap(seed, 'river', 10, 10, 'winter'); if (m.feature) return m; } return null; })();
  check(!small.feature && !small.tiles.some(t => ['tent', 'fire'].includes(t.t)) && winter && count(winter, 'rapids') === 0 && count(winter, 'water') === 0, 'a field under nine tiles a side has no landmark; in winter the rapids are ice like the rest of the river');
  check(!!T.build && T.fieldOf(77, 'plains', []).w >= 9 && !T.fieldOf(77, 'plains', []).lair, 'a battle\'s field is one of these sizes');
}

function hazards() {
  console.log('Hazard ground');
  // Brambles.
  let st = battle(board(9, 9, { '4,5': 'bramble' }), [unit('a')], [foe('x')], { a: [4, 6, 'n'], x: [4, 0, 's'] });
  const R = E.reach(st, U(st, 'a'));
  check(R.get('4,5').cost === 2 && E.SLOW.bramble === 1 && E.passable(at(st.map, 4, 5)), 'brambles take two steps to walk into');
  E.move(st, 4, 5);
  const hpBefore = U(st, 'a').hp, ev = E.endTurn(st);
  check(hpBefore === 200 && U(st, 'a').hp === 190 && ev.some(e => e.type === 'hazard' && e.kind === 'bramble' && e.amount === 10), 'walking in costs nothing more; whoever ends a turn in them is scratched (a twentieth of their health)');
  // A fire: not walked into; shoved into, it burns; and again each turn they stay.
  st = battle(board(9, 9, { '4,3': 'fire' }), [unit('a')], [foe('x')], { a: [4, 5, 'n'], x: [4, 4, 's'] });
  check(!E.passable(at(st.map, 4, 3)) && !E.reach(st, U(st, 'x')).has('4,3') && !E.COVER.fire, 'a fire cannot be walked into, and is no cover');
  const sv = E.use(st, 'shove', 4, 4);
  check(U(st, 'x').y === 3 && sv.some(e => e.type === 'push' && e.id === 'x') && sv.some(e => e.type === 'hazard' && e.kind === 'fire' && e.id === 'x' && e.amount === 20) && U(st, 'x').hp === 200 - 5 - 20, 'a unit can be shoved into it, and burns (a tenth of its health)');
  const turn = E.endTurn(st);
  check(turn.some(e => e.type === 'hazard' && e.kind === 'fire' && e.id === 'x') && U(st, 'x').hp === 200 - 5 - 40 && E.current(st).id === 'x' && E.reach(st, U(st, 'x')).size > 1, 'still standing in it when its turn begins, it burns again; it can walk out');
  // A fire fells.
  st = battle(board(9, 9, { '4,3': 'fire' }), [unit('a')], [foe('x', { maxHp: 6 }), foe('y')], { a: [4, 5, 'n'], x: [4, 4, 's'], y: [0, 0, 's'] });
  const kill = E.use(st, 'shove', 4, 4);
  check(U(st, 'x').down && kill.some(e => e.type === 'down' && e.id === 'x'), 'a fire can be the end of a foe');
  // Brambles: shoved in, scratched at once.
  st = battle(board(9, 9, { '4,3': 'bramble' }), [unit('a')], [foe('x')], { a: [4, 5, 'n'], x: [4, 4, 's'] });
  check(E.use(st, 'shove', 4, 4).some(e => e.type === 'hazard' && e.kind === 'bramble' && e.id === 'x'), 'shoved into brambles, a unit is scratched at once');
  // Rapids.
  st = battle(board(9, 9, { '4,5': 'rapids', '5,5': 'rapids' }), [unit('a')], [foe('x')], { a: [4, 6, 'n'], x: [4, 0, 's'] });
  E.move(st, 4, 5);
  const sw = E.endTurn(st);
  check(U(st, 'a').x === 5 && U(st, 'a').y === 5 && sw.some(e => e.type === 'push' && e.swept && e.id === 'a') && U(st, 'a').hp === 200, 'whoever ends a turn in rapids is carried one tile downstream, unhurt');
  st = battle(board(9, 9, { '4,5': 'rapids', '5,5': 'rock' }), [unit('a')], [foe('x')], { a: [4, 6, 'n'], x: [4, 0, 's'] });
  E.move(st, 4, 5); E.endTurn(st);
  check(U(st, 'a').x === 4, 'unless something is in the way');
}

function breakables() {
  console.log('Things to break');
  let st = battle(board(9, 9, { '4,4': 'crate' }), [unit('a')], [foe('x')], { a: [4, 5, 'n'], x: [4, 0, 's'] });
  const A = U(st, 'a');
  check(!E.passable(at(st.map, 4, 4)) && E.COVER.crate && E.COVER.barrel && E.COVER.tent && at(st.map, 4, 4).hp === E.RULES.CRATE_HP, 'a crate blocks the way and is cover, and has so much holding it together');
  const aim = E.targetTiles(st, A, E.ability(A, 'hit'));
  check(aim.some(p => p.x === 4 && p.y === 4 && p.prop) && E.propsAt(st, A, E.ability(A, 'hit'), 4, 4).length === 1 && E.propsAt(st, A, E.ability(A, 'hit'), 4, 3).length === 0, 'it can be aimed at like a foe, when in reach');
  const ev = E.use(st, 'hit', 4, 4);
  check(ev.some(e => e.type === 'prop' && e.kind === 'crate') && ev.some(e => e.type === 'broke' && e.kind === 'crate' && e.now === 'grass') && at(st.map, 4, 4).t === 'grass' && at(st.map, 4, 4).hp === undefined && E.passable(at(st.map, 4, 4)) && st.turn.acted,
    'struck hard enough it breaks, and the way is open; it is the turn\'s action');
  st = battle(board(9, 9, { '4,4': 'crate' }), [unit('a', { abilities: [ab('tap', { dmg: 4 })] })], [foe('x')], { a: [4, 5, 'n'], x: [4, 0, 's'] });
  const tap = E.use(st, 'tap', 4, 4);
  check(at(st.map, 4, 4).t === 'crate' && at(st.map, 4, 4).hp === 6 && !tap.some(e => e.type === 'broke'), 'a lighter blow leaves it standing, the worse for it');
  // A barrel.
  st = battle(board(9, 9, { '4,3': 'barrel' }), [unit('a'), unit('b', { agility: 49 })], [foe('x'), foe('y', { agility: 0 })], { a: [4, 6, 'n'], b: [3, 3, 'e'], x: [4, 2, 's'], y: [8, 8, 's'] });
  U(st, 'b').block = 15;
  const bang = E.use(st, 'shot', 4, 3);
  const hx = bang.find(e => e.type === 'hit' && e.id === 'x'), hb = bang.find(e => e.type === 'hit' && e.id === 'b');
  check(bang.some(e => e.type === 'broke' && e.kind === 'barrel' && e.now === 'fire') && at(st.map, 4, 3).t === 'fire' && hx && hx.burst && hx.dmg === 40 && U(st, 'x').hp === 160, 'a barrel struck bursts on everyone within a tile (a fifth of their health), and leaves a fire where it stood');
  check(hb && hb.blocked === 15 && hb.dmg === 25 && U(st, 'b').hp === 175 && !bang.some(e => e.type === 'hit' && e.id === 'y') && U(st, 'a').hp === 200, 'friend and foe alike, block soaking what it can; nobody further off is touched');
  // One barrel sets off the next; a burst catches a barrel.
  st = battle(board(9, 9, { '4,3': 'barrel', '5,3': 'barrel' }), [unit('a')], [foe('x')], { a: [4, 6, 'n'], x: [6, 3, 's'] });
  const chain = E.use(st, 'shot', 4, 3);
  check(chain.filter(e => e.type === 'broke').length === 2 && chain.some(e => e.type === 'hit' && e.id === 'x' && e.burst), 'a barrel caught in the burst goes too');
  st = battle(board(9, 9, { '4,3': 'barrel' }), [unit('a')], [foe('x')], { a: [4, 7, 'n'], x: [4, 2, 's'] });
  const blast = E.use(st, 'blast', 4, 2);
  check(blast.some(e => e.type === 'hit' && e.id === 'x' && !e.burst) && blast.some(e => e.type === 'broke' && e.kind === 'barrel') && blast.filter(e => e.type === 'hit' && e.id === 'x').length === 2, 'a burst aimed at a foe catches the barrel beside it');
  // In rain a barrel leaves no fire.
  st = battle(board(9, 9, { '4,3': 'barrel' }, { weather: 'rain', time: 'day' }), [unit('a')], [foe('x')], { a: [4, 6, 'n'], x: [8, 0, 's'] });
  E.use(st, 'shot', 4, 3);
  check(st.rain === true && at(st.map, 4, 3).t === 'grass', 'in the rain it leaves no fire');
  // A healing or a helping ability breaks nothing.
  st = battle(board(9, 9, { '4,4': 'crate' }), [unit('a', { abilities: [ab('mend', { kind: 'heal', target: 'ally_or_self', min: 0, max: 3, dmg: 0, heal: 10 })] })], [foe('x')], { a: [4, 5, 'n'], x: [4, 0, 's'] });
  check(E.use(st, 'mend', 4, 4) === null && at(st.map, 4, 4).t === 'crate', 'only what does damage breaks things');
}

function sky() {
  console.log('The sky');
  const where = { a: [4, 8, 'n'], x: [4, 2, 's'] };
  const clear = battle(board(9, 9), [unit('a')], [foe('x')], where), rain = battle(board(9, 9, {}, { weather: 'rain', time: 'day' }), [unit('a')], [foe('x')], where);
  const shot = st => E.hitOf(st, U(st, 'a'), E.ability(U(st, 'a'), 'shot'), U(st, 'x'), 1, U(st, 'a'), 0);
  check(shot(clear).dmg === 20 && shot(rain).dmg === 17 && shot(rain).rained === true && !shot(clear).rained && E.RULES.RAIN === 0.85, 'rain: a shot loosed from more than three tiles away does 15% less', `${shot(clear).dmg} → ${shot(rain).dmg}`);
  U(rain, 'a').y = 5;
  check(shot(rain).dmg === 20 && !shot(rain).rained, 'from three tiles or nearer it is as good as ever');
  const fog = battle(board(9, 9, {}, { weather: 'fog', time: 'day' }), [unit('a', { light: true })], [foe('x')], where);
  check(fog.fog === E.RULES.FOG && E.targetTiles(fog, U(fog, 'a'), E.ability(U(fog, 'a'), 'shot')).length === 0 && (() => { U(fog, 'a').y = 5; return E.targetTiles(fog, U(fog, 'a'), E.ability(U(fog, 'a'), 'shot')).length === 1; })(), 'fog: nobody aims further than three tiles, light or no light');
  const night = battle(board(9, 9, { '4,7': 'fire' }, { weather: 'clear', time: 'night' }), [unit('a'), unit('b', { agility: 49 }), unit('c', { agility: 48, light: true })], [foe('x')], { a: [0, 8, 'n'], b: [4, 8, 'n'], c: [8, 8, 'n'], x: [4, 2, 's'] });
  const sees = id => E.reachOf(night, U(night, id), E.ability(U(night, id), 'shot'), U(night, id), 4, 2);
  check(night.dark === E.RULES.NIGHT && sees('a') === 4 && sees('b') === 6 && sees('c') === 6, 'night: nobody aims further than four tiles, unless they carry a light or stand within two tiles of a fire', `${sees('a')}, ${sees('b')} by the fire, ${sees('c')} with a lantern`);
  const dusk = battle(board(9, 9, {}, { weather: 'clear', time: 'dusk' }), [unit('a')], [foe('x')], where);
  check(!dusk.dark && !dusk.fog && !dusk.rain && dusk.map.sky.time === 'dusk', 'dusk changes how the field looks, and nothing else');
  // A made field: the sky is kept on it; rain puts the camp's fire out; a lair has no sky.
  let wet = null, dry = null;
  for (let seed = 1; seed < 400 && !(wet && dry); seed++) { const z = E.sizeFor(seed, 'plains'), m = E.makeMap(seed, 'plains', z.w, z.h, 'summer', { weather: 'rain', time: 'day' }); if (m.feature && m.feature.key === 'camp') { wet = wet || m; dry = dry || E.makeMap(seed, 'plains', z.w, z.h, 'summer'); } }
  check(wet && wet.sky.weather === 'rain' && !wet.tiles.some(t => t.t === 'fire') && dry.tiles.some(t => t.t === 'fire') && dry.sky.weather === 'clear' && dry.sky.time === 'day', 'in rain a camp\'s fire is out; a field made with no sky is a clear day');
  const lair = E.createBattle({ seed: 5, lair: 'greyfeather', sky: { weather: 'fog', time: 'night' }, party: [unit('a')], enemies: [foe('x')] });
  check(!lair.fog && !lair.rain && lair.dark === E.RULES.DARK && !lair.map.sky, 'a boss\'s lair is indoors: it has no weather');
  check(E.makeMap(3, 'plains', 9, 9, 'summer', { weather: 'hail', time: 'noon' }).sky.weather === 'clear', 'a sky the rules do not know is a clear day');
  // The server gives a battle its sky by its seed, land and season.
  const counts = {}; let same = true;
  for (let i = 1; i <= 3000; i++) { const s = T.skyFor(i, 'forest', 'summer'); counts[s.weather] = (counts[s.weather] || 0) + 1; counts[s.time] = (counts[s.time] || 0) + 1; if (JSON.stringify(s) !== JSON.stringify(T.skyFor(i, 'forest', 'summer'))) same = false; }
  const fogIn = land => { let n = 0; for (let i = 1; i <= 3000; i++) if (T.skyFor(i, land, 'summer').weather === 'fog') n++; return n; };
  check(same && counts.clear > 1800 && counts.rain > 300 && counts.fog > 200 && counts.day > 1500 && counts.night > 350 && counts.dusk > 450 && fogIn('marsh') > fogIn('forest') * 1.5,
    'most battles are on a clear day; about one in six is in rain, one in eight in fog (more in a marsh), one in five at night; the same battle always has the same sky', JSON.stringify(counts));
  // A stored battle played back keeps its sky.
  const stored = { seed: 31, land: 'plains', season: 'summer', sky: { weather: 'fog', time: 'night' }, w: 10, h: 10, party: [unit('a')], enemies: [foe('x')] };
  const back = E.replay(stored, []).state;
  check(back.fog === E.RULES.FOG && back.dark === E.RULES.NIGHT && back.map.sky.weather === 'fog' && back.map.sky.time === 'night' && !E.replay({ ...stored, sky: undefined }, []).state.fog, 'a stored battle played back has the sky it was made with');
  check(Object.keys(T.SKY_SAYS).sort().join() === 'dusk,fog,night,rain' && /15% less/.test(T.SKY_SAYS.rain), 'each has its words');
}

function whole() {
  console.log('Whole battles');
  const party = ['guard', 'hearthkeeper', 'archer', 'wizard'].map((c, i) => T.partyUnit({ id: i + 1, name: c, role: 'soldier' }, c, 'veteran', null, 20));
  const F = require('../lib/tactics_foes');
  let stuck = 0, wins = 0, n = 0, differ = 0;
  for (const land of LANDS) for (let seed = 1; seed <= 12; seed++) {
    const z = E.sizeFor(seed, land), sky = T.skyFor(seed, land, 'summer');
    const setup = { seed, land, w: z.w, h: z.h, season: 'summer', sky, party, enemies: F.castFor(land, seed).creatures.filter(c => c.rank === 'regular' || c.rank === 'minion').slice(0, 3).map((c, i) => T.foeUnit(F.foe(c.id), i, 'orange', null)) };
    const one = E.autoplay(setup, 900), two = E.autoplay(setup, 900);
    n++; if (one.status === 'active') stuck++; if (one.status === 'victory') wins++; if (E.checksum(one) !== E.checksum(two)) differ++;
  }
  check(stuck === 0 && differ === 0, `${n} battles on the new fields, under every sky, all finish, and each plays the same way twice`, `${wins} won`);
}

fields();
hazards();
breakables();
sky();
whole();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
