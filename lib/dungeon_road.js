// ══════════════════════════════════════════════════════════════════════════
//  dungeon_road — something met on the road home (docs/DUNGEONS.md §24;
//  decided by the owner 2026-12-01: events, some with a fight; at worst a
//  share of the loot; about one walk in three; the party waits for you).
//
//  A party that walks home from a dungeon carrying what it found may meet
//  something on the way: brigands at a bridge, a lost traveller, a storm,
//  wolves, an overturned cart. The party stops and waits for the player to
//  choose, as a run inside waits; nothing is decided without them. (Left a
//  day, the party takes the cautious way and walks on: lib/dungeons.js sweep.)
//
//  A meeting is an event in the shape lib/dungeon_events.js uses (certain,
//  try or gamble; the same odds and the same roll), with outcomes of its own
//  that act on what the party carries home:
//
//    wealth: +n            found or given
//    toll: share           that share of the wealth carried is lost (never
//                          more than half; with no wealth, one item goes)
//    drop: n               n things from the packs are lost
//    items: [{ item, qty }]  gained
//    slow: share           the rest of the walk takes that much longer
//    swift: true           the rest of the walk is over at once
//    fight: 'brigands' | 'wolves'   a battle on the board; then `after` if it
//                          is won, `beaten` if it is lost
//
//    MEETINGS, FOES, CHANCE         the catalogue
//    chanceFor(base, tiles, worth)  how likely a walk is to hold one
//    pick(seedParts)                which one
//    options(m, ctx), resolve(m, key, ctx), says(o)   as lib/dungeon_events.js
//    apply(owed, o, seedParts)      → { owed, lines, slow, swift }
//    cautious(m)                    the option taken if nobody answers
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const EV = require('./dungeon_events');

const CHANCE = { BASE: 0.33, LOADED: 0.10, LOADED_AT: 150, LONG: 0.10, LONG_AT: 5, MIN_TILES: 2, MAX: 0.9 };
const AT = 0.5;            // how far along the walk home the meeting is
const MAX_TOLL = 0.5;      // the most of the wealth carried that any outcome takes
const T = (stat, base, good, tag) => ({ stat, base, good: good || [], tag: tag || null });

// Who is fought on the road, by what the meeting says. (The dungeon's skull makes them as tough as its own foes.)
const FOES = {
  brigands: { name: 'brigands', enemies: ['rat_cutpurse', 'fox_footpad', 'weasel_slinger'] },
  wolves:   { name: 'wolves', enemies: ['wolf_raider', 'wolf_raider', 'wolf_bowhunter'] },
};

// `safe`: the option the party takes by itself if nobody answers for a day. Always a certain one.
const MEETINGS = {
  bridge_toll: { title: 'Brigands at the Bridge', icon: '🌉', safe: 'pay',
    text: 'A plank bridge, three stoats sitting on the rail, and a hat set down on the planks in front of them.', options: [
      { key: 'pay', label: 'Pay the toll', then: { text: 'They count it twice and stand aside.', toll: 0.15 } },
      { key: 'talk', label: 'Talk them down', try: T('charisma', 45, ['merchant', 'tavernkeep', 'shopkeeper'], 'a Merchant, Tavernkeep or Shopkeeper'),
        win: { text: 'By the end of it they are wishing the party a safe road home.' }, lose: { text: 'They did not like the tone, and took more for it.', toll: 0.3 } },
      { key: 'fight', label: 'Fight them for the bridge', then: { text: 'The hat goes into the river.', fight: 'brigands',
        after: { text: 'They had been at it all week: the hat was not empty.', wealth: 30 }, beaten: { text: 'The party is turned out of its packs at the rail.', toll: 0.5 } } },
    ] },
  lost_traveller: { title: 'A Lost Traveller', icon: '🧳', safe: 'point',
    text: 'Somebody sitting on a milestone with a pack and a map held the wrong way up.', options: [
      { key: 'guide', label: 'See them to the right road', then: { text: 'Half a mile out of the way, and a purse pressed on the party for it.', wealth: 15, slow: 0.25 } },
      { key: 'point', label: 'Point the way and walk on', then: { text: 'A wave, a thank you, and on.' } },
      { key: 'ask', label: 'Ask what brings them out here', odds: 55,
        win: { text: 'A pedlar, as it turns out, glad of the company, with something from the bottom of the pack.', items: [{ item: 'ancient_coin', qty: 1 }] },
        lose: { text: 'A cutpurse, as it turns out. Gone before anyone feels the lighter.', toll: 0.1 } },
    ] },
  storm: { title: 'A Storm Breaks', icon: '⛈️', safe: 'shelter',
    text: 'The sky goes the colour of slate and the first of it comes sideways across the road.', options: [
      { key: 'shelter', label: 'Shelter until it passes', then: { text: 'Under a rock shelf, watching it go over.', slow: 0.5 } },
      { key: 'push', label: 'Heads down and push on', try: T('endurance', 50, ['porter', 'woodcutter', 'miner'], 'a Porter, Woodcutter or Miner'),
        win: { text: 'Soaked through, and not a minute lost.' }, lose: { text: 'A strap goes in the wind, and a bundle with it.', drop: 1 } },
    ] },
  wolves: { title: 'Wolves on the Scent', icon: '🐺', safe: 'bait',
    text: 'Grey shapes keeping pace on the ridge. They have smelled what is in the packs.', options: [
      { key: 'bait', label: 'Throw them the rations and go', then: { text: 'The rations go one way and the party the other.', toll: 0.1 } },
      { key: 'run', label: 'Run for the ford', try: T('agility', 45, ['scout', 'archer', 'forager'], 'a Scout, Archer or Forager'),
        win: { text: 'Over the stream and away, with nothing but wet feet.' }, lose: { text: 'Caught at the water: a pack is torn open before they give it up.', toll: 0.25 } },
      { key: 'fight', label: 'Turn and drive them off', then: { text: 'Backs to a rock, and wait for them to come down.', fight: 'wolves',
        after: { text: 'The pack breaks and runs. One left its collar behind: bone beads, worth something.', wealth: 20 }, beaten: { text: 'They take what smells of food, and a good deal that does not.', toll: 0.4 } } },
    ] },
  cart: { title: 'An Overturned Cart', icon: '🛒', safe: 'pass',
    text: 'A cart on its side in the ditch, sacks spilled across the road, and nobody in sight.', options: [
      { key: 'help', label: 'Right the cart', try: T('strength', 50, ['builder', 'blacksmith', 'woodcutter'], 'a Builder, Blacksmith or Woodcutter'),
        win: { text: 'Up it comes. The carter, back from fetching help, will not hear of them leaving empty-handed.', wealth: 25 },
        lose: { text: 'It will not shift. The carter thanks them for trying, when he turns up.', slow: 0.25 } },
      { key: 'pass', label: 'Step round it and walk on', then: { text: 'Not their cart.' } },
      { key: 'take', label: 'Take what has spilled', odds: 50,
        win: { text: 'Nobody about. A sack of wool goes on top of the packs.', items: [{ item: 'wool', qty: 3 }] },
        lose: { text: 'It was bait, and the bushes are full of brigands.', fight: 'brigands',
          after: { text: 'They leave faster than they came.' }, beaten: { text: 'They take the packs, and the wool as well.', toll: 0.4 } } },
    ] },
};
const KEYS = Object.keys(MEETINGS);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
// How likely a walk home is to hold a meeting: `base` (the tunable), a little more for a heavy load and a long
// road; none on a walk of under two tiles, or with nothing carried.
function chanceFor(base, tiles, worth) {
  if (!(tiles >= CHANCE.MIN_TILES) || !(worth > 0)) return 0;
  const b = Number.isFinite(Number(base)) ? Number(base) : CHANCE.BASE;
  if (b <= 0) return 0;
  return Math.round(clamp(b + (worth >= CHANCE.LOADED_AT ? CHANCE.LOADED : 0) + (tiles >= CHANCE.LONG_AT ? CHANCE.LONG : 0), 0, CHANCE.MAX) * 100) / 100;
}
const pick = (seedParts) => KEYS[EV.rollOf(seedParts.concat(['which'])) % KEYS.length];
const cautious = (m) => (m && m.options.find(o => o.key === m.safe) ? m.safe : (m && (m.options.find(o => !o.try && o.odds == null) || m.options[0]).key));

// An outcome in a few words, for before it is chosen.
function says(o) {
  if (!o) return '';
  const bits = [], pc = v => Math.round(v * 100) + '%';
  if (o.wealth > 0) bits.push(`${o.wealth} wealth`);
  if (o.items) for (const i of o.items) bits.push(`${i.qty} × ${String(i.item).replace(/_/g, ' ')}`);
  if (o.toll) bits.push(`lose ${pc(Math.min(MAX_TOLL, o.toll))} of the wealth carried`);
  if (o.drop) bits.push(o.drop === 1 ? 'lose one thing from the packs' : `lose ${o.drop} things from the packs`);
  if (o.slow) bits.push(`the rest of the walk is ${pc(o.slow)} longer`);
  if (o.swift) bits.push('home at once');
  if (o.fight) { bits.push(`a fight with ${(FOES[o.fight] || FOES.brigands).name}`); const a = says(o.after), b = says(o.beaten); if (a !== 'nothing') bits.push(`won: ${a}`); if (b !== 'nothing') bits.push(`lost: ${b}`); }
  return bits.length ? bits.join(', ') : 'nothing';
}
// The choices, with their odds, as lib/dungeon_events.js options() gives an event's. ctx: { members }.
function options(m, ctx) {
  const up = (ctx.members || []).filter(x => !x.down && x.hp > 0);
  return m.options.map(o => {
    const out = { key: o.key, label: o.label, kind: o.try ? 'try' : o.odds != null ? 'gamble' : 'certain', safe: o.key === m.safe };
    const fights = [o.then, o.win, o.lose].some(x => x && x.fight);
    if (fights && !up.length) { out.disabled = true; out.why = 'Nobody is on their feet to fight.'; }
    if (o.try) {
      const who = EV.tryer(o.try, ctx);
      if (!who) { out.disabled = true; out.why = 'Nobody is on their feet to try it.'; }
      else { out.chance = who.chance; out.who = { id: who.id, name: who.name, role: EV.roleName(who.role), suited: who.suited }; }
      out.suits = o.try.tag; out.stat = o.try.stat; out.win = says(o.win); out.lose = says(o.lose);
    } else if (o.odds != null) { out.chance = clamp(o.odds, EV.LOW, EV.HIGH); out.win = says(o.win); out.lose = says(o.lose); }
    else out.text = says(o.then);
    return out;
  });
}
// The option chosen. → { option, kind, won, chance, roll, who, outcome }, or { refused }, or null.
function resolve(m, key, ctx) {
  const o = m.options.find(x => x.key === key);
  if (!o) return null;
  const up = (ctx.members || []).filter(x => !x.down && x.hp > 0);
  if ([o.then, o.win, o.lose].some(x => x && x.fight) && !up.length) return { refused: 'Nobody is on their feet to fight.' };
  if (o.try) {
    const who = EV.tryer(o.try, ctx);
    if (!who) return { refused: 'Nobody is on their feet to try it.' };
    const roll = EV.rollOf(ctx.seed.concat([key])), won = roll < who.chance;
    return { option: o, kind: 'try', won, chance: who.chance, roll, who: { id: who.id, name: who.name, role: EV.roleName(who.role), suited: who.suited }, outcome: won ? o.win : o.lose };
  }
  if (o.odds != null) {
    const chance = clamp(o.odds, EV.LOW, EV.HIGH), roll = EV.rollOf(ctx.seed.concat([key])), won = roll < chance;
    return { option: o, kind: 'gamble', won, chance, roll, who: null, outcome: won ? o.win : o.lose };
  }
  return { option: o, kind: 'certain', won: null, chance: null, roll: null, who: null, outcome: o.then };
}
// What an outcome does to what the party carries home (`owed`: { wealth, items: [{ item | item_key, qty, … }] }).
// → { owed, lines, slow, swift }. A fight is not this function's: the caller opens it, and applies `after` or
// `beaten` when it is over.
function apply(owed, o, seedParts) {
  const out = { wealth: Math.max(0, Math.round(Number((owed || {}).wealth) || 0)), items: ((owed || {}).items || []).map(i => ({ ...i })) };
  const lines = [], keyOf = i => i.item_key || i.item, nameOf = i => i.name || String(keyOf(i)).replace(/_/g, ' ');
  const dropOne = (n) => {
    for (let k = 0; k < n; k++) {
      const have = out.items.filter(i => i.qty > 0);
      if (!have.length) return;
      const it = have[EV.rollOf(seedParts.concat(['drop', k])) % have.length];
      it.qty -= 1;
      lines.push(`−1 ${nameOf(it)}`);
    }
    out.items = out.items.filter(i => i.qty > 0);
  };
  if (!o) return { owed: out, lines, slow: 0, swift: false };
  if (o.wealth > 0) { out.wealth += Math.round(o.wealth); lines.push(`+${Math.round(o.wealth)} wealth`); }
  if (o.items) for (const i of o.items) {
    const it = out.items.find(x => keyOf(x) === i.item);
    if (it) it.qty += i.qty; else out.items.push({ item: i.item, qty: i.qty });
    lines.push(`+${i.qty} ${String(i.item).replace(/_/g, ' ')}`);
  }
  if (o.toll) {
    const lost = Math.round(out.wealth * Math.min(MAX_TOLL, o.toll));
    if (lost > 0) { out.wealth -= lost; lines.push(`−${lost} wealth`); }
    else dropOne(1);      // no coin to take: something from the packs goes instead
  }
  if (o.drop) dropOne(o.drop);
  if (o.slow) lines.push(`The walk home is ${Math.round(o.slow * 100)}% longer.`);
  if (o.swift) lines.push('They are home at once.');
  return { owed: out, lines, slow: o.slow || 0, swift: !!o.swift };
}
// What the load is worth, for the chance of a meeting: its wealth, and a rough 20 for each thing in the packs.
const worthOf = (owed) => Math.max(0, Number((owed || {}).wealth) || 0) + ((owed || {}).items || []).reduce((n, i) => n + (Number(i.qty) || 0) * 20, 0);

module.exports = { MEETINGS, KEYS, FOES, CHANCE, AT, MAX_TOLL, chanceFor, pick, cautious, says, options, resolve, apply, worthOf };
