// ══════════════════════════════════════════════════════════════════════════
//  tactics-engine — a tactical battle on a small isometric map
//  (docs/TACTICS.md). A prototype, started from Dev Tools.
//
//  Pure: no DOM, no clock, no Math.random. A battle is a plain object and
//  every change goes through move / use / endTurn, so the same seed and the
//  same choices always give the same battle. That is what a server replay
//  needs, should this replace the card battles.
//
//  The board: w × h tiles, each with a height and a kind of ground. x runs
//  east, y runs south. A unit stands on a tile and faces n, e, s or w.
//
//  A turn: the unit may walk as far as its steps allow, in as many goes as it
//  likes, and act once, in any order (walk, strike, walk on), and may use any
//  "quick" abilities besides. Then the turn ends.
//
//  The rules, in one place:
//    Move      up to `move` steps a turn, in one walk or several; a step climbs at most `jump` levels and
//              drops at most jump + 1; not through foes, water, trees, rocks.
//    Ground    shallows, mire and snow take two steps to walk into (a unit
//              can always take one step). Ice and fallen leaves walk as
//              open ground.
//    Cover     a unit with a tree or a rock beside it, on the side a shot
//              comes from, takes a quarter less from anything ranged that
//              is loosed from more than one tile away.
//    Season    the map is made for a season. Spring: one ford, not two, and
//              mud after the thaw. Summer: as the land is. Autumn: leaves
//              lie under the trees. Winter: water is ice and can be walked,
//              mire is frozen hard, and drifts of snow lie about.
//    Hidden    a unit that ends its turn on fallen leaves, having neither
//              moved nor struck, is hidden: no foe further than one tile
//              away can single it out (a burst or a line still catches it).
//              Moving, striking or being shoved shows it again.
//    Placing   a battle may begin with the party being placed: any open
//              tile of its own two rows, before anyone takes a turn.
//    Range     counted in steps (no diagonals). A ranged attack reaches one
//              tile further for each level it stands above its target (two
//              at most). A melee attack needs the target within one level.
//    Facing    a hit from the side does a quarter more, from behind half as
//              much again. A unit ends its turn facing the way its player
//              chooses; a creature (or a unit left to itself) the nearest foe.
//    Height    a blow from higher ground does 15% more. A shot does 15% more
//              for each level it is loosed from above its target (three
//              levels at most: +45%).
//    Lands     each land makes its own kind of field: plains are all but
//              flat, a forest is thick with trees, hills roll, mountains have
//              peaks, ridges and shelves, ruins have walls. Fields differ in
//              size (seven to ten tiles each way).
//    Landmarks every field out of doors has one, by the land and the seed
//              (FEATURES): a brigand camp (a fire, tents, crates and a
//              barrel), a ring of standing stones round a low mound, a
//              ruined tower (walls on two sides, a floor a level up), a
//              pond with a jetty, or, on a river, a plank bridge and a ford
//              of rapids. (The owner, 2026-12-03.)
//    Hazards   brambles take two steps to walk into, and whoever ends a turn
//              in them is scratched. A campfire cannot be walked into, but
//              a unit can be shoved into it: it burns them then, and again
//              at the start of each turn they still stand in it. Rapids are
//              a ford that carries whoever ends a turn in it one tile
//              downstream (east).
//    Breakables  a crate and a barrel block the way and give cover, and can
//              be struck (aim at the tile): a crate breaks and the way is
//              open; a barrel bursts, hurting everyone within one tile of
//              it, friend and foe, and leaves a fire where it stood.
//    Sky       a field out of doors may have weather and a time of day
//              (createBattle's `sky`: { weather, time }). Rain: a shot
//              loosed from more than three tiles away does 15% less, and
//              fires are out. Fog: nobody aims further than three tiles,
//              light or no light. Night: nobody aims further than four
//              unless they carry a light, stand beside someone who does,
//              or stand within two tiles of a fire.
//    Lairs     a boss is fought in its lair: a fixed field, indoors (no
//              season), built around the boss's trick (LAIRS, and "Tricks").
//    Tricks    riposte: struck in melee by a foe beside it, it turns to them
//              and strikes back at half strength, every time (never the
//              felling blow). A shot or a spell is not answered, however
//              close; nor is it by Counter (a citizen's passive). aloft: a shot
//              from below it does half. shell: a blow to its front does
//              half. rises: the first time it falls it stands again with
//              part of its health. An ability may leave rubble (a rock on
//              the board) or pull its target to the one using it. A dark
//              lair: nobody aims further than three tiles unless they carry
//              a light, stand beside someone who does, or see in the dark.
//    Second form   a boss changes once, when its health first stands at half
//              or less (`form`; the one that rises changes as it rises): it
//              shakes off what ails it, its trick sharpens (`form.set`,
//              `form.patch`, a darker lair) and the abilities it kept back
//              (marked `form`) are its to use. Felled outright from above
//              half, it never changes.
//    Hard to hold  a unit with `steady` (a boss) that has been stunned cannot
//              be stunned again until it has begun that many turns of its
//              own, and stuns do not add up on it; shoved or dragged, it
//              cannot be moved again for as long.
//    Block     soaks damage until it is used up. At the start of the bearer's
//              turn what is left is halved (the owner, 2026-12-03: it no
//              longer vanishes), and it never stands higher than their health.
//    Defences  besides block (the same day): a WARD takes a share off every
//              hit for some turns. A DODGE makes the next blow or shot miss
//              (or do a share), and nothing it carries sticks. COVER: until
//              the one who gives it takes their next turn, a hit aimed at
//              the friend they cover lands on them instead, as a blow to
//              their front, if they stand within two tiles; what the hit
//              carries besides damage still reaches the friend. A SHARE:
//              for some turns part of every hit on a friend is taken by the
//              one who swore it (never their last health). REGEN heals at
//              the start of each turn. CLEANSE takes off weakness,
//              vulnerability, slowness and poison.
//    Weak / vulnerable / slow  drop by one at the start of the bearer's turn.
//    Cooldown  an ability with cooldown 2 is ready again two turns later.
//    Bonds     a unit may name others it is bound to (`bonds`: unit ids;
//              a dungeon party's partners, kin and close friends). Standing
//              beside one who is on their feet, it takes a tenth less from
//              every hit.
//    Supplies  a battle may have a pool of things the party carries
//              (state.pool: { bandage: 2 }). An ability that names one
//              (`pool`) uses one up, whoever uses it, and cannot be used
//              when there are none. The creatures' mind never uses them.
//              healPct heals a share of the target's own health; noRaise
//              is healing that does not stand the fallen up; fx.edge makes
//              the target's blows that much stronger for the rest of the
//              battle; fx.light lights a dark lair.
//    Fallen    a citizen who goes down lies where they fell: they take no
//              turn and cannot be struck; anyone may step over them but
//              nobody may stop there. Healing them stands them back up with
//              what was healed. A creature that goes down is gone.
//
//  Exports (node and browser): KWTacticsEngine.
// ══════════════════════════════════════════════════════════════════════════
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.KWTacticsEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DIRS = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
  const DIR_KEYS = ['n', 'e', 's', 'w'];
  const RULES = { FLANK: 1.25, BACK: 1.5, HIGH: 1.15, RANGE_UP: 2, LINE_HITS: 3, LINE_FALLOFF: 0.6, STATUS_CAP: 9, BRACE: 2 / 3, COUNTER: 0.5, COVER: 0.75, HIDE: 1, ZONE: 2,
    SHOT_UP: 0.15, SHOT_UP_MAX: 3, RIPOSTE: 0.5, DARK: 3, RUBBLE: 6, BESIDE: 0.9, DEFEND: 0.08, DEFEND_MIN: 3, FORM: 0.5, STEADY: 2,
    BLOCK_KEEP: 0.5, COVER_REACH: 2, DODGE_TURNS: 2, REGEN_TURNS: 3,
    BRAMBLE: 0.05, FIRE: 0.1, BARREL: 0.2, CRATE_HP: 10, BARREL_HP: 6, RAIN: 0.85, RAIN_FROM: 3, FOG: 3, NIGHT: 4, FIRELIGHT: 2 };
  const BLOCKED = { water: true, tree: true, rock: true, pillar: true, root: true, tent: true, crate: true, barrel: true, fire: true };
  const SLOW = { shallows: 1, mire: 1, snow: 1, bramble: 1, rapids: 1 };      // steps more than one to walk into
  const COVER = { tree: true, rock: true, pillar: true, root: true, tent: true, crate: true, barrel: true };      // what a unit can stand behind
  const CROSSING = { shallows: true, rapids: true, bridge: true, ice: true };      // a way over water
  const BREAKS = { crate: true, barrel: true };      // what can be struck and broken
  const WEATHER = ['clear', 'rain', 'fog'], TIMES = ['day', 'dusk', 'night'];
  // The landmark a field may have, by land (the header's "Landmarks"): what it is called and what to know of it.
  const FEATURES = {
    camp:   { name: 'A brigand camp', says: 'A fire, two tents and what they carried. A unit shoved into the fire burns; the barrel bursts if struck.', lands: ['plains', 'forest', 'hills'] },
    stones: { name: 'Standing stones', says: 'A ring of old stones round a low mound: cover on every side, and a little height in the middle.', lands: ['plains', 'hills', 'marsh', 'mountain', 'ruins'] },
    tower:  { name: 'A ruined tower', says: 'Two walls still stand, and the floor is a level up: a place to shoot from, with stone at your back.', lands: ['ruins', 'hills', 'mountain'] },
    pond:   { name: 'A pond', says: 'Deep water with shallows round it and a jetty out over it.', lands: ['plains', 'forest', 'marsh'] },
    bridge: { name: 'A plank bridge', says: 'The one dry way over. The ford is rapids: slow to wade, and it carries whoever stops in it a tile downstream.', lands: ['river'] },
  };
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const STATUSES = ['weak', 'vulnerable', 'slow', 'poison', 'stun', 'bold'];

  // ── Seeded numbers ────────────────────────────────────────────────────────
  // The generator's place is kept on the battle (state.r), so a battle can be
  // stored and carried on.
  function next(holder) {
    let a = (holder.r = ((holder.r >>> 0) + 0x6D2B79F5) >>> 0);
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const int = (holder, n) => Math.floor(next(holder) * n);

  // ── The map ───────────────────────────────────────────────────────────────
  // Each land's field (counts are for an 8 × 8 field and grow with its size):
  //   mounds, peak   stepped hills, and how high the highest may be
  //   ridges         lines of high ground; plateaus: flat-topped shelves
  //   trees, rocks   and groves: trees stand in clumps; walls: rocks in rows
  const LANDS = {
    plains:   { ground: 'grass', mounds: 1, peak: 1, trees: 2, rocks: 1, water: null },
    forest:   { ground: 'grass', mounds: 2, peak: 2, trees: 11, groves: true, rocks: 1, water: null, brambles: 3 },
    hills:    { ground: 'grass', mounds: 4, peak: 2, plateaus: 1, trees: 2, rocks: 2, water: null, brambles: 1 },
    mountain: { ground: 'stone', mounds: 2, peak: 4, ridges: 2, plateaus: 1, trees: 0, rocks: 4, water: null },
    river:    { ground: 'grass', mounds: 2, peak: 2, trees: 2, rocks: 1, water: 'stream', mire: 1 },
    marsh:    { ground: 'mud',   mounds: 1, peak: 1, trees: 2, rocks: 0, water: 'pools', mire: 4, brambles: 1 },
    ruins:    { ground: 'stone', mounds: 2, peak: 2, trees: 1, rocks: 2, walls: 2, water: null, brambles: 2, crates: 2 },
  };
  // The sizes a land's fields come in (w × h): open country is wide, a mountain pass is long.
  // (Larger since 2026-12-03, up to twelve tiles a side: there is a landmark in the middle of each now.)
  const SIZES = {
    plains:   [[10, 9], [11, 9], [12, 10], [10, 10]],
    forest:   [[9, 9], [10, 9], [10, 10], [11, 10]],
    hills:    [[10, 9], [10, 10], [11, 10], [9, 10]],
    mountain: [[9, 10], [9, 11], [10, 11], [10, 12]],
    river:    [[10, 10], [11, 10], [12, 10], [10, 11]],
    marsh:    [[9, 9], [10, 10], [11, 10], [10, 9]],
    ruins:    [[9, 9], [10, 10], [11, 10], [10, 11]],
  };
  const sizeFor = (seed, land) => { const list = SIZES[land] || SIZES.plains, p = list[((Number(seed) >>> 0) || 1) % list.length]; return { w: p[0], h: p[1] }; };
  const tileAt = (map, x, y) => (x >= 0 && y >= 0 && x < map.w && y < map.h ? map.tiles[y * map.w + x] : null);
  const passable = t => !!t && !BLOCKED[t.t];
  const stepCost = t => 1 + (SLOW[t.t] || 0);
  const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

  // Where each side starts: two in front, two behind (then the flanks).
  function starts(w, h) {
    const m = Math.floor(w / 2);
    return {
      player: [[m - 1, h - 2], [m, h - 2], [m - 2, h - 1], [m + 1, h - 1], [m - 3, h - 2], [m + 2, h - 2]],
      enemy:  [[m - 1, 1], [m, 1], [m - 2, 0], [m + 1, 0], [m - 3, 1], [m + 2, 1], [m - 1, 0], [m, 0]],
    };
  }

  function buildMap(holder, land, w, h, season, sky) {
    const L = LANDS[land] || LANDS.plains;
    season = SEASONS.includes(season) ? season : 'summer';
    // The landmark, by the seed, among the land's own; a field too small for one (under nine tiles a side) has none.
    const kinds = Object.keys(FEATURES).filter(k => FEATURES[k].lands.includes(land)), rain = !!(sky && sky.weather === 'rain');
    const feat = kinds.length && w >= 9 && h >= 9 ? kinds[int(holder, kinds.length)] : null;
    const fx = 2 + int(holder, Math.max(1, w - 4)), fy = Math.floor(h / 2) - 1 + int(holder, 2);      // its middle
    const tiles = [];
    for (let i = 0; i < w * h; i++) tiles.push({ h: 0, t: L.ground });
    const at = (x, y) => tiles[y * w + x], inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    const grown = c => (c ? Math.max(1, Math.round(c * w * h / 64)) : 0);      // a count for an 8 × 8 field, at this size
    const each = fn => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) fn(x, y, at(x, y)); };
    // High ground is always stepped: neighbouring tiles never differ by more
    // than one level, so every slope can be walked.
    // Mounds.
    for (let k = grown(L.mounds); k > 0; k--) {
      const cx = int(holder, w), cy = 1 + int(holder, h - 2), peak = 1 + int(holder, L.peak);
      each((x, y, t) => { t.h = Math.max(t.h, peak - dist(x, y, cx, cy)); });
    }
    // Ridges: a line of high ground three to five tiles long, across or along the field.
    for (let k = L.ridges || 0; k > 0; k--) {
      const across = next(holder) < 0.5, len = 3 + int(holder, 3), peak = 2 + int(holder, Math.max(1, L.peak - 1));
      const x0 = int(holder, across ? Math.max(1, w - len + 1) : w), y0 = across ? 2 + int(holder, Math.max(1, h - 4)) : 1 + int(holder, Math.max(1, h - len - 1));
      each((x, y, t) => {
        let d = Infinity;
        for (let i = 0; i < len; i++) d = Math.min(d, dist(x, y, x0 + (across ? i : 0), y0 + (across ? 0 : i)));
        t.h = Math.max(t.h, peak - d);
      });
    }
    // Plateaus: a shelf with a flat top.
    for (let k = L.plateaus || 0; k > 0; k--) {
      const cx = int(holder, w), cy = 1 + int(holder, h - 2), top = 1 + int(holder, 2), r = 1 + int(holder, 2);
      each((x, y, t) => { t.h = Math.max(t.h, Math.min(top, top + r - dist(x, y, cx, cy))); });
    }
    // Water: a stream across the middle with two fords (shallows: one of them is under water in spring), or a few pools.
    const wet = [], fords = [], planks = [], rapids = [];
    if (L.water === 'stream') {
      const row = Math.floor(h / 2) - int(holder, 2), fordA = int(holder, Math.floor(w / 2)), fordB = Math.floor(w / 2) + int(holder, Math.ceil(w / 2));
      for (let x = 0; x < w; x++) {
        if (x === fordA || (x === fordB && season !== 'spring')) fords.push([x, row]); else wet.push([x, row]);
      }
      // A plank bridge: the second ford is a bridge (dry in every season), and the first is rapids.
      if (feat === 'bridge') { planks.push([fordB, row]); rapids.push([fordA, row]); }
    } else if (L.water === 'pools') {
      for (let k = grown(3); k > 0; k--) {
        const px = int(holder, w), py = 2 + int(holder, h - 4);
        wet.push([px, py]);
        if (next(holder) < 0.6 && px + 1 < w) wet.push([px + 1, py]);
        if (next(holder) < 0.4 && py + 1 < h - 2) wet.push([px, py + 1]);
      }
    }
    // A pond: two by two of deep water, shallows on two sides, and a jetty out over it from the south.
    if (feat === 'pond') {
      const px = Math.min(w - 3, Math.max(1, fx)), py = Math.min(h - 5, Math.max(2, fy));
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) wet.push([px + dx, py + dy]);
      for (const [dx, dy] of [[-1, 0], [2, 1], [0, -1]]) if (inside(px + dx, py + dy) && py + dy >= 2) fords.push([px + dx, py + dy]);
      planks.push([px, py + 1]);
    }
    for (const [x, y] of wet) if (!planks.some(p => p[0] === x && p[1] === y)) at(x, y).t = 'water';
    for (const [x, y] of fords) if (at(x, y).t !== 'water') at(x, y).t = 'shallows';
    for (const [x, y] of planks) at(x, y).t = 'bridge';
    for (const [x, y] of rapids) at(x, y).t = 'rapids';
    // Water lies low: the ground slopes down to it.
    const low = wet.concat(fords, rapids);
    if (low.length) each((x, y, t) => { t.h = Math.min(t.h, Math.min(...low.map(p => dist(x, y, p[0], p[1])))); });
    // Trees, rocks and the rest, never on the rows where the two sides start. Whatever cannot be walked through
    // is only put where the two sides can still reach each other.
    const fits = (x, y, kind) => {
      if (!inside(x, y) || y < 2 || y > h - 3 || at(x, y).t !== L.ground) return false;
      // Nothing that blocks the way stands at either end of a crossing: every ford and bridge can be used. (One
      // crossing with a foe standing in it and a fallen citizen behind it was a field nobody could finish.)
      if (BLOCKED[kind] && [[0, -1], [0, 1]].some(([dx, dy]) => inside(x + dx, y + dy) && CROSSING[at(x + dx, y + dy).t])) return false;
      at(x, y).t = kind;
      if (!BLOCKED[kind] || connected({ w, h, tiles })) return true;
      at(x, y).t = L.ground;
      return false;
    };
    const put = (kind, count) => {
      const done = [];
      for (let k = 0, tries = 0; k < count && tries < count * 8 + 40; tries++) {
        const x = int(holder, w), y = 2 + int(holder, h - 4);
        if (fits(x, y, kind)) { done.push([x, y]); k++; }
      }
      return done;
    };
    // A landmark's middle stands a level up: never more than a level above any tile beside it, nor above the land's own peaks.
    const lift = (x, y) => {
      if (!inside(x, y) || at(x, y).t !== L.ground) return;
      const near = DIR_KEYS.map(d => [x + DIRS[d][0], y + DIRS[d][1]]).filter(p => inside(p[0], p[1])).map(p => at(p[0], p[1]).h);
      at(x, y).h = Math.max(at(x, y).h, Math.min(at(x, y).h + 1, Math.min(...near) + 1, Math.max(1, L.peak)));
    };
    // The landmarks that stand on dry ground. (What cannot be walked through goes in only where the sides can still meet.)
    if (feat === 'camp') {
      const cx = Math.min(w - 3, Math.max(2, fx)), cy = Math.min(h - 4, Math.max(3, fy));
      if (!rain) fits(cx, cy, 'fire');
      fits(cx - 1, cy - 1, 'tent'); fits(cx + 1, cy - 1, 'tent');
      fits(cx - 1, cy + 1, 'crate'); fits(cx + 2, cy, 'barrel'); fits(cx - 2, cy, 'crate');
    } else if (feat === 'stones') {
      const cx = Math.min(w - 3, Math.max(2, fx)), cy = Math.min(h - 5, Math.max(4, fy));
      for (const [dx, dy] of [[-2, 0], [2, 0], [-1, -2], [1, -2], [-1, 2], [1, 2]]) fits(cx + dx, cy + dy, 'pillar');
      lift(cx, cy);
    } else if (feat === 'tower') {
      // Walls to the north and the east, a pillar at each corner; open to the south and the west. Its floor is a level up.
      const cx = Math.min(w - 3, Math.max(2, fx)), cy = Math.min(h - 5, Math.max(4, fy));
      for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1]]) fits(cx + dx, cy + dy, 'pillar');
      fits(cx, cy - 1, 'rock'); fits(cx + 1, cy, 'rock');
      lift(cx, cy);
    }
    if (L.groves) {
      // A wood: trees stand in clumps, each new one as likely as not beside one already there.
      const trees = [];
      for (let k = 0, tries = 0, want = grown(L.trees); k < want && tries < want * 10; tries++) {
        let x, y;
        if (trees.length && next(holder) < 0.6) { const from = trees[int(holder, trees.length)]; x = from[0] + int(holder, 3) - 1; y = from[1] + int(holder, 3) - 1; }
        else { x = int(holder, w); y = 2 + int(holder, h - 4); }
        if (fits(x, y, 'tree')) { trees.push([x, y]); k++; }
      }
    } else put('tree', grown(L.trees));
    // Walls: what is left of them, two or three stones in a row.
    for (let k = L.walls || 0; k > 0; k--) {
      const across = next(holder) < 0.5, len = 2 + int(holder, 2), x0 = int(holder, w), y0 = 2 + int(holder, h - 4);
      for (let i = 0; i < len; i++) fits(x0 + (across ? i : 0), y0 + (across ? 0 : i), 'rock');
    }
    put('rock', grown(L.rocks));
    // Brambles, and what was left lying in a ruin.
    put('bramble', grown(L.brambles));
    put('crate', L.crates || 0);
    // Slow ground: the mire of a wet land; after the spring thaw, mud anywhere (meltwater on bare stone).
    put('mire', grown(L.mire));
    if (season === 'spring') put(L.ground === 'stone' ? 'shallows' : 'mire', 2);
    // Autumn: leaves lie on the open ground beside the trees.
    if (season === 'autumn') {
      const beside = [];
      for (let y = 2; y < h - 2; y++) for (let x = 0; x < w; x++) {
        if (at(x, y).t === L.ground && DIR_KEYS.some(d => { const nx = x + DIRS[d][0], ny = y + DIRS[d][1]; return inside(nx, ny) && at(nx, ny).t === 'tree'; })) beside.push([x, y]);
      }
      for (let k = Math.min(6, beside.length); k > 0; k--) { const p = beside.splice(int(holder, beside.length), 1)[0]; at(p[0], p[1]).t = 'leaves'; }
    }
    // Winter: water is ice, the mire is frozen hard, and snow lies in drifts.
    if (season === 'winter') {
      for (const t of tiles) { if (t.t === 'water' || t.t === 'shallows' || t.t === 'rapids') t.t = 'ice'; else if (t.t === 'mire') t.t = L.ground; }
      put('snow', 5);
    }
    // The starting places are open ground.
    const S = starts(w, h);
    for (const [x, y] of S.player.concat(S.enemy)) if (x >= 0 && x < w) at(x, y).t = L.ground;
    // What can be broken has so much holding it together.
    for (const t of tiles) if (BREAKS[t.t]) t.hp = t.t === 'barrel' ? RULES.BARREL_HP : RULES.CRATE_HP;
    const there = feat && (feat === 'bridge' ? planks.length > 0 : feat === 'pond' ? true : tiles.some(t => t.t === 'fire' || t.t === 'tent' || t.t === 'pillar' || t.t === 'crate'));
    return { w, h, land, season, ground: L.ground, tiles, ...(there ? { feature: { key: feat, name: FEATURES[feat].name, says: FEATURES[feat].says } } : {}) };
  }
  // Can a walker with jump 1 get from the party's start to every foe's?
  function connected(map) {
    const S = starts(map.w, map.h), seen = new Set(), key = (x, y) => x + ',' + y;
    const queue = [S.player[0]];
    seen.add(key(S.player[0][0], S.player[0][1]));
    while (queue.length) {
      const [x, y] = queue.shift(), here = tileAt(map, x, y);
      for (const d of DIR_KEYS) {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1], t = tileAt(map, nx, ny);
        if (!passable(t) || seen.has(key(nx, ny)) || Math.abs(t.h - here.h) > 1) continue;
        seen.add(key(nx, ny)); queue.push([nx, ny]);
      }
    }
    return S.player.concat(S.enemy).filter(p => p[0] >= 0 && p[0] < map.w).every(p => seen.has(key(p[0], p[1])));
  }
  // A map for a seed and a land. Tries again (same seed, next numbers) until
  // the two sides can reach each other; failing that, open ground.
  // sky: { weather: clear | rain | fog, time: day | dusk | night } (the header's "Sky"); left out, a clear day.
  const skyOf = sky => ({ weather: sky && WEATHER.includes(sky.weather) ? sky.weather : 'clear', time: sky && TIMES.includes(sky.time) ? sky.time : 'day' });
  function makeMap(seed, land, w, h, season, sky) {
    w = w || 8; h = h || 8;
    const holder = { r: (Number(seed) >>> 0) || 1 }, S = skyOf(sky);
    for (let tries = 0; tries < 30; tries++) {
      const map = buildMap(holder, land, w, h, season, S);
      if (connected(map)) { map.sky = S; return map; }
    }
    const flat = buildMap({ r: 1 }, 'plains', w, h);
    flat.land = land; flat.season = SEASONS.includes(season) ? season : 'summer'; flat.ground = (LANDS[land] || LANDS.plains).ground;
    for (const t of flat.tiles) { t.h = 0; t.t = flat.ground; delete t.hp; }
    delete flat.feature; flat.sky = S;
    return flat;
  }

  // ── Lairs ─────────────────────────────────────────────────────────────────
  // A boss is fought in its lair: a fixed field, drawn here row by row (the
  // foes start at the top, the party at the bottom), turned left to right by
  // the seed. Indoors: no season. Each is built around its boss's trick.
  //   rows  . floor   P pillar   R rock   T root   ~ water   , shallows   m mire
  //   high  the height of each tile, 0 to 4
  const LAIRS = {
    redtooth: { name: 'Redtooth\'s Hall', ground: 'flag', says: 'A robbers\' hall: pillars to shoot from behind, and a dais he fights from.',
      rows: ['.........', '.........', '..P...P..', '.........', '.P..P..P.', '.........', '..P...P..', '.........', '.........'],
      high: ['111111111', '111111111', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000'] },
    greyfeather: { name: 'The Owl\'s Hollow', ground: 'earth', dark: true, says: 'The inside of a great dead tree. It is dark: nobody aims further than three tiles without a lantern beside them. The owl sees well enough.',
      rows: ['.........', '.........', 'T..T.T..T', '.........', '.T.....T.', '...T.T...', 'T.......T', '.........', '.........'],
      high: ['000000000', '000000000', '000000000', '001111100', '011222110', '001111100', '000000000', '000000000', '000000000'] },
    storm_matriarch: { name: 'The Storm Eyrie', ground: 'stone', says: 'A spire of rock open to the sky. She keeps the height: climb to her, or shoot from as high as she stands.',
      rows: ['.........', '.........', '.........', 'R.......R', '.........', '.R.....R.', '....R....', '.........', '.........'],
      high: ['223333322', '122333221', '112222211', '011111110', '001111100', '000000000', '000000000', '000000000', '000000000'] },
    grum: { name: 'Grum\'s Cave', ground: 'stone', says: 'A wide cave with little in it, yet. Every boulder he throws stays where it lands.',
      rows: ['.........', '.........', '...R.....', '.........', '.R.....R.', '.........', '.....R...', '.........', '.........'],
      high: ['111111111', '111111111', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000'] },
    old_snapjaw: { name: 'The Sunken Ford', ground: 'stone', says: 'A flooded cellar of the old bridge. There is room to get round him, if you wade.',
      rows: ['.........', '.........', '~~,...,~~', '.........', '.R..,..R.', '~,.....,~', '.........', '.........', '.........'],
      high: ['000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000'] },
    bog_mother: { name: 'The Sinking Throne', ground: 'mud', says: 'A throne of roots in a ring of mire. Whoever her tongue takes is standing in it.',
      rows: ['.........', '.........', '.mmmmmmm.', 'mm.mmm.mm', '.~.....~.', '..m...m..', '...m.m...', '.........', '.........'],
      high: ['000111000', '000111000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000'] },
    hollow_king: { name: 'The Hollow Crypt', ground: 'flag', says: 'A crypt of pillars and stone coffins. He has been laid to rest here before.',
      rows: ['.........', '.........', '.P.....P.', '...R.R...', '.P.....P.', '...R.R...', '.P.....P.', '.........', '.........'],
      high: ['111111111', '111111111', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000', '000000000'] },
  };
  const LAIR_KIND = { P: 'pillar', R: 'rock', T: 'root', '~': 'water', ',': 'shallows', m: 'mire' };
  function makeLair(seed, key) {
    const L = LAIRS[key];
    if (!L) return null;
    const h = L.rows.length, w = L.rows[0].length, flip = ((Number(seed) >>> 0) || 1) % 2 === 1, tiles = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = flip ? w - 1 - x : x;
      tiles.push({ h: Number(L.high[y][sx]) || 0, t: LAIR_KIND[L.rows[y][sx]] || L.ground });
    }
    return { w, h, land: 'lair', lair: key, name: L.name, season: null, ground: L.ground, dark: L.dark ? RULES.DARK : 0, tiles };
  }

  // ── A battle ──────────────────────────────────────────────────────────────
  // party, enemies: unit definitions (server lib/tactics_setup.js):
  //   { id, name, cls, icon, maxHp, armour, agility, move, jump, abilities: [
  //     { key, name, icon, kind, target, min, max, shape, radius, dmg, block,
  //       heal, fx: { weak, vulnerable, slow, stun, poison, bold, push, step },
  //       cooldown, quick, uses, falloff } ] }
  //   st0: statuses the unit begins the battle with (a dungeon's keepsake or curse: { vulnerable: 2 }).
  function createBattle(opts) {
    const map = opts.map || makeLair(opts.seed, opts.lair) || makeMap(opts.seed, opts.land, opts.w, opts.h, opts.season, opts.sky);
    const S = starts(map.w, map.h);
    const place = (defs, side, spots, face) => defs.map((d, i) => {
      const spot = spots[i % spots.length];
      return {
        ...d, side, x: spot[0], y: spot[1], face,
        // Carried in from an earlier fight already down: they lie at their place until healed.
        hp: d.down ? 0 : (d.hp != null ? d.hp : d.maxHp), block: 0, st: d.down ? {} : { ...(d.st0 || {}) }, cd: {}, used: {}, down: !!d.down, fell: !!d.down,
        abilities: (d.abilities || []).map(a => ({ ...a, fx: { ...(a.fx || {}) } })),
      };
    });
    const state = {
      seed: (Number(opts.seed) >>> 0) || 1, r: ((Number(opts.seed) >>> 0) || 1) ^ 0x9e3779b9, map,
      units: place(opts.party || [], 'player', S.player, 'n').concat(place(opts.enemies || [], 'enemy', S.enemy, 's')),
      order: [], index: 0, round: 1, status: 'active', pool: { ...(opts.pool || {}) },
      // How far anyone sees to aim: a dark lair, or a night out of doors (a light mends both); fog (nothing mends it).
      dark: map.dark || (map.sky && map.sky.time === 'night' ? RULES.NIGHT : 0), fog: map.sky && map.sky.weather === 'fog' ? RULES.FOG : 0, rain: !!(map.sky && map.sky.weather === 'rain'),
      turn: { moved: false, acted: false, from: null },
      stats: { turns: 0, enemyTurns: 0 },
    };
    // A battle that begins with the party being placed waits for that (place, below) before anyone takes a turn.
    if (opts.place && state.units.some(u => u.side === 'player')) { state.status = 'placing'; return state; }
    state.order = computeOrder(state);
    state.index = -1;
    advance(state, []);
    return state;
  }
  // Where the party may be placed: the open tiles of its own rows.
  function zone(state) {
    const out = [], m = state.map;
    for (let y = m.h - RULES.ZONE; y < m.h; y++) for (let x = 0; x < m.w; x++) if (passable(tileAt(m, x, y))) out.push({ x, y });
    return out;
  }
  // Place the party and begin. `at`: { unit id: [x, y] } for those being moved; the rest stay where they are.
  // → the events, or null if a place is outside the party's rows, not open ground, or taken twice.
  function place(state, at) {
    if (state.status !== 'placing') return null;
    const mine = state.units.filter(u => u.side === 'player'), spots = new Map(), want = (at && typeof at === 'object') ? at : {};
    for (const id of Object.keys(want)) if (!mine.some(u => u.id === id)) return null;
    for (const u of mine) {
      const p = want[u.id], x = p ? Number(p[0]) : u.x, y = p ? Number(p[1]) : u.y;
      if (!Number.isInteger(x) || !Number.isInteger(y) || y < state.map.h - RULES.ZONE || !passable(tileAt(state.map, x, y)) || spots.has(x + ',' + y)) return null;
      spots.set(x + ',' + y, u);
    }
    for (const [k, u] of spots) { const [x, y] = k.split(',').map(Number); u.x = x; u.y = y; }
    state.status = 'active';
    state.order = computeOrder(state);
    state.index = -1;
    const ev = [{ type: 'place', at: Object.fromEntries(mine.map(u => [u.id, [u.x, u.y]])) }];
    advance(state, ev);
    return ev;
  }

  const unit = (state, id) => state.units.find(u => u.id === id) || null;
  const living = (state, side) => state.units.filter(u => !u.down && (!side || u.side === side));
  const current = state => (state.status === 'active' ? unit(state, state.order[state.index]) : null);
  const unitAt = (state, x, y) => state.units.find(u => !u.down && u.x === x && u.y === y) || null;
  // A fallen citizen lying on a tile (a creature that goes down leaves nothing).
  const canRise = u => !!u.down && u.side === 'player';
  const bodyAt = (state, x, y) => state.units.find(u => canRise(u) && u.x === x && u.y === y) || null;
  const heightOf = (state, x, y) => { const t = tileAt(state.map, x, y); return t ? t.h : 0; };
  const moveOf = u => Math.max(1, (u.move || 3) - ((u.st.slow || 0) > 0 ? 1 : 0));
  // The steps the unit whose turn it is has walked, and has left.
  const spentOf = state => (state.turn && state.turn.spent) || 0;
  const movesLeft = state => { const u = current(state); return u ? Math.max(0, moveOf(u) - spentOf(state)) : 0; };
  const canUndo = state => !!(current(state) && state.turn.trail && state.turn.trail.length);

  // The round's order: quickest first (slow counts against), the party first on a tie.
  function computeOrder(state) {
    return living(state).slice().sort((a, b) => ((b.agility || 0) - (b.st.slow || 0)) - ((a.agility || 0) - (a.st.slow || 0))
      || (a.side === b.side ? 0 : a.side === 'player' ? -1 : 1) || state.units.indexOf(a) - state.units.indexOf(b)).map(u => u.id);
  }

  // ── Moving ────────────────────────────────────────────────────────────────
  // Every tile the unit could walk to now: Map "x,y" → { x, y, cost, prev }.
  // A unit may pass a friend but not stop there; the same for a fallen citizen, whoever is passing.
  function reach(state, u, pointsOverride) {
    // The unit whose turn it is has what is left of its steps; anyone else is measured at their full walk.
    const spent = pointsOverride == null && state.status === 'active' && current(state) === u ? spentOf(state) : 0, fresh = spent === 0;
    const points = pointsOverride != null ? pointsOverride : Math.max(0, moveOf(u) - spent), jump = u.jump || 1;
    const key = (x, y) => x + ',' + y, out = new Map();
    out.set(key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null });
    const queue = [out.get(key(u.x, u.y))];
    while (queue.length) {
      // The nearest tile not yet walked on from (slow ground makes steps unequal).
      let bi = 0;
      for (let i = 1; i < queue.length; i++) if (queue[i].cost < queue[bi].cost) bi = i;
      const here = queue.splice(bi, 1)[0];
      if (here.cost >= points || out.get(key(here.x, here.y)) !== here) continue;
      const h0 = heightOf(state, here.x, here.y);
      for (const d of DIR_KEYS) {
        const nx = here.x + DIRS[d][0], ny = here.y + DIRS[d][1], t = tileAt(state.map, nx, ny);
        if (!passable(t)) continue;
        // Slow ground takes two steps; a unit can always take one step in its turn, whatever it is into.
        let cost = here.cost + stepCost(t);
        if (cost > points) { if (here.cost > 0 || !fresh) continue; cost = points; }
        const old = out.get(key(nx, ny));
        if (old && old.cost <= cost) continue;
        const dh = t.h - h0;
        if (dh > jump || -dh > jump + 1) continue;
        const there = unitAt(state, nx, ny);
        if (there && there.side !== u.side) continue;
        const node = { x: nx, y: ny, cost, prev: key(here.x, here.y), through: !!there || !!bodyAt(state, nx, ny) };
        out.set(key(nx, ny), node); queue.push(node);
      }
    }
    for (const [k, n] of out) if (n.through) n.stop = false; else n.stop = true;
    return out;
  }
  // The steps from where the unit stands to a tile it can reach: [{ x, y }, …].
  function pathTo(reachMap, x, y) {
    const path = [];
    let node = reachMap.get(x + ',' + y);
    while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev ? reachMap.get(node.prev) : null; }
    return path;
  }
  const dirOf = (fx, fy, tx, ty, fallback) => {
    const dx = tx - fx, dy = ty - fy;
    if (!dx && !dy) return fallback || 's';
    return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
  };

  function move(state, x, y) {
    const u = current(state);
    if (!u) return null;
    const R = reach(state, u), node = R.get(x + ',' + y);
    if (!node || !node.stop || !node.cost) return null;
    const path = pathTo(R, x, y), last = path[path.length - 2];
    // Each walk is remembered until the unit does something else, so it can be taken back.
    (state.turn.trail = state.turn.trail || []).push({ x: u.x, y: u.y, face: u.face, hidden: !!u.hidden, spent: spentOf(state) });
    state.turn.from = state.turn.trail[state.turn.trail.length - 1];
    u.x = x; u.y = y; u.face = dirOf(last.x, last.y, x, y, u.face);
    u.hidden = false;
    state.turn.spent = spentOf(state) + node.cost;
    state.turn.moved = true;
    return [{ type: 'move', id: u.id, path, face: u.face }];
  }
  // Take the last walk back, until the unit has done anything else since it.
  function undoMove(state) {
    const u = current(state), trail = (state.turn && state.turn.trail) || [];
    if (!u || !trail.length) return false;
    const f = trail.pop();
    u.x = f.x; u.y = f.y; u.face = f.face; u.hidden = !!f.hidden && !state.turn.struck;
    state.turn.spent = f.spent; state.turn.moved = f.spent > 0;
    state.turn.from = trail.length ? trail[trail.length - 1] : null;
    return true;
  }

  // ── Abilities ─────────────────────────────────────────────────────────────
  const ability = (u, key) => (u.abilities || []).find(a => a.key === key) || null;
  function canUse(state, u, a) {
    if (!a) return { ok: false, why: 'unknown' };
    if (a.form && !u.formed) return { ok: false, why: 'form' };      // kept back for its second form
    if ((u.cd[a.key] || 0) > 0) return { ok: false, why: 'cooldown', turns: u.cd[a.key] };
    if (a.uses != null && (u.used[a.key] || 0) >= a.uses) return { ok: false, why: 'spent' };
    if (a.pool && !(((state.pool || {})[a.pool] || 0) > 0)) return { ok: false, why: 'spent' };      // the party has none left
    if (current(state) === u) {
      if (a.quick ? (state.turn.quickUsed || []).includes(a.key) : state.turn.acted) return { ok: false, why: 'acted' };
    }
    return { ok: true };
  }
  const isRanged = a => (a.max || 0) > 1;
  // Healing: a flat amount, a share of the target's own health, or both. Some healing does not stand the fallen up.
  const heals = a => !!(a && (a.heal || a.healPct));
  const healOf = (a, t) => (a.heal || 0) + (a.healPct ? Math.max(1, Math.round((t.maxHp || 1) * a.healPct)) : 0);
  const raises = a => heals(a) && !a.noRaise;
  // A blow in melee: an ability that reaches one tile and no further (a sweep of those beside the unit counts), and is
  // not a spell (Wild or Hearth magic). What Counter and Riposte answer.
  const isBlow = a => !!a && !isRanged(a) && a.shape !== 'burst' && !(a.shape === 'around' && (a.radius || 1) > 1) && a.school !== 'wild' && a.school !== 'hearth';
  // Can this unit see to aim, standing there in the dark? It sees in the dark, carries a light, or stands beside a friend who does.
  // (Out of doors at night a fire is a light too, for whoever stands within two tiles of it.)
  const byFire = (state, from) => { const m = state.map; for (let y = Math.max(0, from.y - RULES.FIRELIGHT); y <= Math.min(m.h - 1, from.y + RULES.FIRELIGHT); y++) for (let x = Math.max(0, from.x - RULES.FIRELIGHT); x <= Math.min(m.w - 1, from.x + RULES.FIRELIGHT); x++) if (dist(x, y, from.x, from.y) <= RULES.FIRELIGHT && m.tiles[y * m.w + x].t === 'fire') return true; return false; };
  const lit = (state, u, from) => !!(u.sees || u.light || state.units.some(o => o !== u && !o.down && o.side === u.side && o.light && dist(o.x, o.y, from.x, from.y) <= 1) || byFire(state, from));
  const foeOf = (u, o) => o.side !== u.side;
  // How far this ability reaches at a target tile, from where the unit stands.
  function reachOf(state, u, a, from, tx, ty) {
    if (!isRanged(a)) return a.max || 0;
    const up = heightOf(state, from.x, from.y) - heightOf(state, tx, ty);
    const far = (a.max || 0) + Math.max(0, Math.min(RULES.RANGE_UP, up));
    // In a dark lair nobody aims far without a light to aim by.
    const seen = state.dark && !lit(state, u, from) ? Math.min(far, state.dark) : far;
    return state.fog ? Math.min(seen, state.fog) : seen;
  }
  function inBand(state, u, a, from, tx, ty) {
    const d = dist(from.x, from.y, tx, ty);
    if (d < (a.min || 0) || d > reachOf(state, u, a, from, tx, ty)) return false;
    if (a.shape === 'line' && from.x !== tx && from.y !== ty) return false;
    if (!isRanged(a) && d > 0 && Math.abs(heightOf(state, from.x, from.y) - heightOf(state, tx, ty)) > 1) return false;
    return true;
  }
  // Who an ability would touch if aimed at a tile: [{ u, mult }].
  function touched(state, u, a, tx, ty, from) {
    from = from || u;
    const wants = o => (a.target === 'enemy' ? foeOf(u, o) : a.target === 'ally' ? (!foeOf(u, o) && o !== u) : !foeOf(u, o));
    const shape = a.shape || 'single';
    // Healing reaches the fallen too.
    const all = raises(a) ? state.units.filter(o => !o.down || canRise(o)) : living(state);
    if (shape === 'around') {
      return all.filter(o => wants(o) && dist(from.x, from.y, o === u ? from.x : o.x, o === u ? from.y : o.y) <= (a.radius || 1)).map(o => ({ u: o, mult: 1 }));
    }
    if (!inBand(state, u, a, from, tx, ty)) return [];
    if (shape === 'burst') {
      return all.filter(o => wants(o) && dist(tx, ty, o === u ? from.x : o.x, o === u ? from.y : o.y) <= (a.radius || 1)).map(o => ({ u: o, mult: 1 }));
    }
    if (shape === 'line') {
      const d = dirOf(from.x, from.y, tx, ty), out = [];
      // Down the line from the unit: the first few it meets, each hit weaker.
      for (let k = 1; out.length < RULES.LINE_HITS; k++) {
        const x = from.x + DIRS[d][0] * k, y = from.y + DIRS[d][1] * k;
        if (!tileAt(state.map, x, y) || k > reachOf(state, u, a, from, x, y)) break;
        if (k < (a.min || 0)) continue;
        const o = unitAt(state, x, y);
        if (o && o !== u && wants(o)) out.push({ u: o, mult: Math.pow(a.falloff != null ? a.falloff : RULES.LINE_FALLOFF, out.length) });
      }
      return out;
    }
    // (Weighing a tile it has not walked to yet, the unit counts as standing there.)
    const here = tx === from.x && ty === from.y;
    const o = here ? u : (unitAt(state, tx, ty) || (raises(a) ? bodyAt(state, tx, ty) : null));
    if (!o || (o === u && !here) || !wants(o)) return [];
    if (o.hidden && foeOf(u, o) && dist(from.x, from.y, o.x, o.y) > RULES.HIDE) return [];      // hidden in the leaves
    return [{ u: o, mult: 1 }];
  }
  // The tiles worth tapping for this ability: those where it would touch someone.
  function targetTiles(state, u, a, from) {
    from = from || u;
    const out = [];
    if (a.shape === 'around' || a.target === 'self') {
      if (touched(state, u, a, from.x, from.y, from).length || a.target === 'self') out.push({ x: from.x, y: from.y });
      return out;
    }
    for (let y = 0; y < state.map.h; y++) for (let x = 0; x < state.map.w; x++) {
      if (touched(state, u, a, x, y, from).length) out.push({ x, y });
      // A crate or a barrel can be aimed at (from where the unit stands now).
      else if (from === u && a.dmg && (a.shape || 'single') === 'single' && propsAt(state, u, a, x, y).length) out.push({ x, y, prop: true });
    }
    return out;
  }
  // Every tile inside the ability's reach (for the highlight), touched or not.
  function rangeTiles(state, u, a, from) {
    from = from || u;
    const out = [];
    if (a.shape === 'around') {
      for (let y = 0; y < state.map.h; y++) for (let x = 0; x < state.map.w; x++) if (dist(from.x, from.y, x, y) <= (a.radius || 1)) out.push({ x, y });
      return out;
    }
    if (a.target === 'self') return [{ x: from.x, y: from.y }];
    for (let y = 0; y < state.map.h; y++) for (let x = 0; x < state.map.w; x++) if (inBand(state, u, a, from, x, y)) out.push({ x, y });
    return out;
  }

  // From which side a hit lands: 'front', 'side' or 'back'.
  function sideOfHit(ax, ay, t) {
    const vx = ax - t.x, vy = ay - t.y;
    if (!vx && !vy) return 'front';
    const f = DIRS[t.face] || DIRS.s, dot = vx * f[0] + vy * f[1], cross = Math.abs(vx * f[1] - vy * f[0]);
    if (dot >= cross) return 'front';
    if (-dot > cross) return 'back';
    return 'side';
  }
  // Is there something to stand behind beside this unit, on the side the shot comes from?
  function coverFrom(state, fx, fy, t) {
    for (const d of DIR_KEYS) {
      const tile = tileAt(state.map, t.x + DIRS[d][0], t.y + DIRS[d][1]);
      if (tile && COVER[tile.t] && (fx - t.x) * DIRS[d][0] + (fy - t.y) * DIRS[d][1] > 0) return true;
    }
    return false;
  }
  // Who of a unit's bonds stands beside it, on their feet (the first found), or null.
  function besideBond(state, t) {
    if (!t.bonds || !t.bonds.length) return null;
    return state.units.find(o => o !== t && !o.down && o.side === t.side && t.bonds.includes(o.id) && dist(o.x, o.y, t.x, t.y) === 1) || null;
  }
  // What one hit would do, without doing it.
  // `at`: where the hit lands, when that is not where `t` stands: a friend `t` is covering (Cover). The blow is to
  // t's front then, and height and cover are counted from where the friend stands.
  function hitOf(state, u, a, t, mult, from, boldLeft, at) {
    from = from || u;
    const where = at || t;
    let d = (a.dmg || 0) * (mult || 1) * (u.edge || 1);      // u.edge: a tonic taken (before the battle, or in it)
    d = Math.max(1, d + (boldLeft || 0) - (u.st.weak || 0)) + (t.st.vulnerable || 0);
    const side = at ? 'front' : sideOfHit(from.x, from.y, t), up = heightOf(state, from.x, from.y) - heightOf(state, where.x, where.y), high = up > 0;
    d *= side === 'back' ? (a.back || RULES.BACK) : side === 'side' ? RULES.FLANK : 1;      // a.back: a dagger's blow from behind is worth more
    // From above: a blow does 15% more; a shot 15% more for each level, three at most.
    const above = !high ? 0 : isRanged(a) ? RULES.SHOT_UP * Math.min(RULES.SHOT_UP_MAX, up) : RULES.HIGH - 1;
    if (high) d *= 1 + above;
    // A boss's trick. Aloft: a shot from below it does that much (half). Shell: a blow to its front does that much.
    // (In its second form a shell may cover its sides too: shellSide.)
    const aloft = !!t.aloft && isRanged(a) && up < 0, shell = (!!t.shell && side === 'front') || (!!t.shellSide && side === 'side');
    if (aloft) d *= t.aloft;
    if (shell) d *= side === 'front' ? t.shell : t.shellSide;
    // Cover: a shot from more than a tile away, at someone with a tree or a rock on that side of them.
    const cover = isRanged(a) && dist(from.x, from.y, where.x, where.y) > 1 && coverFrom(state, from.x, from.y, where);
    if (cover) d *= RULES.COVER;
    // Rain: a shot loosed from more than three tiles away does less.
    const rained = !!state.rain && isRanged(a) && dist(from.x, from.y, where.x, where.y) > RULES.RAIN_FROM;
    if (rained) d *= RULES.RAIN;
    // A ward: a share less from every hit, while it lasts.
    const warded = (t.st.ward || 0) > 0 ? Math.max(0, Math.min(0.9, t.wardPct || 0)) : 0;
    if (warded) d *= 1 - warded;
    // Side by side with someone they are bound to: a tenth less.
    const beside = !!besideBond(state, t);
    if (beside) d *= RULES.BESIDE;
    // Brace (a passive): the first hit a unit takes each round does a third less.
    const braced = t.passive === 'brace' && !t.braced;
    if (braced) d *= RULES.BRACE;
    // A dodge: the next blow or shot misses (dodgePct 1), or does that much less.
    const dodge = (t.st.dodge || 0) > 0 ? Math.max(0, Math.min(1, t.dodgePct != null ? t.dodgePct : 1)) : 0;
    if (dodge >= 1) return { dmg: 0, blocked: 0, armoured: 0, side, high, above: Math.round(above * 100), cover, beside, braced: false, aloft, shell, rises: false, kill: false, dodged: 1, ...(warded ? { warded: Math.round(warded * 100) } : {}) };
    if (dodge) d *= 1 - dodge;
    d = Math.max(1, Math.round(d));
    const armoured = Math.min(Math.floor((t.armour || 0) / 2), d - 1);
    d -= armoured;
    const blocked = Math.min(t.block || 0, d);
    // A share (Guard's Oath): part of what gets through is taken by the one who swore it, never their last health.
    const sharer = sharerOf(state, t), shared = sharer ? Math.max(0, Math.min(Math.floor((d - blocked) * (t.sharePct || 0.5)), sharer.hp - 1 + (sharer.block || 0))) : 0;
    const fells = d - blocked - shared >= t.hp, rises = fells && !!t.rises && !t.risen;      // rises: it would fall, and stand again
    return { dmg: d - blocked - shared, blocked, armoured, side, high, above: Math.round(above * 100), cover, beside, braced, aloft, shell, rises, kill: fells && !rises,
      ...(warded ? { warded: Math.round(warded * 100) } : {}), ...(dodge ? { dodged: dodge } : {}), ...(shared ? { shared, sharer: sharer.id } : {}), ...(rained ? { rained: true } : {}) };
  }
  // Who covers a unit (Cover): the friend who stepped in front of them, if still on their feet, not stunned, and within reach.
  function covererOf(state, t) {
    const g = t.coverBy ? unit(state, t.coverBy) : null;
    return g && g !== t && !g.down && g.hp > 0 && g.side === t.side && !((g.st.stun || 0) > 0) && dist(g.x, g.y, t.x, t.y) <= RULES.COVER_REACH ? g : null;
  }
  // Who shares a unit's hurt (Guard's Oath), while it lasts and they are on their feet.
  function sharerOf(state, t) {
    const g = (t.st.share || 0) > 0 && t.shareBy ? unit(state, t.shareBy) : null;
    return g && g !== t && !g.down && g.hp > 1 && g.side === t.side ? g : null;
  }
  // What using the ability on a tile would do: one line per unit touched.
  function forecast(state, u, a, tx, ty, from) {
    from = from || u;
    return touched(state, u, a, tx, ty, from).map((h, i) => {
      const line = { id: h.u.id, name: h.u.name, fx: {} };
      if (a.dmg) {
        // Covered: the hit lands on the one who stepped in front, and the numbers are theirs.
        const g = foeOf(u, h.u) ? covererOf(state, h.u) : null;
        Object.assign(line, hitOf(state, u, a, g || h.u, h.mult, from, i === 0 ? (u.st.bold || 0) : 0, g ? h.u : null));
        if (g) line.coverer = { id: g.id, name: g.name };
      }
      if (a.block) line.block = a.block;
      for (const k of GUARDS) if (a.fx && a.fx[k]) line.fx[k] = a.fx[k];
      if (a.fx && a.fx.ward) line.wardPct = Math.round((a.wardPct || 0) * 100);
      if (a.fx && a.fx.dodge) line.dodgePct = Math.round((a.dodgePct != null ? a.dodgePct : 1) * 100);
      if (a.fx && a.fx.share) line.sharePct = Math.round((a.sharePct || 0.5) * 100);
      if (heals(a)) line.heal = Math.min(healOf(a, h.u), h.u.maxHp - h.u.hp);
      if (raises(a) && h.u.down) line.raise = true;
      if (a.fx && a.fx.edge) line.fx.edge = a.fx.edge;
      if (a.fx && a.fx.light) line.fx.light = a.fx.light;
      for (const k of STATUSES) if (a.fx && a.fx[k]) line.fx[k] = a.fx[k];
      if (a.fx && a.fx.push) line.fx.push = a.fx.push;
      if (a.fx && a.fx.pull) line.fx.pull = a.fx.pull;
      // Hard to hold: what of this it would shrug off.
      if (foeOf(u, h.u)) {
        const holds = [].concat(a.fx && a.fx.stun && !canStun(h.u) ? ['stun'] : [], a.fx && (a.fx.push || a.fx.pull) && !canShove(h.u) ? ['push'] : []);
        if (holds.length) line.holds = holds;
      }
      return line;
    });
  }

  const addStatus = (t, k, n) => { t.st[k] = Math.min(RULES.STATUS_CAP, (t.st[k] || 0) + n); };
  // The defences that are not block, as an ability's fx names them (the header's "Defences").
  const GUARDS = ['ward', 'dodge', 'cover', 'share', 'regen', 'cleanse'];
  // Give one of them to a friend (or oneself). → the events.
  function guardWith(state, u, a, t, ev) {
    const fx = a.fx || {};
    if (fx.ward) {
      const pct = Math.max(0, Math.min(0.9, a.wardPct || 0));
      t.st.ward = Math.max(t.st.ward || 0, fx.ward); t.wardPct = Math.max((t.st.ward || 0) > 0 ? (t.wardPct || 0) : 0, pct);
      if (a.wardChill) t.wardChill = Math.max(t.wardChill || 0, a.wardChill);
      ev.push({ type: 'guard', id: t.id, by: u.id, what: 'ward', turns: t.st.ward, pct: Math.round(t.wardPct * 100) });
    }
    if (fx.dodge) {
      t.st.dodge = RULES.DODGE_TURNS; t.dodgePct = a.dodgePct != null ? a.dodgePct : 1;
      ev.push({ type: 'guard', id: t.id, by: u.id, what: 'dodge', pct: Math.round(t.dodgePct * 100) });
    }
    if (fx.cover && t !== u) {
      t.coverBy = u.id;
      ev.push({ type: 'guard', id: t.id, by: u.id, what: 'cover' });
    }
    if (fx.share && t !== u) {
      t.st.share = Math.max(t.st.share || 0, fx.share); t.shareBy = u.id; t.sharePct = a.sharePct || 0.5;
      ev.push({ type: 'guard', id: t.id, by: u.id, what: 'share', turns: t.st.share, pct: Math.round(t.sharePct * 100) });
    }
    if (fx.regen) {
      t.st.regen = RULES.REGEN_TURNS; t.regen = Math.max(1, fx.regen);
      ev.push({ type: 'guard', id: t.id, by: u.id, what: 'regen', turns: t.st.regen, amount: t.regen });
    }
    if (fx.cleanse) {
      const gone = ['weak', 'vulnerable', 'slow', 'poison'].filter(k => (t.st[k] || 0) > 0);
      for (const k of gone) t.st[k] = 0;
      ev.push({ type: 'guard', id: t.id, by: u.id, what: 'cleanse', gone });
    }
  }
  // Hard to hold (`steady`: a boss). Stunned, it cannot be stunned again until it has begun that many turns of its own,
  // nor while it is still stunned; shoved or dragged, it cannot be moved again for as long.
  const firmOf = (t, k) => (t.firm && t.firm[k]) || 0;
  const canStun = t => !t.steady || (!((t.st.stun || 0) > 0) && !firmOf(t, 'stun'));
  const canShove = t => !t.steady || !firmOf(t, 'push');
  const held = (t, k) => { if (t.steady) t.firm = { ...(t.firm || {}), [k]: t.steady }; };
  // The second form: the first time its health stands at half or less (or, for the one that rises, as it rises), a boss
  // shakes off what ails it, its trick sharpens and the abilities it kept back are its to use. Once.
  function reform(state, t, ev) {
    const f = t.form;
    if (!f || t.formed || t.down || t.hp <= 0) return false;
    if (f.on === 'rise' ? !t.risen : t.hp > t.maxHp * (f.at || RULES.FORM)) return false;
    t.formed = true;
    t.st = (t.st.bold || 0) > 0 ? { bold: t.st.bold } : {};
    Object.assign(t, f.set || {});
    for (const k of Object.keys(f.patch || {})) { const a = (t.abilities || []).find(x => x.key === k); if (a) Object.assign(a, f.patch[k]); }
    if (f.dark != null && state.dark) state.dark = Math.min(state.dark, f.dark);
    ev.push({ type: 'form', id: t.id, name: f.name, icon: f.icon, says: f.says, ...(f.dark != null && state.dark ? { dark: state.dark } : {}) });
    return true;
  }
  // One tile straight away from a point, if the mover can stand there.
  function shoveTo(state, mover, awayX, awayY) {
    const d = dirOf(awayX, awayY, mover.x, mover.y, null);
    if (!d || (awayX === mover.x && awayY === mover.y)) return null;
    const nx = mover.x + DIRS[d][0], ny = mover.y + DIRS[d][1], t = tileAt(state.map, nx, ny);
    // (A fire cannot be walked into, but a unit can be shoved into it.)
    if (!(passable(t) || (t && t.t === 'fire')) || unitAt(state, nx, ny) || bodyAt(state, nx, ny) || t.h - heightOf(state, mover.x, mover.y) > 1) return null;
    return { x: nx, y: ny };
  }
  // Hazard ground (the header's "Hazards"): what the tile a unit stands on does to it. when: 'shoved' into it, at the
  // 'end' of its turn there, or at the 'start' of one. → did it fall?
  function hazard(state, u, when, ev) {
    const t = tileAt(state.map, u.x, u.y);
    if (!t || u.down) return false;
    const share = t.t === 'fire' && (when === 'shoved' || when === 'start') ? RULES.FIRE : t.t === 'bramble' && (when === 'end' || when === 'shoved') ? RULES.BRAMBLE : 0;
    if (!share) return false;
    const n = Math.min(u.hp, Math.max(2, Math.round((u.maxHp || 1) * share)));
    u.hp -= n;
    ev.push({ type: 'hazard', id: u.id, kind: t.t, amount: n, hp: u.hp });
    if (u.hp <= 0) return fall(u, ev, state);
    reform(state, u, ev);
    return false;
  }
  // A breakable struck (a crate, a barrel): it loses that much; broken, a crate opens the way, and a barrel bursts on
  // everyone within one tile of it, friend and foe (block soaks it), and leaves a fire where it stood (none in rain).
  // Another barrel caught in the burst goes too.
  function strikeProp(state, x, y, dmg, ev) {
    const t = tileAt(state.map, x, y);
    if (!t || !BREAKS[t.t]) return;
    t.hp = Math.max(0, (t.hp != null ? t.hp : 1) - Math.max(1, Math.round(dmg)));
    ev.push({ type: 'prop', x, y, kind: t.t, hp: t.hp });
    if (t.hp > 0) return;
    const was = t.t;
    delete t.hp;
    t.t = was === 'barrel' && !state.rain ? 'fire' : state.map.ground;
    ev.push({ type: 'broke', x, y, kind: was, now: t.t });
    if (was !== 'barrel') return;
    for (const o of state.units.slice()) {
      if (o.down || dist(o.x, o.y, x, y) > 1) continue;
      const n = Math.max(2, Math.round((o.maxHp || 1) * RULES.BARREL)), soaked = Math.min(o.block || 0, n);
      o.block = Math.max(0, (o.block || 0) - soaked); o.hp = Math.max(0, o.hp - (n - soaked));
      ev.push({ type: 'hit', id: o.id, dmg: n - soaked, blocked: soaked, armoured: 0, side: 'front', high: false, hp: o.hp, burst: true });
      if (o.hp <= 0) fall(o, ev, state); else reform(state, o, ev);
    }
    for (const d of DIR_KEYS) strikeProp(state, x + DIRS[d][0], y + DIRS[d][1], RULES.BARREL_HP, ev);
  }
  // The breakables an ability aimed at a tile would strike: the tile itself for a single blow or shot, every one in a
  // burst, every one near for a sweep. Only what does damage breaks things.
  function propsAt(state, u, a, tx, ty) {
    if (!a.dmg || a.target !== 'enemy') return [];
    const out = [], m = state.map, shape = a.shape || 'single';
    const is = (x, y) => { const t = tileAt(m, x, y); return !!t && !!BREAKS[t.t]; };
    if (shape === 'around') { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (is(x, y) && dist(x, y, u.x, u.y) <= (a.radius || 1)) out.push({ x, y }); return out; }
    if (!inBand(state, u, a, u, tx, ty)) return out;
    if (shape === 'burst') { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (is(x, y) && dist(x, y, tx, ty) <= (a.radius || 1)) out.push({ x, y }); return out; }
    if (shape === 'single' && is(tx, ty)) out.push({ x: tx, y: ty });
    return out;
  }

  // A unit at no health: it is down, unless it is one that rises the first time (a boss's trick). → is it down?
  function fall(t, ev, state) {
    if (t.rises && !t.risen) {
      t.risen = true; t.hp = Math.max(1, Math.round(t.maxHp * t.rises)); t.st = {}; t.block = 0;
      ev.push({ type: 'rise', id: t.id, hp: t.hp });
      if (state) reform(state, t, ev);
      return false;
    }
    t.down = true; t.fell = true; t.hidden = false;
    ev.push({ type: 'down', id: t.id });
    return true;
  }
  // Where a thrown boulder comes to rest: the tile it was thrown at if nobody is there, else an open tile beside it.
  // Never where it would cut anyone off from the rest.
  function rubbleSpot(state, tx, ty) {
    if ((state.rubble || 0) >= RULES.RUBBLE) return null;
    const m = state.map, spots = [[tx, ty]].concat(DIR_KEYS.map(d => [tx + DIRS[d][0], ty + DIRS[d][1]]));
    for (const [x, y] of spots) {
      const t = tileAt(m, x, y);
      if (!t || BLOCKED[t.t] || SLOW[t.t] || state.units.some(o => o.x === x && o.y === y && (!o.down || canRise(o)))) continue;
      const was = t.t;
      t.t = 'rock';
      // Everyone standing can still walk to everyone else (who stands where aside).
      const alive = living(state), field = alive.length ? distField(state, [alive[0]], 1) : null;
      if (!field || alive.every(o => isFinite(field(o.x, o.y)))) { t.t = was; return { x, y }; }
      t.t = was;
    }
    return null;
  }

  function use(state, key, tx, ty) {
    const u = current(state);
    if (!u) return null;
    const a = ability(u, key);
    if (!canUse(state, u, a).ok) return null;
    if (a.shape === 'around' || a.target === 'self') { tx = u.x; ty = u.y; }
    const hits = touched(state, u, a, tx, ty, u), props = propsAt(state, u, a, tx, ty);
    if (!hits.length && !props.length && a.target !== 'self') return null;
    const ev = [{ type: 'use', id: u.id, key: a.key, name: a.name, icon: a.icon, kind: a.kind, x: tx, y: ty }];
    if (tx !== u.x || ty !== u.y) { u.face = dirOf(u.x, u.y, tx, ty, u.face); ev.push({ type: 'face', id: u.id, face: u.face }); }
    let bold = a.dmg ? (u.st.bold || 0) : 0;
    if (a.dmg && bold) u.st.bold = 0;
    if (a.dmg) { state.turn.struck = true; if (u.hidden) { u.hidden = false; ev.push({ type: 'show', id: u.id }); } }
    const list = hits.length ? hits : props.length ? [] : [{ u, mult: 1 }];
    for (const h of list) {
      const t = h.u;
      if (t.down) {
        // Healing stands a fallen citizen back up, with what was healed; what ailed them is gone.
        if (!(raises(a) && canRise(t) && !foeOf(u, t))) continue;
        t.down = false; t.block = 0; t.st = {};
        ev.push({ type: 'raise', id: t.id, by: u.id });
      }
      if (a.dmg) {
        // Cover: the friend who stepped in front takes the hit, as a blow to their front. What it carries besides
        // damage (a status, a shove) still reaches the one it was aimed at.
        const g = foeOf(u, t) ? covererOf(state, t) : null, v = g || t;
        const r = hitOf(state, u, a, v, h.mult, u, bold, g ? t : null);
        bold = 0;
        if (g) ev.push({ type: 'cover', id: g.id, for: t.id });
        if (r.dodged >= 1) {
          // A dodge: it misses, and nothing it carries sticks.
          v.st.dodge = 0;
          ev.push({ type: 'dodge', id: v.id, by: u.id });
          if (!g) continue;
        } else {
          if (r.dodged) v.st.dodge = 0;
          v.block = Math.max(0, (v.block || 0) - r.blocked);
          v.hp = Math.max(0, v.hp - r.dmg);
          if (r.braced) v.braced = true;
          ev.push({ type: 'hit', id: v.id, by: u.id, dmg: r.dmg, blocked: r.blocked, armoured: r.armoured, side: r.side, high: r.high, hp: v.hp, ...(r.above ? { above: r.above } : {}), ...(r.cover ? { cover: true } : {}), ...(r.beside ? { beside: true } : {}), ...(r.braced ? { braced: true } : {}), ...(r.aloft ? { aloft: true } : {}), ...(r.shell ? { shell: true } : {}),
            ...(r.warded ? { warded: r.warded } : {}), ...(r.dodged ? { dodged: r.dodged } : {}), ...(g ? { covered: t.id } : {}), ...(r.shared ? { shared: r.shared } : {}) });
          // A share: the one who swore it takes their part (their block first), never their last health.
          if (r.shared) {
            const sh = unit(state, r.sharer), soaked = Math.min(sh.block || 0, r.shared);
            sh.block = Math.max(0, (sh.block || 0) - soaked); sh.hp = Math.max(1, sh.hp - (r.shared - soaked));
            ev.push({ type: 'share', id: sh.id, for: v.id, dmg: r.shared - soaked, blocked: soaked, hp: sh.hp });
          }
          // An ice ward: whoever strikes it in melee is slowed.
          if (v.wardChill && (v.st.ward || 0) > 0 && isBlow(a) && foeOf(u, v) && !u.down) { addStatus(u, 'slow', v.wardChill); ev.push({ type: 'status', id: u.id, name: 'slow', amount: v.wardChill, now: u.st.slow }); }
          if (v.hp <= 0 && fall(v, ev, state)) { if (!g) continue; }
          else {
            reform(state, v, ev);
            // Counter (a passive): struck by a foe standing next to them, they strike back at once with their
            // Attack at half strength, once a round. It never fells: the striker is left with 1 at the least.
            // Riposte (a boss's trick) is the same, every time it is struck.
            // Only a blow in melee is answered: not a shot or a spell, however close it was loosed from (isBlow).
            // Whoever answers turns to face the one who struck them, and stays that way.
            if (((v.passive === 'counter' && !v.countered) || v.riposte) && isBlow(a) && foeOf(u, v) && Math.abs(u.x - v.x) + Math.abs(u.y - v.y) === 1 && !((v.st.stun || 0) > 0) && u.hp > 1) {
              const ca = (v.abilities || []).find(x => x.attack && x.dmg) || (v.abilities || []).find(x => x.dmg && (x.max || 0) <= 1 && x.target !== 'self');
              if (ca) {
                const turned = dirOf(v.x, v.y, u.x, u.y, v.face);
                if (turned !== v.face) { v.face = turned; ev.push({ type: 'face', id: v.id, face: turned }); }
                const c = hitOf(state, v, ca, u, v.riposte || RULES.COUNTER, v, 0), n = Math.min(c.dmg, u.hp - 1);
                if (!v.riposte) v.countered = true;
                if (c.braced) u.braced = true;
                u.block = Math.max(0, (u.block || 0) - c.blocked);
                u.hp -= n;
                ev.push({ type: 'counter', id: v.id, target: u.id });
                ev.push({ type: 'hit', id: u.id, by: v.id, dmg: n, blocked: c.blocked, armoured: c.armoured, side: c.side, high: c.high, hp: u.hp, counter: true });
                reform(state, u, ev);
              }
            }
          }
        }
      }
      if (a.block) { t.block = Math.min(t.maxHp || Infinity, (t.block || 0) + a.block); ev.push({ type: 'block', id: t.id, amount: a.block, block: t.block }); }
      if (!foeOf(u, t) && GUARDS.some(k => a.fx && a.fx[k])) guardWith(state, u, a, t, ev);
      if (heals(a)) { const n = Math.min(healOf(a, t), t.maxHp - t.hp); t.hp += n; ev.push({ type: 'heal', id: t.id, amount: n, hp: t.hp }); }
      // A tonic: their blows are that much stronger for the rest of the battle.
      if (a.fx && a.fx.edge && !foeOf(u, t)) { t.edge = Math.max(t.edge || 1, a.fx.edge); ev.push({ type: 'edge', id: t.id, by: a.fx.edge }); }
      for (const k of STATUSES) if (a.fx && a.fx[k]) {
        // Hard to hold: a stun it shrugs off.
        if (k === 'stun' && foeOf(u, t) && !canStun(t)) { ev.push({ type: 'hold', id: t.id, what: 'stun' }); continue; }
        addStatus(t, k, a.fx[k]); ev.push({ type: 'status', id: t.id, name: k, amount: a.fx[k], now: t.st[k] });
        if (k === 'stun') held(t, 'stun');
      }
      if (a.fx && a.fx.push && foeOf(u, t)) {
        if (!canShove(t)) ev.push({ type: 'hold', id: t.id, what: 'push' });
        else {
          const to = shoveTo(state, t, u.x, u.y);
          if (to) { ev.push({ type: 'push', id: t.id, from: { x: t.x, y: t.y }, to }); t.x = to.x; t.y = to.y; t.hidden = false; held(t, 'push'); hazard(state, t, 'shoved', ev); }
        }
      }
      // Pull: the target is dragged towards the one using it, until it stands beside them or something is in the way.
      if (a.fx && a.fx.pull && foeOf(u, t) && !t.down && !canShove(t)) ev.push({ type: 'hold', id: t.id, what: 'push' });
      else if (a.fx && a.fx.pull && foeOf(u, t) && !t.down) {
        const from = { x: t.x, y: t.y };
        for (let k = 0; k < 6 && dist(u.x, u.y, t.x, t.y) > 1; k++) {
          const dx = Math.sign(u.x - t.x), dy = Math.sign(u.y - t.y);
          const ways = Math.abs(u.x - t.x) >= Math.abs(u.y - t.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
          const way = ways.find(([sx, sy]) => {
            if (!sx && !sy) return false;
            const tile = tileAt(state.map, t.x + sx, t.y + sy);
            return passable(tile) && !unitAt(state, t.x + sx, t.y + sy) && !bodyAt(state, t.x + sx, t.y + sy) && tile.h - heightOf(state, t.x, t.y) <= 1;
          });
          if (!way) break;
          t.x += way[0]; t.y += way[1];
        }
        if (t.x !== from.x || t.y !== from.y) { t.hidden = false; ev.push({ type: 'push', id: t.id, from, to: { x: t.x, y: t.y }, pull: true }); held(t, 'push'); hazard(state, t, 'shoved', ev); }
      }
    }
    if (a.fx && a.fx.step && hits.length) {
      const to = shoveTo(state, u, hits[0].u.x, hits[0].u.y);
      if (to) { ev.push({ type: 'push', id: u.id, from: { x: u.x, y: u.y }, to, step: true }); u.x = to.x; u.y = to.y; u.hidden = false; }
    }
    // What can be broken is struck too.
    for (const p of props) strikeProp(state, p.x, p.y, a.dmg, ev);
    // Rubble: what was thrown stays on the board as a rock.
    if (a.fx && a.fx.rubble) {
      const spot = rubbleSpot(state, tx, ty);
      if (spot) { tileAt(state.map, spot.x, spot.y).t = 'rock'; state.rubble = (state.rubble || 0) + 1; ev.push({ type: 'rubble', x: spot.x, y: spot.y }); }
    }
    // A torch lit: the lair is dark no longer. Something from the party's pack: one fewer.
    if (a.fx && a.fx.light && state.dark) { state.dark = 0; ev.push({ type: 'light', id: u.id }); }
    if (a.pool && state.pool) state.pool[a.pool] = Math.max(0, (state.pool[a.pool] || 0) - 1);
    state.turn.trail = []; state.turn.from = null;      // a walk made before this can no longer be taken back
    if (a.cooldown) u.cd[a.key] = a.cooldown + 1;
    if (a.uses != null) u.used[a.key] = (u.used[a.key] || 0) + 1;
    if (a.quick) { state.turn.quick = true; state.turn.quickUsed = (state.turn.quickUsed || []).concat([a.key]); }
    else state.turn.acted = true;
    finish(state, ev);
    return ev;
  }

  function finish(state, ev) {
    if (state.status !== 'active') return true;
    if (!living(state, 'enemy').length) state.status = 'victory';
    else if (!living(state, 'player').length) state.status = 'defeat';
    if (state.status !== 'active') { ev.push({ type: 'end', status: state.status }); return true; }
    return false;
  }

  // ── Turns ─────────────────────────────────────────────────────────────────
  function nearestFoe(state, u) {
    let best = null;
    for (const o of living(state)) if (foeOf(u, o)) { const d = dist(u.x, u.y, o.x, o.y); if (!best || d < best.d) best = { o, d }; }
    return best ? best.o : null;
  }
  // To the next unit that can take a turn; what happens as its turn starts.
  function advance(state, ev) {
    for (let guard = 0; guard < 200 && state.status === 'active'; guard++) {
      state.index++;
      if (state.index >= state.order.length) {
        state.round += 1;
        state.order = computeOrder(state);
        state.index = 0;
        ev.push({ type: 'round', n: state.round });
      }
      const u = unit(state, state.order[state.index]);
      if (!u || u.down) continue;
      // The turn starts: what block is left is halved, cooldowns tick, lasting effects wear off; Brace and Counter are
      // ready again; whoever this unit was covering is covered no longer.
      if ((u.block || 0) > 0) { u.block = Math.floor(u.block * RULES.BLOCK_KEEP); ev.push({ type: 'fade', id: u.id, block: u.block }); }
      for (const o of state.units) if (o.coverBy === u.id) delete o.coverBy;
      // Still standing in a fire: it burns again.
      if (hazard(state, u, 'start', ev)) { if (finish(state, ev)) return; continue; }
      if (u.braced) u.braced = false;
      if (u.countered) u.countered = false;
      for (const k of Object.keys(u.cd)) if (u.cd[k] > 0) u.cd[k] -= 1;
      if ((u.st.poison || 0) > 0) {
        const n = u.st.poison;
        u.hp = Math.max(0, u.hp - n); u.st.poison = n - 1;
        ev.push({ type: 'poison', id: u.id, amount: n, hp: u.hp });
        if (u.hp <= 0 && fall(u, ev, state)) { if (finish(state, ev)) return; continue; }
        reform(state, u, ev);
      }
      // Regen: a little health back, each turn it lasts.
      if ((u.st.regen || 0) > 0 && u.hp > 0) {
        const n = Math.min(u.regen || 1, u.maxHp - u.hp);
        u.hp += n; u.st.regen -= 1;
        ev.push({ type: 'regen', id: u.id, amount: n, hp: u.hp });
      }
      for (const k of ['weak', 'vulnerable', 'slow', 'ward', 'dodge', 'share']) if ((u.st[k] || 0) > 0) u.st[k] -= 1;
      if (!((u.st.ward || 0) > 0)) { delete u.wardPct; delete u.wardChill; }
      if (!((u.st.share || 0) > 0)) { delete u.shareBy; delete u.sharePct; }
      if ((u.st.stun || 0) > 0) { u.st.stun -= 1; ev.push({ type: 'skip', id: u.id, why: 'stun' }); continue; }
      // Hard to hold: each turn it begins brings the next stun or shove nearer.
      if (u.firm) for (const k of Object.keys(u.firm)) if (u.firm[k] > 0) u.firm[k] -= 1;
      state.turn = { moved: false, acted: false, from: null, spent: 0, trail: [] };
      if (u.side === 'player') state.stats.turns++; else state.stats.enemyTurns++;
      ev.push({ type: 'turn', id: u.id });
      return;
    }
  }
  // The way a unit would turn if left to itself: towards the nearest foe.
  function facingFor(state, u) {
    const foe = nearestFoe(state, u);
    return foe ? dirOf(u.x, u.y, foe.x, foe.y, u.face) : u.face;
  }
  // End the turn. `face` (n, e, s, w): the way the unit ends up looking; left
  // out, it watches the nearest foe.
  // `defend`: the unit ends its turn on guard. If it has used no action this turn it gains a little block (a
  // share of its health), which lasts as block does: until its next turn begins. Anyone may; it is the turn's action.
  function endTurn(state, face, defend) {
    const u = current(state);
    if (!u) return null;
    const ev = [];
    if (defend && !state.turn.acted && !u.down) {
      const n = Math.max(RULES.DEFEND_MIN, Math.round((u.maxHp || 0) * RULES.DEFEND));
      u.block = Math.min(u.maxHp || Infinity, (u.block || 0) + n);
      ev.push({ type: 'block', id: u.id, amount: n, block: u.block, defend: true });
    }
    const f = DIRS[face] ? face : facingFor(state, u);
    if (f !== u.face) { u.face = f; ev.push({ type: 'face', id: u.id, face: f }); }
    // Still, on fallen leaves, and no blow struck: hidden until they move, strike or are shoved.
    const on = tileAt(state.map, u.x, u.y);
    if (on && on.t === 'leaves' && !state.turn.moved && !state.turn.struck && !u.hidden) { u.hidden = true; ev.push({ type: 'hide', id: u.id }); }
    // Hazard ground: brambles scratch whoever ends a turn in them; rapids carry them a tile downstream (east), if they can go.
    if (on && on.t === 'bramble' && !u.down) hazard(state, u, 'end', ev);
    if (on && on.t === 'rapids' && !u.down) {
      const nx = u.x + 1, to = tileAt(state.map, nx, u.y);
      if (passable(to) && !unitAt(state, nx, u.y) && !bodyAt(state, nx, u.y) && Math.abs(to.h - on.h) <= 1) { ev.push({ type: 'push', id: u.id, from: { x: u.x, y: u.y }, to: { x: nx, y: u.y }, swept: true }); u.x = nx; u.hidden = false; }
    }
    if (finish(state, ev)) return ev;
    advance(state, ev);
    return ev;
  }

  // ── A mind for creatures (and for the bot that plays the party in tests) ──
  // Walking distance to the nearest of some tiles, ignoring who stands where.
  // `shut`: tiles the way cannot go through (where foes stand: nobody walks through a foe).
  function distField(state, sources, jump, shut) {
    const key = (x, y) => y * state.map.w + x, field = new Array(state.map.w * state.map.h).fill(Infinity);
    const queue = [];
    for (const s of sources) { field[key(s.x, s.y)] = 0; queue.push(s); }
    while (queue.length) {
      const here = queue.shift(), h0 = heightOf(state, here.x, here.y), c = field[key(here.x, here.y)];
      for (const d of DIR_KEYS) {
        const nx = here.x + DIRS[d][0], ny = here.y + DIRS[d][1], t = tileAt(state.map, nx, ny);
        if (!passable(t) || (shut && shut.has(key(nx, ny)))) continue;
        const step = stepCost(t);
        if (field[key(nx, ny)] <= c + step || Math.abs(t.h - h0) > (jump || 1) + 1) continue;
        field[key(nx, ny)] = c + step; queue.push({ x: nx, y: ny });
      }
    }
    return (x, y) => field[key(x, y)];
  }
  // What an action is worth to the side taking it.
  function worth(state, u, a, lines, from) {
    let v = 0;
    const threatened = t => living(state).some(o => foeOf(t, o) && dist(o.x, o.y, t === u ? from.x : t.x, t === u ? from.y : t.y) <= moveOf(o) + 1);
    for (const l of lines) {
      const t = unit(state, l.id);
      if (a.dmg) v += l.dmg + l.blocked * 0.3 + (l.kill ? 14 : 0) + (t.hp - l.dmg <= t.maxHp * 0.3 ? 2 : 0);
      if (l.block) v += Math.min(l.block, 18) * (threatened(t) ? 0.55 : 0.08);
      if (l.heal != null) v += l.heal * 1.3 + (t.hp < t.maxHp * 0.4 ? 6 : 0) + (l.raise ? 10 : 0);
      // The other defences: worth something to one who is about to be struck, and nothing twice over.
      // (Worth more on whoever is nearer to falling.)
      const need = 1.3 - 0.6 * Math.max(0, Math.min(1, t.hp / (t.maxHp || 1)));
      if (l.fx.ward && !((t.st.ward || 0) > 0)) v += (l.wardPct || 0) / 100 * (threatened(t) ? 30 : 2) * need;
      if (l.fx.dodge && !((t.st.dodge || 0) > 0)) v += threatened(t) ? 9 * (l.dodgePct || 100) / 100 * need : 0.4;
      if (l.fx.cover && !t.coverBy) v += threatened(t) && t.hp / t.maxHp < u.hp / u.maxHp ? 9 : 0.3;
      if (l.fx.share && !((t.st.share || 0) > 0)) v += threatened(t) && u.hp / u.maxHp > 0.4 ? 5 + 10 * (1 - t.hp / (t.maxHp || 1)) : 0.3;
      if (l.fx.regen && !((t.st.regen || 0) > 0)) v += t.hp < t.maxHp * 0.8 ? l.fx.regen * 2 : 0.2;
      if (l.fx.cleanse) v += ['weak', 'vulnerable', 'slow', 'poison'].reduce((n, k) => n + (t.st[k] || 0), 0) * 1.5;
      if (l.fx.weak) v += l.fx.weak * 1.6;
      if (l.fx.vulnerable) v += l.fx.vulnerable * 1.8;
      if (l.fx.slow) v += l.fx.slow * 1.7;      // (worth more on a bigger field: there is further to walk)
      if (l.fx.poison) v += l.fx.poison * 2;
      const holds = l.holds || [];      // what a boss would shrug off is worth nothing
      if (l.fx.stun && !holds.includes('stun')) v += 12;
      if (l.fx.bold) v += (t.abilities || []).some(x => x.dmg) && !(t.st.bold > 0) ? l.fx.bold * 0.8 : 0;
      if (l.fx.push && !holds.includes('push')) {
        // A shove is worth far more into a fire, and a little more into brambles.
        const to = foeOf(u, t) ? shoveTo(state, t, from.x, from.y) : null, onto = to ? tileAt(state.map, to.x, to.y).t : null;
        v += onto === 'fire' ? 11 : onto === 'bramble' ? 3 : 1.5;
      }
      if (l.fx.pull && !holds.includes('push')) v += 3;
    }
    return v;
  }
  // The best turn the current unit can see: { to, ability, x, y, quick: [...] }.
  function plan(state) {
    const u = current(state);
    if (!u) return null;
    const R = state.turn.moved ? new Map([[u.x + ',' + u.y, { x: u.x, y: u.y, cost: 0, stop: true }]]) : reach(state, u);
    const foes = living(state).filter(o => foeOf(u, o));
    // How far it is to a foe: to the nearest tile beside one where it could stand (not where another unit stands, nor
    // where a fallen citizen lies, nor through a foe), and one more. So a foe that cannot be come at from this side
    // (it stands in a ford, with a body behind it) is walked round to, not waited for.
    const taken = new Set(state.units.filter(o => !o.down && o !== u).map(o => o.y * state.map.w + o.x)), goals = [];
    for (const o of foes) for (const d of DIR_KEYS) {
      const gx = o.x + DIRS[d][0], gy = o.y + DIRS[d][1], gt = tileAt(state.map, gx, gy);
      if (passable(gt) && !taken.has(gy * state.map.w + gx) && !bodyAt(state, gx, gy) && Math.abs(gt.h - heightOf(state, o.x, o.y)) <= 1) goals.push({ x: gx, y: gy });
    }
    const near = goals.length ? distField(state, goals, u.jump, new Set(foes.map(o => o.y * state.map.w + o.x))) : null, plain = distField(state, foes, u.jump);
    const toFoe = (x, y) => { const d = near ? near(x, y) + 1 : Infinity; return d < Infinity ? d : plain(x, y); };
    const ranged = (u.abilities || []).some(a => a.dmg && isRanged(a));
    const shooters = foes.filter(o => (o.abilities || []).some(a => a.dmg && isRanged(a)));
    const want = ranged ? Math.max(2, Math.min(...(u.abilities || []).filter(a => a.dmg && isRanged(a)).map(a => a.max))) : 1;
    let best = null;
    const consider = (o) => { if (!best || o.v > best.v + 1e-9 || (Math.abs(o.v - best.v) <= 1e-9 && next(state) < 0.5)) best = o; };
    for (const node of R.values()) {
      if (!node.stop) continue;
      const from = { x: node.x, y: node.y };
      // Where it stands matters too: near enough to strike next turn, on high
      // ground, and (for those who shoot) not shoulder to shoulder with a foe.
      const near = foes.filter(o => dist(o.x, o.y, from.x, from.y) === 1).length;
      const d = toFoe(from.x, from.y);
      const covered = shooters.some(o => dist(o.x, o.y, from.x, from.y) > 1 && coverFrom(state, o.x, o.y, from)) ? 0.5 : 0;
      // (It would rather not end its turn in brambles, in rapids, or in a fire it has been shoved into.)
      const under = tileAt(state.map, from.x, from.y), bad = under.t === 'bramble' ? 3 : under.t === 'fire' ? 9 : under.t === 'rapids' ? 1 : 0;
      let ground = heightOf(state, from.x, from.y) * 0.6 + covered - bad - (ranged ? near * 2.5 : 0) - Math.abs((isFinite(d) ? d : 20) - want) * (ranged ? 0.8 : 1.1) - node.cost * 0.02;
      consider({ v: ground - 3, to: from, ability: null });
      if (state.turn.acted) continue;
      for (const a of u.abilities || []) {
        if (a.quick || a.item || !canUse(state, u, a).ok) continue;      // the mind leaves the party's supplies alone
        for (const t of targetTiles(state, u, a, from)) {
          const lines = forecast(state, u, a, t.x, t.y, from);
          const v = worth(state, u, a, lines, from);
          if (v <= 0.5) continue;
          consider({ v: v + ground, to: from, ability: a.key, x: t.x, y: t.y });
        }
      }
    }
    return best;
  }
  // Take the current unit's whole turn. → the events, in order.
  function aiTurn(state) {
    const u = current(state);
    if (!u) return [];
    const ev = [];
    const p = plan(state);
    if (p && p.to && (p.to.x !== u.x || p.to.y !== u.y)) { const m = move(state, p.to.x, p.to.y); if (m) ev.push(...m); }
    // Quick abilities first, where one has someone worth it.
    for (const a of (u.abilities || []).filter(x => x.quick && !x.item)) {
      if (state.status !== 'active' || !canUse(state, u, a).ok) continue;
      let pick = null;
      for (const t of targetTiles(state, u, a, u)) {
        const lines = forecast(state, u, a, t.x, t.y, u), v = worth(state, u, a, lines, u) + lines.reduce((n, l) => n + unit(state, l.id).hp * 0.01, 0);
        if (v > 1 && (!pick || v > pick.v)) pick = { v, t };
      }
      if (pick) { const r = use(state, a.key, pick.t.x, pick.t.y); if (r) ev.push(...r); }
    }
    if (state.status === 'active' && p && p.ability && !state.turn.acted) {
      const r = use(state, p.ability, p.x, p.y);
      if (r) ev.push(...r);
    }
    if (state.status === 'active') ev.push(...(endTurn(state) || []));
    return ev;
  }

  // ── A battle as a list of the player's choices ────────────────────────────
  // The server stores a battle as its two sides and what the player chose,
  // in order, and gets the whole battle back by playing them again:
  //   { t: 'place', at: { id: [x, y] } }   (first, and only in a battle that begins with placing)
  //   { t: 'move', x, y } · { t: 'use', key, x, y } · { t: 'undo' } · { t: 'end', face }
  // Creatures need no entries: their mind is part of the rules, so both sides
  // reach the same turns from the same choices.

  // Creatures act until it is a citizen's turn (or the battle is over). → events.
  function settle(state) {
    const ev = [];
    for (let guard = 0; guard < 200 && state.status === 'active'; guard++) {
      const u = current(state);
      if (!u || u.side === 'player') break;
      ev.push(...aiTurn(state));
    }
    return ev;
  }
  // One of the player's choices. → the events, or null if the rules refuse it.
  function apply(state, a) {
    if (a && a.t === 'place') { const ev = place(state, a.at); return ev ? ev.concat(settle(state)) : null; }
    const u = current(state);
    if (!a || !u || u.side !== 'player' || state.status !== 'active') return null;
    if (a.t === 'move') return move(state, Number(a.x), Number(a.y));
    if (a.t === 'use') return use(state, String(a.key), Number(a.x), Number(a.y));
    if (a.t === 'undo') return undoMove(state) ? [{ type: 'undo', id: u.id }] : null;
    if (a.t === 'end') { const ev = endTurn(state, a.face, !!a.defend); return ev ? ev.concat(settle(state)) : null; }
    return null;
  }
  // The battle as it stands after these choices. `bad`: the index of the first
  // choice the rules refused (the battle stops there), or -1.
  function replay(setup, actions) {
    const state = createBattle({ seed: setup.seed, land: setup.land, season: setup.season, sky: setup.sky, w: setup.w, h: setup.h, lair: setup.lair, place: setup.place, pool: setup.pool, party: setup.party, enemies: setup.enemies });
    settle(state);
    let bad = -1;
    const list = actions || [];
    for (let i = 0; i < list.length; i++) { if (!apply(state, list[i])) { bad = i; break; } }
    return { state, bad };
  }
  // A fingerprint of the board: who stands where, how hurt, and whose turn.
  // The same on both sides if they agree, which is all it is for.
  function checksum(state) {
    let h = 2166136261;
    const text = [state.status, state.round, state.index, state.turn.moved ? 1 : 0, state.turn.acted ? 1 : 0, state.turn.spent || 0, state.rubble || 0, state.dark || 0, Object.keys(state.pool || {}).sort().map(k => k + state.pool[k]).join('.'), state.r >>> 0]
      .concat(state.units.map(u => [u.id, u.x, u.y, u.face, u.hp, u.block, u.down ? 1 : 0, u.hidden ? 1 : 0, u.risen ? 1 : 0, u.edge || 1, STATUSES.map(k => u.st[k] || 0).join('.')].join(','))).join('|');
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }
  // How it ended, for the record: the party's health and who is down.
  function resultOf(state) {
    return { status: state.status, rounds: state.round, turns: state.stats.turns,
      party: state.units.filter(u => u.side === 'player').map(u => ({ id: u.id, citizen_id: u.citizen_id || null, hp: Math.max(0, u.hp), maxHp: u.maxHp, down: !!u.down, fell: !!u.fell })) };
  }

  // Play a whole battle with the mind on both sides (tests and tuning).
  function autoplay(opts, maxTurns) {
    const state = createBattle(opts);
    if (state.status === 'placing') place(state, {});      // the mind keeps the places it was given
    for (let g = 0; g < (maxTurns || 400) && state.status === 'active'; g++) aiTurn(state);
    return state;
  }

  return {
    RULES, LANDS, SIZES, LAIRS, FEATURES, WEATHER, TIMES, BREAKS, DIRS, DIR_KEYS, STATUSES, SEASONS, SLOW, COVER, BLOCKED,
    makeMap, makeLair, sizeFor, connected, starts, tileAt, passable, stepCost, dist, zone, place, coverFrom, movesLeft, canUndo, lit, reachOf,
    over: state => state.status === 'victory' || state.status === 'defeat',
    createBattle, current, unit, unitAt, bodyAt, living, heightOf, moveOf, computeOrder,
    reach, pathTo, move, undoMove,
    ability, canUse, isRanged, isBlow, heals, healOf, besideBond, targetTiles, rangeTiles, touched, propsAt, forecast, sideOfHit, hitOf, use,
    endTurn, facingFor, plan, aiTurn, autoplay,
    settle, apply, replay, checksum, resultOf,
  };
});
