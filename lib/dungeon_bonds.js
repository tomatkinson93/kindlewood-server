// ══════════════════════════════════════════════════════════════════════════
//  dungeon_bonds — who in a party is bound to whom, what that is worth, the
//  talk by the fire at a rest, and the omen drawn at the door
//  (docs/DUNGEONS.md §18; asked for by the owner 2026-11-29).
//
//  BONDS. Two of a party are bound if they are partners, kin (a parent and
//  child, or siblings), or close friends (the town's own bonds: a score of
//  60 or more, lib/social.js). It is read from the town as it is, each time
//  it is needed, so a bond that grows on the run counts from the next room.
//    In the party    each of the two has a little more health, for as long
//                    as both are in the party: partners 6%, kin 4%, close
//                    friends 3%; 12% at most for anyone.
//    Side by side    standing beside one they are bound to, a citizen takes
//                    a tenth less from every hit (the engine's "Bonds").
//
//  THE TALK. At a rest the party may rest in full, or rest a little while
//  two of them talk: the town's own Talk to… (lib/social.js: the same
//  topics, the same likes and dislikes, the same chance), on a topic the
//  player picks. It counts for double: a night by a fire in a place like
//  this. Getting along, the two are in better heart (they rest in full).
//
//  THE OMEN. At the door of a dungeon the party draws one of three face-down
//  cards: a blessing or a curse for the run (lib/dungeon_events.js MARKS).
//  The odds of a blessing are a tunable (DUNGEON_OMEN_BLESSING), so that
//  research or a building can weigh them one day.
//
//    pairs(q, sid, ids)            → [{ a, b, kind }]
//    forParty(pairs, names)        → { id: [{ id, name, kind, label, health }] }
//    healthOf(pairs, id)           the share of health their bonds add
//    unitBonds(pairs, id)          the unit ids ('c12') they are bound to
//    talkView(q, sid, run)         what the screen needs to choose a talk
//    talk(q, sid, a, b, topic, roll)  → the outcome, with a few lines of it
//    omenCards(seedParts, share)   the three cards behind the backs
// ══════════════════════════════════════════════════════════════════════════
'use strict';

const S = require('./social');
const EV = require('./dungeon_events');

const KINDS = {
  partners: { name: 'Partners',      icon: '💞', health: 0.06 },
  kin:      { name: 'Kin',           icon: '🌳', health: 0.04 },
  close:    { name: 'Close friends', icon: '🤝', health: 0.03 },
};
const CAP = 0.12;            // the most health bonds can add to one citizen
const CLOSE = 60;            // the town's score for "close" (lib/social.js stateOf)
const TALK = { GOOD: 6, BAD: -2, REST: 0.5 };      // twice a town chat's gain; a talk's rest is half a rest's
const OMEN = { CARDS: 3, BLESSINGS: ['keen_edges', 'woods_favour', 'light_step', 'warmed'], CURSES: ['sodden', 'chilled', 'slighted', 'alarm'] };

const parentsOf = c => (Array.isArray(c.parent_ids) ? c.parent_ids.map(Number).filter(Boolean) : []);
// Who in these citizens is bound to whom. The strongest tie wins: partners, then kin, then close friends.
async function pairs(q, sid, ids) {
  const list = [...new Set((ids || []).map(Number).filter(Boolean))];
  if (list.length < 2) return [];
  const cits = (await q('SELECT id, partner_id, parent_ids FROM citizens WHERE id = ANY($1::int[])', [list])).rows;
  const rels = (await q(`SELECT citizen_a_id AS a, citizen_b_id AS b, score, state FROM citizen_relationships WHERE citizen_a_id = ANY($1::int[]) AND citizen_b_id = ANY($1::int[])`, [list]).catch(() => ({ rows: [] }))).rows;
  const by = new Map(cits.map(c => [c.id, c])), out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = by.get(list[i]), b = by.get(list[j]);
    if (!a || !b) continue;
    const rel = rels.find(r => (r.a === a.id && r.b === b.id) || (r.a === b.id && r.b === a.id));
    const pa = parentsOf(a), pb = parentsOf(b);
    let kind = null, tie = null;
    if (Number(a.partner_id) === b.id || Number(b.partner_id) === a.id || (rel && rel.state === 'partners')) { kind = 'partners'; tie = 'partner'; }
    else if (pa.includes(b.id)) { kind = 'kin'; tie = 'child-parent'; }
    else if (pb.includes(a.id)) { kind = 'kin'; tie = 'parent-child'; }
    else if (pa.some(id => pb.includes(id))) { kind = 'kin'; tie = 'sibling'; }
    else if (rel && Number(rel.score) >= CLOSE) { kind = 'close'; tie = 'friend'; }
    if (kind) out.push({ a: a.id, b: b.id, kind, tie });
  }
  return out;
}
// What the other is to this one, in a word.
function labelOf(p, id) {
  if (p.tie === 'partner') return 'partner';
  if (p.tie === 'sibling') return 'sibling';
  if (p.tie === 'friend') return 'close friend';
  const iAmA = p.a === id;
  return (p.tie === 'child-parent') === iAmA ? 'parent' : 'child';      // a is the child in child-parent
}
const mine = (ps, id) => (ps || []).filter(p => p.a === id || p.b === id);
const healthOf = (ps, id) => Math.min(CAP, mine(ps, id).reduce((n, p) => n + KINDS[p.kind].health, 0));
const unitBonds = (ps, id) => mine(ps, id).map(p => 'c' + (p.a === id ? p.b : p.a));
// For the screen: each citizen's bonds in the party, and what they are worth.
function forParty(ps, names) {
  const out = {};
  for (const p of ps || []) for (const id of [p.a, p.b]) {
    const other = p.a === id ? p.b : p.a;
    (out[id] = out[id] || []).push({ id: other, name: (names && names[other]) || 'Citizen', kind: p.kind, kind_name: KINDS[p.kind].name, icon: KINDS[p.kind].icon, label: labelOf(p, id), health: Math.round(KINDS[p.kind].health * 100) });
  }
  return out;
}

// ── The talk by the fire ────────────────────────────────────────────────────
// What the screen needs: the topics, and for each of the party on their feet what the player has learned they like.
async function talkView(q, sid, members) {
  const up = (members || []).filter(m => !m.down);
  if (up.length < 2) return null;
  const interests = await S.ensure(sid, q), known = S.learned(interests);
  return {
    topics: S.TOPICS.map(t => ({ key: t.key, label: t.label, icon: t.icon })),
    members: up.map(m => ({ id: m.id, name: m.name, known: known[m.id] || { likes: [], dull: null, fine: [] } })),
    gain: TALK.GOOD, loss: TALK.BAD,
  };
}
// A few lines of it, for the scene. Plain, and the same for the same pair and topic.
const OPEN = {
  fishing: 'Did I ever tell you about the pike under the mill bridge?', gardening: 'I keep thinking about my beans. Nobody will have watered them.', cooking: 'When we are home I am making the onion pie. The proper one.',
  music: 'There is a tune that goes with walking in the dark. Listen.', stories: 'My grandmother had a story about a place like this.', stars: 'You cannot see them from here, but the Plough will be right over the town by now.',
  woodcarving: 'I have been whittling this on the way. Guess what it is.', foraging: 'Those were chanterelles, back by the door. I am almost sure.', weather: 'It will rain before we are home. My knee says so.',
  gossip: 'You did not hear this from me, but the miller has a new hat.', games: 'I have dice. Loser carries the pack tomorrow.', dancing: 'At the harvest dance you stood on my foot. Twice.',
  herbs: 'Smell this. It grows in the cracks down here: it will be good for something.', building: 'Look at that arch. Whoever built this place knew what they were doing.', far_places: 'They say past the mountains the sea is warm.', harvest: 'If we are back by the week\'s end we will not miss the reaping.',
};
const REPLY = {
  likes: ['Go on. Tell me all of it.', 'Now that is worth talking about.', 'I could listen to this all night.'],
  fine: ['Is that so?', 'I had not thought of it that way.', 'Well. There is something in that.'],
  dull: ['Mm.', 'If you say so.', 'Is there any more of the bread?'],
};
function linesOf(topic, speaker, listener, felt, good, roll) {
  const pick = list => list[roll % list.length];
  return [
    { who: speaker.id, text: OPEN[topic] || 'Sit down. I want to ask you something.' },
    { who: listener.id, text: pick(REPLY[felt.listener] || REPLY.fine) },
    { who: speaker.id, text: good ? (felt.speaker === 'likes' ? 'I knew you would understand.' : 'It is good to talk about something that is not this place.') : 'Never mind. Get some sleep.' },
  ];
}
// Two of the party talk about a topic. `roll`: 0 to 99, the room's own. Writes the bond and what was learned.
async function talk(q, sid, aId, bId, topic, roll) {
  if (!S.isTopic(topic)) throw Object.assign(new Error('That is not something they talk about.'), { status: 400 });
  const rows = (await q('SELECT id, name, visible_traits FROM citizens WHERE id = ANY($1::int[])', [[aId, bId]])).rows;
  const a = rows.find(r => r.id === aId), b = rows.find(r => r.id === bId);
  if (!a || !b) throw Object.assign(new Error('Choose two of the party.'), { status: 400 });
  const interests = await S.ensure(sid, q), sp = interests.get(aId), li = interests.get(bId);
  if (!sp || !li) throw Object.assign(new Error('They have nothing to say to each other yet.'), { status: 400 });
  const charming = (a.visible_traits || []).includes('charming');
  const chance = Math.round(S.chance(topic, sp, li, { charming }) * 100), good = roll < chance;
  const felt = { speaker: S.feels(sp, topic), listener: S.feels(li, topic) };
  const rel = await bondBy(q, sid, aId, bId, good ? TALK.GOOD : TALK.BAD);
  if (good) await q(`UPDATE citizens SET life = jsonb_set(COALESCE(life, '{}'::jsonb), '{happiness}', to_jsonb(LEAST(100, GREATEST(0, COALESCE((life->>'happiness')::numeric, 70) + 1)))) WHERE id = ANY($1::int[])`, [[aId, bId]]).catch(() => {});
  await q('UPDATE citizen_interests SET known = known || to_jsonb($2::text) WHERE citizen_id = ANY($1::int[]) AND NOT known ? $2', [[aId, bId], topic]).catch(() => {});
  const t = S.TOPICS.find(x => x.key === topic);
  return {
    a: { id: aId, name: a.name, felt: felt.speaker }, b: { id: bId, name: b.name, felt: felt.listener },
    topic, topic_label: t.label, icon: t.icon, chance, roll, got_along: good,
    delta: rel.score - rel.before, bond: rel.score, bond_state: rel.state, was_state: rel.was,
    lines: linesOf(topic, a, b, felt, good, roll),
  };
}
// The town's own bond, moved (as lib/social.js bond does it: a talk never makes or unmakes partners).
const stateOf = s => (s >= 90 ? 'partners' : s >= 75 ? 'bonded' : s >= 60 ? 'close' : s >= 40 ? 'friends' : s >= 20 ? 'acquaintances' : 'strangers');
async function bondBy(q, sid, a, b, delta) {
  const [x, y] = [Math.min(a, b), Math.max(a, b)];
  const r = (await q('SELECT score, state FROM citizen_relationships WHERE citizen_a_id = $1 AND citizen_b_id = $2 FOR UPDATE', [x, y])).rows[0];
  const before = r ? Number(r.score) : 0, score = Math.max(0, Math.min(100, before + delta));
  const st = r && r.state === 'partners' ? 'partners' : stateOf(Math.min(score, 89));
  await q(`INSERT INTO citizen_relationships (settlement_id, citizen_a_id, citizen_b_id, score, state) VALUES ($1,$2,$3,$4,$5)
           ON CONFLICT (citizen_a_id, citizen_b_id) DO UPDATE SET score = $4, state = $5, last_updated = NOW()`, [sid, x, y, Math.round(score), st]);
  return { before: Math.round(before), score: Math.round(score), state: st, was: r ? r.state : 'strangers' };
}

// ── The omen at the door ────────────────────────────────────────────────────
// The three cards: each a blessing with the share given, else a curse; no mark twice. The same for the same door.
// `held`: marks the run already carries, which are not offered again (a deeper floor's cards add to them).
function omenCards(seedParts, share, held = []) {
  const out = [], used = new Set(held);
  for (let i = 0; i < OMEN.CARDS; i++) {
    const blessing = EV.rollOf(seedParts.concat(['omen', i])) < Math.round(Math.max(0, Math.min(1, share)) * 100);
    // (Where every blessing, or every curse, is held or dealt already, the card is of the other kind.)
    let from = (blessing ? OMEN.BLESSINGS : OMEN.CURSES).filter(k => !used.has(k));
    if (!from.length) from = (blessing ? OMEN.CURSES : OMEN.BLESSINGS).filter(k => !used.has(k));
    if (!from.length) break;
    const key = from[EV.rollOf(seedParts.concat(['omen-key', i])) % from.length];
    used.add(key);
    out.push(key);
  }
  return out;
}
const cardView = key => { const m = EV.MARKS[key]; return { key, kind: m.kind, name: m.name, icon: m.icon, says: m.says }; };

module.exports = { KINDS, CAP, CLOSE, TALK, OMEN, pairs, forParty, healthOf, unitBonds, labelOf, talkView, talk, linesOf, omenCards, cardView };
