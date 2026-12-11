# The living Home scene (build spec)

Status: **agreed with the owner 2026-11-15, not built.** This replaces the Home
part of `LAYOUT_SPEC.md` §2.2 (the chips). Mockup: the first board of the layout
canvas ("Home as a living scene").

The aim: Home should feel like a small town you look into, not a picture with
buttons laid over it. Two changes do that. Buildings become the way into each
screen, and the townsfolk are seen walking about and can be clicked.

Parts A and B are **frontend only and cosmetic**. Nothing a villager does on
screen changes the game, and the server is not told where anyone is standing.
Part C (the Neighbourhood) adds a little server data. **Parts D and E (builders,
building time and upkeep) are real changes to play** and have the server work; treat them with
the same care as Phase 1.

> **The look changed on 2026-11-16.** `docs/ART_GUIDE.md` has the new art direction (a flat meadow, cartoon buildings, WebP at twice size, day and lit pairs), the art that already exists in `assets/images/scene_v2/`, and the steps to put it in. Where it differs from this document, the art guide wins.

---

## 0. Before this: two fixes from the review

Both done (2026-11-15).

1. ~~**The beds cliff.**~~ **Done 2026-11-15** (`lib/beds_cliff.js`, run once at
   boot after the migrations, guarded by `migration_marks` key `beds_cliff_homes`;
   `life_test` "The beds cliff"). Every town with more living people than beds
   gets free Willow Huts (4 beds each: an ordinary `buildings` row and `houses`
   row, so the Neighbourhood shows them) until beds ≥ the living, one `town`
   chronicle line ("The town raised homes for everyone: N new Willow Huts,
   free."), and housing sorts itself. Each town is its own transaction with a
   10-second lock wait, so a deploy beside the old server can't double-grant;
   a town that fails is logged and the mark waits for the next boot. Notes:
   - the grant can take a town past its tier's hut limit (camp 5, village 15,
     town 30); the limit then only stops new huts until the town grows;
   - beds ≥ living leaves 0–3 beds free. The town grows again as soon as
     there is a free bed (or the player builds a hut while under the limit);
   - **new towns still arrive with 10 people and no huts** (`routes/map.js`
     `/arrive`), so a new player must build huts before the first birth or
     settler. That is a design question for Phase 3, not this fix.
   Was: Towns that existed before the life cycle have far more
   people than beds (the owner's: 83 people, 24 beds; a test town: 10 and 0).
   Births and settlers both need a free bed, and the migration capped everyone
   at 45, so these towns age together and then empty. Fix, once per town,
   guarded by `migration_marks`: grant plain homes until beds ≥ living people
   (4 beds each, placed in the Neighbourhood, free), and write one chronicle
   line ("The town raised homes for everyone"). Add a `life_test` case.
2. ~~**The deploy workflow.**~~ **Done 2026-11-15**, differently: the site deploys from Porkbun (the repo's files as they are), so the workflow became a test check (`.github/workflows/proofs.yml`), and proofs that need the server repo skip and say so (the full suite runs them). Was: it fails on every run because
   `verify/research_proofs.js` needs the server repository and the workflow
   checks out the frontend alone. Check out the server repository beside it (or
   skip that one proof in the workflow with a clear log line). Until this is
   green the host serves raw files and none of the bundling is live.

---

## 1. Decisions already made

| Question | Decision |
|---|---|
| Art style | The owner is moving **all** art to a soft, cartoony pixel style with a painterly touch. Villagers come first, then buildings, then backdrops. |
| Villager sprites | One set **per species** (7). Each set: walk and idle, 8 directions. Mouse exists now. |
| Who is shown | Real citizens only: alive, and in town. Not on a quest, at an outpost, scouting, trading on the road, hauling or away as an envoy. |
| Clicking a villager | A **radial menu** around them, not a card: Inspect, Family, Change work, House. |
| Selected villager | Highlighted, and stands idle until the player clicks away. |
| Movement | Purposeful: into and out of buildings, meeting and "talking". |
| Game effect | None: the scene only **shows** the game's state, it never changes it. |
| Moments | In this build: a villager with an open moment stands with an exclamation mark (§3.7). |
| Build mode | One Build mode replaces Build and Edit (§2.3). |
| Outskirts | Have villagers from the start, the same as Town. |
| Sprite delivery | One GIF per direction; a script packs them into sheets (§3.1). |
| Mood, life events, town events | Agreed and in this build (§3.8 to §3.10), after the core. |
| Neighbourhood | Its own scene, for houses only, with villagers. Houses snap to a grid of plots. Built so a town can have **several neighbourhoods later** (Part C). |
| House styles | A few to start, cosmetic only. Paid cosmetics much later. |
| Building time | Buildings are no longer instant. A new **builder** job does the work (Part D). |
| No builders | **Nothing gets built.** (Owner's choice over a slow base rate; §D.5 lists the guard rails this needs.) |
| How long | Short: minutes for early buildings, about 2 hours at most with one builder. |
| Several sites | A queue in the player's order; all builders work on the first. |
| Upkeep | Buildings have **health**. Builders keep it up; with no builders buildings wear down until they stop working, and must be repaired. Repairs cost no materials for now (Part E). |
| Art | The owner will make four new house styles, and later a work animation per species and construction-site art. Placeholders until then. |
| Building art | The owner will generate it. Build with placeholders that swap out. |

---

## 2. Part A: buildings are the buttons

### 2.1 What goes

The chip row on Home (`TOOLS.home` in `js/places.js`) goes, except **Build**.
The Town / Outskirts / Edit toggles in the scene's own header go too.

**Added 2026-12-07 (build step 28):** a **People** chip, first in the row. It
opens the Families window on its People tab: every citizen in one list. The
buildings still open everything else. The owner asked for it: with the old
Citizens panel gone from Home, the only way to a citizen was to find them
walking in the scene.

**Added 2026-12-08 (build step 30):** a **Needs you** line under the town
card. It counts who has no job, no home or is unhappy, and opens the People
list on them. It is not there when nobody needs anything.

### 2.2 What each thing opens

A click (or Enter) on a built building opens its radial menu (§2.2a), whose
**Enter** opens its main screen; a double click, or Enter twice, goes straight
there:

| Building | Opens | Today's call |
|---|---|---|
| Granary | Stores | `openInventoryModal()` |
| Tavern | The tavern | `visitTavern()` |
| Market | The market | the Market screen (stays in The Road as well) |
| Library | Research | `openLibrary()` |
| Workshop, Smithy, Jeweller | Crafting, on that station | `openCraftingAny()` with the station chosen |
| Guild Hall | Upgrade the town | `openTierUpgradeModal()` |
| Neighbourhood | Homes | `openHousingModal()` |
| Fishing Post | Fishing | `visitFishingPost()` |
| Every other building (farm, mine, lumber camp, …) | Its own panel: workers, output, upgrade | the existing `sv-bp` panel |

Things that are not buildings get a **prop** in the scene:

- **Festival**: a village green with a maypole, shown once festivals unlock.
- **Wonders**: a building site with scaffolding, shown from City tier.
- **Town ↔ Outskirts**: a wooden signpost at the right edge of Town ("To the
  Outskirts →") and at the left edge of the Outskirts ("← To town").

Props keep their single click; only built buildings have the menu.

### 2.2a A building's radial menu (built 2026-11-16)

`js/building-menu.js`, in the villager menu's style:
- **Enter** sits in the middle and is the largest button. It does what a click
  did before. A double click, or Enter pressed twice on the keyboard, goes
  straight in; opening the menu from the keyboard focuses Enter.
- **The others** sit evenly round Enter:
  - **Minimise** makes the building see-through (30 %) and click-through, so
    villagers behind it can be picked. Its nameplate stays, and a click on the
    nameplate restores it. `assets/audio/ui/minimize.wav` plays both ways. It
    lasts until the player leaves Home, and a see-through building's windows
    don't glow over it.
  - **Upgrade** opens the existing upgrade panel. It is hidden at the top level.
  - **Demolish** runs the existing flow, always with its confirmation. The
    Neighbourhood doesn't have it (its huts go in its own window).
  - **Who's here** lists everyone who is at the building now: on shift
    (inside, or outside at their work), visiting, or at home in the
    Neighbourhood. Under them, "Also work here" lists the rest of the staff
    and why each is not there. Clicking a name finds them: from indoors they
    come out of the door, from elsewhere the view goes to them, with their
    own menu open (build step 29).
- **Buttons that don't apply** are left out, not greyed.
- **One menu at a time:** opening a building's menu closes a villager's, and
  the other way round. A press elsewhere or Esc closes it.
- **See through** is a chip beside Names that minimises, or restores, every
  building at once.

### 2.2b Full screens, and coming back (2026-11-17)

The Tavern, the Market and Fishing are full screens over the Land, so Home
closes for them. Home keeps a return ticket (which part of town, and how far
along it the player had panned) and opens again right there when the screen is
closed: from a Town building back to Town, from an Outskirts building back to
the Outskirts. Going somewhere else with the place bar tears the ticket up.
Every other building opens over Home and never leaves it. The village green
and the Wonder site open a radial menu like buildings do (no "Who's here":
they have no inside); a signpost is still walked through at once.

### 2.3 Build mode

One **Build** button remains, top left. It replaces both Build and Edit:

- Off (normal): empty plots are hidden. Buildings open their screens.
- On: empty plots show ("Build here"), buildings can be dragged to another
  plot, and a click on a building opens its panel for moving it ("Move to…").
  Upgrade and Demolish are in the building's radial menu (§2.2a) since
  2026-11-16. Villagers are hidden. A "Done" button and Esc leave the mode.

A town with nothing built yet starts with Build mode's plots showing, so a new
player is never looking at an empty meadow with no way forward.

**Where buildings stand is kept on the server** (2026-11-17), so the town looks
the same on a phone and a desktop. It is one small map, plot to building
(`settlements.scene_layout`; `GET` and `PUT /api/buildings/layout`). The browser
keeps a working copy so the scene draws at once. The first time a device loads
it: if the server has a map, the device takes it; if not, the device sends its
own (so nobody's arrangement is lost by this change). After that each move is
sent a moment later and other open devices follow on the live stream. The last
change wins. A working copy left on a shared browser by another town is never
sent as this town's.

### 2.4 Labels and bubbles

- Name labels are **not** shown all the time. Hover or keyboard focus lifts the
  building slightly, adds a warm glow and shows a nameplate: name, and one line
  saying what it opens ("Granary · Open the Stores").
- On touch there is no hover: the first tap opens the screen directly. To keep
  buildings findable, all nameplates show for 4 seconds when Home opens, and a
  "Show names" toggle sits in the profile menu (on by default for a player's
  first 3 days).
- A **bubble** floats over a building when something there is waiting: a craft
  finished, research done, a visitor at the tavern, stores full, a festival
  ready. One bubble per building, the most urgent wins. The bubble text is
  short ("Sickle ready"). These reuse the dots the place bar already tracks.
- Under construction or upgrading: scaffolding overlay and the time left on the
  nameplate.

### 2.5 Every building is a real button

Each is a `<button>` with an `aria-label` that says the name and what it opens.
Tab order follows left to right. The profile menu keeps a plain list of the
same screens as a fallback (it is also what a screen reader user will prefer).

### 2.6 Placeholders and art

Until a building has art it shows a tidy placeholder in the new style: a simple
hut silhouette in the building's colour with its glyph on a hanging sign. No
bare emoji blocks.

Art the owner will supply (transparent PNG, drawn at the **same pixel size as
the villagers**, so a doorway is about 70 px tall next to a 62 px villager;
most buildings 220 to 320 px wide):

`tavern, market, granary, neighbourhood, starter_house, farm, lumber_camp,
fishing_post, forager_hut, guild_hall, smithy, jeweller, workshop, mine,
smelter, library, walls, watchtower, scout_post`, plus props: `village_green,
wonder_site, signpost`.

Files go in `assets/images/buildings/<key>.png`. Add
`assets/images/buildings/manifest.json` with, per key, the image size and the
**door point** (x, y in the image) where villagers go in and out. A missing
entry means "use the placeholder and the bottom centre as the door".

(Superseded by `ART_GUIDE.md`: WebP at 2× with `manifest.v2.json`. Paths
between the doors and the props layer, trees, flowers, a well, benches,
lanterns, are in `ART_GUIDE.md` §4b.)

---

## 3. Part B: villagers

### 3.1 Sprites

The owner's sprite: 96 × 96 px frames, 6 frames, 200 ms each, the figure about
47 × 62 px inside the frame. Walk and idle, 8 directions.

- The owner delivers GIFs (as generated). A script, `scripts/pack_sprites.js`,
  packs them into two sheets per species:
  `assets/sprites/villagers/<species>_walk.png` and `<species>_idle.png`.
  Rows are directions in this order: S, SW, W, NW, N, NE, E, SE. Columns are
  frames. The script also writes `villagers.json` (frame size, frame count,
  frame time, the foot point). Source GIFs live in `art/villagers/<species>/`
  named `walk_se.gif`, `idle_s.gif`, and so on.
- If a species has no sheet yet, use the mouse sheet. If a direction is
  missing, mirror its opposite (W from E, NW from NE, SW from SE).
- Draw with `image-rendering: pixelated` at **whole-number scale only** (1× on
  desktop and phone; 2× on very large screens). No depth scaling: pixel art
  shimmers at odd sizes.
- Variety without more art: children are drawn at 0.75× (the one exception to
  the whole-number rule; revisit if it looks soft), elders walk slower, and
  each family gets a cloak tint from a small palette (a CSS `hue-rotate` on the
  sprite, tuned so fur does not turn green; if that looks wrong, drop it).

### 3.2 How they are drawn

Each villager is a DOM element (a `<button>` holding a sprite `<div>` whose
`background-position` steps through the sheet) inside the scene's foreground
layer, the same layer as the building slots. Reasons: clicks, focus and screen
readers come free; and villagers can pass in front of and behind buildings
simply by `z-index = their foot y`. Buildings get `z-index` from their own foot
y the same way.

One `requestAnimationFrame` loop moves everyone with `transform` only. It stops
when Home is not showing, when the tab is hidden, in Build mode, and for
players who ask for reduced motion (they get villagers standing idle in place).

Since the polish pass (2026-11-16):
- **What a frame writes.** Only what changed: the frame when it ticks over,
  the transform when the rounded position moves, and z-index on change. The
  layer's size is read once at the top of the frame, before any write.
- **No filter of their own.** The outline and lift are baked into the sheets,
  so a villager carries only its family's look.
- **Night** is one overlay over the world, not a filter on each villager
  (`ART_GUIDE.md` §4b).
- **Nothing else draws under Home.** The map's own loops pause while Home is
  open. Measured numbers are in `HANDOVER.md` §4 (Frontend patterns); the
  loop is about 0.7 ms per frame on an emulated mid-range phone.

### 3.3 Who is on screen (the cast)

- Eligible: living citizens for whom `citizenAway(c)` is null.
- Shown at once: up to **14** on desktop, **8** on a phone. A city of 83 does
  not put 83 figures on the meadow. The rest count as "indoors".
- Picking: anyone who is the subject of an open moment first (§3.7); then
  spread across families; a child only together with one of its parents;
  at least one elder if the town has one.
- Town shows people who work in town buildings, the unemployed, children and
  elders. The Outskirts show people who work in outskirts buildings **while
  they are at work**. *(Changed 2026-11-17, agreed with the owner: before,
  Outskirts workers were in the Outskirts all day, which left an early town,
  where every job is an Outskirts job, with an almost empty Town.)*
  - An Outskirts worker is in Town when off work, on their breaks (§3.5a),
    and now and then on an errand to town: about one worker in four, for
    twenty minutes at a time. In Town they do what everyone does: wander,
    visit buildings, chat, sit.
  - By day Town never has fewer than its minimum of grown-ups (4, or 3 on a
    phone): more workers are sent on an errand until it has them.
  - Who is on an errand is seeded by the villager and the twenty minutes, so
    a reload shows the same town.
  - They come and go by the signpost between Town and the Outskirts.
  - Home's first cast is made again as soon as its buildings are drawn
    (nobody's workplace is known before that).
- The cast changes slowly: every minute or so one villager walks into a
  building and a different one walks out. Nobody pops in or out of thin air,
  except when Home first opens (start them spread out, some indoors).
  *(Mended 2026-12-07, build step 27.)*
  - Whoever is out stays out while they still belong in this part of town. A
    change in the town (someone starts or ends a break, the errands to town
    change) replaces only the people it concerns.
  - The one who walks indoors is still in there: Who's here lists them, they
    can be called out, and it is often they who come out again, by the same
    door. After a quarter of an hour unseen they are forgotten.
  - Someone under the player's hand (picked, or with a window open on them)
    is never sent away by a change of cast.
- **One villager, one place** (2026-12-07, build step 27):
  - Only someone who is really going to another part of town leaves by the
    signpost (home from Town: by the Neighbourhood's door). Someone who is
    only leaving the cast walks into a building. Someone indoors who sets off
    for another part of town is seen coming out first.
  - Whoever walks after them finds them. For two minutes they are "on the
    way": when the player opens that part of town they come in by the
    signpost, one after another, and walk on to their work (or, gone home, to
    their own front door).
  - Each part of town is remembered when the player leaves it: the same
    people for ten minutes, standing where they stood for two. A visit to the
    Tavern, or a walk to the Outskirts and back, shows the same street.
  - People seen out of doors in one part of town a moment ago are not chosen
    for the next while anyone else is left.
- When citizen data refreshes: someone who has left (quest, death) walks into
  the nearest building and is dropped; nobody is re-created if still present.

### 3.4 Where they can walk

Positions use the slots' own percent coordinates. Each area has one walkable
ground polygon (`SV_GROUND = { town: [...], outskirts: [...] }`, roughly the
band from y 66 % to 94 %). Villagers walk in straight lines between points
inside it. No obstacle avoidance in the first version: depth sorting makes
walking "behind" a building read correctly.

Points of interest: each built building's door (from the manifest, following
the building if the player moved it), plus a few named spots per area (the
well, the riverbank, the signpost, a bench by the tavern). The well, benches
and pond come from the props layer (`ART_GUIDE.md` §4b). Big props (trees, the
well, the pond) are places not to stop; there is still no path-finding.

Nobody stacks:
- No stopping point is chosen within 30 px of another villager's position or
  target (`spreadPoint`).
- Villagers waiting at a door fan out round it (`doorSpot`).
- A chatting pair stands side by side about 40 px apart, facing each other,
  and a third never joins (`chatSpots`).

Speed about 40 px a second for adults, 30 for elders, 55 for children. The
direction row is chosen from the movement angle (8 ways).

### 3.5 What they do

A small state machine per villager, client-side, with a seeded random source so
tests can replay it:

| State | What happens |
|---|---|
| **Errand** | Pick a place that makes sense (own workplace by day, the tavern in the evening, home at night, otherwise a named spot nearby or a short stroll: build step 31). Walk there. |
| **Indoors** | At a door: fade out over 300 ms, stay "inside" 20 to 60 s, fade in, pick a new errand. The building gives a tiny bounce when someone enters. |
| **Idle** | Stand with the idle animation for 6 to 18 s (longer at a named spot, 14 to 28 s on a bench), facing the camera or the nearest villager. |
| **Chat** | Two villagers who are both free and within about 200 px walk to two spots side by side about 40 px apart (clear of anyone else), stop facing each other, and take turns showing a small speech bubble (three animated dots, sometimes a tiny picture: fish, heart, acorn, music note) for 4 to 7 s. Then both go on their way. A pair does not chat again for 2 minutes. |
| **Follow** | A child walks a little behind a parent, and now and then runs ahead and waits. Two children near each other may chase for a few seconds. |
| **Selected** | See §3.6. |
| **Waiting** | See §3.7. |

Time of day (the game clock the top bar already shows): by night most of the
cast is indoors and two or three are out; the tavern's windows glow. Morning
sends workers toward their buildings.

### 3.5a The working day (built 2026-11-16)

Errands follow a daily routine per villager, driven by the game clock
(`js/villager-engine.js` `routine`, `atWork`, `callOut`). It is cosmetic only:
nothing changes output, happiness or any server state.

- **Workers.** A grown-up whose job has a building in this area works at
  it: inside, or for six trades outside beside it (farmer, woodcutter,
  fisher, forager, guard, archer; build step 29). They walk there in the morning (10:00–11:00 game time, UTC) and come out
  in the evening (22:24–23:00). In between come two or three breaks, adding up
  to about a quarter of the day; each falls in its own part of the day, so
  different villagers break at different times. On a break they wander, visit
  other buildings, chat and sit at named spots.
- **Everyone else.** Children, elders, the idle, and anyone whose job has no
  building here behave as before, all day. Outskirts workers keep their day
  in the Outskirts.
- **Stable.** The routine comes from a seed fixed to the villager and the game
  day, so a reload shows the same day. Workers on shift start inside when Home
  opens, and Who's here (§2.2a) always matches the scene.
- **Never empty.** By day at least 4 villagers stay out (3 on a phone)
  whenever that many are present. Those inside on an errand come out first,
  then the worker who has been inside longest takes an extra 4–8 minute break.
  Nobody goes in if that would drop below the minimum.
- **Evening and night.** In the evening half of errands go to the tavern, and
  a visit there lasts 1.5–4 minutes. At night most go home and a few stay out.
- Entering and leaving is always by walking to the door.

Proofs: `verify/scene_proofs.js` §23, and §37 for work outdoors.

### 3.6 Selecting a villager: the radial menu

- Click, tap or Enter on a villager selects them. They stop, switch to idle
  facing the camera, and get a bright outline and a ring on the ground. The
  rest of the town carries on. Nearby villagers will not start a chat with them.
- Their name and one line appear under them ("Poppy Brightburrow · farmer, 20").
- Round buttons fan out in an arc around them (above by default; the arc turns
  to stay on screen near an edge). Each is 44 px (48 on touch) with an icon and
  a short label beneath:

| Button | Does | Call |
|---|---|---|
| Inspect | The full profile | `openCitizenProfile(id)` |
| Family | Their family line | `KWFamilies.open({ family })` |
| Change work | Pick a job | the existing job picker for that citizen |
| House | Where they live, move them | `openHousingModal()` on their home |

- Children have no Change work. Youths show **Apprenticeship** in its place.
- Click elsewhere, Esc, or choosing a button deselects. After a window opened
  from the menu closes, the villager walks on.
- Keyboard: Tab reaches villagers after the buildings; arrow keys move between
  the menu's buttons.
- The menu opens with a quick fan-out (150 ms); none under reduced motion.

### 3.7 Moments

A citizen who is the subject of an open moment is always in the cast. They
stand at a clear spot near the centre with a bobbing **!** bubble. Clicking
them opens that moment in the dialogue box instead of the radial menu. If the
moment payload does not already name its citizen, add `citizen_ids` to it.
This is the first tie between the scene and play, and the cheapest one.

### 3.8 Mood

Small emotes over heads, driven by the town's real state, so the scene reads as a
picture of how the town is doing. An emote is a little bubble with one pixel icon,
shown for 2 to 3 s, on at most two villagers at a time, each villager at most once
a minute. The mix follows the numbers:

| State (from data the client already has) | Emote | Behaviour |
|---|---|---|
| Happiness high (70 % and up) | green smiling face, music note, heart | now and then a villager does a little hop or two dance a few steps together |
| Happiness middling | none, or a plain "…" | normal |
| Happiness low (under 40 %) | grey frowning face, rain cloud | walks slower, idles longer, fewer chats |
| Food short or famine | empty bowl | some stand by the granary |
| No bed (unhoused) | small house with a question mark, on that villager only | idles near the Neighbourhood |
| Festival running | music note, lantern | see §3.10 |

Use the villager's own happiness where the citizen data has it, the town's
otherwise. Colour is never the only signal: the faces differ in shape as well as
colour. Emote icons are one small sheet (`assets/sprites/emotes.png`, 16 × 16 px
each, drawn at 2×); until the owner supplies it, draw simple placeholders.

Dancing needs no new art in the first version: a dance is the idle animation with
a hop and a turn through the directions. If the owner later makes a dance or
cheer animation per species, the packer picks up `dance_*.gif` the same way.

### 3.9 Life events seen happening

Driven by new chronicle entries (the client already loads the chronicle). When
Home is showing and a new entry arrives, or one is under 10 minutes old when Home
opens, play its small scene once. Each lasts under a minute and is skipped under
reduced motion (the news line still appears).

| Chronicle kind | Scene |
|---|---|
| Birth | The parents stand outside their home with a heart bubble; a neighbour walks over and "chats". |
| Coming of age | The new adult walks from home to their workplace with a star bubble; the first villager they pass gives a hop. |
| Partnership | The two walk side by side across the town with hearts. |
| Death | Up to four villagers, family first, gather by the home with a candle bubble, stand a while, and leave slowly. No dancing or happy emotes in town for those minutes. |
| Settler arrives | The newcomer walks in from the edge of the scene with a bundle bubble and goes to their new home; someone meets them on the way. |
| Inheritance | The heir walks to the home and comes out with a small sparkle. |

Only one such scene plays at a time; others wait their turn, newest dropped first
if more than three are waiting. People in a scene join the cast for its length
even if the cast is full.

### 3.10 Town-wide events

| Event | Scene |
|---|---|
| Festival running | Most of the cast gathers on the village green and dances in a loose ring, lanterns and notes above; a few still wander. |
| Raid incoming or under way | Villagers hurry indoors (run speed); guards stand at the gate or walls in the Outskirts; the town is nearly empty until it ends, then people come out, with relieved or sad emotes by the result. |
| Famine | See §3.8: bowls, slow walking, a small crowd at the granary. |
| Night | Most indoors, windows lit (§3.5). |
| Tier upgrade just finished | Everyone out cheers once (hop, star bubbles). |

Priority when several apply: raid, then death, then festival, then the rest.

### 3.11 Music (built 2026-11-16)

`js/music.js`; the files go in these places:

| What | Path |
|---|---|
| Loading screen | `assets/audio/music/loading.mp3` |
| Home, dawn and day | `assets/audio/music/home_day.mp3` |
| Home, dusk and night (optional) | `assets/audio/music/home_night.mp3` |

- **Loading screen.** The loading music loops. Pressing Start playing fades it
  out over 1.5 s while Home's fades in over 2 s.
- **Home.** Home's music loops while Home shows, and cross-fades between day
  and night (4 s) with the scene's time of day. Without a night file, the day
  one plays at night too.
- **When it stops.** It fades out when Home closes or other music takes over
  (a battle, a tavern game, the menu's `welcome.mp3`), and pauses while the
  tab is hidden.
- **Volume.** It follows the music volume and mute. The ambient beds duck to
  20 % under it.
- **Blocked sound.** Browsers block sound until the player has pressed
  something. Until then nothing plays and nothing is said; the first press or
  key starts what should be playing. A missing file is silent. Which cases stay
  silent is in `HANDOVER.md`.
- **welcome.mp3** (login screen, `js/welcome-music-guard.js`) never overlaps:
  the loading music pauses it.

---

## 3C. Part C: the Neighbourhood

### C.1 What it is

Clicking the Neighbourhood in Town no longer opens the housing window. It opens a
third scene, beside Town and Outskirts, that holds **only houses**. Villagers
walk here too. The old housing window (`js/housing.js`) is retired; what it did
moves into this scene. (Built: steps 10 and 11 in §4.)

In Town, the Neighbourhood stays as one building: a cluster of roofs that is the
door to the scene. Its nameplate shows beds ("Homes · 18 of 20 beds") and its
bubble warns when people have no bed. A signpost in the scene leads back to town.

### C.2 Data (server)

Model it for several neighbourhoods from the first day, even though a town has
one for now.

- New table `neighbourhoods (id, settlement_id, name, position, created_at)`.
  A migration gives every town one ("The Old Quarter").
- `houses` gains `neighbourhood_id`, `plot` (a number), `style` (text, default
  `thatch`) and, for Part D, a state. `(neighbourhood_id, plot)` is unique.
  The migration puts existing houses on plots in the order they were built.
- Every route takes or returns a neighbourhood id. Nothing may assume "the"
  neighbourhood. Beds are still counted across the whole town.
- New routes: place a house on a plot (pays the cost, starts construction),
  move a house to a free plot (free, instant), set its style (free, instant),
  demolish (as now: residents lose their bed first).

### C.3 Plots

- Each neighbourhood is a grid of 36 plots along lanes: **2 rows of 18**
  (owner, 2026-11-16; first written as 3 rows of 12). The real house art is
  about 215 × 205 px, and on a phone three rows sat only about 130 px apart, so
  each house hid the door of the one behind and took its taps. In two rows no
  house covers another. Plots open **from the middle outwards**, so a small
  town is a short street, not a long empty lane.
  (Since 2026-11-16 the scene is a native horizontal scroller: a finger flings
  it with the browser's momentum, and the mouse drags it, see §4 step 8a.)
  The scene is about three screens wide and pans sideways (drag, arrow keys, or
  the mouse at the edge). It opens centred on the newest house.
- Plots open with the town's tier: Camp 6, Village 12, Town 24, City 36. (36
  houses is 144 beds; when that is not enough, the second neighbourhood is the
  answer, not a bigger grid.) If a town already has more houses than its tier
  allows, it keeps them all.
- In Build mode free plots show as staked ground. Outside it they are plain
  grass, so the place looks like a village, not a form.
- Doors face the lane, so every house can be reached by walking the lanes. That
  is the reason for a grid: no path-finding is needed.

### C.4 Styles

- A style is **looks only**. Every house holds the same beds
  (`LIFE.HOUSE_BEDS`, 4) whatever it looks like. Keep it that way for ever:
  when paid cosmetics arrive they must never be worth beds or happiness.
- Start with four. The owner is making the art; until it arrives use stand-ins
  (thatched cottage, timber-frame house, stone cottage, turf-roof burrow). The catalogue lives on the server (`lib/house_styles.js`): `key`,
  `label`, `source` (`base` for all four now; later `festival`, `shop`, …). The
  server checks a player owns the style they ask for, so the later shop needs no
  redesign.
- Changing a house's style is free and instant. Art: one PNG per style at the
  shared pixel size, door point in the buildings manifest.

### C.5 The scene

- The same engine as Town (§3). The cast is drawn from people who **live** here.
  Errands centre on home: out of their own door in the morning, back at night,
  chats over the fence, children playing in the lane.
- A house with people in it has lit windows at night and chimney smoke. An empty
  house is dark.
- Nameplate on hover: the house's name and who lives there. Houses are named for
  the family in them ("The Brightburrow home") unless the player has renamed it;
  a mixed house keeps its given name. This replaces "Willow Hut #3".
- Clicking a house opens its radial menu (§2.2a); Enter opens its window:
  residents (each one clickable), free beds, move someone in or out, rename,
  change style.
- Build mode here: place a house, pick one up and put it on another plot
  (onto a home, they swap), demolish.
- A villager without a bed (§3.8) stands in the lane by a free plot.

### C.6 Later (not now)

- **More neighbourhoods**: a new one opens at a later tier, each with its own
  backdrop (riverside, hillside). A row of signposts picks between them.
- **Decorations** on plots and lanes: wells, gardens, fences, lanterns, washing
  lines. These are the natural paid or festival cosmetics.
- **A family's home growing with the family**: a porch or a second storey as a
  line reaches its third generation. Looks only.

---

## 3D. Part D: builders and building time

### D.1 The change

Today a building, an upgrade or a house is finished the moment it is paid for.
After this, paying starts a **construction site**. Builders work on it and it is
finished when the work is done.

### D.2 The builder job

- A new class, `builder`, in `lib/careers/classes.js`. It **needs no building**
  (`needs: null`), so a brand-new camp can have one. Adults only, like other jobs.
- Each builder who is in town (alive, adult, not away) adds work to the first
  site in the queue. Builders earn career XP from work done. Their tree is short
  for now: faster building at each step, a capstone with a clear number. The
  Stonemason keeps the cost discount; builders are about speed, not price.
- With nothing to build, builders **look after the town** (Part E). They do not
  gather resources.
- *As built (step 12):* a builder's pace is the same multiplier every job
  uses (their strength and endurance, their perks, 60 % for an elder), so an
  ordinary builder does about one unit a minute. They earn the ordinary hourly
  job XP rather than XP per unit of work: it is the same amount over time, it
  needs no second XP path, and it keeps paying when Part E gives idle builders
  the town to look after. The job is offered only in a town where building
  time is on, and is never picked at random (a moment, an aptitude) elsewhere.

### D.3 Work and time

- Every site has `work_needed`, in builder-minutes. One builder does one unit a
  minute before perks.
- Sizes, all in `lib/tuning.js` so they can be changed live:
  a house 5; a first-level building 3 to 10 by kind; an upgrade
  `base × level^1.3`; **never more than 120** (2 hours with one builder).
- Three builders finish in a third of the time. No cap on builders for now;
  watch it in play.
- Progress is worked out on the server from the clock, in the worker tick
  (`lib/quest_worker.js`), with a pure function `advance(sites, builders, from,
  to)` that tests can call. It runs while the player is offline. Work left over
  when one site finishes carries on into the next.
- Compare-and-swap the write, as the other ticks do.
- *As built (step 12):* `lib/construction.js`. The sizes are in its `CONFIG`
  (each building has its own; the first four a camp builds are 3), and the
  live multiplier is the tuning key `build_work` (Dev Tools, 0 to 5; a site is
  never less than 1). The work is done under the settlement's row lock (the
  way moments and the Neighbourhood do it), with `construction_at` marking how
  far it has been done, so the worker, a second device and a page asking for
  the queue never count the same minute twice. The worker looks at towns with
  an open site every 15 seconds; reading the queue does the work up to now.

### D.4 The queue

- Up to 5 sites. The player can reorder and cancel.
- Cost is paid when the site is ordered. Cancel before any work is done: full
  refund. After: half.
- All present builders work on the first site.
- *As built (step 12):* one open site per building (an upgrade to level 3
  cannot be queued behind the upgrade to level 2), any number of houses up to
  the five. What a building needs must be standing: a site does not count.
  Demolishing a building cancels its upgrade as a cancel would.

### D.5 No builders means no progress (and the guard rails for that)

The owner chose this over a slow base rate. It is the stricter rule, so the game
must never leave a player wondering why nothing is happening:

- Ordering a building with no builder: the confirm says so, with a button that
  opens the job picker ("Nobody is a builder. Choose one").
- A site with no builder shows a "Waiting for a builder" bubble in the scene and
  in the town card, and one news line (not one per minute).
- If the last builder dies, leaves on a quest or changes job while a site is
  open: a news line and the same bubble.
- The first steps list (`lib/first_steps.js`) and, later, the guide in Phase 3
  teach it: "Make someone a builder" comes before "Build a hut".
- The funnel log gains "first building finished", to see whether new players
  get stuck here. If they do, revisit this rule.

### D.6 What works while building

- A **new** building does nothing until finished.
- An **upgrade** leaves the building working at its present level. Never punish
  a player for improving something.
- A **house** adds no beds until finished. When it finishes, `autoHouse` runs.
- Demolishing is instant.
- The one-off homes granted in §0 are finished at once.
- Outpost buildings and Wonders are **not** changed here. Flag for later.

### D.7 When something is finished

A news line and a chronicle line ("The Library was finished by Delia and Fenn"),
a bubble on the building, and in the scene the builders cheer.

### D.8 In the scenes

- A site is drawn where the building will stand: three stages by work done
  (staked ground and a pile of timber; a frame with scaffolding; nearly done).
  Two sizes of generic site art cover every building; houses use the same.
- Builders are always in the cast (up to 4 shown). They walk to the site and
  play the **work** animation, with rests and the odd trip to the stores.
- Work animation: a new sprite per species, `work_e.gif` (hammering; mirrored
  for west) is enough. Until it exists: the idle animation, a hammer emote and
  puffs of dust at the site.
- Hover or tap the site: what it is, a progress bar, and an honest estimate
  ("about 12 minutes with 2 builders") or "Waiting for a builder".
- The town card's "Going up" list is the queue: drag to reorder, cancel.

### D.9 Things to watch

- **Tests.** Around thirty server suites build things and expect them at once.
  Give tests one clear way through (a helper that orders, then finishes the site
  through the Dev Tools route). Do not add a secret "instant" switch that could
  be left on.
- **Dev Tools**: finish a site now; set builder count; show the queue.
- **Early friction.** This adds a wait to the first minutes of the game. Keep the
  first three buildings at 3 minutes or less with one builder.
- **Never sell speed.** If money enters the game later, it buys looks (C.4),
  not finished buildings. A cosy game that sells skipping its own waits stops
  being cosy.

---

## 3E. Part E: upkeep and building health

### E.1 The idea

Every building has **health**, 0 to 100. Builders look after the town. A town
with too few builders slowly wears down; a building that reaches 0 is **broken**
and gives nothing until it is repaired. Repair costs time, not materials (for
now).

This is the second rule that punishes having no builders (the first is D.5), and
it is the only thing in this document that can take something away from a player.
So it is built to be slow, loud and fully recoverable, and it has **its own
switch** (`upkeep.on`), turned on only after building time has been live for a
while.

### E.2 Health and its three states

| Health | State | Effect | Looks |
|---|---|---|---|
| 60 to 100 | Sound | Works normally | Normal |
| 1 to 59 | Worn | **Still works normally** | Missing tiles, a patched roof, weeds |
| 0 | Broken | Gives nothing: no output, no screen behind it, no jobs | Boarded up, a "needs repair" bubble |

Worn is a warning the player can see for days before anything is lost. Do not
scale output with health: a sliding penalty is hard to read and feels like the
game nibbling at you.

### E.3 Wear

- Each builder in town (alive, adult, not away) looks after **8 buildings**
  (`upkeep.per_builder`, tunable). Houses count as buildings. This holds whether
  or not they are also working on a site: upkeep is not a second job the player
  must schedule.
- If builders × 8 covers every building, nothing wears. Otherwise the buildings
  not covered wear: the least important first (so the Granary and homes go
  last), at a rate that takes a sound building to broken in **5 real days**
  (`upkeep.days_to_break`).
- Worked out on the server in the same tick as construction, from the clock, so
  it is fair while the player is offline.

### E.4 Repair

- Builders mend worn and broken buildings whenever the construction queue is
  empty, the most damaged first, at 1 health per builder-minute (a broken
  building is whole again in under 2 hours with one builder).
- The player can also put a repair at the front of the queue from the building's
  panel ("Repair now"), ahead of new building.
- No materials. A news line when something breaks and when it is mended.

### E.5 Guard rails

- **Camps are exempt.** Wear starts at Village tier. A new player learns
  building first.
- **No grace period.** (Owner, 2026-11-15: there are no active players yet,
  only the owner testing.) Wear starts as soon as buildings are uncovered.
  Losing the last builder still writes a plain news line: "Nobody is looking
  after the town. Buildings have started to wear." Revisit a grace period
  before the game opens to players.
- **Houses never lose their beds.** A broken house keeps its residents and
  still counts for births and settlers; its residents are a little less happy
  until it is mended. Otherwise a builder dying of old age while the player is
  away could stop births and start a second population cliff.
- **Everything starts at 100** when the switch goes on.
- The town card shows upkeep in one line: "Upkeep: 2 builders look after 16 of
  19 buildings", amber when short. The away report says what wore while the
  player was gone.
- Nothing is ever destroyed. Broken is the floor.

### E.6 In the scenes

- Worn and broken looks are an overlay drawn by code for now (cracks, boards,
  weeds), so no new art is needed per building. The owner may add proper worn
  art later.
- A builder with no site walks a round of the buildings they look after and
  taps at each with the work animation. A repair shows as a small scaffold.
- A broken building's bubble opens its panel with "Repair now".

### E.7 Later (not now)

- Repairs that cost a little timber or stone.
- Raids, storms and fires that knock health down, which gives defence and
  builders more to do together.
- A builder perk for looking after more buildings.

---

## 3F. Part F: the town alive (agreed with the owner, 2026-11-17)

Features that make Home the place the player wants to leave open. One rule
covers all of them: **anything that changes the game is decided and counted on
the server; the scene only shows it.** A second device or tab therefore shows
the same town and gains nothing.

No birds, cats or other pets anywhere: the settlers are animals themselves.

### F.1 Talk to… (the player's hand in relationships)

The player can tell one villager to go and talk to another. It is a small,
daily way to push a bond up, beside the big levers the game already has
(living together, working the same job, questing together).

- **Interests.** Every citizen has three topics they like and one they find
  dull, from a list of sixteen (fishing, gardening, cooking, music, old
  stories, the stars, woodcarving, foraging, the weather, gossip, games,
  dancing, herbs, building, far places, the harvest).
  - A child takes one liked topic from each parent and one of their own, so
    interests run in families.
  - Existing citizens get theirs from their id, so they never change.
- **The action.** A villager's radial menu gains **Talk to…**. The player
  picks who (anyone in town who is not away; children too) and what about: one
  of the topics, or **Anything**, which lets the server pick a topic at random.
  The same button is in the villager's profile (Relationships), which reaches
  villagers who are indoors or not in the scene.
  - The list of who shows each villager's bond with the speaker, the closest
    first, and marks their partner and their family (family can grow close but
    never become partners).
- **Getting along.** The server rolls once. The chance starts at 50 % and
  moves with the topic: the listener likes it +20, the speaker likes it too
  +10, the listener finds it dull −30, the speaker finds it dull −15, a
  Charming speaker +10; never under 10 % or over 90 %.
  - Got along: their bond +3 (the same as a shared quest) and both a little
    happier (+1).
  - Did not: their bond −2.
- **Once a day each.** A villager can be sent to talk once per game day (it
  resets at dawn). Until then **Talk to…** is greyed out on them and says
  when it returns. Being talked to does not use a villager's own turn.
- **Learning interests.** Interests start hidden. Each is learned the first
  time a chat touches it, for both villagers: the result says "Hazel likes
  fishing" or "Poppy finds gossip dull", and from then on the topic is marked
  on the topic buttons and listed in the profile ("2 of 3 likes found"). A
  topic that was tried and is neither liked nor dull is shown faded, so the
  player need not try it again. Choosing **Anything** is the cheap way to
  explore. Interests are never sent with the citizens: the server sends only
  the topics that chats have touched.
- **Partners.** A chat never makes or parts partners by itself. A good chat
  can lift a bond past 90, and the town's own hourly life then decides (as it
  always has) whether the two become partners.
- **In the scene.** The speaker hurries over to the listener (who steps out
  if they were indoors, and comes into the open if they stood behind a
  building), the topic's picture goes up in the speaker's bubble, the listener
  answers with a face, and a heart and "+3", or a storm cloud and "−2", floats
  up between them. Then a toast says it in words, with anything learned. If
  the listener is in another part of town the speaker says it where they
  stand; if the scene is not showing, only the toast. The citizen's profile
  shows today's chats.
- **Size of the effect.** Two villagers in different houses and jobs gain
  about 1 bond a day on their own, so partners (90) take months; a good chat
  a day each way makes that a couple of weeks. Moving them into one house
  stays the stronger lever (about 15 a day).
- The villagers' own chats in the scene stay decoration; the hourly simulation
  already grows bonds by itself.

### F.2 Praise

**Praise** on a villager's menu (and in their profile): +2 happiness for them,
three times a day per town (not per villager), and each villager at most once a
day. Counted on the server. The button shows how many are left, and is greyed
out on a villager already praised and on everyone once the day's three are
used. A greyed button, pressed, says why and when it comes back.

### F.3 Thought bubbles

Selecting a villager shows one line of what is on their mind, from data the
game already has, most pressing first: no bed, hungry (food short), a moment
waiting, grieving (a recent death in the family), newly partnered or a new
parent, proud of a finished building, liking or disliking their work (an
aptitude), else something from their interests. One line, under their name.

### F.4 Follow

**Follow** on a villager's menu: the view pans to keep them centred as they
walk and switches area with them. A small card lists what they have done today
(left home, worked at the Smithy, a break by the well, a chat with Fenn about
fishing). Any pan by the player, Esc or the card's close button ends it.

### F.5 Weather and seasons

The scene follows the game's season and a per-day weather roll from the
server (so every device agrees): clear, cloudy, rain, or snow in winter.
- Drawn by code and a few small images: drifting clouds, rain streaks, snow
  falling and lying on roofs (a white cap drawn over each building), falling
  leaves in autumn, blossom in spring, puddles after rain.
- Looks only. Villagers hurry and idle less in rain.
- Reduced motion: a still tint and no falling particles.

### F.6 The lamplighter and small life

- **The lamplighter.** At dusk one villager (an elder if there is one) walks
  the lanes and lights each lantern post in turn; at dawn they are put out
  together. Built with decorating (step 23): the posts are the ones the
  player places.
- **Small life.** Chimney smoke from homes and workplaces with someone in,
  fireflies at night, butterflies over the flower props by day, leaves and
  seeds on the wind. No birds, cats or pets.

### F.7 Working buildings

A building with someone at work inside shows it: the forge mouth glows and
sparks, the Tavern's windows flicker in the evening, the Market has a few more
figures at midday, the Workshop puffs sawdust. Each has a quiet sound that
grows as the view pans near it and follows the sound-effects volume.

### F.8 A lost thing each day

Once per game day the server hides one small thing in the town (a dropped
basket, a ribbon, a coin purse, a toy) at a seeded place and names its owner.
Clicking it returns it: the owner +3 happiness, a few wealth or a little food
for the town, and a chronicle line. One per town per day, whichever device
finds it.

### F.9 Decorating and charm

- **Decorating.** In Build mode the player places props themselves: benches,
  lantern posts, flower beds, fence pieces, a well, a pond. Each costs a little
  timber or stone. Placed props are stored on the server (per area, position,
  kind) and replace the automatic scatter of that kind.
- **Charm.** The town has a charm score from its decorations (each kind
  counts, with less for every repeat) and, once upkeep is on, from buildings
  kept sound. Charm gives town-wide happiness of 0 to +5. The town card shows
  it in one line.
- Decorations are the natural home for festival and paid cosmetics later;
  those must never be worth more charm than the base ones.

### F.10 Photo mode

A camera chip on Home hides the interface, lets the player choose the time of
day and weather for the picture, and saves the view as an image with the
town's name in a corner. Nothing in the game changes.

### F.11 The town crier

A villager stands by the Guild Hall with a bell at dawn and dusk. Clicking
them opens today's news: the last day's chronicle lines, what is being built,
who was born or died, the weather. A bubble over them shows when there is
something new since the player last looked.

### F.12 Events in the scene

Some moments happen in the town and are answered there. Each is an ordinary
moment (a timer, options, a default), with a place in the scene:
- **A fire**: smoke rises from one building; the choices are a bucket chain
  (villagers form a line from the well or pond) or pulling down the roof.
- **A lost child**: a child from the town hides somewhere in the scene;
  finding them in time is the good outcome.
- **A runaway cart**: it rolls along a lane; stop it or let it go.
The server decides when they start, how long they last and what each outcome
does. They respect the moments budget and cap.

### F.13 A visiting merchant

About once every few days a merchant's cart stands in Town for one game day,
with three or four trades (goods for goods, or goods for wealth) rolled by the
server for that visit. Clicking the cart opens them; each can be taken once.
A news line says when the merchant arrives.

## 4. Build order

Each step ships on its own and is shown to the owner.

1. **The two fixes** (§0).
2. **Style test.** Sprite packer, and one mouse walking a loop in the real
   scene, all 8 directions. Nothing else. The owner looks at pixel villagers
   against the current backdrop and decides the order of the art move.
   **Built 2026-11-15**, waiting on the owner's GIFs. `scripts/pack_sprites.js`
   (no dependencies; its GIF reader matches Pillow pixel for pixel) packs
   `art/villagers/<species>/<anim>_<dir>.gif` (see `art/villagers/README.md`)
   into sheets and `villagers.json`. `js/villagers.js` draws one mouse walking
   an eight-legged loop (one leg per direction, then 3 s idle facing S) in the
   area that is showing, with a small panel: direction, 1×/2×, pause, off. Turn
   it on with `?villagers=test` (remembered per device; `?villagers=off`). Until
   the sheets exist a placeholder mouse is drawn. It hides in Edit mode, stops
   when the tab is hidden, and stands still under reduced motion. Proofs:
   `verify/scene_proofs.js` (directions, sheet fallbacks, the loop stays on the
   ground at desktop and phone sizes, the packer end to end).
3. **Buildings as buttons** (§2): click routing, nameplates, bubbles, props,
   the placeholder look, the manifest. Remove the chips.
   **Built 2026-11-15** (`js/home-scene.js` `KWHome`, `css/home-scene.css`,
   `assets/images/buildings/manifest.json`; proofs in `verify/scene_proofs.js`
   §6–10). Every built building, prop and empty plot is a `<button>` with a
   label ("Granary, open the Stores"); Tab runs left to right and the hidden
   area is `inert`. Where it differs from the text above, and why:
   - **Smelter** opens Crafting too (it is a crafting station like the three in the table).
   - The phone-only **Town** chip stays beside Build: it is how phones reach the town card.
   - **Edit** stayed in the header until step 4 replaced it with Build mode.
   - **Bubbles** that exist now: research done (Library), "<item> ready" (its
     station), back from a quest (Tavern), famine or food low (Granary), no bed
     for N (Neighbourhood), market news (Market, from the place bar's dot), a
     festival on or ready (the green). There is no "stores full": stores have no
     cap. The quests dot is never lit by anything, so the tavern uses the
     `quest_resolved` event instead. Event bubbles last until the building is
     opened or the page reloads.
   - **Show names**' first 3 days count from the player's first look at Home on
     that device (no account age is sent to the client).
   - **The manifest** has `"native": true` for art drawn on the villagers' pixel
     grid, shown at 1×; today's images are marked `false` and keep the slot
     sizing until they are redrawn (the owner is replacing all art).
   - **Signposts** stand at 70 % (town) and 6 % (outskirts), not the very edges:
     on desktop the town card covers the scene's right quarter. **Flag:** that
     card also hides the Library and Guild Hall plots in Town and the Scout Post
     and Walls in the Outskirts (true before this step). The art and layout
     redo should leave that quarter clear, or the scene should end at the card.
   - On phones the scene is 860 px wide and scrolls sideways (as before); step 8
     looks at that.
   - Scaffolding and time left on the nameplate wait for building time (Part D).
4. **Build mode** (§2.3), replacing Edit.
   **Built 2026-11-16** (`js/settlement-view.js` `_svToggleBuildMode`; the
   Build chip in `js/places.js`; proofs `verify/scene_proofs.js` §11). The
   Build chip turns it on and reads "✓ Done" while on; Done, Esc or leaving
   Home turn it off (Esc closes an open panel first). While on: empty plots
   show, a building opens its manage panel (upgrade, demolish), villagers and
   props step aside (the signposts stay, to reach the other area's plots), and
   the Neighbourhood opens its window, where huts are built. A town with
   nothing built opens in Build mode. Notes:
   - **Dragging moves a building between plots**: onto an empty plot it moves,
     onto a building the two swap, anywhere else it goes back. Same area only;
     the Neighbourhood stays put. A press only becomes a drag after 6 px, so a
     click still opens the panel.
   - **Free placement and resizing are gone.** Positions and sizes a player
     saved earlier still apply, and "Reset layout" shows in Build mode while
     they exist.
   - The side panel's build list is no longer behind the Build chip. First
     steps' "Show me" (and the Market's "Build a Market") open Build mode on
     the right plot with its panel open; the server's hint now says "On Home,
     press Build and choose an empty plot".
   - **No keyboard way to move a building yet** (drag only). A "Move to…" in
     the manage panel would cover it; worth adding with the phone pass (step 8).
5. **Villager engine** (§3.2 to §3.4): the cast, walking, depth, idle.
   **Built 2026-11-16** (`js/villager-engine.js` `KWCast`; drawing from
   `js/villagers.js`; proofs `verify/scene_proofs.js` §12). Real citizens walk
   Home for every player now (the `?villagers=test` loop is still there). The
   cast follows §3.3: up to 14 (8 on phones) from the area showing; moment
   subjects first, then an elder, then one grown-up per family in turn, then
   children only with a parent. They walk straight lines between doors (the
   manifest's door, or the placeholder hut's), named spots and open ground,
   idle 3–10 s, and take depth from their feet (slots too, on one 1–1000
   scale; a hovered building rises above them so its nameplate shows). Every
   minute one walks into a building and someone else comes out; anyone who
   leaves town walks to the nearest door and fades. The loop's own cost
   measured 0.36 ms a frame on desktop and 0.22 ms on a phone-sized screen
   (`KWCast.frameMs`). Notes:
   - **The ground** is one meadow shape for both areas, fitted to today's
     backdrop so nobody walks in the river (`GROUND`, `SPOTS`). Redraw it with
     the new backdrops.
   - **Family looks** are gentle filters (a slight hue turn, saturation or
     brightness). A real hue turn of 20°+ moved the whole sprite and made fur
     pink or green, so it is not used.
   - Species: a citizen's own `species` when the server sends one, else the
     town's (citizens carry none today).
   - Villagers are not clickable yet (step 7 makes them buttons); they let
     clicks through to buildings.
6. **Behaviour** (§3.5): errands, indoors, chat, children, night.
   **Built 2026-11-16** (`js/villager-engine.js`; proofs `verify/scene_proofs.js`
   §13). Grown-ups pick errands by the game clock (`KWClock`, so Dev Tools time
   counts): morning sends workers to their buildings, by day mostly spots and
   open ground with the odd door, the evening the tavern or home, and at night
   home, with the same two or three (lowest ids) staying out. At a door they
   fade, stay 20–60 s (at night until morning) and the building gives a little
   bounce. Two free grown-ups within 200 px may stop for a chat: they meet a
   step apart, face each other and pass a bubble (dots, a fish, a heart, an
   acorn, a note) for 4–7 s; a pair waits 2 minutes before the next. Children
   walk a little behind a parent, go indoors with them, now and then run ahead
   or chase each other. In the evening and at night the tavern glows. Notes:
   - **How often people go indoors** is tuned so about a third of the cast is
     inside by day (measured 36 %); the spec's 20–60 s indoors against ~15 s
     outside made it half with more doors. Night settles to 2–3 outside within
     about a minute.
   - No chats at night, and the cast stops rotating at night.
   - `KWCast._setPhase('night')` in the console shows the night (or `'dusk'`)
     until the next clock check, for a quick look.
7. **Selection and the radial menu** (§3.6).
   **Built 2026-11-16** (`js/villager-engine.js`, `css/home-scene.css`; proofs
   `verify/scene_proofs.js` §15). Each villager is a real button (Tab reaches
   them after the buildings); only a small box round the figure takes clicks,
   so the frame's empty corners never cover a building. Selecting stops them
   facing the camera with a bright outline, a ring on the ground and "Name ·
   job, age" under them; four round buttons fan out above in 150 ms (turned and
   narrowed near an edge of the view so they stay on screen; 48 px on touch).
   Notes:
   - **Sounds** (the owner's): `assets/audio/ui/pop_on.mp3` as the menu opens,
     `pop_off.mp3` as it closes, however it closes (click away, Esc, or a
     button). They play at the effects volume. The WAV was made an MP3 (4 KB).
   - **Change work** and **Apprenticeship** open the citizen's profile scrolled
     to and focused on its job picker (or the youth's trade picker): that is
     where the existing picker lives. **House** opens the Homes window scrolled
     to their house (houses there now carry `data-house`). **Family** opens their
     family line.
   - After a button, the villager stands until the window it opened closes,
     then walks on.
   - Enter on a focused villager opens the menu with the first button focused;
     arrow keys move between buttons; Esc closes it and puts focus back on the
     villager. Arrows inside the menu don't pan the scene.
   - People kept indoors overnight now come out over 20 s in the morning, not
     all at once.
   - Clicking someone with an open moment still opens this menu; step 9 makes
     it open the moment instead.
8. **Phone and comfort pass**: touch sizes, cast of 8, reduced motion, frame
   time on a mid-range phone (target: under 2 ms a frame for the loop).
   **Built 2026-11-16** (proofs `verify/scene_proofs.js` §16, and §15q–s).
   - **Short screens** (a phone on its side) draw the town smaller in whole
     steps: 1× from 600 px of scene height, ¾ from 420, else ½, so pixel art
     stays even; panning and the far strips follow the scale.
   - **Touch**: the villager hit box is 58 × 82 (48 × 70 with a mouse), the
     menu's buttons 48 px, the build panel's buttons at least 44 px.
   - **Build mode's "Move to…"**: the manage panel lists the area's other plots
     as buttons (onto a building, the two swap), so a building moves without
     dragging; focus follows it.
   - **Reduced motion**: villagers stand still (step 5), bubbles and the menu
     don't animate, and lit windows switch instead of fading.
   - **Frame time**: the villager loop measured under 0.1 ms a frame on a
     phone-sized screen with the CPU slowed 4× (`KWCast.frameMs`).
   - The cast of 8 on phones has been in since step 5.
   Also in this round, from the owner's notes:
   - **Selecting a villager is press-and-release**, not the browser's click:
     the villager stops while pressed, a press that moves under 10 px selects,
     and the villager under the pointer is found even just behind a
     building's transparent edge (whose image box used to take the press). In
     a 40-click test on walking villagers, 40 selected (about 1 in 10 missed
     before). The hold after a menu button now tracks the window it opened.
   - **A Names chip** beside Build toggles every nameplate (pressed while on);
     N does the same; it is the profile menu's Show names setting.
   - **Villagers' name plates** (first names, under their feet) show with
     Names on, during the touch peek, or on hover and focus.
   - **Nobody unclickable**: someone walking into a building (the cast
     changing every minute) used to ignore clicks until they were gone; now
     they stop and stay when picked. Someone leaving town who is picked goes
     on after the menu closes.
   - **Faces in the family tree**: each person's box shows their face, cut from
     the idle sheet facing the camera (44 px at 1×, 33 for a child, grey for
     the dead); `KWVillagers.faceHtml(species, size)`.
9. **Moment markers** (§3.7).
   **Built 2026-11-16** (`js/villager-engine.js`; proofs `verify/scene_proofs.js`
   §18). Each open moment is carried by one villager: its first citizen who is
   out (in the moment's own order, its main person first). A town-wide
   question (the season's choices, which name nobody) goes to a messenger: an
   elder if one is out, else the oldest grown-up. They come outdoors (even at
   night), walk to a clear spot near the middle of the view (on the lane
   between the rows where nothing stands in front, else the open meadow at
   the front; others waiting keep 60 px apart) and stand facing the camera
   with a bobbing "!". Clicking (or Enter) opens the moment in the dialogue box
   instead of the menu, with the pop sound; answered, the "!" goes within a
   second and they walk on. Notes:
   - **No server change was needed.** Every moment about townsfolk already
     names them in `subject.citizen_ids`. The season's moments name nobody on
     purpose (they are the town's), hence the messenger. Moments about an
     outpost, a village's envoy or a settler on the road have nobody in town
     and stay in the moment cards only (an envoy walking in is in §7's ideas).
   - A press on a window, panel or card over the scene never picks a villager
     underneath it (found while testing).

   **Steps 1 to 9, the core, are built.**

   **Polish pass (2026-11-16)**, before the Neighbourhood and building time,
   one commit each:
   1. **Phones:** the town card's sheet opens collapsed to its handle on Home,
      and each device remembers the player's last choice.
   2. **Desktop:** the town card is a compact strip (name, tier, beds,
      happiness) that expands on click. First steps is its own collapsed chip.
      The pan limits let the rightmost building clear the card.
   3. **Night:** one multiply overlay tints everything, and the night is
      lighter. Lit windows glow above the overlay (`ART_GUIDE.md` §4b).
   4. **Paths and props:** dirt paths drawn by code, and a props layer that
      ships empty (`ART_GUIDE.md` §4b; proofs §20).
   5. **No stacking:** villagers never stack (§3.4; proofs §19).
   6. **Cheaper movement:** transform-only updates, the outline baked into
      the sheets, and the map's loops paused under Home. Numbers are in
      `HANDOVER.md`.
   7. **First steps:** "Make someone a builder" comes first, shown only while
      `construction.on` is switched on (server `lib/first_steps.js`,
      `lib/tuning.js` `SWITCHES`).

   **Five Home changes (2026-11-16)**, one commit each:
   1. **Panning on phones (8a).**
      - **Native scroll.** The scene is a native horizontal scroll container
        (`overflow-x`). A finger flings it with the browser's own momentum, and
        it scrolls on the compositor, not in script.
      - **Tap or pan.** The browser tells a tap from a pan, so a swipe that
        starts on a building or a villager pans and opens or selects nothing.
      - **Other gestures.** Vertical swipes go to the page or sheet
        (`touch-action: pan-x pan-y`), and a sideways overscroll never goes back
        a page.
      - **Mouse.** It keeps a 1:1 drag with the pointer captured: under 8 px it
        is a click, over that a pan. Sideways wheel and trackpad scroll
        natively; Shift+wheel, the arrow keys and edge-of-screen panning stay.
      - **Track and parallax.** The world sits in a track sized to its width
        plus the town card's inset, so the scroll's end is the pan limit. The
        far strips follow the scroll for parallax.
   2. **Music** (§3.11).
   3. **A building's radial menu** (§2.2a).
   4. **The working day** (§3.5a).
10. **Neighbourhood data** (C.2): tables, migration, routes, tests. No visible change yet.
    **Built 2026-11-16** (server: `lib/neighbourhoods.js`, `lib/house_styles.js`,
    `routes/neighbourhoods.js`, `migrations/0NN_neighbourhoods.sql`; tests
    `scripts/neighbourhood_test.js`).
    - **Data.** `neighbourhoods` (one per town, "The Old Quarter"); `houses`
      gains `neighbourhood_id`, `plot`, `style`, `state` and `custom_name`.
      `seat()` runs at boot and whenever a house without a plot is found: old
      houses take plots in the order they were built, with a mix of the three
      styles that have daytime art. More than 36 old houses spill into a second
      neighbourhood.
    - **Plots.** 0–35; row = plot ÷ 18 (0 is the back row). The tier opens 6,
      12, 24 or 36 of them, as whole columns from the middle
      (`BUILDINGS.starter_house.tierCaps`, which replaces the old hut caps of
      5, 15, 30 and 60). A town over its tier's number keeps its homes.
    - **Routes.** `GET /api/neighbourhoods`; `POST /:nid/houses` (place, pays
      the cost); `POST /houses/:id/move` (free; onto a home, the two swap);
      `…/style`; `…/demolish` (that house). The old Buildings routes still
      work for homes: Build takes the first free open plot, and Demolish takes
      the newest home.
    - **Found and fixed on the way:**
      - Demolishing a Willow Hut deleted every housing row in `buildings` but
        only one house, so the count reset and the tier cap could be dodged.
        Now one house and one row go, and `seat()` repairs old mismatches.
      - Moving someone between two houses gave +10 happiness every time,
        without limit. The bonus is now only for someone who had no home.
      - Tier upgrades counted every hut as a building. They now count kinds of
        building, so the Neighbourhood counts once (owner, 2026-11-16).
    - **Names.** A house shows as "The Brightburrow home" when one family lives
      in it, "Empty home" when nobody does, and its given name when families
      share it or the player has named it.
11. **Neighbourhood scene** (C.3 to C.5): plots, styles, the house panel; retire the housing window.
    **Built 2026-11-16** (`js/neighbourhood.js`, `KWHood`; proofs
    `verify/scene_proofs.js` §24).
    - **A third area.** The Neighbourhood is a layer beside Town and the
      Outskirts. Houses are ordinary scene buttons, so the villagers, the dirt
      paths, the night glow and the building menu treat them like any building.
      The world is only as wide as the plots in use (a camp is a short street)
      and grows with the town.
    - **Getting there and back.** The Neighbourhood's door in Town (its menu's
      Enter; in Build mode it goes straight there, still building), a villager's
      House button, and the citizen profile's home line. A signpost and a
      "To town" chip lead back.
    - **A house.** Its radial menu has Enter, Minimise, Demolish and Who's
      here. Enter opens the house's window: who lives there (each opens their
      profile), move people in and out, rename, and change its look. An empty
      house is dark at night. The nameplate's second line lists who lives
      there.
    - **Build mode.** Free plots show as staked ground; a click builds a home
      there in a chosen style. A house is picked up with a click and put down
      on a free plot, or on another home to swap, or pulled down. (Picking, not
      dragging: a finger still pans the scene.)
    - **The cast** is the people who live there, and anyone with no bed.
      Someone whose job has a building is away at it during their working hours
      (§3.5a): they leave past the signpost in the morning and come home that
      way in the evening. Home is their own door.
    - **Changed from the spec:**
      - The house's panel is a `KWWindow`, not the context panel, which can
        only show the old sidebar.
      - Chimney smoke waits for art.
      - A villager with no bed standing by a free plot comes with mood
        (step 14).
    - **Retired:** `js/housing.js`, its modal and styles, and the scene's own
      housing list. `openHousingModal()` now opens this scene.
    - **Found and fixed on the way:** on phones the moment cards sat on top of
      the build panel and took its taps, in Town too. They now step aside
      while Build mode is on.
12. **Construction on the server** (D.2 to D.7): the builder class, sites, the queue, the tick, the guard rails, Dev Tools, and the test helper. Ship behind the tuning switch `construction.on` so it can be turned on for the owner's town first.
    **Built** (2026-11-17), off everywhere. `lib/construction.js`, table
    `construction_sites`, `/api/construction` (`GET /`, `POST /reorder`, `POST
    /sites/:id/cancel`, and for admins `/admin/town`, `/admin/switch`,
    `/admin/finish`, `/admin/builders`); tests in `scripts/construction_test.js`.
    - **Two switches.** `settlements.construction_on` turns it on for one town
      (the owner's first); the tuning switch `construction.on` turns it on for
      every town. `GET /api/game/settlement` says `building_time`.
    - **Ordering.** `POST /api/buildings/build` and the Neighbourhood's place
      route pay, then start a site and answer `queued: true` with
      `no_builder` (so the screen can say at once that nobody is a builder).
      A house's site holds its plot. The old instant path is unchanged where
      building time is off.
    - **Guard rails.** No builder: nothing moves, one news line, and the
      queue says `waiting`. The funnel has "A building was finished". "Make
      someone a builder" is the first of the first steps for such a town.
    - **Tests.** `scripts/_build.js` is the one way through: order as a
      player, then finish the site with the Dev Tools function. Suites that
      build things still pass because the switch is off; **before turning the
      switch on for everyone, move those suites onto the helper.**
    - **Fixed while here.** The build route was not in a transaction: two
      presses at once paid twice for one level. It now takes the settlement's
      row lock (two presses are two honest builds, each at its own price).
    - **Building positions are on the server** (§2.3), done with this step.
    - **Still to do in step 13:** the Dev Tools panel's buttons for the admin
      routes, and everything the player sees. Until then do not turn it on for a town: the screens do not yet
      show a site.
13. **Construction in the scenes** (D.8): sites, working builders, the queue in the town card.
    **Built** (2026-11-17), behind the same switches. `js/construction.js`
    (KWBuild), proofs in `verify/construction_proofs.js`.
    - **Ordering.** A toast says how much work it is and with how many
      builders. With no builder it says so and offers "Choose a builder"
      (the citizens list). Build panels say the same before paying, and say
      when the builders' list is full.
    - **Going up.** A chip by the town card (and in the phone's town sheet)
      opens the list: Sooner and Later buttons rather than dragging (they work
      with a keyboard and on a small touch screen), and Cancel, which says
      what comes back before it is confirmed.
    - **Sites.** Drawn on the plot in three stages by the work done, with a
      plate above: name, a bar, and the estimate ("about 12 minutes with 2
      builders", or "Waiting for a builder"). A click opens the list. A
      building being upgraded keeps its picture and its menu and carries a
      small sign. A home being built stands on its plot in the Neighbourhood.
      The site drawing is generic until the owner's site art arrives
      (`ART_GUIDE.md` §8, batch E).
    - **Builders.** While something is being built and someone is building,
      every builder (up to four shown) is in the part of town where the first
      site is. They walk to it, each to their own place in front, and hammer
      in a steady beat (a hammer bubble and dust at the site, until the work
      animation arrives), with short rests and the odd walk to the stores,
      around the clock. When it is finished they cheer.
    - **Dev Tools** (Life tab): on for this town, on for every town (asked
      twice), finish the first site now, set the number of builders.
    - **Before turning it on for everyone:** play a new town through the
      first ten minutes with it on. The server suites are ready
      (2026-11-17): the ones that build things go through
      `scripts/_build.js`, and the whole set passes with the switch on as
      well as off.
14. **Mood** (§3.8). **Built** (2026-11-17) in `js/villager-engine.js`:
    emotes from a villager's own happiness (the town's when they have none),
    with no bed, short food and a festival coming first; at most two at a
    time, each villager at most once a minute, 2 to 3 seconds. Happy
    villagers sometimes hop. Unhappy ones walk slower and stand about longer,
    and an unhappy town chats less. With food short some stand by the
    granary; someone with no bed stands near the Neighbourhood. Emoji stand
    in until the emote sheet arrives. Not built: the two-villager dance (it
    comes with the festival ring in step 16).
    - **Found and fixed while here:** the Home scene read the town from
      `window.gameData`, which was never set (the game keeps it in a
      top-level `let`). So the scene always believed the town was a Camp with
      no famine and no festival: the granary's "Famine!" sign, the green's
      "Festival on!", the Neighbourhood's bed count and the City's Wonder site
      never showed, and a dozen other modules read `undefined` the same way
      (the town's species, the raid on its way). `js/main.js` now makes
      `window.gameData` the same value.
15. **Life events** (§3.9). **Built** (2026-11-17). `js/life-scenes.js`
    reads the chronicle while Home shows (on opening, then every 45 seconds)
    and hands its lines to the engine, which plays the six scenes: one at a
    time, up to three waiting, each under a minute, only lines under ten
    minutes old, each once per browser session. People in a scene join the
    cast for its length. Nobody busy with the player (picked, a window open
    on them, a moment waiting, a chat the player set up) is pulled in; a
    partnership plays with both or not at all. A death hushes happy emotes
    for four minutes. Scenes play in Town and the Neighbourhood (where the
    homes are), not the Outskirts. Emoji stand in for the bubble icons.
16. **Town-wide events** (§3.10). **Built** (2026-11-17) in the engine.
    - **Festival:** most of the cast sets off for the village green as it
      starts and dances in a loose ring (turning, a note or a lantern, a hop);
      a few still wander.
    - **Raid:** in its last ten minutes, and while it is under way, everyone
      runs for the nearest door and stays in; guards stand by the way out
      with a shield. When it ends people come out, relieved or sad by how it
      went. *Changed from the first design:* a raid still hours off changes
      nothing. The warning lasts hours, and a town standing empty all that
      time would be bleak and would hide every other part of the scene.
    - **A tier gained:** everyone out cheers once.
    - **Priority:** raid, then a death (its hush stops the festival ring),
      then a festival. No life scenes, emotes or chats while raiders are near.
    - Famine and night were built with mood and the working day.
    - **Answered by the owner (2026-11-17):** who is in Town changed, see
      §3.3: Outskirts workers are in Town off work, on their breaks and on
      errands.
17. **Upkeep** (Part E), server and scene, behind `upkeep.on`. Last on purpose: turn it on only after building time has been live long enough to know that players keep builders.
    **Built** (2026-11-17), off everywhere. Server: `lib/upkeep.js`,
    `/api/upkeep` (`GET /`, `POST /repair`, admin `/admin/town`,
    `/admin/switch`, `/admin/health`), `health` on `buildings` and `houses`;
    tests in `scripts/upkeep_test.js`. Screen: `js/upkeep.js` (KWUpkeep),
    proofs in `verify/upkeep_proofs.js`.
    - **Two switches**, as for building time: `settlements.upkeep_on` (one
      town) and the tuning switch `upkeep.on` (every town). Camps are exempt
      either way. Everything is set to 100 when it goes on, and back to 100
      when it goes off, so nothing stays broken with the rule switched off.
    - **Wear and repair** as in E.3 and E.4. The order things wear in: the
      Jeweller, Guild Hall, Library, Tavern and Market first; then defences
      and workshops; then the gathering buildings; then homes (the newest
      first); the Granary last. The 8 and the 5 days are tunable numbers
      (Dev Tools, Life, "Upkeep").
    - **Repair now** is a site of its own kind in the builders' queue, put at
      the front, sized by the damage (1 builder-minute a point), costing
      nothing; cancelling it gives nothing back.
    - **Broken:** left out of what the town produces; its workers keep their
      jobs (they are not sent back to foraging, so nothing has to be put
      right by hand after a repair). In the scene its Enter says why and
      opens its panel with Repair now instead of its screen. The server
      refuses too (2026-11-17): whatever reads a building's level for its
      own screen counts a broken one as none (the Library, crafting
      stations, the Market and its shopkeepers, the Scout Post, the
      Watchtower and the Walls), with the words "The Library is broken and
      gives nothing until a builder mends it"; a broken Tavern takes no new
      games and a broken Fishing Post no new casts (one already begun can
      finish). `lib/upkeep.js` `WORKING`, `needLine`, `guard`.
    - **A broken home** keeps its beds; the family in it loses 3 happiness
      when it breaks and gets it back when it is mended.
    - **Said out loud:** one news line when nobody is looking after the
      town, one for each thing that breaks, one for each that is mended;
      they also appear in the away report. The town card has the one line
      ("Upkeep: 2 builders look after 16 of 19 buildings"), amber with a
      warning sign when builders are short.
    - **In the scenes:** worn and broken looks are drawn over the building's
      own picture by code; a broken one also says "Needs repair". A builder
      with nothing to build walks a round of the buildings and taps at each.
    - **The worker** looks at a few towns a pass, the longest-waiting first;
      wear is worked out from the clock, so a town looked at every hour or
      two loses nothing, and reading the town card does it at once.
    - **Worth knowing before it goes on** (the owner's numbers, as built):
      a builder with an empty queue mends about 70 times faster than one
      building wears, so with even one free builder nothing stays worn.
      Being short of builders only bites while they are kept busy building,
      or when there are none. That is gentle, as intended; if it proves too
      gentle, the lever is the repair rate, not the 8 or the 5 days.

**Part F, the town alive** (agreed 2026-11-17). These do not depend on building
time and can be built in between; the order below is by how much each adds for
its size.

18. **Talk to… and Praise** (F.1, F.2): interests on citizens, the two menu
    actions, the server's rolls and daily counts, the chat played in the scene.
    **Built.** Server: `lib/social.js`, `/api/social` (`GET /`, `GET
    /bonds/:id`, `POST /talk`, `POST /praise`), tables `citizen_interests`,
    `citizen_chats`, `citizen_praise` (chats and praise are cleared after 30
    days; what was learned is kept on `citizen_interests.known`); tests in
    `scripts/social_test.js`. Screen: `js/social.js` (KWSocial), the menu
    buttons and `KWCast.playTalk` / `playPraise` in `js/villager-engine.js`;
    proofs in `verify/social_proofs.js`. The villager menu now has up to six
    buttons, on a wider arc that fits itself to the room at a screen edge.
    Also fixed while here: the hourly simulation wrote relationship scores
    over whatever was there, so a change made while it ran could be lost; it
    now adds its gain to the current score.
19. **Thought bubbles and Follow** (F.3, F.4). **Built** (2026-11-17) in
    `js/villager-engine.js`.
    - **A thought:** one line under a selected villager's name, the most
      pressing first: no bed, short food, a moment waiting, grief, a new
      partner or child, a coming of age, pride in something just built,
      taking to their work or not (only from a trait the player has already
      seen), something they like to talk about (only once a chat has taught
      it), else how the day feels. Events count for a day.
    - **Follow:** a seventh button on the menu. The view keeps the villager
      centred and goes with them to another part of town. A card at the top
      lists their day so far (from their routine, with times), the chats the
      player set up today, and what they do while watched. A wheel, a drag,
      a swipe, Esc, the card's close button or leaving Home ends it. The one
      being followed is kept in the cast.
20. **Small life and working buildings** (F.6, F.7). **Built** (2026-11-17)
    in `js/home-ambient.js` (`KWAmbient`; proofs `verify/ambient_proofs.js`).
    Looks only: it never calls the server. **The lamplighter** comes with
    decorating (step 23), when there are lantern posts to light.
    - **Small life:** a puff of smoke from each chimney of a building with
      someone in it, and from homes in the evening and at night when someone
      lives there; fireflies at dusk and at night (not in winter or the wet);
      butterflies by day in spring and summer; leaves on the wind in autumn
      and seeds in spring and summer. No birds, cats or pets.
    - **Working buildings:** with someone inside, the forge mouth glows and
      throws sparks, the Workshop puffs sawdust, the Tavern's windows flicker
      at dusk and at night; around midday (12:30 to 15:00 game time) a few
      more villagers choose the Market for their errand. A broken building
      shows none of it.
    - **Sound:** the Smithy, Tavern, Market and Workshop each have a quiet
      loop, louder as the view nears and following the sound-effects volume.
      The four files are the owner's to add (`ART_GUIDE.md` §8, batch I);
      without them the scene is silent.
    - **Where things come from:** `smoke`, `fire` and `dust` points in each
      building's manifest entry (`ART_GUIDE.md`, "The manifest").
    - **Kept small:** at most 28 things in the air; transform and opacity
      only; nothing while Home is closed, the tab is hidden or the player
      asks for reduced motion.
21. **Weather and seasons** (F.5). **Built** (2026-11-17): `lib/weather.js`
    on the server (tests `scripts/weather_test.js`), `js/home-weather.js`
    (`KWWeather`; proofs `verify/weather_proofs.js`).
    - **The roll:** each game day (09:00 UTC to 09:00 UTC) has a word for the
      day (clear, cloudy, rain, or snow in winter) and four six-hour spells,
      seeded by the town and the day. No table and no tick: the same answer
      whenever it is asked. A clear day may cloud over for a spell; a wet day
      is wet for at least one spell and cloudy between, so it seldom rains for
      a whole real day. Chances by season are in `CONFIG.ODDS` (summer 60 %
      clear and 15 % rain; winter 35 % snow). It comes with the town
      (`settlement.weather`), so the scene never asks for it.
    - **Changed from the plan:** F.5 said one roll per day. A game day is a
      real day, so one roll would mean a player who looks in the evening sees
      the same rain as at breakfast; the spells fix that and keep "today's
      weather" as one word for the crier.
    - **Drawn by code for now:** clouds drifting behind the mountains (more
      and greyer in the wet), a grey wash over the world, rain or snow over
      the view, puddles (placed from the day's seed) while it rains and for
      the spell after, a snow cap along the top outline of every building
      (worked out from the picture, once) and a dusting on the meadow while
      snow falls and for the spell after. Blossom in spring and leaves in
      autumn ride the wind (`js/home-ambient.js`).
    - **Villagers** walk a quarter faster and stand about half as long in
      rain or snow. Nothing else in the game reads the weather.
    - **Reduced motion:** nothing falls and the clouds stand still; the wash,
      the caps and the puddles stay.
    - **To check on a real phone:** rain and snow are two large sheets moved
      by transform (one on a phone). In the test browser, which draws without
      a graphics card, they cost about 20 ms a frame on a desktop-sized view;
      on a real device they should cost almost nothing. If a phone stutters
      in rain, drop to one sheet everywhere.
22. **A lost thing each day** (F.8). **Built** (2026-11-17): `lib/lost.js`,
    `/api/lost` and `migrations/0NN_lost.sql` on the server (tests
    `scripts/lost_test.js`); `js/lost.js` (`KWLost`; proofs
    `verify/lost_proofs.js`).
    - **The server decides** what is lost (a basket, a ribbon, a coin purse,
      or a wooden toy, which is always a child's), whose it is, whether it
      has been found, and what finding it gives: the owner +3 happiness and
      the town 15 food (the basket) or 3 to 12 wealth, a chronicle line and
      a news line. One row per town per day, made the first time it is asked
      for; the find is taken under the town's lock, so two devices clicking
      at once count once.
    - **Where it lies** is looks: the server sends a seed and the scene
      places it from that, in Town, the Neighbourhood or the Outskirts, on
      open ground (a point under a building is passed over for the next
      seeded one), so every device draws it in the same place.
    - **The hint** is the owner's thought line: "Has lost a ribbon somewhere
      in the Outskirts." The town crier will carry it too (step 24).
    - It is small on purpose, with a glint every few seconds. Hidden in
      Build mode. If the owner has died, it goes to the family and there is
      no happiness to give.
    - Not found by the day's end: it is gone, and the next day has its own.
23. **Decorating and charm** (F.9), and **the lamplighter** (F.6). **Built**
    (2026-11-17): `lib/decor.js`, `/api/decor` and
    `migrations/0NN_decor.sql` on the server (tests `scripts/decor_test.js`);
    `js/decor.js` (`KWDecor`; proofs `verify/decor_proofs.js`). It did not
    wait for the art: each thing is drawn by code until its picture arrives.
    - **What can be placed:** a bench (12 timber), a lantern post (8 timber),
      a flower bed (4 timber), a fence piece (5 timber), a well (30 stone and
      10 timber; two per town) and a pond (20 stone; two per town). Sixty
      decorations per town. Placing is at once (no builders, no wait); moving
      is free; removing gives half back.
    - **How:** in Build mode a Decorate chip beside Build opens a bar along the
      bottom (shut by default, so it never covers the front row of plots;
      changed 2026-11-18). Pick a thing,
      tap open ground (as many times as wanted; Esc or the button again
      stops). Drag a decoration to move it; press it to get Remove. On a
      phone the bar scrolls sideways.
    - **Charm:** the first of a kind is worth its full charm (bench 3,
      lantern 3, flower bed 2, fence 1, well 6, pond 6), each further one
      0.7 of the one before, so variety beats rows of benches. With upkeep
      on, buildings kept sound add up to 10 more. Every 10 charm is +1
      happiness for everyone, to +5. `lib/town_mods.js` adds it, so it shows
      in the town's sources as "🌷 Charm"; the town card and the Decorate bar
      show the line ("Charm 23: +2 happiness for everyone (7 more for +3).").
      One of each kind is 21 charm (+2); +5 takes about four of each, or
      three of each with every building sound.
    - **The scenery:** once the player has placed a bench, lantern, fence,
      well or pond of their own, the automatic scatter of that kind is left
      out (`js/home-ground.js`). Meadow flowers stay.
    - **The lamplighter:** when evening falls while Home is open, one free
      villager (an elder if there is one out) walks to each lantern post in
      view, nearest first, and lights it; opening Home later finds them lit;
      at dawn they go out. If nobody is free they come on by themselves. The
      engine got one new hook for this, `KWCast.playScript(id, steps,
      prefer)`, which steps 24 to 26 use too.
    - **Villagers use them** (2026-11-17): a bench is a place to sit a while
      (9 to 18 seconds), a flower bed, the well and the pond are places to
      stop, and nobody walks through the well or the pond: a step that would
      land in one slides round it by the shorter way (`stepRound` in the
      engine, which also goes round the big scenery props). There is no
      sitting animation yet: they stand at the bench.
    - **Left for later:** festival and paid decorations (they must never be
      worth more charm than these).
24. **The town crier** (F.11) and **photo mode** (F.10).
    **The town crier is built** (2026-11-17): `js/crier.js` (`KWCrier`;
    proofs `verify/crier_proofs.js`). It reads only; nothing on the server.
    - **In the scene:** at dawn and at dusk, in Town, one free villager (an
      elder if there is one out) walks to the Guild Hall and stands by its
      steps with a bell over their head; the bell carries a mark when the
      chronicle has something the player has not seen. A click on them opens
      the news instead of their menu. They go when the hour passes.
    - **The news:** today (the weather by spell, anything lost and roughly
      where, what is being built and how far along, the upkeep line, the
      charm line), then who was born and who died, then the rest of the last
      day's chronicle, newest first, each with how long ago and a mark on
      what is new.
    - **At any hour** the same window is on the Guild Hall's menu ("Today's
      news"). The building menu took a general `extra` list for this.
    - **"Seen"** is kept on the device (it changes nothing in the game), so a
      second device shows its own marks.
    - The engine's script hook grew: a step can be `door: key` ("walk to that
      building's door"), and a script can answer a click (`opts.onClick`).
    **Photo mode is built** (2026-11-17): `js/photo.js` (`KWPhoto`; proofs
    `verify/photo_proofs.js`). Nothing in the game changes and it never talks
    to the server.
    - **On screen:** a 📷 Photo chip on Home. While it is on, the town card,
      the season card, the chips, nameplates, bubbles and marks step aside,
      nothing opens on a click (the view still pans), and a bar offers the
      time of day (dawn, day, dusk, night), the weather (clear, cloudy, rain,
      snow), Save picture and Done. The choices are looks held on the device;
      Done, Esc, the chip or leaving Home puts the real hour and sky back.
    - **The picture** is painted on a canvas by our own painter (no library):
      every picture, drawing and sprite in the world in the page's stacking
      order, then the evening's tint (multiply), the lit windows and lantern
      light (screen), rain or snow, and the town's name in a corner. It is as
      sharp as the screen up to twice, and at most about eight million
      pixels. A phone shares it (to Photos, a message); a computer downloads
      `kindlewood-<town>-<date>.png`.
    - **The cost of our own painter:** it knows the scene's parts by name
      (`kindOf` in `js/photo.js`). Pictures, canvases, drawings and villager
      sprites are found by themselves; anything new that is drawn with CSS
      alone (a new kind of particle, say) must be added there or it will be
      missing from photos.
    - **Names** (2026-11-17): the bar has a Names button. With it on, the
      building nameplates and the villagers' name tags are in the picture
      (plates painted last, so the night does not dim them; a villager's tag
      stays with the villager, so a building in front still hides it). It is
      the photo's own setting: the player's Names choice comes back on Done.
      The cracks on a worn building and the boards on a broken one are
      painted too.
25. **A visiting merchant** (F.13). **Built** (2026-11-17): `lib/merchant.js`,
    `/api/merchant` and `migrations/0NN_merchant.sql` on the server (tests
    `scripts/merchant_test.js`); `js/merchant.js` (`KWMerchant`; proofs
    `verify/merchant_proofs.js`).
    - **When:** one visit in every four game days, on a day seeded by the
      town (never two days running, never a week without, and not like
      clockwork). No table and no tick: the day is worked out. The visit
      lasts that game day; the cart leaves at dawn.
    - **What:** three or four trades seeded by the town and the day: a sale
      (goods for wealth at 1.25 of the going rate), a purchase (goods for
      wealth at 0.8 of it), a swap (goods for goods, 1.2 by worth), and half
      the time a fourth. Food, timber, stone and iron only. Sizes grow with
      the town's tier (about 30 wealth's worth in a Camp to 160 in a City).
      Each can be made once; the only thing stored is which have been.
    - **In the scene:** a cart stands in Town in the first lane that is
      clear, with a badge counting the trades left. Clicking it opens them.
      Drawn by code until its picture arrives (`ART_GUIDE.md` §8, batch Q).
    - **News:** the first look of a visit puts one line in the town's news
      ("A travelling merchant has set up a cart in town"). The crier's news
      says the merchant is here, or how long until they come.
    - **Dev Tools → Life:** "Call the merchant today" (and "Send them away"),
      for testing; it sets `settlements.merchant_day`.
    - **Why it cannot be farmed:** the gain on every trade is under half its
      worth, each is once per visit, and the visit is once in four days; a
      second device sees the same cart with the same trades taken.
26. **Events in the scene** (F.12). **Built** (2026-11-17):
    `lib/moments_scene.js` on the server (tests
    `scripts/scene_events_test.js`); `js/scene-events.js` (`KWSceneEvents`;
    proofs `verify/scene_events_proofs.js`). They are ordinary moments: the
    daily budget, the cap, a cooldown, a timer and a default, with
    `subject.scene` telling the scene what to show. Each still has its card
    and its dialogue.
    - **A fire** (3 hours, at most every 6 days): flames and smoke on one
      building (never the Guild Hall, never something already broken), with
      an alarm to press. A bucket chain costs nothing and saves it three
      times in four (the helpers +3 happiness); the fourth time a little
      timber goes into mending it and, with upkeep on, the building loses 30
      health (never broken outright). Pulling down the roof always works and
      costs that timber. Default: the bucket chain. With the chain, four
      free villagers line up from the player's well or pond (or the lane) to
      the building while the fire dies down.
    - **A lost child** (6 hours, at most every 5 days): the child hides in a
      bush somewhere in Home (seeded, as a lost thing is) and is not in the
      cast while lost. Clicking the bush is the good ending (the child +5,
      the parents +3); that option is marked `scene: true` and is not offered
      in the dialogue, which says roughly where to look. Or call a search
      (always works; every grown villager −1), or wait (seven times in ten
      they come home; else the child −8 and the parents −5). Default: the
      search.
    - **A runaway cart** (2 hours, at most every 4 days): a small cart rolls
      a short way up and down a lane in Town. Clicking it (or "Stop it" in
      the dialogue) saves its load (15 to 60 food by tier); one time in four
      the catcher is bruised (−5 happiness), else pleased (+3). Let it go and
      nobody is hurt but a little timber is lost. Default: let it go.
    - **Review notes.** (1) F.12 said the server decides how long they last;
      these are much shorter than other moments (which last a day), so the
      default will often be what happens and the chronicle will say "Nobody
      sent word, so…". The outcomes were kept mild for that reason. If that
      reads as nagging in play, lengthen `*_HOURS` in `CONFIG`. (2) They
      share the three-a-day budget with every other moment, so each one
      shown is one family or year moment not shown; their weight is 2 (most
      are 2 or 3). (3) Finding the child is a click the server cannot check,
      as with a lost thing: the gain is small and once per moment.
27. **A steady cast, and walking after someone** (§3.3). **Built**
    (2026-12-07) in `js/villager-engine.js`, from the owner's report: people
    "swarm in hordes", and someone who walks off to the Outskirts is not
    there when the player goes after them.
    - **What was wrong.** Each time anyone in town started or ended a break,
      the whole cast was chosen afresh, and everyone not chosen again walked
      off by the signpost, whether or not they were going anywhere. A town
      of 80 has 55 people with a working day and 287 such changes a day, one
      about every two minutes. So every two minutes about two thirds of the
      street left together and as many newcomers arrived. And a townsperson
      seen walking out toward the Outskirts was never there: they had only
      left the cast.
    - **What changed.**
      - `pickCast` takes `keep` (whoever is out) and `last` (people just
        seen elsewhere). `recast` passes both.
      - `leave(v, why, to)`: the signpost only for someone bound for another
        part of town (`wayOut`), and a note of who is on the way where
        (`S.transit`, two minutes).
      - On opening a part of town, `arrivals` brings those people in by the
        signpost, 1.1 s apart, none more than 6 s after the player.
      - Newcomers to a scene already open arrive 1.2 to 3 s apart.
      - `remember()` keeps each part of town as it was left (`MEMO`).
      - `rotate()`: the one who goes in stays in, off stage (`OFF`), and
        does not count toward the cap.
      - `drop()` removed a villager from the list by id a third of a second
        later. Someone who came straight back (or arrived in the next part
        of town) was a new figure with the same id, and was removed with the
        old one, leaving a figure standing that could not be clicked. It now
        removes only its own.
    - **Measured** (Playwright, 1400 × 900, a town of 80, Town in the
      afternoon, the game clock at four times its speed so that breaks come
      round often, four minutes):

      | | Before | After |
      |---|---|---|
      | Cast replaced when the clock moves on 7 minutes | 8 to 11 of 14 | 0 or 1 |
      | Different people seen in four minutes | 50 | 17 |
      | Most walking out at once | 17 | 1 |
      | A group of three or more standing together | 69 % of the time | 25 % |
      | Someone else within 70 px | 47 % of those out | 32 % |

      Followed from Town: the villager reaches the Outskirts' signpost about
      20 s after setting off, walks to their workplace and goes in, and Who's
      here lists them. Town, then the Outskirts, then Town again: 14 of the
      same 14.
    - **Found, not changed** (for the owner to decide):
      - The Outskirts are quiet by rule. An Outskirts worker is there only
        while at work, and at work means inside, so about 4 of 14 are ever
        out of doors. Work that is done in the open (the field, the log
        pile, the riverbank) would be seen if those jobs worked beside their
        building, as builders do at a site.
      - People walk far more than they stand: about 5 walking for every 1
        standing. A stand lasts 3 to 10 s and a walk can cross the whole
        town (2,600 px at 40 px a second). Nearer errands and longer stops
        would calm it.
      - What still bunches people is meant to: a chatting pair, a family
        walking together, the Market at midday, a villager waiting with a
        moment.
    - Proofs: `verify/scene_proofs.js` §35 (17 checks).
28. **People, and Find in town** (§2.1, §3.3). **Built** (2026-12-07), from
    the owner's report: "no real easy way to edit your citizens without
    finding them and clicking them in the town", and a Families screen where
    "30+ family names" are "a burdensome block to manage".
    - **What was wrong.**
      - The roster of every citizen ("Your People") still existed, but
        nothing on Home led to it.
      - In a family tree only the dead could be pressed. The living could
        not.
      - Every settler founds a family line. A test town of 80 people had 66
        cards, 55 of them one person each, in a list 2,906 px tall with no
        search and no order to choose.
    - **A People button on Home** (`js/places.js`, first chip). It opens the
      Families window on a new **People** tab.
    - **The People tab** (`js/families.js`). One row per living citizen:
      - a star (the same star as the citizen picker: starred people are
        listed first everywhere);
      - their face, name, stage, age and family; "no home" if they have no
        bed. Pressing it opens their profile;
      - their job, as a picker in the row. It is the profile's own call
        (`updateCitizenRole`), so a refusal says why. A child, a youth,
        someone away and someone trading have words instead of a picker;
      - happiness and health, coloured when low;
      - **Find in town**.
      Above the list: a search (name, job or family), an order (name,
      oldest, job, family, least happy, least healthy, highest level) and
      chips that say how many and list only those: No job, Children, Elders,
      No home, Away. A chip with nobody in it is left out. "Stats table"
      opens the old roster with every stat in columns.
    - **Find in town** (renamed **Locate** in step 32, which also changed
      what it does: nobody is fetched any more, and
      `KWFamilies.findInTown` is now `KWFamilies.locate`.)
      (`KWCast.find(id)` in `js/villager-engine.js`;
      `KWFamilies.findInTown(id)` closes the windows and goes Home). Home
      opens on that person with their menu open, as if the player had walked
      the town and pressed them:
      - on the street: the view centres on them;
      - indoors: they step out of the door first, as from Who's here;
      - in this part of town but not in the cast: they join it (someone else
        walks indoors to make room);
      - in another part of town: the view goes there first;
      - someone with a moment waiting opens their moment, as a press does;
      - someone playing the town crier is picked out of the part;
      - someone away from town cannot be found. A line says where they are
        and nothing closes.
      It asks the server nothing. It gives up after 12 s. The citizen's
      profile has the same button, so it works from every list.
    - **A profile opened from the Families window** closes that window and
      brings it back when the profile closes: same tab, same family, same
      place in the list. The profile is an older kind of window that sits
      under the new ones, and stacking it on top broke the keys (Escape and
      Tab belong to the window underneath). `closeCitizenProfile()` now
      tells the page it closed (`kw:profile-close`); pressing "Lives in…" or
      Find in town says the player moved on, so nothing comes back.
    - **The Family lines tab** (`js/families.js`). Three groups:
      - **Families**: lines of two or more living people, and lines of one
        that have a history (someone remembered, an heirloom, a second
        generation). These are the cards, as before;
      - **On their own**: lines of one with no history. Each is a small
        button (face, name, stage, age, job) that opens that person;
      - **Lines that have ended**: nobody living.
      A group of more than six starts folded and shows its count. A search
      (family name, or the name of anyone living in it) and an order
      (largest, oldest, name, most generations). A search unfolds the
      groups it finds people in. Only the list is drawn again while typing,
      so the field keeps the cursor.
    - **The tree.** A living person opens their profile. Enter and Space
      work on people in the tree (they did not for the dead before).
    - **Measured** (Playwright, the same 80-person town, 1400×900):

      | | Before | After |
      |---|---|---|
      | Family lines: cards | 66 | 11, and one folded group of 55 |
      | Family lines: height of the list | 2,906 px | 740 px (the window shows 612) |
      | Ways from Home to the list of citizens | 0 | 1 (People) |
      | Find in town, 27 citizens in turn from their profile | n/a | 27 found, each in about a second |

      Find was also tried from the Outskirts to Town, from Town to the
      Outskirts and from the Neighbourhood, and on a phone (390×780).
    - **Not changed (for the owner to decide).**
      - Every settler still founds a line of their own on the server. The
        list only folds them away.
      - The old roster ("Your People") is still what the Tavern, the build
        panel and First steps open. They could open the People tab instead.
      - The People chip changes the rule in §2.1 that Home has no list
        buttons. It is one line in `TOOLS.home` to take out.
    - Proofs: `verify/life_proofs.js` §7 (24 checks), `verify/scene_proofs.js`
      §36 (16 checks), `verify/nav_proofs.js` 2c.
29. **Work done outdoors, and a Who's here that lists the whole staff**
    (§2.2a, §3.5a). **Built** (2026-12-08), from the same review.
    - **What was wrong.** Every worker spent the working day inside their
      building. The Outskirts are all workplaces, so by day most of the cast
      was indoors and the place looked empty. A worker could be found only by
      luck: Who's here listed the few the scene had put inside, and nobody
      else.
    - **Work outdoors** (`js/villager-engine.js` `OUTDOOR`, `WORK`,
      `workSpot`, `startWork`, `workStep`). Six trades are worked outside, as
      builders already work at a site:

      | Job | Where | Bubble | Follow says |
      |---|---|---|---|
      | Farmer | a field beside the farm: six places in two rows, the back row in the gaps of the front | 🌾 | Working in the field |
      | Woodcutter | either side of the lumber camp's door, with a puff of dust | 🪓 | Chopping wood |
      | Fisher | the near bank of a pond if the town has one, else beside the fishing post | 🎣 | Fishing |
      | Forager | walks the meadow: the nearest of a few places that is a fair step away, a few seconds at each | 🍄 | Foraging |
      | Guard, archer | a post either side of the watchtower door, facing out, for a long while | none | Standing guard |

      A spell of work lasts 12 to 26 s. Then they pick again: most go on
      working, about one time in seven they go indoors for a while. Breaks
      are as before (§3.5a). At night and in the rain all work is indoors.
      Miners, smelters, scouts and every town trade stay indoors.
    - **Who is on screen.** The cast (§3.3) now seats outdoor workers on
      shift before families, after the people it must keep. They are taken
      one from each workplace in turn, at most three from any one, and four
      seats are always left for everyone else. Those already in the scene
      stay first, so the cast is still steady. When the Outskirts open they
      are already at their places, not walking to them.
    - **Who's here** (`js/building-menu.js` `whoHtml`;
      `KWCast.inside(key)`, `KWCast.staff(key)`, pure `staffNow`). Two lists:
      - **At the …**: everyone on shift there now, in the cast or not, with
        "working", "working outside" or "on the way in";
      - **Also work here**: the rest of the staff, with why they are not:
        "on a break", "off work", "on an errand in town", "about town" (an
        elder), or where they are if away from town.
      Pressing any name runs Find in town (step 28) without closing Home. The
      view moves only if they are off screen or in another part of town.
      Someone away from town gets a line saying where, and the list stays.
      The count on the button is the first list.
    - **Measured** (Playwright, the same 80-person town, the Outskirts at
      16:00 game time, 90 s, a cast of 14, 1400×900):

      | | Before | After |
      |---|---|---|
      | Out of doors, on average | 4.0 | 8.6 |
      | Indoors, on average | 10.0 | 5.4 |
      | Of those outdoors, at work | 0 | 5.7 |
      | Time with three or more within 70 px | 0 % | 7 % |
      | Largest group seen | 2 | 3 |
      | Workers reachable from their building | only those inside | all of them (41 of 41 in the test town, nobody listed twice) |

      Town at the same hour is as before (7.5 outdoors, 9 % of the time in a
      group of three). A first try that seated every outdoor worker put a
      group of three or more on screen 94 % of the time, which is why the
      cast takes them by turns.
    - **Not changed (for the owner to decide).**
      - Guards stand post outside the watchtower. This was not asked for. It
        is two lines in `OUTDOOR` to take out.
      - The list's heading is "At the Farm" where it was "Inside the Farm",
        because some of them are in the field.
      - The count on Who's here is larger than before: it counts everyone on
        shift, not only those the scene had drawn indoors.
      - There is no work animation. Workers stand at their place with a
        bubble. Tools and swings need art (§2.6).
      - A fisher needs a pond decoration (§F.9) to stand at the water. With
        none they stand beside the fishing post.
      - It is cosmetic, as the whole engine is. Nothing changes output.
    - Proofs: `verify/scene_proofs.js` §37 (28 checks).
30. **Needs you** (§2.1). **Built** (2026-12-08), from the same review.
    - **What was wrong.** Home did not say who needed the player. Someone
      with no job or no home looked like anyone else in the scene, and the
      only way to learn of them was to open the list and filter it.
    - **Who needs the player** (`js/families.js` `NEEDS`, `needsOf`,
      `needs`, all pure). Three reasons, the ones the player can mend:
      - **no job**: grown (an adult or an elder), at home, idle. Elders
        count, as in the old settlement panel: they still work. Children,
        youths and anyone away do not;
      - **no home**: no bed;
      - **unhappy**: happiness at 45 or under, where it turns red in every
        list.
      Someone with two reasons is counted once in the total.
    - **The line on Home** (`needsChipHtml`; the slot `#kwn-slot` in
      `js/context.js`, under the town card and above the builders' line).
      "Needs you 12", then "9 no job · 2 no home · 2 unhappy". The heading
      opens all of them in the People list. Each count opens only its own.
      A reason with nobody is left out. With nobody at all the line is not
      drawn.
    - **In the People list** (build step 28). Two new chips: **Needs you**
      (second, after Everyone) and **Unhappy**. Under Needs you, people stand
      by what they need first: no job, then no home, then unhappy. A row says
      why on a line of its own: "No home", and for someone unhappy what
      weighs on them most, "Unhappy: no housing". That is the largest minus
      among the happiness factors the server already sends. No job is not
      said: the job picker beside it reads Idle, and a job is given there.
      Find in town is on the row as before.
    - **It keeps up.** `js/citizens.js` says when the citizens change
      (`kw:citizens`: a load, a new job). The line, the count on the phone's
      chip and an open People list are drawn again, and only if the numbers
      changed. An open job picker is never drawn over.
    - **On a phone** there is no town card. The People chip carries the
      count ("People 11") and opens on the Needs you list. The line is also
      in the Town window.
    - **Checked** (Playwright, the 80-person town, 1400×900 and 390×780):
      the line read 12 (9 no job, 2 no home, 2 unhappy); the list held the
      same 12; a job given in the list took one from every count at once, on
      Home too; Find in town from a row opened Home on that person. No page
      errors.
    - **Not changed (for the owner to decide).**
      - Elders with no job count. If elders should be free to retire, it is
        one word in `P_IS.idle`.
      - Hunger and ill health are not reasons of their own. Health only
        falls in a famine, and the hungry show as unhappy with "hungry" as
        the cause. A famine would otherwise put the whole town on the line.
      - Moments are not on the line. They have their own cards on the left.
      - It asks the server nothing new.
    - Proofs: `verify/life_proofs.js` §8 (18 checks).
31. **A calmer street** (§3.5). **Built** (2026-12-08), from the same review.
    - **What was wrong.** In Town about two in three of the people outdoors
      were walking at any moment. An errand with nowhere to be went to a
      random place on the whole meadow, and the town is 2,600 px wide, so a
      walk took 9 to 14 s. Then they stood 3 to 10 s and set off again.
    - **Strolls** (`js/villager-engine.js` `STROLL`, pure `strollPoint`). An
      errand on open ground now goes 60 to 280 px from where they stand. Of
      eight random places it takes the first that fits. About one stroll in
      eight still goes right across town, so people do move between ends.
    - **Named spots** (pure `nearSpots`). A lane, the well, a bench or a
      flower bed is chosen only if it is within 420 px, and then one of the
      three nearest, never the one they stand at. Before, a spot anywhere in
      town was picked, often 500 px off. With a spot in reach half of outdoor
      errands go to one (it was four in ten).
    - **Longer stops.** 6 to 18 s on open ground (it was 3 to 10). At a
      named spot 1.6 times that. On a bench 14 to 28 s (it was 9 to 18).
    - **The Market at midday** (§F.7) draws people from within 800 px, not
      from the far end of town.
    - **Not touched.** Going to work, into a building, to the tavern in the
      evening, home at night, to another part of town, a chat, children,
      builders, outdoor work, speed. Only errands with nowhere to be changed.
    - **Measured** (Playwright, the 80-person town, 1400×900, 120 s each, one
      run each, so within a few points):

      | Town | 13:00 before | after | 16:00 before | after |
      |---|---|---|---|---|
      | Of those outdoors, walking | 62 % | 44 % | 68 % | 43 % |
      | Length of a walk | 284 px | 170 px | 441 px | 182 px |
      | Time a walk takes | 9.4 s | 5.8 s | 14.3 s | 5.3 s |
      | Time standing between walks | 5.3 s | 7.7 s | 5.7 s | 9.1 s |

      The walking left is mostly to somewhere: at 16:00 about 2 on the way
      to a door and 1.2 strolling, against 2.6 standing. The Outskirts are as
      they were (19 % walking): people there are at work. Crowding did not
      get worse: three or more within 70 px 7 % of the time (it was 9 %).
      Find in town still found 26 of 26.
    - **For the owner to decide.** It is a matter of taste. All of it is in
      `STROLL`, `IDLE_MS` and `SIT_MS`: shorter stops or longer strolls make
      the town busier again.
    - Proofs: `verify/scene_proofs.js` §38 (11 checks).
32. **Locate, and where people are** (§2.1, §3.3, §3.5a). **Built**
    (2026-12-08), from the owner's notes on playing steps 28 to 31.
    - **What was wrong.** Find in town fetched the person. Someone indoors was
      pulled out of the door, and when the menu closed they went off on a new
      errand: a drinker left the tavern and never went back. An Outskirts
      worker on a break counted as in Town, so finding them from Town walked
      them in by the signpost. A name in Who's here did the same.
    - **Locate** (the new name everywhere: the profile, the People list,
      help). The view goes to where the person is. Nobody is sent for.
      - Out of doors: the view is on them and their menu opens.
      - In a building: the view is on the building. It glows, and a name tag
        over its door says who is there ("Poppy is at work here", "is at
        home", "is in here"). They stay in and carry on. The tag goes after
        20 s, on the next search, or if they come out by themselves.
      - Pressing the tag calls them to the door with their menu. When the
        menu closes, or the window it opened, they walk back in for the rest
        of the stay they had. Someone the scene did not have (staff at work,
        someone at home) joins it at the door, and is off stage again after.
      - In another part of town: the view goes there first, then the same.
      - No building to show (no bed, on an errand, with the builders): they
        join the cast out of a building. Never in by the signpost.
    - **Who's here.** A name calls that person straight to the door with
      their menu. The player is already at the building, so there is no tag.
      They go back in when let go, as above. Someone working outside is
      picked where they stand.
    - **One answer for where someone is** (`js/villager-engine.js`, pure
      `whereabouts` and `whereText`; `KWCast.whereabouts(id)`). In the scene:
      where the scene has them. Not in the scene: at their workplace in
      their working day, else at home (the Neighbourhood's door in Town,
      their own house in the Neighbourhood). The profile and each row of the
      People list say it in words: "At the Farm", "In the Tavern", "At home",
      "Out in Town", "Working in the field at the Farm", "On an errand in
      Town". Locate goes by the same answer, so the words and the view agree.
    - **The working day decides the part of town** (`atJob`, pure
      `inWorkDay`). An Outskirts worker is in the Outskirts from the start of
      their day to its end, breaks included. Before, each break moved them to
      Town and back. On a break out there they rest beside their workplace:
      within 150 px of its door, or about a third of the time on a bench
      within 300 px (`BREAK`). They come to Town after work. A few are still
      sent on an errand to Town by day (step 27), from the same people.
      The Neighbourhood uses the same rule: workers are away all day.
    - **Starred citizens are always in the scene** when they are in that part
      of town: up to the cap less four (10 on a desktop, 4 on a phone), the
      lowest ids first. They are chosen before whoever is out already, are
      never stepped off by the rotation, and are tried again every 5 s if
      there was no room.
    - **A quick fade** (`js/settlement-view.js` `_svAreaFade`,
      `css/home-scene.css`). Changing between Town, the Outskirts and the
      Neighbourhood, the scene comes up out of a 0.28 s fade. None under
      reduced motion. A redraw of the same part does not fade. (Step 33
      replaced the fade with dark bars.)
    - **The profile.**
      - Locate has its own gold button. It had inherited no colour and came
        out near black. Beside it, where they are in words.
      - Every tab is its picture over its word. The Career tab's mark for
        something new (a path to choose, perk points to spend) is a small
        pulsing dot at the corner of the cap. It takes no room, so the word
        no longer rides up. Pointing at it says what is waiting. On a phone
        the tabs make two rows.
      - A trait says what it is and what it does, on the chip and on hover
        (`GET /api/citizens/meta/traits`, each trait now has `does`; the
        lines were checked against the code that applies them). Earned
        traits say theirs too.
      - The dim lines on Traits, Relationships and Scars are brighter.
    - **The old roster's buttons open the People tab** (`window.openPeople`):
      Assign a Tavernkeep, Choose a builder, First steps, Manage Citizens.
      The stats table is still there, from the People tab's Stats table link.
    - **Measured** (Playwright, the 80-person town, one run each):

      | | before | after |
      |---|---|---|
      | Outskirts, 12:00 to 21:00, 37 looks: people walking off to Town | 133 | 9 (errands) |
      | The same: break spent within 320 px of the workplace | 0 of 0 | 133 of 152 |
      | Locate, 40 citizens in turn from their profile: right place | n/a | 40 of 40 |
      | The same: fetched in by the signpost | some | 0 |
      | Tag pressed, then let go: back in the same building | n/a | 10 of 10, in 1 to 3 s |

      The 19 breaks further off were foragers walking back from where they
      had roamed, and people held by a moment. On a phone Locate was right
      for 40 of 40 too. Three newly starred citizens were in the scene
      within 8 s and stayed; the cast stayed at 14.
    - **For the owner to decide.**
      - Who's here skips the tag. Say so if a name there should only show
        the tag as well.
      - Someone at home is shown at the Neighbourhood's door in Town, not in
        the Neighbourhood scene. It keeps the player in Town. (Changed in
        step 33: Locate goes into the Neighbourhood, to their house.)
      - Three trait descriptions promise something the code does not do:
        Night Worker ("sluggish at dawn": no penalty), Greedy ("but works
        hard": no bonus), Loyal ("lifts the whole settlement": only their
        own mood). The `does` lines say what is real. Either the words or
        the rules should change. (Step 33 changed the words.)
    - Proofs: `verify/scene_proofs.js` §39 (28 checks); §36 and four older
      checks rewritten for the new behaviour.
33. **One place at a time** (§2.1, §3.3, §3.5a). **Built** (2026-12-09),
    from the owner's notes on playing step 32.
    - **What was wrong.** Each part of town worked out its own cast. Someone
      off work could be in Town and in the Neighbourhood at once, and someone
      with a moment open was put in every part, so they seemed to follow the
      player. A Town worker on a break who walked into the Neighbourhood was
      not there when the player followed. Someone not in the scene and off
      work was always said to be at home, even when the player had just seen
      them in Town. Locate on someone at home only showed the
      Neighbourhood's door in Town.
    - **Everyone is in one place** (`js/villager-engine.js` `basePlace`,
      `placeOf`). One answer, the same whichever part is showing. In order:
      1. With the builders: the part the site is in.
      2. A moment is open about them: the part they were in when it opened
         (`pinMoments`). They wait there until it is answered.
      3. Seen going home a little while ago: at home (below). What the
         player saw holds, working day or not.
      4. In their working day: the part their workplace is in, breaks
         included. A few are in Town on an errand (step 27).
      5. The rest of the time (off work, no job, elders): out in Town or at
         home, by stretches of twenty minutes (pure `freePlace`, `PLACE`).
         About 6 in 10 are out by day, 7 in the evening, 5 at dawn, 1 in 8
         at night. Each person's twenty minutes start at their own minute,
         so people come and go one at a time. It is seeded, so a reload
         gives the same answer. Whoever is out at night was out in the
         evening.
      6. A child is where a parent with time for them is.
      Each part's cast is drawn only from the people placed there.
    - **The Neighbourhood's door in Town is the way home**, not a room.
      Whoever walks in leaves Town. They are in the Neighbourhood for the
      next six minutes at least (`PLACE.HOME_MS`), and if the player follows
      they are seen walking from the signpost to their own door. Nobody
      starts a visit to Town inside that door. Someone new to Town who was
      at home walks out of it.
    - **Where someone is, in words.** Before any guess, where they were last
      seen in the part they are in (ten minutes, the scene's own memory):
      "Out in Town", "In the Tavern". Then the working day ("At the Farm").
      Then "At home", or "Out in Town" for someone who is out but not in the
      scene.
    - **Locate.**
      - Someone at home: the view goes into the Neighbourhood, to the
        quarter their house is in, with the view on their house. The house
        window stays shut. They are picked on the street, or their house
        glows with the name tag, as for any building.
      - Someone out in Town but not in the scene joins it out of a building
        (their workplace in their working day), then is picked.
      - Someone still walking in (home from the signpost) is waited for,
        then picked. No name tag goes on a house they have not reached.
      - Follow goes home with them the same way.
      - Someone called to the door and let go is not stopped for a chat on
        the way back in.
    - **Who's here** at the Neighbourhood's door in Town lists everyone who
      is at home.
    - **Changing part of town** (`js/settlement-view.js` `SV_WIPE`,
      `css/home-scene.css`). Nine dark bars cross the scene out of step
      until it is covered. The scene changes behind them. Then they go on
      off the other side. They come from the side the player is going
      towards: the Outskirts are to the right, the Neighbourhood to the
      left. About 1.5 s in all (380 ms a bar, 240 ms between first and last,
      120 ms covered). The scene cannot be pressed while it runs. Asked for
      another part while covering, it opens on the newest. No bars under
      reduced motion, when Home opens where it was left, or when the build
      panel has to open on another part. The white fade is gone.
    - **Three trait descriptions now say what the code does**
      (`citizens.js` on the server): Night Worker "Does their best work
      after dark.", Greedy "Eats more than their share and drives a hard
      bargain.", Loyal "Content here, and stays the course."
    - **Measured** (Playwright, the 80-person town, 15:12, one run each):

      | | result |
      |---|---|
      | Town, the Neighbourhood, the Outskirts, Town again: someone in two casts | 0 |
      | The same: someone in a cast who is placed elsewhere | 0 of 43 |
      | Seen walking home from Town, then Locate: picked in the Neighbourhood | 6 of 6, within 8 s |
      | Locate on three people at home, from Town: in the Neighbourhood, on their house, window shut | 3 of 3 |
      | From the Outskirts, five people just seen in Town: words and Locate agree | 5 of 5 |
      | Locate, 40 citizens in turn: right part of town, the person or their building shown | 40 of 40 (phone too) |
      | Name tag pressed, then let go: back in the same building | 13 of 13 |
      | Someone with a moment open: parts of town they are in | 1 of 3 |
      | Changing part of town, start to clear | 1.45 s |

      At 15:12 the 85 living were placed 46 in Town, 29 in the Outskirts and
      10 at home. At 02:00 Town settled to 6 out of doors in a minute, with
      78 at home. A worker on a break who walks home stays there six
      minutes, then is back where their working day puts them. On a phone
      the bars took 1.43 s. Someone looked for who
      is already walking out of their workplace is picked on the street, not
      shown by the tag (3 of the 40).
    - **For the owner to decide.**
      - Town at night has about 5 people out of doors; it had 2 or 3.
        Nobody sleeps inside a Town building now: at night they are at
        home. `PLACE.OUT.night` sets it.
      - Someone with a moment open waits in the part they were in when it
        opened. That can be the Outskirts overnight. Say so if they should
        always come to Town.
      - Pressing the Neighbourhood building opens the quarter it always
        did. Someone at home in another quarter is seen only when that
        quarter is opened. Locate opens the right one.
      - Who's here at the Neighbourhood's door can be a long list in the
        evening.
      - Changing quarter inside the Neighbourhood does not use the bars.
    - Proofs: `verify/scene_proofs.js` §40 (15 checks), §39 (three more);
      thirteen older checks rewritten for the new behaviour.
34. **A smoother change of scene, Help on top, asleep at home** (§2.1, §3.3).
    **Built** (2026-12-09), from the owner's notes on playing step 33.
    - **The bars, measured.** On a desktop nothing held the page up. On a
      phone four times slower, drawing the new part of town kept the page
      busy for 75 to 100 ms, and about 310 ms for the Neighbourhood. The
      bars began to leave 120 ms after the change, so they left over a busy
      page: in the Neighbourhood for about 250 ms.
    - **What changed** (`js/settlement-view.js` `SV_WIPE`, `_svWhenDrawn`).
      - The bars leave only once the new part is drawn: its pictures in
        view are decoded, then two frames have gone by. Never sooner than
        80 ms (`HOLD`), never later than 450 ms (`WAIT`).
      - A bar now starts at full speed when the button is pressed and lands
        softly. Before, it started slowly, which read as a short wait.
        Leaving, it gathers speed.
      - Each end of a bar has a soft lip 28 px wide, so the edge does not
        strobe on a screen that draws few frames.
      - A little quicker: 340 ms a bar, 220 ms between the first and last.
      - "When the page is idle" was tried and dropped. The villagers move
        every frame, so a slow phone was never idle and the bars always
        waited the full 450 ms.
    - **Measured after** (six changes each):

      | | before | after |
      |---|---|---|
      | Desktop, start to clear | 1.42 to 1.44 s | 1.25 to 1.31 s |
      | Slow phone, start to clear | 1.44 to 1.72 s | 1.32 to 1.57 s |
      | Slow phone: bars leaving while the page is still busy | up to 250 ms | 0 ms (they start 5 to 90 ms after) |

      Asked for two parts in quick succession, it still opens on the
      newest, and no bars are left behind.
    - **Help opens on top** (`js/help.js`, `css/window.css`). Help was drawn
      in an older layer that sits under the newer windows, so the "?" on
      Families and others opened it behind. Help is now a window of its own
      and stacks over whichever screen asked. Closing it leaves that screen
      as it was.
      - The topics are listed down the left, and the chosen one is read on
        the right in a column of comfortable width. Each topic ends with
        the screens it can open and the topics before and after.
      - A search box narrows the list as you type. A word in a title comes
        first. Enter opens the first match.
      - On a phone it is one at a time: the list, then the topic, with
        "All topics" to go back. The "?" on a screen opens straight on its
        topic.
      - Checked from five places on a desktop and a phone (Families, the
        Library, the career tree, Stores, the profile menu): on top each
        time.
    - **Asleep at home** (`js/villager-engine.js` pure `sleepersBy`,
      `syncSleep`; `css/home-scene.css` `.kwv-zzz`). At night a slow
      "z z Z" drifts up from the roof of each house with someone in bed.
      - In the Neighbourhood each house answers for its own beds. Someone
        out of doors, out in Town, at work or away is not counted, so an
        empty house is quiet.
      - In Town the Neighbourhood's door carries one for everyone asleep at
        home. The Outskirts have none.
      - Only at night. It is checked when the cast is made, every five
        seconds and when the time of day turns. Each house keeps its own
        time, so a street does not breathe in step. Under reduced motion
        it is a still "zzZ".
      - Checked at 02:00: 22 of 22 houses with sleepers showed it, none
        wrongly. By day: none.
    - **For the owner to decide.**
      - The windows of a house are lit all night, sleepers or not. They
        could go dark once everyone in it is in bed. (Done in step 35.)
      - Zzz could also show on a Town building where someone is on a night
        shift asleep. Nobody sleeps in Town now, so there is none.
    - Proofs: `verify/scene_proofs.js` §41 (8 checks), §39u updated;
      `verify/help_proofs.js` rewritten (17 checks); one check each in
      `guide_proofs.js` and `onboarding_proofs.js` updated.
35. **Four choices by the owner** (§2.1, §3.3). **Built** (2026-12-09). The
    owner answered the open points of steps 32 to 34.
    - **Dark windows when asleep** (`housesUp`, `.kwh-asleep`). At night a
      house in the Neighbourhood is lit only while one of its household is
      still up and about outside it. Once they are in, its windows and
      their glow go out over three seconds, and the Zzz carries on. At dusk
      every lived-in house is lit, as before. Town buildings are not
      changed. Checked at 02:00: 17 of 22 houses dark, the 5 lit ones each
      had someone still walking home.
    - **Someone with a moment open comes to Town** and waits there,
      wherever they were (`pinMoments`). Before, they waited in the part
      they were in, which could be the Outskirts overnight. They are no
      longer kept waiting for room in the cast, and are tried again every
      five seconds if they were missed (it was found that with a full
      street they did not arrive at all). Checked: in Town and marked
      within 2 s, 5 of 5, from the Outskirts and from home.
    - **A quieter Town at night** (`PLACE.OUT.night` 0.04, was 0.12). About
      3 people out of doors at 02:00 (it was about 6), with 82 at home.
    - **Who's here shows the name tag** (`js/building-menu.js`). A name in a
      building's list now shows the tag over its door, as Locate does. The
      player presses the tag to call them out. Before, the name called them
      straight to the door. Someone working outside is still picked where
      they stand. Checked at five buildings.
    - Also: `docs/ROADMAP_1_0.md` §7 has a note of what to stop publishing
      before going live.
    - Proofs: `verify/scene_proofs.js` §41 (two more: 41i, 41j); 37z, 39p,
      40a and 40i updated.
36. **Drawn icons on Home** (§2.1, §3.3). **Built** (2026-12-09). The owner
    asked for the picture characters (emoji) on Home, the citizen menu, the
    profile and Help to be replaced by drawn icons, and to review the result
    before going wider.
    - **One sprite, one helper.** The sprite in `index.html` had 23 icons.
      It now has 102, all on the same 32 by 32 grid with a 2 px round stroke
      in the colour of the text. `js/icons.js` is new: `KWIcon.html('pin')`
      gives an icon by name, and `KWIcon.rich(text)` turns text into HTML
      with any known picture character drawn. `.kwi` (in `css/main.css`)
      sizes an icon by the text beside it.
    - **Home.** The toolbar (People, Build, Decorate, Names, See through,
      Photo, and the menus of the other places), the town card, the Needs
      you line, the Photo bar, the Following bar and the name tag's pin.
    - **The menus.** Round a citizen (Inspect, Talk to, Praise, Family,
      Apprenticeship, Change work, House, Follow) and round a building
      (Enter, Minimise, Upgrade, Demolish, Who's here, Today's news).
    - **Speech bubbles and floating notes.** What a villager says is still
      stored as a picture character (the checks on it are unchanged). It is
      drawn when it is shown (`setSay`, `floater`). The chat topics that
      the server sends are drawn the same way. Hearts are red, stars gold,
      rain and tears blue-grey.
    - **The profile.** The tabs, the four condition boxes, Lives in, No
      bed, Locate, partner, parents, traits, scars, the family tree, the
      apprenticeship card, heirlooms and the notes about being away.
      `citizenAway()` now returns an icon name and plain words, because the
      words are also shown as "where they are".
    - **People and Families.** Stage marks, the chronicle, mood and health,
      Locate, and the marks for porters, traders and merchants.
    - **Help.** Topic icons. The buttons that open a screen are words only.
      Mentions of marks that have changed were reworded. The first topic no
      longer speaks of the old Settlement panel and Citizens tab.
    - **The account menu** (top right): every row.
    - **Lists of jobs are words only.** A drop-down cannot hold a drawing,
      so the picture characters were removed from the job pickers.
    - **Not done yet, on purpose** (the wider pass, after review): the
      Fire and other event cards, the elder's guide chip, the bell and
      season in the top bar, the phone's More sheet, the Career tree and
      Abilities and Relationships tabs (their marks come with server
      data), happiness reasons, toasts, the map, Stores, the Market,
      quests, clans and dungeons. Buildings without art still show a
      picture character on their sign. That goes when the art is replaced.
    - Checked in a browser on desktop and phone: Home, both menus, the
      account menu, People, Family lines, the profile and three of its
      tabs, Help. No page asked for an icon the sprite lacks. No errors.
    - Proofs: `verify/icons_proofs.js` (new, 21 checks). 18 older checks
      that named a picture character now name the icon.

37. **The owner's review of step 36** (§2.1, §3.3, Part C). **Built**
    (2026-12-09).
    - **Icons have colour.** The owner liked the drawings and found them a
      little sterile. Chosen shapes inside each icon now carry a soft tint
      of their own: red for the heart and fire, green for leaves, gold for
      coin and stars, blue for water, wood and steel for tools. The line
      drawing is unchanged over it. 88 of the 103 icons are tinted; plain
      marks (check, close, back, up) stay plain. A tinted shape in the
      sprite has `class="kw-w"`, a `fill` and a `fill-opacity`. A place can
      strengthen or mute the tint with `--kwi-wash` (the cream menu buttons
      use 0.72). To tint a new icon, add those three attributes to the
      shapes that should hold colour.
    - **The name tag takes its press in the Neighbourhood.** The layer
      there passes presses through to the houses, and the tag inherited
      that, so a press on it opened the house's menu. The tag now takes its
      own press.
    - **Who's here and Zzz agree.** Zzz counted everyone at home. Who's
      here counted only the villagers the scene had drawn indoors, so a
      house could show Zzz and list nobody. Both now read one list
      (`peopleNow`, `inAtHome`): someone is in at home when they live
      there, are in the Neighbourhood and are not out of doors. A house
      with nobody in it has no Zzz.
    - **Long lists come in pages.** Who's here shows eight to a page, with
      the page and the count between two arrows.
    - **Night is less lonely.** Someone still out at night now and then
      walks over to another (`NIGHT.SEEK`), and a chat can start at night
      at a fraction of the day's chance (`NIGHT.CHAT`). Measured over four
      minutes: about 2 chats in Town at night against 16 by day, about 4
      in the Neighbourhood.
    - **Elders with no job are not in Needs you.** They are still listed
      under Elders.
    - **Another quarter.** Pressing a quarter's name in the Neighbourhood
      redrew the houses and left the old street's people standing. It now
      changes as a part of town does: the bars cover the scene, the street
      is drawn under them (`_svSwitchArea` takes `wipe` and `before`), and
      the people are cast again for that quarter (`KWCast.quarterChanged`).
      Children and youths never walk a street alone, so a quarter with only
      children at home by day is empty by day.
    - **A home's name.** The "Its name" section in the house window is
      gone. A pencil beside the name opens a box in its place (any window
      can have one: `editTitle` in `js/window.js`). Enter saves, Escape
      puts the title back. The name is checked before it is sent and again
      by the server (`lib/names.js`, `PATCH /api/housing/:id/name`): 2 to 30
      letters, numbers, spaces, apostrophes, hyphens or full stops, with a
      letter in it; no rude words; no two homes in a town with the same
      name. An empty name gives the home back its family's name (this was
      promised by the old hint and never worked).
    - **The profile's header.** Name, age and career sit beside the
      picture. Under them the facts are one to a line (partner, parents,
      home). Then **Right now** on a line of its own, with Locate beside
      it: talking with someone by name, working at a named building, asleep
      at home, drinking in the Tavern, visiting a shop, visiting a friend
      or family, walking somewhere, thinking (`KWCast.activity`). The line
      keeps up while the profile is open.
    - **Help was read through.** A new topic, Home: your town, covers the
      three parts of town, both menus, the toolbar, day and night, Locate,
      the Right now line, renaming a home and quarters. Directions that
      spoke of the old Settlement panel and tabs now name The Land, The
      Road and The Clan. Willow Huts are homes in the Neighbourhood. Needs
      you says elders are left out. Long dashes were taken out.
    - **Left as it is:** the bars do not cover the buttons over the scene.
      The owner is happy with that.
    - **For later:** town and clan names have no check for rude words. The
      one in `lib/names.js` (`rude`) can be used for them.
    - Checked in a browser: the tag press, Who's here against Zzz on every
      house, the paged list, both quarters by day and night, the rename box
      with each kind of bad name, the Right now line through a chat, and
      the tinted icons on dark panels and cream buttons.
    - Proofs: scene §42 (14 checks), icons §5 (4), help 1k and 1l, life
      (the elder rule). Server: `scripts/neighbourhood_test.js` (the name
      rules and the rename route).
38. **One plan for each villager's day** (Part F, §3.3). **Built**
    (2026-12-10). The owner asked for the villagers' logic to be refined:
    one plan a day for each of them, driven by their needs and bonds.
    - **Before.** Where someone was came from several small rules that each
      looked only at the present hour. A villager could be "at home" one
      minute and "in Town" the next with nothing between. Friends never
      sought each other out.
    - **Now.** Each morning at 09:00 every villager gets a plan for the
      whole day, up to 09:00 the next morning (`js/villager-plan.js`,
      `KWPlan.town`). A plan is a list of stretches with no gaps: asleep,
      at home, at work, on a break, on watch, a meal, an errand, a visit,
      out and about. Each stretch says where (Town, Outskirts,
      Neighbourhood), which building, and who with.
    - The plan is the same on every device and after every reload. It is
      made from the day, the villager and the town as it stands. Nothing is
      saved. A new job, home, building or friendship makes new plans.
    - **A working day.** Breakfast at home, then work. The middle break is
      often lunch in the Tavern. The other breaks are spent by the
      workplace, with an errand now and then. After work: supper at home or
      in the Tavern, time out, then bed. The tavernkeeper starts late and
      closes late. Every third guard has the night watch and sleeps by day.
    - **Needs.** A hungry villager eats at the Tavern more often. A tired
      one sleeps in, goes to bed early and stays home more. An unhappy one
      keeps to themselves. A happy one is out more. Elders rise first and
      may nap after lunch. Wanderers walk more. Night workers keep late
      hours.
    - **Bonds.** Friends, close friends and bonded pairs may meet once in a
      day: a meal in the Tavern, a visit to one of their homes, or a walk
      in Town. The closer they are, the likelier. Both plans hold the same
      meeting at the same time. A couple spends much of their free time
      together. A child goes where a parent with time for them goes, has
      lessons at the Library if there is one, and plays in their own street
      otherwise.
    - The server sends who is friends with whom with the day's social
      state (`friends` in `GET /api/social`, `lib/social.js`): pairs that
      are friends or closer, both alive.
    - **In the scenes.** A villager is in the scene of the place their plan
      puts them. Someone asleep, eating, visiting, at lessons or working
      indoors is inside that building: they walk in at its door and come
      out of the same door when the stretch ends. People arriving for a
      stretch are seen walking in. Builders at a site, moments and the
      short walk home still come first.
    - **Words.** The Right now line, Locate, Who's here and the follow card
      all read the plan: "Having lunch in the Tavern with Hazel", "On the
      night watch", "At home, with Clover visiting". The follow card lists
      the day so far. `KWCast.next(id)` gives what comes next and when.
      The profile shows it under Right now: "Then: Having a meal in the
      Tavern, in about 3 hours".
    - **The engine was split first.** The pure rules moved to
      `js/villager-rules.js` (`KWRules`), the plan is in
      `js/villager-plan.js` (`KWPlan`), and `js/villager-engine.js` keeps
      the scene. The proofs read all three as one text
      (`verify/_engine.js`).
    - **Cost.** Plans for 88 villagers take about 15 ms, once a day. The
      villagers' share of a frame is about 1.1 ms on a desktop and 3.6 ms
      on a phone slowed four times (0.9 and 3.2 before).
    - Checked in a browser at 14:00, 23:30 and 03:00 in Town, the Outskirts
      and the Neighbourhood, with no errors.
    - Proofs: `verify/plan_proofs.js` (69 checks); scene §13, §23, §31,
      §32, §37, §39, §40 and §42 brought up to date. Server:
      `scripts/social_test.js` (the friends list).
39. **Zoom and keyboard on Home** (§2.1). **Built** (2026-12-10). Chosen
    by the owner from a list of ideas.
    - **Zoom.** From 0.75x to 2x, on top of the fit for short screens.
      Never so far out that the world is narrower than the view. Pinch with
      two fingers, or Ctrl (or Cmd) with the mouse wheel; the point under
      the fingers or the pointer stays where it is. Two buttons at the
      lower left (lower right on a phone) go one stop at a time: 0.75, 1,
      1.25, 1.5, 2. A step glides for 170 ms, or is there at once with
      reduced motion. The zoom is kept on the device
      (`kw_home_zoom_v1`).
    - Zoomed in, the scene also moves up and down, clamped on all four
      sides. Zoomed out, the world stands on the bottom of the view with a
      strip of sky above. The villager menu keeps its size at any zoom.
      Follow and Locate also bring the villager into view up and down.
    - **Keys**, only while Home shows and nothing is open or being typed.
      Arrows or WASD move the view. `+` and `-` zoom, `0` is back to 1x.
      Home and End are the two ends of the street. T, O and H are Town,
      the Outskirts and the homes. N is names, Tab walks the buildings
      then the villagers, Esc closes a menu. 1 to 5 stay the five places
      along the top. The map under Home leaves `+`, `-` and `0` alone
      while Home is showing.
    - Lives in `js/settlement-view.js` (`SV_ZOOM`, `_svFit`, `_svZoomSet`,
      `_svZoomBy`, `_svZoomKey`, `_svBindPinch`; for other scripts
      `_svZoomTo(z)`, `_svZoomBy(dir)`, `_svZoomNow()`), `css/home-scene.css`
      (`.sv-zoom`, `--sv-zoom`), `js/help.js` (the Home topic).
    - **Not done.** Run in Chromium only; Safari's pinch is answered in
      code but was not run. The words under a picked villager grow with
      the zoom; only the round buttons keep their size.
    - Proofs: `verify/zoom_proofs.js` (39 checks).
40. **Walking that looks right** (§3.5). **Built** (2026-12-10). Part of
    the owner's ask to refine the villagers' logic.
    - **Before.** A villager walked in a straight line to where they were
      going. Only the well and the pond were stepped round. A walk from one
      row to the other went through a building: the villager vanished
      behind it and came out through its front wall. Starts, stops and
      turns were sudden.
    - **The map** (`js/villager-path.js`, `KWPath.build`). Each scene has a
      small map: the solid part of every building (the lower 70% of its
      picture, less 8% at each side), the well, the pond and other big
      things, and the drawn lanes. The village green is flat and can be
      walked on. The map is made when the scene is surveyed and again only
      when something on the ground has moved.
    - **The way** (`KWPath.route`). A villager takes the shortest way
      round, keeping 8 px from walls. A way turns only at the corners of
      buildings and the ends of lanes, so finding one is cheap (about
      0.2 ms). A step along a lane counts as 0.7 of a step on grass, so
      long trips go by the lanes and short hops go straight. On a lane,
      walkers keep right of the middle (3, 6 or 9 px), so two going
      opposite ways pass each other.
    - **Doors.** A door is in its wall. A villager comes straight out of it
      before turning, and walks straight in. A goal inside a wall that is
      not a door is moved to just outside: nobody stands in a wall.
    - **Pace and turning** (`pace`, `heading`, `facing`). A walk starts at
      about a third of full pace and is at full pace in a quarter of a
      second. A walk that ends in standing slows over its last 22 px. A
      walk in at a door, a chase and the way out of the scene keep their
      pace. The heading comes round over a few frames, which rounds the
      corners. A turn sharper than 135° is made at once. The figure keeps
      the way it faces until the heading is clearly past the line between
      two of its eight ways, so it does not flicker.
    - **The lane between the rows** (`js/home-ground.js` `gapNear`). The
      lane that joins two rows now runs between two buildings of the
      nearer row. In the Neighbourhood it used to run under a house.
    - A goal that moves (a child after a parent) gets a new way when it
      has moved 24 px. Without `js/villager-path.js` the old straight step
      still works.
    - **Cost.** No change that could be measured in the villagers' share
      of a frame, run back to back with the step before (about 3.3 to
      3.8 ms on a phone slowed four times, either way; 1.1 ms on a
      desktop). The map of the largest scene takes about 3 ms to make.
    - Checked in a browser: a minute of walking in Town, the Outskirts and
      the Neighbourhood, every frame of every villager. Nobody was inside
      a wall. No errors.
    - **Stepping aside** (`aside`). A walker with someone within 26 px
      ahead leans to the right of them and goes round. Two meeting head on
      each lean to their own right and pass. Not within 30 px of the goal,
      not into a wall, and not for a chat partner being walked to, a child
      after a parent or a chase.
    - **Not done.** The solid part of a building is a share of its
      picture, the same share for all; a building with an odd shape may
      want its own. Stepping aside is a lean, not a rule that two can
      never overlap: a crowd at one doorstep still bunches.
    - Proofs: `verify/path_proofs.js` (62 checks); scene §38h.
41. **Who is inside, on the sign** (§2.4, §7). **Built** (2026-12-10).
    Chosen by the owner from a list of ideas; it was the first of the
    "later" ideas in §7.
    - A building's name plate says how many villagers are there now: a
      small figure and a number. With the pointer on the building, or the
      keyboard's focus, it names them: "Here: Honey, Poppy and Wick", or
      three names "and 2 more".
    - A home says "At home: ...". When everyone in it is asleep the figure
      is a sleeper's mark and the line says "Asleep: ...". The door to the
      homes in Town counts everyone who is at home.
    - Nobody there: nothing is added to the plate.
    - The list is the one behind Who's here in the building's menu
      (`hereAt` in `js/villager-engine.js`), so the two always agree: the
      staff at work there, callers the day plan has inside (eating, at
      lessons, shopping), and whoever the scene has indoors.
    - The engine reads the signs every two seconds while Home shows, and
      at once after a change of place. Everyone's place is worked out once
      for all the plates. Only a plate that has changed is written.
    - On a touch screen the number shows with Names on; the names are in
      the building's menu under Who's here.
    - Left out of photos. Help's Home topic has a line on it.
    - Lives in `js/home-signs.js` (`KWSigns.words`, `KWSigns.sync`) and
      `css/home-scene.css` (`.kwh-plate-in`).
    - Proofs: `verify/signs_proofs.js` (25 checks).
42. **Drawn icons across the screens and controls** (§2.1). **Built**
    (2026-12-10). The owner liked the icons on Home (steps 36 and 37) and
    asked for them everywhere. Scope chosen by the owner: screens and
    controls. Items, perks, foes and research keep their picture
    characters until the art pass.
    - **Converted.** The page's top and bottom bars, window headers, the
      More sheet and settings. Toasts and confirm dialogs. The windows:
      Events, News and the crier, Season and clock, Stores, Inventory,
      Quests and the board, Battles, Rankings, Market, Merchant, Chat,
      Mail, Clan, Feedback, Online, Community, Help, Tavern and its games,
      Fishing, Research, Crafting, Festival, Wonders, Journeys, Outposts,
      Town tier, Profile, Settings, Build, Dungeons, Raids, Diplomacy,
      Moments, the away report. The world map's markers, badges, travel
      banner and tile buttons. The moon's phases. The People list's star.
    - **57 new icons**; the sprite in `index.html` holds 160. No drawing
      from before was changed. New ones follow the same rules: a 32 by 32
      grid, a 2 px round stroke, tints as `class="kw-w"` with a fill at
      half strength.
    - **Rules followed.** An icon is reused before a new one is drawn.
      Fixed labels use `kwi('name')` (short for `KWIcon.html`). Tables of
      labels hold icon names, not markup. Text from the server or from a
      content table stays as it is and is drawn with `KWIcon.rich(text)`,
      which escapes the text first and then swaps known picture
      characters. Select options, titles and aria-labels hold words only.
      A canvas uses `KWIcon.paint`. Content with no icon of its own gets a
      drawn crate.
    - **Left on purpose.** Item, perk, class, school and ability icons,
      foes, research lanes and projects, recipes, wonders, fish, ores and
      trait icons that come from server data. Building signs with no art,
      clan emblem palettes, portraits, gender marks, the fishing bobber.
      The battle board (`js/tactics.js`, `js/tactics-engine.js`) and
      `js/jukebox.js`: the jukebox page loads them without the sprite, so
      the battle board still shows picture characters. Admin and dev
      tools.
    - `js/day-cycle.js` is unchanged because it must match the server's
      copy. The moon icon is worked out from the phase number.
    - Two source strings keep their character because
      `verify/life_proofs.js` names them (the Beds line in `js/main.js`,
      the family rows in `js/away-report.js`); they are swapped when
      shown. Tidy them when that proof is next changed.
    - Two small changes of wording: the worker picker says "(best fit)"
      where it had a star, and the outposts road line uses a colon.
    - **Seen in passing, not changed:** rows of the citizen list build
      their markup with a citizen's name that is not escaped. Names are
      checked by the server, but it should be escaped all the same.
    - Checked in a browser: about 50 screens on a desktop and Home,
      Market and a toast on a phone. No page errors, no missing icons, no
      markup shown as text. Not opened in the sweep: the career tree, the
      decor window, a chest being opened, card games in play, the fishing
      game, the jukebox page. The world map's markers were proved by the
      draw log, not seen in a picture.
    - Proofs: `verify/icons_proofs.js` §6 (8 checks). `verify/_icons.js`
      gives every proof's sandbox the real `js/icons.js`. The map's golden
      draw log was made again; the only change is four drawn icons where
      there were four characters.

Steps 1 to 9 are the core. Steps 10 to 13 are the Neighbourhood and building
time; step 12 is the only one that changes how the game plays, so it gets its own
review before it is switched on for everyone. Steps 14 to 16 are layers on the same engine: each is a
reader of state the client already has plus a few scripted errands, so do not let
them leak into the engine as special cases. Give the engine one hook, "play this
script with these villagers", and build all three on it.

## 4a. Where the villagers' code lives (as of step 41)

The files load in this order (`index.html`). The proofs read the first four
as one text (`verify/_engine.js`), so a rule can move between them.

| File | Global | Holds |
|---|---|---|
| `js/villager-rules.js` | `KWRules` | Pure rules: who is in the cast, working hours, errands, chat pairs, where to stand. No page, no clock. |
| `js/villager-plan.js` | `KWPlan` | Pure: one plan for each villager's day (step 38), and the words for it. |
| `js/villager-path.js` | `KWPath` | Pure: the map of a scene, the way round buildings, pace, heading, facing (step 40). |
| `js/villager-engine.js` | `KWCast` | The scene: surveys the ground, moves and draws the cast each frame, menus, Locate, Follow, moments. |
| `js/home-signs.js` | `KWSigns` | Who is inside, on the name plates (step 41). |
| `js/home-ground.js` | `KWGround` | The drawn lanes and scattered props. |
| `js/villagers.js` | `KWVillagers` | Sprites: sheets, frames, painting a figure. |

A new rule that needs no page belongs in one of the pure files, with its
check in that file's proofs. The engine should only read it.

## 5. Tests

`verify/scene_proofs.js`, pure logic with a fake clock and seeded randomness:

- The cast never includes anyone away or dead, never exceeds the cap, never
  holds a child without a parent, always holds moment subjects.
- Every errand target lies inside the walkable polygon; a door follows a moved
  building.
- Direction row chosen from an angle, for all 8.
- Chat: two free villagers in range pair up; a selected one never does; the
  cooldown holds.
- Selecting stops movement; deselecting resumes it.
- The building routing table: every key in `SV_VISUALS` opens something.
- Missing sheet → mouse; missing direction → mirrored.
- Mood: the emote mix for high, middling and low happiness; never more than two
  at once; a death scene suppresses happy emotes.
- Life events: each chronicle kind maps to a script; one at a time; the queue
  drops beyond three; an old entry (over 10 minutes) plays nothing.
- Town events: the priority order; a raid sends everyone indoors.
- A steady cast (§35): with the same town the cast does not change whatever
  the dice; a change replaces only the one it concerns; nobody is in two parts
  of town; who is on the way arrives in order, spaced, within six seconds.
- Locate (§36, §39): what happens next for someone on the street, in a
  building, not in the cast, or in another part of town; the dead and the
  away are not looked for; where someone is, as a place and in words; the
  working day and breaks; the name tag, the call to the door and going back
  in; starred citizens in the cast; the profile's tabs and traits.
- The change of scene and sleep (§41): the bars leave only when the new part
  is drawn; who counts as asleep, and where the Zzz shows.
- Drawn icons (`verify/icons_proofs.js`): every icon that is named is in the
  sprite; text is escaped before its picture characters are drawn; the
  converted screens hold no picture characters.
- Step 37 (scene §42): the tag's press, who is in at home, pages in Who's
  here, night company and chats, another quarter, a home's name and the
  window's editable title, the Right now line. Icons §5: the tints.
- Signs (`verify/signs_proofs.js`, step 41): what a sign says for none,
  one, a few and many, awake and asleep; only changed plates are written;
  a plate drawn again gets its line back.
- Walking (`verify/path_proofs.js`, step 40): what is solid; every way
  between doors and open ground in two real layouts ends at its goal and
  passes through no wall; lanes and keeping right; doors; a walker stepped
  at 60 frames a second arrives, eases in and out and turns smoothly; the
  joining lane runs between buildings.
- Zoom and keys (`verify/zoom_proofs.js`, step 39): the stops and the
  ends, the point that stays put, the clamp on all sides, which key does
  what and when keys are left alone.
- The day plan (`verify/plan_proofs.js`, step 38): every plan covers the
  day with no gaps and is the same each time it is made; breakfast, work,
  breaks and bed; what hunger, tiredness and mood change; meetings sit in
  both plans; couples, children, the night watch; the words for a stretch
  and for a day; how the engine reads it.
- One place at a time (§40, §39u): the place comes from the plan; the way
  home; pinned moment subjects; Locate into the Neighbourhood; the bars,
  their timing and when there are none.
- Work outdoors and Who's here (§37): which trades work outside; the places
  of a field, a pile, a post and a bank, none nearer than 30 px to another;
  a forager's next place; outdoor workers are seated by turns, at most three
  from one workplace; what Who's here says for each case, those here first;
  no work outdoors at night, in the rain or in the Neighbourhood.
- A calmer street (§38): where a stroll goes, how often right across town;
  which spots are in reach; how long people stand; work, doors, the evening
  and the night are as they were.
- Needs you (`verify/life_proofs.js` §8): who counts for each reason; each
  person once in the total; the line and what each part opens; no line when
  nobody is in need; the list's order and what a row says.

Server, `scripts/neighbourhood_test.js` and `scripts/construction_test.js`:

- Every town has a neighbourhood after the migration; old houses sit on
  distinct plots; two houses cannot share a plot; a style the player does not
  own is refused; a style never changes beds.
- `advance()`: no builders, no progress; one builder, one unit a minute; three
  builders, three; an away builder does not count; leftover work carries into
  the next site; nothing exceeds the cap; the queue order is honoured.
- An upgrade keeps the building working; a new building does nothing until
  done; a house gives beds only when done and then people are housed.
- Cancel refunds in full before work and half after.
- Upkeep (`scripts/upkeep_test.js`): enough builders, nothing wears; too few,
  only the uncovered buildings wear, least important first; 5 days to broken;
  worn still works, broken gives nothing; a camp never wears; wear starts at
  once when the last builder is lost; a broken house keeps its beds; repair
  happens when the queue is empty and "Repair now" jumps the queue; an away
  builder covers nothing; with the switch off, health never moves.

Browser check (Playwright, as for the earlier phases): Home at 1400 × 900 and
390 × 844, no page errors, the chips are gone, a building click opens its
screen, a villager click shows four buttons.

## 6. Things to hold back on (review notes)

- **Do not redraw everything at once.** Villagers, then buildings, then the
  backdrops (there is one set of four layers per biome). The style test in
  step 2 exists so no art is made on a guess.
- **Pixel size must match.** A building drawn at a finer or coarser pixel grid
  than the villagers will look wrong however good it is. Fix the grid first:
  one art pixel is one screen pixel at 1×.
- **Eight directions is more than this scene needs.** The town is seen from
  the side, so most walking is east, west and the four diagonals. For the six
  species still to make, E, NE, SE, N and S (five rows, mirrored for the rest)
  would be enough if generation time matters.
- **No pathfinding, no collisions, no server sync** in the first version. They
  cost a lot and nobody will notice their absence at 14 villagers.
- **Do not make the scene the only way in.** Keep the list in the profile menu.

## 7. Ideas that tie in later (not in this build)

- **Who is inside.** A building's nameplate lists who is in there now.
  Built in step 41.
- **Travellers.** A visiting figure walks to the tavern when a visitor moment
  is open.
- **Seasons and weather**: snow on roofs, lanterns at night, rain.
- **Dance and cheer animations** per species, if the owner wants more than the
  hop-and-turn.
- **Pets and wildlife**: a bird on a roof, a butterfly, a cat by the tavern.

## 8. Answered by the owner (2026-11-15)

1. Moment markers: **in this build.**
2. One Build mode replacing Edit: **yes.**
3. Sprites: **one GIF per direction**; the packer makes the sheets.
4. Outskirts: **villagers from the start.**
5. Mood emotes, dancing, life events and town-wide events: **yes, all in.**
6. House placement: **snap to a grid of plots**, and allow for several
   neighbourhoods later.
7. No builders: **nothing gets built.**
8. Build times: **short** (minutes, to about 2 hours).
9. Several sites: **a queue**, in the player's order.

10. Idle builders: **they maintain the town** (Part E); no gathering. Buildings
    have health and break without upkeep. Repairs cost no materials for now.
11. Work animation and construction-site art: **the owner will make them
    later**; placeholders until then.
12. House styles: **the owner will make four new sets**; the four names in C.4
    are stand-ins.
13. Broken houses keep their beds: **yes.** Worn buildings work fully and only
    broken ones stop: **yes.** 8 buildings per builder and 5 days to break:
    **yes**, as starting numbers.
14. The 3-day grace period for upkeep: **dropped** for now.

Nothing is open. Questions that come up while building go to the owner.
