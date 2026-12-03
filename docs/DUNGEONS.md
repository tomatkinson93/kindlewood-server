# Dungeons (design spec)

> **Combat is changing (2026-11-20).** Dungeon fights are becoming tactics battles on a board (`docs/TACTICS.md`, Phase 3). From 2026-11-21 a dungeon started from Dev Tools is fought that way by default (`dungeon_runs.combat = 'board'`); a card run is still possible. The run described here stays: the path, rooms, wounds that carry, rests, endings, loot and the generator. The parts about cards and decks are being replaced. **On the board the creatures are replaced too (2026-11-21):** nobody there is a beast on four legs; a dungeon belongs to one of five bands of foes (`lib/tactics_foes.js`, `docs/TACTICS.md` §4), and each creature named in this document has a foe that stands in its place. **Phase 3 is finished (2026-11-22):** a dungeon made for the board has fewer fights (a route has 2 to 3 at green, up to 5 to 7 at purple), a rest there gives back half, a foe leaves what it carried, and the fallen lie on the board until a heal or a rest stands them up; the numbers are in `docs/TACTICS.md` §5. **The card battles left the dungeons on 2026-11-23** (`docs/TACTICS.md` §8, step 2): every run is fought on the board; decks, the door draft, the card after a fight, honing and the Class cards window are deleted, and wherever this document describes them it describes history. The skull numbers under Dev Tools → Life → Dungeons are now the board's (each skull's foe health and foe power), and a rest gives back half.


Status: **design agreed 2026-11-15 (three rounds of answers), with a fourth round on 2026-11-18. Build steps 1 to 4 are built (§12, §13: step 4, dungeons on the map, on 2026-11-25; §14: the first-clear trophy, parties of one to four and bands that stay home; §15: the walk there and home, both on 2026-11-26); the rest is not. On 2026-11-19 the door draft (§3.4) was replaced by a deck for each citizen: `docs/DUNGEON_CLASS_DECKS.md`.** Classes, cards, creatures, events, treasure and the numbers behind the difficulty table are in `docs/DUNGEON_CONTENT.md`. The roadmap placed dungeons after the remaining 1.0 phases; the owner brought them forward on 2026-11-18. They are started from Dev Tools only and stay behind the switch `dungeons.on` until they are ready for players. The same file is in both repos.

## 1. What a dungeon is

A short chain of rooms that one party of citizens walks through in a single run: fights (the existing card battles), events, rests and treasure, ending in a boss. The party's wounds carry from room to room, and after every room the player chooses to press on or turn back.

Two sources, one engine:

- **Map dungeons** appear on free tiles of the world map, stay for 72 hours and are then replaced by a new one somewhere else. They are generated.
- **Quest dungeons** are started from the quest board. Some are hand-written story dungeons; some use the generator.

Rules that hold everywhere:

1. **Difficulty is shown before the party sets out**, and it is fixed per dungeon. It never scales to the player.
2. **Manual play only.** There is no auto-resolve for dungeon battles.
3. **One player controls the party.** No clan or multiplayer dungeons for now (revisit much later).
4. **The deck is drafted at the door.** Each run starts by drafting a deck from the town's unlocked cards (§3.4). The home deck is not used in dungeons.
5. **It writes back to the family.** Every run leaves chronicle lines, and events test careers and traits, so this is not "combat as a separate game" (roadmap §4).

## 2. Decisions made (2026-11-15)

| Question | Decision |
|---|---|
| Who can clear a map dungeon? | Every town that can reach it, **once per town** per dungeon. All towns see the same layout. |
| Losing a run | **All loot from the run is lost, and every citizen in the party rolls on the injury table.** |
| Deck | **Drafted on entry** from the town's unlocked cards: three random cards are shown, the player keeps one, and this repeats until the deck is full (§3.4). This replaced the earlier answer, "home deck". |
| Floors | Depends on the difficulty (§4). |
| Difficulty | Fixed per dungeon, shown as a coloured skull (§4). |
| Farming limit | Once per dungeon per town. No daily cap, no entry cost. |
| Quest dungeons | A mix of story dungeons and generated ones. |
| Clan dungeons | No, for now. |
| Party size | **Required: exactly four citizens** for every dungeon, to start with. Simulated runs one citizen short almost never clear. |
| Boss resistance to control | Depends on the boss; shown on the dungeon card (`docs/DUNGEON_CONTENT.md` §4). |
| Classes | First release: Guard, Archer, Wizard, Hearthkeeper. Each class has a building (Hearth Shrine from Village tier, Wizard's Tower from Town tier, the Watchtower for Guards and Archers); upgrading and researching it is the most direct way to unlock its cards (`docs/DUNGEON_CONTENT.md` §3.2). |
| Green difficulty | About a 90% clear rate for sensible play, not a certain win. A town always has four free adults, so green needs no tier gate. |
| Auto-resolve | Never. |
| When | After the remaining 1.0 phases. |
| Turning back | Keeps all loot; only citizens who went down roll for injury. |
| Deaths | The normal injury table applies at every skull colour, green included. |
| Blessings and curses | Yes: events can give run-only ones (§5.2). |
| Citizens who go down | They stay down but are **brought into every later fight**, so they can be healed back up (§3.1). |
| Runs at once | One per town. |
| Supplies | Yes: a party can carry items from the town's stores. An extended part of the release, tied to crafting (§8.1). |
| Deck size | Start at 12 and ramp up with the skull: 12 at green and yellow, 14 at orange and red, 16 at purple. |
| Class cards in the draft | Planned for the class release: when the party contains a class, the draft offers that class's cards, and never cards for a class that is not in the party (`docs/DUNGEON_CONTENT.md` §3.3). |
| "Not for drafts" toggle | Yes: the player can leave owned cards out of the draft pool. |
| Skipping the draft | No: the draft is always required, for now. |
| Revive strength | A healed citizen stands up with whatever was healed. No cap. |
| Supplies in battle | As in For the King: an item can be used in a fight, and it takes that citizen's turn. Between rooms items are free to use. |

Decided 2026-11-18 (the fourth round, when building started):

| Question | Decision |
|---|---|
| Leaving a fight | **A Flee button in every dungeon fight.** Fleeing ends the run: the party keeps half the run loot (half the wealth and half of each kind of item, rounded down) and everyone who went down rolls for injury. A run left idle in the middle of a fight ends the same way. This closes a hole: as first written, an idle run kept all its loot even mid-battle, so a losing fight could be waited out. |
| A citizen who went down and was stood back up | Rolls the injury table **without its fatal band** (crippling at worst). A citizen still down when the run ends, and everyone on a defeat, rolls the full table. Reviving then protects the family, not only the fight. This replaced "the full table for anyone who went down". |
| Event options that test a citizen | **The right citizen is certain.** With the career, trait or stat in the party, the option always works. Without it the option is still offered where it makes sense, with its chance shown as a percentage. No hidden rolls. |
| How the skull's scaling is stored | **One creature list, a multiplier per skull.** Creatures keep one set of stats; each skull's health and strength are tunable numbers (Dev Tools → Life → Dungeons), frozen on each battle. |
| Weak, vulnerable and Focus | **Changed everywhere, for new battles**: weak and vulnerable wear off by 1 each turn, and Focus can be played once per battle. Battles already stored replay under the old rules. Not built yet (§12). |
| Keepsakes | **Yes** (§5.2a): six to eight run-only items that change how a fight starts. Built with events (step 6). |
| Kin and bonds in a fight | **Yes** (§3.1a). Built with events (step 6). |
| Who has cleared it | **Yes**: the dungeon card shows how many towns have cleared a map dungeon and which was first (§6.3). Built with map dungeons (step 4). |
| The draft and the walk | The party sets out and the player drafts while it walks, so the walk is never dead time. |

Decided 2026-11-19 (`docs/DUNGEON_CLASS_DECKS.md`), after the owner asked players of roguelite card games:

| Question | Decision |
|---|---|
| The deck | **One deck per citizen**, from their class's base pack. This replaces the shared drafted deck, deck size by skull, the "not for drafts" toggle and the rule that set aside class cards a citizen could not play. |
| Citizens with no fighting class | A **Villager pack** with one trade card from their job, so any four adults can still enter a green dungeon. |
| At the door | Each citizen keeps **one card of three**. No draft. |
| Cards found inside | After each fight but the last, **three cards, each for a different citizen; the party keeps one**. |
| Healing | A heal is **spent until the party rests**, and a deck holds one of each healing card. Healing proved worth more than anything else when wounds carry over. |
| Where | Dungeons first; quests, camps and raids later, replacing the home deck. |
| Unlocked cards | They **widen what a citizen can be offered**, and the player ticks which of the town's cards are **prepared** (offered) and which are set aside. |
| The Wizard and Hearthkeeper | **Built now, with their buildings.** The owner lifted the 1.0 freeze on new building types for the Hearth Shrine and the Wizard's Tower. |
| Upgrading a card | **Honing** (the game's own word; a honed card is marked ✦): about a third stronger until the run ends. A rest room rests the party and hones a card; after a fight the party may hone a card in place of the one on offer. |
| The skulls | **Retuned for class decks** (§4): orange, red and purple are harder than first set, because a healer and the class cards made them too easy for the party each is meant for. |

## 3. A run, step by step

1. **Find it.** A map dungeon shows only on a tile the player has scouted (`fog_of_war`), and must be within range of the town (as camps are: `ASSAULT_RANGE` in `lib/raid_camps.js`).
2. **Read the card.** Skull colour, number of floors, the kind of creatures inside, the boss's outline and how well it resists control, the level the party should be, and the hours left before it goes.
3. **Choose a party of exactly four** adults who are not busy (`outpost_state.busyReason`), and pack supplies (§8.1). They are busy until the run ends. Setting out uses up the town's one attempt.
4. **Draft the deck** (§3.4).
5. **Walk there.** The party appears on the map as a journey (`lib/travel.js`). Travel is short; the dungeon is the content, not the walk.
6. **Play the rooms.** The floor is a small branching path. The player picks the next room from those connected to the current one.
7. **After each room: press on or turn back.** Turning back ends the run and keeps everything found so far.
8. **The end.** Beat the boss (cleared), turn back (left early), or lose a battle (defeat).

### 3.1 Wounds carry over

Today every battle starts each unit at full health. In a dungeon:

- A citizen's health at the end of one battle is their health at the start of the next.
- A citizen who goes down in a battle that the party wins **stays down**. They are still brought into every later fight, lying down at 0 health: they take no turn and cannot be targeted by enemies.
- **Healing a downed citizen stands them back up** with the health healed, and they act from the next round. This works from a card in battle, at a rest room, from an event or from a supply item.
- A battle is lost when no party member is standing.
- Block, buffs, debuffs and the deck's piles reset between battles. Only health and "down" carry.
- A healed citizen comes back with exactly the health that was healed: no cap.
- A citizen who went down at any point in the run rolls for injury at the end, even if they were healed back up. Stood back up, they roll **without the fatal band**; still down at the end, they roll the full table (decided 2026-11-18).

### 3.1a Kin and bonds in a fight (decided 2026-11-18; built with step 6)

When a citizen goes down, each partner, relative or friend of theirs in the party gets **one extra energy on their next turn**, once per battle. Sending a family together is stronger and risks more of the family at once. It needs an engine change (both copies of the dual-engine files), frozen on the battle like `revive`.

Today a heal does nothing to a downed unit (`card_combat.heal` returns early), and Mend is a starter card, so every town will be able to do this. Reviving is switched on for dungeon battles only, so quest and raid battles play and replay exactly as before.

### 3.2 How a run ends

| Ending | Loot | Injuries | Dungeon for this town |
|---|---|---|---|
| **Cleared** (boss beaten) | all kept, plus the clear reward | only citizens who went down roll | done |
| **Turned back** (between rooms) | all kept (agreed) | only citizens who went down roll | done: no second attempt |
| **Fled** (left a fight) | **half kept**: half the wealth and half of each kind of item, rounded down | only citizens who went down roll | done |
| **Defeat** (a battle lost) | **all lost** | **every citizen in the party rolls** | done |
| **Timed out** (left paused too long, §3.3) | between rooms as turned back; in a fight as fled | as turned back | done |

Injuries are rolled **once, when the run ends**, never per room. The injury table (`lib/injury_table.js`) has a 2% fatal band, so a defeat with four citizens has about an 8% chance of a death. That is the intended weight of losing, and it applies at every skull colour (agreed). A citizen who went down and was stood back up before the end rolls without that band; one still down rolls with it.

Combat skill: a won battle has a 50% chance to raise each survivor's combat skill by one. In a dungeon this is rolled **once per run**, on a kept ending, for citizens still standing, so a nine-fight dungeon does not raise it nine times. Career experience comes from every won fight, as now.

### 3.3 Leaving and coming back

The run is saved on the server after every action, as battles are now. A player can close the game mid-run and resume later.

A run that is left alone ends by itself as **turned back**:

- 24 hours after the last action, or
- when the map dungeon's 72 hours run out (a run in progress gets 2 extra hours to finish).

If the party is in the middle of a battle when this happens, the battle is forfeited as a retreat, not a defeat, **at the price of fleeing** (half the loot; decided 2026-11-18). Being away never costs more than a deliberate flee, and waiting gains nothing over fleeing. Opening the fight again or playing a card counts as an action.

### 3.4 Drafting the deck

> **Superseded on 2026-11-19 by `docs/DUNGEON_CLASS_DECKS.md`.** Every citizen now brings their own deck, built from their class's base pack (a Villager pack for a citizen with no fighting class). There is no draft: each citizen keeps one card of three at the door, and the party keeps one card of three after each fight. The rest of this section is kept as the record of the earlier design; it was never built.

Before the party walks in, the player builds the deck for this run.

- The game shows **three different cards** drawn at random from the cards the town owns (the starter set plus every unlock, `lib/cards.ownedSet`). The player keeps one. This repeats until the deck is full.
- **Deck size: 12 picks** at green and yellow, 14 at orange and red, 16 at purple. Twelve is the current minimum deck; longer dungeons have longer fights and give class cards room. One to two minutes of choosing.
- The same card can be offered again on a later pick, so a deck can hold copies. A new town owns only the nine starter cards, and still gets real choices.
- **Two guards against a dead deck:** the first offer always includes an attack, and the second always includes a block. The player also gets **one re-roll** of an offer per draft.
- **The draft comes after the commitment.** The attempt is used up when the party sets out, so a player cannot look at the offers and back out. The offers come from a seed fixed for this town and dungeon, so reloading the page shows the same three cards.
- **Cards found inside.** Elites, treasure rooms and some events offer "keep one of three" again, adding a card to the deck for the rest of the run.
- The drafted deck lasts for the run and is then gone. The deck builder and the active home deck stay as they are for quests, camps and raids.

Things to watch:

- **Unlocking a weak card would make drafts worse**, because it joins the pool. The "not for drafts" toggle below is the answer to that.
- The draft is a step between "send" and "play". On a green dungeon it is a noticeable share of a 5–10 minute visit. It is always required, for now.

**"Not for drafts".** In the card collection, each owned card has a toggle that leaves it out of draft offers. The pool must keep at least 9 cards, with at least two attacks and two blocks, so the guards above still work.

**Classes (planned).** When combat classes arrive, some cards will need a class ("Requires Wizard"). The draft will offer class cards only for classes in the party, and one card in every offer will be a class card when the party has any. Details and the reasons are in `docs/DUNGEON_CONTENT.md` §3.3.

## 4. Difficulty

Fixed when the dungeon is created. The skull is the map icon and heads the dungeon card.

| Skull | Name | Floors | Fights | Of which | Party of four, expected | Creatures' health / strength | Clears in simulation |
|---|---|---|---|---|---|---|---|
| 🟢 green | Easy | 1 | 3 | boss | villagers, nothing built | +50% / +40% | 94% |
| 🟡 yellow | Moderate | 1 | 4 | boss | novices: a Guard, an Archer, two villagers | +75% / +60% | 77% |
| 🟠 orange | Hard | 2 | 6 | 1 elite, boss | trained, with a Hearthkeeper | +125% / +100% | 73% |
| 🔴 deep red | Deadly | 2 | 7 | 1 elite, boss | trained, all four classes, buildings at level 2 to 3 | +150% / +105% | 38% |
| 🟣 purple | Nightmare | 3 | 9 | 2 elites, boss | veterans, all four classes, buildings at their top level | +200% / +150% | 25% |

These come from simulated runs on the real combat engine. The fights, rests, events and playing time are in `docs/DUNGEON_CONTENT.md` §5 and §6; the health and strength were **retuned on 2026-11-19 for class decks** (`docs/DUNGEON_CLASS_DECKS.md` §6.2, which also shows each skull without a healer). Before that orange was +100% / +80%, red +125% / +100% and purple +175% / +140%; the "Deck" column of the shared draft is gone. Two findings shape the table: today's creatures are much too weak for a party playing cards, hence the large modifiers; and a party one citizen short almost never clears, so every dungeon requires exactly four citizens. The simulated player uses no supplies and cannot stand a downed citizen up, so read the clear rates as a floor.

All numbers are starting values for tuning.

- Between floors there is always a **landing**: a safe room where the player can rest once and is asked plainly whether to go deeper.
- Higher skulls use stronger enemy groups and enemy modifiers (`combat_mods`: `enemy_health`, `enemy_strength`, `enemy_agility`, which already exist and are frozen per battle).
- A green dungeon should be finishable in one 5–10 minute visit. A purple one is meant to take two or three sittings.

## 5. Rooms

| Room | What happens |
|---|---|
| ⚔ **Fight** | A card battle against a group drawn from the dungeon's creature pool. |
| 💀 **Elite** | A harder battle with a guaranteed better find. Shown on the path, so it is a choice. |
| ❓ **Event** | A situation with two or three options, written like a moment (`docs/PHASE_2_MOMENTS.md` §4). Options can test a career, trait or stat of a named party member ("Hazel, a Scholar, can read the runes"). |
| 🔥 **Rest** | Choose one: heal the party part-way, or let two party members talk (a bond, and a chronicle line). |
| 🎁 **Treasure** | Loot with no fight. Sometimes trapped (an event). |
| 👑 **Boss** | The last room. Always known in advance from the dungeon card. |

Event rooms reuse the moments definition shape (text, options, a `choose` function, a chronicle line) but not the moments table or its daily budget: they belong to the run and are answered on the spot.

### 5.1 The path

- Each floor is a grid of 3 lanes by N steps. Each step has 1–3 rooms; each room links to 1–2 rooms in the next step.
- Rules for the generator: the first room is always a fight; never two rests in a row; an elite never before step 3; at least one rest or event on every route to the boss; every route reaches the boss.
- The whole floor is visible from the start. A party with a scout career sees room contents one floor ahead.
- Added when the generator was built (2026-11-18), so that a generated floor is always worth walking:
  - one fight at the door, then two or three rooms at every step, then one last room; links never cross;
  - **never three fights in a row** on any route (so two fights and then the boss never happens either);
  - **treasure is never the safe road:** no two treasure rooms in a row, and two at most on any route through a floor;
  - no step whose rooms are all rests or all treasure (that is no choice; rooms that are all fights still differ in who is in them);
  - an **elite is always a choice**: every room that leads to it leads somewhere else too;
  - the fights on a route through a floor are within one of the skull's figure, and never fewer than two.

### 5.2 Blessings and curses

An event can leave a mark that lasts until the run ends:

- A **blessing** or **curse** is a change to the party's or the enemies' stats (the existing `combat_mods` keys: `party_strength`, `party_agility`, `party_endurance`, `enemy_health`, `enemy_strength`, `enemy_agility`), or a card added to or removed from the drafted deck.
- They are listed on the path screen beside the run loot, so the player always knows what the party carries.
- Typical shape: a shrine offers a blessing at a price in health, or a curse comes with a better find.

### 5.2a Keepsakes (decided 2026-11-18; built with step 6)

A blessing changes a number; a keepsake changes how a fight starts, so the player notices it in play. Six to eight to begin with, found at elites and in treasure rooms, kept until the run ends and listed with the run loot. First proposals:

| Keepsake | At the start of every fight |
|---|---|
| Hearthstone | Everyone has 5 block. |
| Lucky Acorn | The first citizen to act draws one extra card. |
| Whetted Edge | Every creature starts with vulnerable 1. |
| Owl Feather | Every creature starts with weak 1. |
| Travelling Kettle | Each rest gives back 10% more. |
| Old Banner | The first card played costs no energy. |

Each needs a hook where the battle is built, frozen on the battle so replays match.

### 5.3 Generation

Everything comes from one seed stored on the dungeon. The same seed, skull and land always give the same floors, rooms, enemy groups and events, so every town sees the same dungeon. Battle seeds are derived from the dungeon seed, the town and the room, so two towns do not get identical card draws.

As built: the generator's result is **stored on the dungeon row** (`dungeons.layout`) when the dungeon is made, and read from there. Rebuilding from the seed each time would let a later edit to the creature list change a dungeon that towns are already walking through.

## 6. Map dungeons

### 6.1 Appearing

- A dungeon sits on a **free tile**: no town, village, outpost, camp or other dungeon (the same check `raid_camps.spawnCamps` uses).
- **Theme comes from the tile's terrain** (plains, forest, hills, mountain, river, marsh, ruins). The creature pool is the enemies whose `biomes` include that terrain.
- **Coverage, not pure chance.** The spawner aims for every town to have at least two live dungeons in range, at least one of them green or yellow. It also keeps a spread of skull colours across the world. On a small or empty world this means few dungeons; it never fills the map.
- A worker tick (every 30 minutes, like camps) retires expired dungeons and tops the world up.

### 6.2 The 72 hours

- A dungeon lives 72 hours from creation, shown as a countdown on its card.
- When it expires it is removed and the spawner places a **new** dungeon (new seed, new tile, possibly another skull). "Moving" means this: the old one goes, a new one appears elsewhere.
- Spawns are staggered so the whole map never changes at once.

### 6.3 Once per town

A row per town per dungeon records the attempt. Any ending (cleared, turned back, fled, defeat, timed out) uses it up. The dungeon card then shows the result and stays greyed out until the dungeon leaves.

Every town sees the same layout, so the card also shows **how many towns have cleared it and which was first** (decided 2026-11-18). The first clear is a chronicle line.

### 6.4 Time of day

Enemies already have `active_phases` and `moon_phases`. A dungeon may carry the same gates ("only opens at night", "only under a full moon"). Use sparingly, and never on a town's only reachable dungeon.

## 7. Quest dungeons

- A quest definition can point at a dungeon: either a **story dungeon** (a hand-written list of floors and rooms, with its own events and boss) or a **generator recipe** (skull, theme, seed chosen when accepted).
- Accepted from the tavern board like any party quest. The skull shows on the quest card.
- Story dungeons are done **once per town**, and can form a chain (finishing one unlocks the next quest).
- Generated quest dungeons follow the board's normal rotation.
- **Tavern rumours:** a cheap quest that reveals the tile of a live map dungeon the player has not scouted. This ties the two sources together.
- Clan quests do not get dungeons for now.

## 8. Rewards

No new resources (they are on the roadmap's freeze list). Rewards use what exists:

- Enemy `drops` and wealth from each fight, held as **run loot** until the run ends (`lib/spoils.js` grants them on a kept ending).
- Treasure rooms and elites: rare materials, and card unlocks (`lib/cards.js`).
- **Clear reward** by skull colour: a guaranteed card or rare, and at red and purple a piece of named gear good enough to become an heirloom.
- **Chronicle:** a line for each party member on a clear, on a defeat, and for notable event outcomes. First clear of a purple dungeon earns a title.
- Careers gain experience as they do from battles now.

The run-loot list is always on screen, so the "turn back and keep this, or risk it" choice is visible.

### 8.1 Supplies (extended part of the release)

A party can carry items from the town's stores into the dungeon. This is what ties dungeons to crafting.

- **Packing.** When the party is chosen, the player fills a pack: starting value **two slots per citizen**. Items leave the stores at once.
- **Using between rooms:** free, from the path screen.
- **Using in a fight:** allowed, and it **takes that citizen's turn** (as in For the King). The citizen plays no cards that turn.
- **First items** (made through the existing crafting system, from existing resources):

  | Item | Effect |
  |---|---|
  | Bandage | Heals one citizen part-way; stands a downed citizen up. |
  | Field rations | Heals the whole party a little. |
  | Tonic | A small blessing for the next battle only. |
  | Torch | Shows what is in the rooms of the next floor. |
  | Rope | Lets the party leave a trapped treasure room or a bad event without the penalty. |

- **Afterwards.** Unused items come home on a kept ending. On a defeat they are lost with the loot.
- These are new **items and recipes**, not new resources, so they stay inside the roadmap's freeze list. Later, dungeon finds can become ingredients for better supplies.

Supplies are built last (§9.6) so the core can be tuned without them first. Until they exist, rest rooms are the only healing outside battle.

## 9. How it is built

### 9.1 Data

| Table | Purpose |
|---|---|
| `dungeons` | One row per dungeon: `id`, `source` (`map` / `quest`), `q`, `r`, `terrain`, `tier`, `seed`, `story_key` (if hand-written), `created_at`, `expires_at`, time gates. |
| `dungeon_runs` | One row per town per dungeon (unique): `party_ids`, `status` (`travelling`, `active`, `cleared`, `left`, `defeat`, `timed_out`), `floor`, `room`, `path_taken`, `party_state` (health and who is down), `deck` (the drafted cards), `draft` (offers and picks so far), `effects` (blessings and curses), `pack` (supplies), `loot`, `last_action_at`. At most one unfinished run per town. |

A battle inside a run is still a `settlement_quests` row with a `combat_encounter`, seed and action log, exactly as `raid_camps.battleRun` makes one, with `auto_resolve_combat` false and a `dungeon_run_id` column. That keeps `/api/combat` and the battle screen unchanged.

### 9.2 Engine changes

- **Starting health.** `combat_resolver` takes a per-citizen starting health (and "down") from the run and freezes it with the battle's mods, so replays stay exact.
- **The run's deck.** A battle with a dungeon run uses the run's drafted deck map in place of `getActiveDeckMap`, frozen the same way.
- **Reviving.** With a `revive` flag frozen on the battle, `card_combat.heal` and ally targeting accept a downed ally, and a healed one rejoins the turn order next round. Without the flag nothing changes. Both copies of the dual-engine files change together (`lib/card_combat.js` and `js/card-combat.js`).
- **After a battle.** A hook like `raid_camps.onBattleEnded`: on victory, save health and loot to the run and return to the path; on defeat, end the run. Skip `applyBattleAftermath` per battle; the run calls it once at the end with the right list of citizens.
- **Busy.** `outpost_state.busyReason` learns "is in a dungeon".

### 9.3 API (sketch)

- `GET /api/dungeons`: live dungeons the player has discovered, with this town's result on each.
- `GET /api/dungeons/:id`: the dungeon card and the floor paths.
- `POST /api/dungeons/:id/enter` `{ citizen_ids, pack }`: start the run. Returns the first draft offer.
- `POST /api/dungeons/run/draft` `{ pick }` or `{ reroll: true }`: keep a card; returns the next offer, or the finished deck.
- `POST /api/dungeons/run/use-item` `{ item, citizen_id }`: use a supply between rooms. In a fight, an item is a battle action (`use_item`) through `/api/combat/action`, recorded in the action log so replays match; it ends the citizen's turn.
- `GET /api/dungeons/run`: the current run (for resume).
- `POST /api/dungeons/run/move` `{ room }`: enter a connected room. Returns a battle run id, an event, a rest choice or loot.
- `POST /api/dungeons/run/choose` `{ option }`: answer an event or rest.
- `POST /api/dungeons/run/leave`: turn back.
- `POST /api/dungeons/run/flee`: leave a fight; the run ends and half the loot is kept. `POST /api/combat/forfeit/:id` on a dungeon fight does the same.

The server holds all state. The client never decides what is in a room.

### 9.4 Frontend

- Map: a skull marker on the tile (a new `kwmap-` layer beside camps), with the countdown on hover.
- The dungeon card and the path screen are built on the shared window component (`docs/LAYOUT_SPEC.md`).
- Battles open the existing battle screen and return to the path.
- Lives under **The Land** (map dungeons) and **The Road** (quest dungeons), per the five-place layout.

### 9.5 Content needed

This is the larger part of the work.

- **Creatures:** there are 11 today, and only two belong in ruins. Each terrain needs about four regular creatures, one elite and one boss: roughly 20 new entries through the existing enemy editor.
- **Events:** about 20 to start, at least a third of them with a career or trait option.
- **Story dungeons:** two or three for the first release.

### 9.6 Build order

1. Starting health carried into a battle; the run table; a fixed test dungeon of three fights played end to end.
2. The path, room types, turning back, run loot, endings and the single injury roll.
3. The generator and difficulty tiers.
4. Map dungeons: spawner, 72-hour cycle, markers, once per town. **Built 2026-11-25 (§13).**
5. The draft, and cards found inside.
6. Events, rest rooms, blessings and curses; reviving; chronicle lines. **Events, blessings, curses and keepsakes built 2026-11-29 (§16).**
7. Quest dungeons: story format, rumours.
8. Content and tuning.
9. Supplies and their crafting recipes (the extended part). **Built 2026-11-29 (§17).**

## 10. Tests

- Same seed gives the same dungeon; every generated path obeys the rules in §5.1 (run over a few thousand seeds).
- A replayed dungeon battle with carried health matches the stored result exactly.
- Defeat: loot is empty and every party member has an injury roll. Turning back: loot is granted and only downed citizens roll.
- A second `enter` for the same town and dungeon is refused, as is a second run while one is unfinished.
- The draft: the same town and dungeon always get the same offers; an offer never repeats a card within itself; the first offer has an attack and the second a block; a pick outside the offer is refused; the deck ends at exactly 12.
- Reviving: a heal on a downed ally stands them up in a dungeon battle and does nothing in a quest battle; old stored battles replay unchanged.
- A citizen who went down and was healed still rolls for injury at the end.
- Supplies: items leave the stores when packed, unused ones return on a kept ending, and none return on a defeat. An item used in a fight ends that citizen's turn and replays identically.
- "Not for drafts": a toggled-off card is never offered; the toggle is refused when it would leave the pool too small.
- An idle run times out as turned back, including mid-battle.
- The spawner never uses an occupied tile and gives every town an easy dungeon in range.

- Fleeing: half the wealth and half of each kind of item is kept; only citizens who went down roll. A run idle in a fight ends the same way and never as a defeat.
- A citizen stood back up rolls without the fatal band; one still down, and everyone on a defeat, rolls the full table.

## 11. Open questions

The design questions are answered (§2). What remains is content and balance, in `docs/DUNGEON_CONTENT.md` §9: the costs of the class buildings, and the wealth a fight gives (§12 below, "Found while building").

## 12. Built so far (2026-11-19): steps 1 to 3, class decks, the two class buildings

A party of four can be sent from Dev Tools into a hand-written test dungeon, or into one the generator makes for a skull, a land and a seed, and play it to any ending, every citizen with their own deck. Nothing is offered to players yet.

**What works**

- Wounds and who is down carry from fight to fight; a downed citizen is brought along and takes no turn.
- The path: a floor of rooms by step and lane, the ways on, fights, elites, treasure, rests, a landing between floors, the boss.
- Run loot held until the end; the five endings of §3.2; the single injury roll with the two tables; the chronicle line on a clear and a defeat; a line in the town news for every ending.
- A run left idle for 24 hours ends by itself (§3.3).
- The party is busy from setting out until the run ends, between rooms too.
- **Class decks** (`docs/DUNGEON_CLASS_DECKS.md`, which has its own table of files): a deck for each citizen from their class's pack; one card of three each at the door; one of three for the party after each fight, or a hone; heals spent until the party rests; a rest room that rests and hones a card; the Class cards screen with its Prepared ticks.
- **The Wizard and Hearthkeeper** careers, and the **Hearth Shrine** and **Wizard's Tower** that open them and unlock their cards by level. Both stand in the Home scene (as the placeholder hut until they have art).
- **The generator** (step 3): a dungeon from a seed for each of the five skulls and seven lands. Floors and steps per skull as in §4; room types that obey §5.1; elites as a choice; creature groups from the land's creatures, harder the deeper the room; treasure, an elite's find and the boss chest from the land's materials.

**Where**

| Piece | File |
|---|---|
| Tables `dungeons`, `dungeon_runs`; `settlement_quests.dungeon_run_id`; the quest row `dungeon_room` | server `migrations/0NN_dungeons.sql` |
| Skulls, the two test dungeons, the path rules of §5.1 (`checkFloor`, `checkStory`) | server `lib/dungeon_defs.js` |
| The generator: `generate`, and `check` (every rule a generated dungeon must obey) | server `lib/dungeon_gen.js` |
| The run: start, move, choose, leave, flee, the battle hook, endings, the idle sweep; `createGenerated` (make and store a dungeon) | server `lib/dungeons.js` |
| Routes, and the Dev Tools routes | server `routes/dungeons.js` |
| Carried health (`mods.dungeon.start`, frozen on the battle), the no-fatal roll, the run's injuries | server `lib/combat_resolver.js` |
| A dungeon fight's resolve, forfeit and idle clock | server `routes/combat.js` |
| The path screen, and the Dev Tools tab | frontend `js/dungeons.js`, `css/dungeons.css` |
| Flee and the dungeon wording on the battle screen | frontend `js/combat-ui.js` |
| Aiming a card on the battle screen (rings, the arrow, the line that names the target) | frontend `js/combat-ui.js`, `js/card-hand-ui.js`, `css/card-hand-ui.css` |
| Tests | server `scripts/dungeons_test.js` (177 checks, through board battles), `scripts/dungeon_board_test.js` (41); frontend `verify/dungeons_proofs.js` (74), `verify/aim_proofs.js` (22) |

**How to try it:** Dev Tools → 💀 Dungeons → Start a test dungeon, or choose a skull and a land under "Generated dungeons" (give a seed to get the same dungeon again; the run's line shows its seed). The town needs four free adults. "Win the open fight" walks a path without playing every battle. The numbers (creature health and strength per skull, rest healing, the share kept when fleeing, idle hours) are under Dev Tools → 👪 Life → Dungeons.

**How it differs from §9**

- Carried health needed **no engine change**: the resolver builds the party's units with their starting health before the battle is created, so `lib/combat_engine.js` and its frontend copy are untouched. Reviving in battle (step 6) will change both.
- The two test dungeons are written in the story format of §7 (a list of floors of rooms), so story dungeons already have their shape. A landing is a room, the last of every floor but the deepest.
- A test dungeon is a fresh `dungeons` row each time, so it can be played again; "once per town" is enforced per row.
- Statuses: `active`, `cleared`, `left`, `fled`, `defeat`, `timed_out`. `travelling` arrives with map dungeons.

**What the generator makes, per skull** (2,500 seeds in the tests, 35,000 while building: every one obeys the rules, with no fallback layout):

| Skull | Floors | Steps a floor | Elites | Fights on a way through, boss included (the table in §4) |
|---|---|---|---|---|
| 🟢 green | 1 | 5 | 0 | 3 or 4 (3) |
| 🟡 yellow | 1 | 7 | 0 | 3 to 5 (4) |
| 🟠 orange | 2 | 5 or 6 | 1 | 5 to 8 (6) |
| 🔴 red | 2 | 6 or 7 | 1 | 5 to 9 (7) |
| 🟣 purple | 3 | 5 or 6 | 2, on different floors | 7 to 12 (9) |

The spread is the player's choice of route: a floor's routes hold one fewer or one more fight than the figure, and taking an elite is one of them.

**Not built, in order:** map dungeons and "who has cleared it" (4), events, keepsakes, kin and bonds and reviving in battle (6), quest dungeons (7), content and tuning (8), supplies (9). Step 5 (the draft, and cards found inside) is done, as class decks. The rule changes to weak, vulnerable and Focus are their own piece of work: they touch both engine copies and every kind of battle.

**Found while building**

1. **The wealth from fights does not match the budget.** §8 says a fight gives its usual wealth (8 × reward weight) times the skull's health modifier; `DUNGEON_CONTENT.md` §8.2 budgets 40 wealth from all of a green dungeon's fights. Three green fights at the usual rate give about 200. The build uses a share per skull (`TIERS[…].wealth` in `lib/dungeon_defs.js`: 0.2 at green to 0.4 at purple), which lands near the budget. To be settled in tuning.
2. **On a database with no card rows, cards do nothing in a server battle.** The code-defined fallback cards read `this.scaling`, which the dispatcher in `card_combat.js` does not bind, so every play is a silent no-op. The live game has card rows, so it is not affected; a fresh install or test database is. The class cards are now written to the table at start-up, so dungeons are not affected either; quests on a fresh install or test database still are. Fixing it means changing both engine copies.
3. **The test bosses are stand-ins**: a boosted Hill Ogre and company, from today's eleven creatures. Three of those creatures still have no move list, so block does nothing against them (`DUNGEON_CONTENT.md` §2 row 3); the test dungeons avoid them.
4. **A citizen who dies of old age during a paused run** would still be brought into its fights. The 24-hour idle limit keeps this rare; the run should drop them when map dungeons make runs longer.
5. **Generated dungeons are thin until the content exists** (step 8). No land has an elite or a boss, so its strongest creature stands in with a boost (`standin: true` on the room); when a creature carries `rank: 'elite'` or `'boss'` the generator uses it as it is (there is a test for this, but `enemy_definitions` has no `rank` column yet: rank is read from health). Lands are short of creatures: forest has no heavy, hills has one heavy and no minion, so the same groups come round often.
6. **Event rooms are treasure for now.** The generator has their place; until step 6 builds events it puts treasure there, which is why the route rules keep treasure scarce.
7. **Some of the plan's reward items may not be in a database.** Leather armour, the hunter's dagger and cloak, dragonscale armour, beast horn and dragon tooth are defined in `item_seed.js`, which nothing loads by itself (`seedItemTemplates` has no caller). The generator prefers them and, where the database lacks one, gives the next on its list (an item the migrations create), so a dungeon never promises something that is missing when it is paid. Boss trophies, named gear, cards and titles come with their own steps.
8. **The two-click cards.** On a desktop that reports itself as touch-only (`(hover: none)`: a touch screen, some browsers), every card needed a first click only to lift it, so "click a card, then a creature" did nothing. The hand now follows the pointer in use (`js/card-hand-ui.js` `_isTouchInput`). A card played on oneself still takes a second click by design; its prompt now says so.
9. **Honing in place of a rest is a trap.** The first build of honing offered "rest, or hone a card". Simulated, honing cost 15 to 20 points of clear rate at every skull, because a rest heals the whole party. A rest now hones as well, and the choice is after a fight: a new card, or a hone (`DUNGEON_CLASS_DECKS.md` §4.2 and §6.4).
10. **A citizen with no cards left was handed someone else's hand.** With every heal spent, a deck can be empty; the battle then left that citizen out of its decks. Every citizen now has a deck of their own, even an empty one.
11. **Weak and vulnerable still do not wear off.** The simulator assumes the agreed rule (they drop by 1 each turn); the game does not do it yet, so Mark, Shove and Chill last longer in play than in the numbers. It is the next rule change to make, in both engine copies.

## 13. Built 2026-11-25: step 4, dungeons on the map

Dungeons are in the game itself now, not only in Dev Tools. `dungeons.on` is on by default (there are no players to gate: `TACTICS.md`, status).

**What a player does.** A skull appears on the map near the town, ringed in its colour, and the town's news says "Word has reached the town of a dungeon nearby". Clicking the tile shows the dungeon's card (name, skull, floors, which band lives there, who it is written for, how long it has left, which town cleared it first) and four pickers; **Send them in** opens the path screen at the door. The Land → **Dungeons** lists every dungeon the town knows, nearest first, each with a button that centres the map on it. While the party is inside the ring is gold; once the town has had its go the skull is faint and the card says how it went.

**The rules as built** (`lib/dungeon_map.js`; numbers at the top of the file).

| Rule | Value | Note |
|---|---|---|
| How long a dungeon stays | 72 hours, give or take 4 | so the map never changes all at once (§6.2) |
| Dungeons each town has within reach | 2, one of them green or yellow | the top-up runs every 30 minutes (§6.1) |
| Where a new one is put | a free tile 2 to 6 tiles from the town it is for | no town, village, outpost, camp or other dungeon; its land is the tile's |
| How far a party walks | 8 tiles | the same as a camp assault |
| Which skull | green 30, yellow 26, orange 20, red 14, purple 10 (weights) | after the town's easy one is in place |
| A party inside when the dungeon goes | 2 hours to finish, then it comes home with what it found | `dungeons.sweep` |
| Attempts | one per town per dungeon, any ending | as §6.3 |

**Four things differ from §6, on purpose.**

1. **A town is told; it does not have to scout.** §6 left "how is a dungeon found" open, and the first build used the fog of war, as camps do. Tried, a town could have its two dungeons sitting unseen four tiles away. So word of a dungeon reaches every town near enough to walk there: its tile is lit on that town's map and its news says so, once (`dungeon_sightings`). A town founded later hears of the ones already there. Scouting still finds dungeons further off; they show as too far to walk.
2. ~~**The walk there is not played.**~~ Built on 2026-11-26: §15.
3. **No two dungeons a town can see share a name**, and there are twelve names a land now, not six.
4. **Time-of-day gates (§6.4) are not built.** Nothing has asked for them yet.

**Where it lives.** Server: `lib/dungeon_map.js` (`spawn`, `tell`, `listFor`, `card`, `enter`, `tileMap`, `tick` from the quest worker); `routes/dungeons.js` (`GET /api/dungeons`, `GET /api/dungeons/:id`, `POST /api/dungeons/:id/enter`, `POST /api/dungeons/admin/map`); `routes/map.js` puts `dungeon` on the tile; `lib/dungeons.js` marks the first clear and gives a party the two hours. Browser: `js/kwmap-dungeons.js` (the skull), `js/dungeons.js` (`tileHtml`, `wireTile`, `listOpen`, `onEvent`), a line each in `js/main.js`, `js/kwmap-core.js`, `js/places.js`, `js/realtime.js`. Dev Tools → 💀 Dungeons has **Top the map up now** and **Clear them all and make new ones**. Tests: `scripts/dungeon_map_test.js` (38), `verify/dungeons_proofs.js` §12.

**Found on the way.**

- A boss was worded "an Old Greyfeather grown great and old" on the path screen. A real boss goes by its own name now; only a lesser creature standing in for one is "grown great and old".
- A dungeon's band and its boss could disagree (a forest dungeon of the Redtooth Brigands ended with Old Greyfeather). Settled on 2026-11-26: §14.

**Next for dungeons:** something met on the road (§15); quest dungeons (step 7); events and blessings (step 6, parts of which the card removal took out).

## 14. Built 2026-11-26: the first-clear trophy, smaller parties, bands that stay home

Three decisions the owner made on 2026-11-26, all built.

### 14.1 The first town to clear a dungeon wins a trophy

A map dungeon is every nearby town's. The first to clear it takes a **trophy from its boss** home, and a little wealth. Later towns win the dungeon's ordinary loot as before: the trophy is for the race.

- **One trophy for each boss, on a mount for the skull it was won at.** Seven bosses, five mounts: a full hall is 35.

| Boss (land) | Trophy | | Skull | Mount | Wealth |
|---|---|---|---|---|---|
| Redtooth (plains) | Redtooth's Crown | | Green | oak | 40 |
| Old Greyfeather (forest) | Greyfeather's Pinion | | Yellow | copper | 70 |
| Grum (hills) | Grum's Tusk | | Orange | bronze | 110 |
| The Storm Matriarch (mountain) | The Matriarch's Talon | | Red | silver | 160 |
| Old Snapjaw (river) | Snapjaw's Shell-plate | | Purple | gold | 240 |
| The Bog Mother (marsh) | The Bog Mother's Lantern | | | | |
| The Hollow King (ruins) | The Hollow King's Circlet | | | | |

- **It is not an item.** It hangs in the town's **trophy hall** and cannot be sold, traded or lost. A town can win the same one twice; the hall counts them.
- **Where it shows.** A dungeon nobody has cleared says on its card what the first town wins ("The first wins Greyfeather's Pinion, on silver (+160 wealth)"). The run's last screen shows the trophy. The hall is at the foot of The Land → Dungeons: "3 of 35". The town's news says so, and **every other town that knew of the dungeon is told who got there first**.
- **One a dungeon.** A unique row decides a tie.
- **Shown to others (built the same day):** every town's panel on the map says "🏆 N dungeon trophies", and Rankings has a **Dungeon Trophies** board (trophies, then kinds).
- **Not built:** looking inside another town's hall, a title for a purple first clear (§8).
- **"Keepsake" is taken** (§5.2a: something found on a run that changes how its fights start), so this is a trophy.

Code: `lib/dungeon_trophies.js` (`TROPHIES`, `MOUNTS`, `prize`, `award`, `hall`), table `dungeon_trophies`, `lib/dungeons.js` `afterEnd`, `prize` and `hall` in `lib/dungeon_map.js`; `js/dungeons.js` (`hallHtml`, the end screen, the card's line).

### 14.2 A party is one to four

A small town is never locked out. The dungeon does not shrink for a smaller party, so fewer is harder, and the card says so: with fewer than four chosen, **Send them in** asks once more first. Dev Tools starts a test dungeon with as many free adults as there are, up to four.

### 14.3 Bands stay home

A dungeon's band is now chosen only among bands that have **their own boss in that land** (`castFor` in `lib/tactics_foes.js`). With today's cast that is exactly one band a land:

| Land | Band | Boss |
|---|---|---|
| Plains | The Redtooth Brigands | Redtooth |
| Forest | The Night Pack | Old Greyfeather |
| Hills, mountain | The Crag Reavers | Grum; the Storm Matriarch |
| River, marsh | The Mire Folk | Old Snapjaw; the Bog Mother |
| Ruins | The Withered | The Hollow King |

**The cost, said plainly:** dungeons in a land are now always the same band. Brigands in the forest and hills, the Pack in the hills and mountains, and the Withered in the forest and marsh still turn up on quests, but never run a dungeon there. Variety comes back the day a band gets a second boss: give the Brigands a forest boss and forest dungeons are two bands again, with no code change.

## 15. Built 2026-11-26: the walk there and home

Decided by the owner on 2026-11-26: half a minute a tile, the party walks home too, and what it carries reaches the town when it arrives.

**What a player sees.** **Send them in** no longer puts the party at the door. It sets out on foot: the dungeon's window shows "On the road: they reach the door in 1:32" with **Call them back**, the map draws the party walking from the town to the skull (the travel layer, with the other journeys), and the skull's ring is gold. At the door the path screen takes over. When the run ends, however it ends, the last screen says "Walking home: back in 2:10. What they carry reaches your stores when they arrive", and the map draws them coming back. The four are busy from setting out until they are home.

| Rule | Value |
|---|---|
| Pace | 30 seconds a tile, each way (`DUNGEON_WALK_SECS`, Dev Tools → Life → Dungeons; 0 turns the walk off). A dungeon is 2 to 8 tiles off, so 1 to 4 minutes. |
| On the road there | Status `travelling`. Nothing can be done in the dungeon. The party can be **called back**: it walks home for as long as it had walked, and the dungeon is **not** used up. |
| At the door | The run is as before. It cannot be called back any more: turning back at the door is an ending, and uses the town's go. |
| On the road home | The run has its ending (cleared, left, fled, defeat, timed out). The loot, the wealth, the trophy's wealth, the town's news line and the chronicle are held until arrival. Injuries and combat skill are settled at the ending, so the last screen can show them. |
| The race | The **trophy is won at the moment of the clear**, not on getting home, and the other towns are told then. It goes on the wall, and its wealth into the treasury, when the party is home. |
| While walking home | The town may send another party (other citizens) to another dungeon. |
| A test or Dev Tools dungeon | No walk: it is not on the map. |
| Who sees a party on the road | Its own town, and **its clanmates** (the owner, 2026-11-26): they see "A party from <town>" walking to or from the dungeon. No other town does. |

**Why the nearer town should win a tie.** With a walk, distance is a real head start in the race for the trophy, which is the point of putting dungeons at different distances from different towns.

**Where it lives.** `lib/dungeons.js`: `walkSecs`, `start` (status `travelling`, `arrives_at`), `arrivals` (each pass of the quest worker, and whenever the town's screen asks), `finishTx` (holds what is kept in `owed`, sets `home_at`), `settle` (pays it out, once), `recall`. Columns `arrives_at`, `home_at`, `walk_secs`, `owed` on `dungeon_runs`. `lib/travel.js` `dungeonJourneys` puts the party on the map. Routes: `POST /api/dungeons/run/recall`, `POST /api/dungeons/admin/arrive` (Dev Tools: **Finish the walk now**). Browser: `js/dungeons.js` (`travelHtml`, the countdown, `mapAgain`), `js/kwmap-travel.js` (the party's card opens the dungeon), live events `dungeon_arrived` and `dungeon_home`.

**Found on the way.** Citizens in a dungeon were still offered in the map's pickers (a camp's, an outpost's, a dungeon's); the server refused them, but they should not have been listed. They are left out now.

**Not built, and the obvious next step:** something met on the road. A party walking home loaded with loot is exactly what a brigand ambush, or a neighbour's patrol, is for.

## 16. Built 2026-11-29: event rooms, blessings and curses, keepsakes

Step 6 of the build order, on the board. Decided by the owner by quiz the same day: **a roll with shown odds** (not "certain if you brought the right citizen"), and **keepsakes in the same round**. The catalogue and every rule about it is `lib/dungeon_events.js`; the run's side is in `lib/dungeons.js` (`answerEvent`, `applyOutcome`, `boardResolved`); the proof is `scripts/dungeon_events_test.js` (47 checks) and section 14 of the frontend's `verify/dungeons_proofs.js`.

### 16.1 An event room

About half of what the generator's rules call treasure rooms are now events (❓), one at least in every dungeon that has treasure, and no event twice in a dungeon. The route rules still count an event as treasure, so an event is never the safe road. An event room keeps the treasure it would have held (some options pay it out) and two groups of foes that some options wake: a small band (the skull's first group) and a guard (an elite room's group).

An event is a situation and two or three options. An option is one of three things:

| Kind | What it is | On screen |
|---|---|---|
| Certain | It does what it says. | What it brings, in a line. |
| A try | One of the party tries it: whoever of those on their feet is likeliest to manage it. | The chance, who would try and their career, what it brings if it comes off and if it does not; "better with a Miner" when nobody suited is there. |
| A gamble | Plain odds, the same for any party. | The odds, and both ends. |

**The chance of a try** is the option's own (30 to 60%), plus 3% for each point of the option's stat above 8, plus 35% if the citizen's career is one the option suits; never under 5% or over 95%. So the right citizen roughly doubles it, and a party is never locked out of an option: anyone may try. **A miss always costs something** (health, a curse, a fight, or the stake), and **nothing in an event takes the last of anyone's health** (a hurt leaves 1). **The roll** is made from the dungeon's seed, the town and the room, so it is the same whenever it is asked for: there is nothing to try again, and two towns in the same dungeon roll differently. Coin an option costs is paid from what the run is carrying; an option the party cannot pay for is greyed and says why. No event can only be answered with coin.

An option may wake a fight: a battle on the board against the room's band or its guard (`dungeon_runs.event` holds it while it is fought), and what the option promised beyond the fight is paid when it is won.

**The first sixteen** (the text is in the catalogue): the Clear Spring, an Old Campfire, the Whetstone, the Mossy Shrine, the Lookout's Cache, Rockfall, the Sucking Mire, Blight Spores, the Cold Draught, the Sealed Door, the Brigands' Toll, the Gambling Crow, the Chained Chest, the Altar of Thorns, the Wounded Stranger, Whispers in the Dark. Between them the tries have a use for all twenty-one careers, so a party of farmers and a smith is not worse at events than a party of fighters, only different. They are `DUNGEON_CONTENT.md` §7's list, rewritten for rolls and without the supplies and cards that list assumed (rations, torches, rope, a card for the run).

### 16.2 Blessings and curses

An event can leave a mark that lasts until the run ends (`dungeon_runs.carried`). Twelve to begin with: six blessings (Keen Edges strength +2, the Wood's Favour endurance +2, Light Step agility +2, Thorn's Strength strength +3, Warmed Through endurance +1, the Whisperer's Bargain strength +2 and agility −1) and six curses (Sodden agility −2, Chilled strength −1, Chilled to the Bone strength −2, Slighted agility −1, the Alarm is Raised: every foe a tenth more health, Blight Spores: everyone starts the **next fight** poisoned). They go into each fight frozen with it, as §5.2 said: the party's stats through the same `party_*` modifiers a happening uses, the foes' health through the room's boost, a start-of-fight status through the engine's `st0`. The same mark twice is still one.

### 16.3 Keepsakes

Six, kept until the run ends, each changing how every fight starts or the road between fights:

| Keepsake | What it does |
|---|---|
| 🗡️ Whetted Edge | Every foe starts each fight Vulnerable (2). |
| 🪶 Owl Feather | Every foe starts each fight Weak (2). |
| 🚩 Old Banner | Everyone's first attack in each fight does 4 more. |
| 🪨 Hearthstone | After every fight won, everyone standing gets back 8% of their health. |
| 🫖 Travelling Kettle | Every rest gives back 10% more. |
| 🌰 Lucky Acorn | Every try and every gamble in an event is 15% likelier to come off. |

**Where they are found:** an elite always carries one; one treasure room in three holds one as well as its treasure (which rooms is the dungeon's own, by its seed); several events give one. It is always one the run does not hold yet; a run that somehow holds all six gets 25 wealth in its place. (§5.2a's list was written for cards: "draws one extra card" and "costs no energy" have no meaning on the board, so the Lucky Acorn and the Old Banner were given board effects, and the Hearthstone heals between fights, since block on the board is gone by a unit's first turn.)

### 16.4 On screen

The path shows event rooms as ❓. Walking into one shows the situation and a button for each option with what it would bring. Once answered, a box says what came of it (who tried, the chance, whether it came off, and each thing that changed), and stays until the party walks on; a reload still shows it. What the run carries is a row of chips under the path (green for a blessing, amber for a curse, gold for a keepsake; each says what it does). The battle's placing screen lists what was carried into the fight, and the victory screen names a keepsake the fight brought.

### 16.5 What it does to the numbers

Not simulated: the run simulator walks past events as it walked past treasure, so its clear rates are unchanged and say nothing about events. By design an event is worth about what its treasure room was: the plain option of a good event heals 15 to 20% or gives a small blessing; the tries pay better and risk 12 to 25% of one citizen's health or a mild curse. Keepsakes make later fights easier (the Whetted Edge and Owl Feather most), which leans against the long road being the hard one. **Watch in play:** whether curses feel fair when nobody suited is in the party, and whether a run with three keepsakes makes a boss too easy.

### 16.6 Not built

- The rest room's other option (two of the party talk: a bond and a chronicle line).
- Kin and bonds in a fight.
- Chronicle lines for notable event outcomes.
- Events that read a trait (only careers and stats so far), and events particular to a land.
- A dungeon-wide effect of an event ("the next fight has one more minion", "skip to the boss").

## 17. Built 2026-11-29: supplies

Step 9 of the build order (§8.1), on the board. Decided by the owner by quiz the same day: **usable between rooms and in fights**, **five to begin with, reworked** (a torch and a rope as §8.1 had them no longer fit: rooms are always visible, and events are rolled), and **two for each citizen**. The catalogue and the rules are `lib/dungeon_supplies.js`; the proof is `scripts/dungeon_supplies_test.js` (35 checks) and section 15 of the frontend's `verify/dungeons_proofs.js`.

| Supply | Between rooms (free) | In a fight (the citizen's action) | Made by |
|---|---|---|---|
| 🩹 Bandage | One citizen heals a third of their health; a fallen one stands up with as much | The same, on yourself or someone beside you | Carpenter, workshop (two at a time) |
| 🥖 Field rations | Everyone on their feet heals a tenth | The same, wherever they stand; does not stand the fallen up | Carpenter, workshop (two at a time) |
| 🧪 Tonic | One citizen strikes a fifth harder in the next fight | The one who drinks it strikes a fifth harder for the rest of this fight | Carpenter, workshop, level 3 (needs rare sap) |
| 🕯️ Torch | Not used here | Lights a dark lair for the whole party (the Owl's Hollow). Only offered where it is dark | Carpenter, workshop (two at a time) |
| 🪢 Rope | Not used here | Not used here | Carpenter, workshop |

**A rope is used by itself, in an event:** the first try that misses costs nothing (no hurt, no curse, no fight, no stake), and the rope is used up in its place. The event's panel says when there is one in the pack.

**Packing.** On a dungeon's card, under who goes, the town's supplies are listed with how many to take: two for each of the party at most (`SLOTS`). They leave the stores when the party sets out and are the party's, not any one citizen's (`dungeon_runs.pack`, a column the table has had since step 1). **Going home:** what was not used comes back to the stores on any ending but a defeat (in full, even fleeing, where loot is halved; with the walk home where there is one), and a party called back on the road brings it all back. A party that is beaten loses it with the loot.

**In a fight** every citizen on their feet has an ability for each kind in the pack, in a tab of their own (the Pack), all drawing on one pool that the battle stores (the engine's "Supplies": `setup.pool`, `state.pool`), so a stored battle plays back with it and nothing can be used twice. Using one is the citizen's action for the turn; they may still walk. When the fight ends (or is fled) the run's pack is what the pool has left. The board's own mind never uses a supply: "Let them fight" and the simulators leave the pack alone, since it is the player's to spend.

**No new resources.** The five are items and recipes on what exists (timber, food, rare sap), as §8.1 asked.

**What it does to the numbers.** Not simulated (the mind does not use supplies). By design a full pack of eight for a party of four is worth about one rest: four bandages are a third of one citizen's health each. That should make the long road less of a gamble and red a little kinder, which is where the numbers were thinnest. **Watch in play:** whether a pack of eight bandages makes green and yellow trivial; if so, `SLOTS` is one number.

**Not built:** supplies found inside a dungeon (an event's "search the pack" gives wealth and a keepsake, not a supply); better supplies made from dungeon finds; choosing whether to spend the rope on a given miss (it is spent on the first); using a supply on the walk.

## 18. Built 2026-11-30: bonds in the party, the talk by the fire, the omen at the door

Asked for by the owner on 2026-11-29: kinship while dungeoning (a slight buff for each of a bound pair, an indicator that says what it does, and a buff for standing side by side); a little scene at a rest where two of the party talk, on a topic the player picks, tied to the town's own mechanic; and a blessing or a curse at the start of every dungeon, drawn from cards shown face down, with the odds something research can weigh later. The rules are `lib/dungeon_bonds.js` and the engine's "Bonds"; the proof is `scripts/dungeon_bonds_test.js` (26 checks) and section 16 of the frontend's `verify/dungeons_proofs.js`.

### 18.1 Bonds

Two of a party are **bound** if they are partners, kin (a parent and child, or siblings), or close friends (the town's own score of 60 or more between them: `lib/social.js`). The strongest tie counts. It is read from the town as it is each time it is needed, so two who become close on the run are bound from the next room.

| | What it is worth |
|---|---|
| In the party | Each of the two has a little more health for as long as both are in the party: partners 6%, kin 4%, close friends 3%. No one has more than 12% from all their bonds. |
| Side by side | Standing beside someone they are bound to (who is on their feet), a citizen takes a tenth less from every hit. |

**Where it shows.** On the path: each of the party has a face, and under it a chip for each one they are bound to, with the health it adds. In a battle: the placing panel names each bound pair; a citizen's card carries the bond (lit while they stand side by side) and their list says what it does; a forecast and a hit say "side by side"; and a soft tether is drawn on the board between two who are bound and adjacent.

*Dungeons only, so far.* A quest's battle does not read bonds.

### 18.2 The talk by the fire

A rest now offers two things: rest in full (as before), or **let two of them talk**. The talk is the town's own Talk to… (§`lib/social.js`): the same sixteen topics, each citizen's same three likes and one dull topic, the same chance of getting along (a half, more if the listener or the speaker likes the topic, less if either finds it dull, a little more for a Charming speaker). The player taps two of the party (the first speaks) and a topic; what the town has already learned of what each likes is marked on the topics.

- **Everyone rests half as much** as a full rest (the fallen stand up, as at any rest).
- **If they get along** their bond grows by 6 (twice a town chat's 3: a night by a fire in a place like this counts for more), each is a little happier, **the two of them rest in full**, and the town's chronicle remembers it.
- **If not,** the bond slips by 2.
- Either way what each thinks of the topic is now known in the town, as after any chat.
- It does not use up a citizen's one chat a day in town, and a talk never makes or unmakes partners (the town's simulation does that).
- The roll is the room's own (the dungeon, the town and the room), so it is the same whenever it is asked for.

The scene: the two of them either side, with their faces, three things said in turn (an opening for each topic; an answer that shows how the listener took it), and what came of it. It stays until the party walks on.

### 18.3 The omen

At the door of a dungeon, before the party can walk in, it **draws one of three cards**, face down. Each is a blessing or a curse that lasts the run (from §16.2's list: four blessings and four curses, never the same one twice among the three). The card drawn turns over, then the two that were not, so the player sees what else there was. What the three hold is settled by the dungeon and the town, not by which is picked, so there is nothing to draw again; a different town at the same door has different cards.

**The odds** are one number: `DUNGEON_OMEN_BLESSING` (Dev Tools → Life → Dungeons), the chance that a card is a blessing, three in five to begin with. That is the place for research, a building or a keepsake to weigh them one day.

A dungeon on the map or one the generator makes from Dev Tools begins with an omen. The hand-written test dungeons do not (a layout may say `omen: false`).

### 18.4 What it does to the numbers

Not simulated (the run simulator does not walk the run's own code). By design: a bound pair is worth about one more hit taken over a run; the omen is a blessing three times in five and the curses are mild (one or two points of a stat, or a tenth more health on the foes), so on balance it leans the party's way. **Watch in play:** whether a party of four who are all bound (12% health each, and a tenth off nearly every hit if they bunch up) makes the board too safe; bunching is also what a burst punishes, which may be balance enough.

### 18.5 Not built

- Bonds in a quest's battle.
- A talk with more than three lines, or lines that know the citizens' careers and traits.
- Research or a building that weighs the omen's odds.
- An omen for the hand-written test dungeons.

## 19. Built 2026-11-30: dungeons from the tavern's board

Step 7 (§7). Decided by the owner on 2026-11-30: contracts, a story chain and rumours in the first round; each quest's dungeon is a set walk away; a contract pays wealth on a clear, a story chapter wealth and a fixed item, and the last chapter gives the party a name in the town's chronicle. The rules are `lib/dungeon_quests.js`; the proof is `scripts/dungeon_quests_test.js` (35 checks) and section 17 of the frontend's `verify/dungeons_proofs.js`.

**Where it is.** The Road → Dungeons, and a third button on the notice board beside Solo Quests and Party Expeditions. One window: The Lantern Road at the top, the day's two contracts, and the rumour. Choosing a card opens "Who goes?": each free adult is a button to press in or out (fighters first), then the pack, then **Send them**.

### 19.1 What a quest's dungeon is

A row in `dungeons` with `source = 'quest'`, for one town (`settlement_id`), not on the map. `quest` says what it is: `{ kind, title, tiles, reward, chapter, of, outro, honour }`. Everything else is an ordinary run (§3): the omen at the door, the path, the fights on the board, supplies, bonds, the four endings.

| | |
|---|---|
| The walk | The quest says how far off its dungeon is (`quest.tiles`). The party walks there and home at the usual pace (`DUNGEON_WALK_SECS` a tile), and can be called back on the road, as for a map dungeon (§15). It is not drawn on the map: it is off it. |
| The reward | Paid on a **clear** only, on top of what was found. It is carried home with the rest, and lost with it on nothing (a clear cannot be a defeat). Turning back, fleeing or losing pays nothing. |
| One party at a time | As everywhere: a town with a party in any dungeon cannot send another. |
| Another town's | Each town has its own. One town cannot walk into another's. |

### 19.2 Contracts

Two a day for each town, turning over with the board (00:00 UTC by the game's clock): an **easier** one (green three times in five, else yellow) and a **harder** one (orange half the time, red 35%, purple 15%). Each is a generated dungeon (§5.3) of any land, three to eight tiles off, with a line saying who is paying. What the day's two are is settled by the town and the day, so it is the same whenever the board is looked at.

| Skull | A clear pays |
|---|---|
| 🟢 | 40 wealth |
| 🟡 | 80 |
| 🟠 | 150 |
| 🔴 | 260 |
| 🟣 | 420 |

About a third again of what a clear finds (`DUNGEON_CONTENT.md` §8.2). **One go at each**, however it ends. A contract nobody took is deleted a day after the board turned.

### 19.3 The Lantern Road

A story in three chapters, hand-written, given by Maren Tallowick the lamplighter: the lamps along the old road are going out. Each chapter is a dungeon; clearing one opens the next; each is cleared **once per town**.

| | Skull, land | Off | At the end | A clear pays |
|---|---|---|---|---|
| 1. The Dark Mile | 🟢 plains, one floor | 4 tiles | Redtooth, who has been burning the road's oil | 50 wealth, a Brass Hearth-lantern |
| 2. The Drowned Lamps | 🟡 river, one floor | 6 | Old Snapjaw, who keeps what shines | 110 wealth, a Moonsilver Charm |
| 3. The First Flame | 🟠 ruins, two floors | 8 | the Hollow King, who has been calling the lamps home | 220 wealth, the Everburning Lantern, and the name |

- A chapter that goes badly (turned back, fled, lost) is closed for the day and **on the board again when it turns over**: a story must not be something a town can fail for good.
- Each chapter's ending is written into the town's chronicle in the story's own words. The last adds: "From that day the town called them **the Lantern-keepers**."
- The board shows a lamp for each chapter: lit once it is done, glowing while it is the one on the board.
- The layouts are in `lib/dungeon_quests.js` `CHAPTERS`, in the shape §5.1 checks, with event rooms, an elite in chapters 2 and 3, and each land's own boss (so its lair and its trick: `TACTICS.md` §7b). A chapter's dungeon is copied into its row when it goes on the board, so a later edit does not change one under way.

*The Everburning Lantern is legendary gear at an orange skull.* On purpose: it is once per town, at the end of three dungeons. Watch whether it is too much.

### 19.4 A rumour

Once a day, for a little wealth (`DUNGEON_RUMOUR_COST`, 25): buy a round and hear of a **map** dungeon further off than word usually travels. Word reaches a town of dungeons within 8 tiles (§13); a rumour is of one 9 to 16 tiles off (`lib/dungeon_map.js` `FAR`), the nearest the town has not heard of this way and has not been to, with at least half a day left. If there is none, one is put on the map 9 to 12 tiles off for the rumour to be about (it is everyone's, like any map dungeon). Its tile is lit on the town's map, and **the town may walk to it** though it is beyond the usual reach: the walk is as long as the road (16 tiles is eight minutes each way). A town that did not hear the rumour cannot walk that far.

A town that cannot pay is not charged; a town not on the map hears nothing.

### 19.5 Dev Tools

💀 Dungeons → **The tavern's board**: "New contracts and rumour" puts today's up again; "Start The Lantern Road again" forgets the chapters cleared.

### 19.6 What it does to the numbers

Not simulated. A contract adds about a third to a clear's take, so the harder contract is where the wealth is; the story's three chapters together pay 380 wealth and three pieces of gear, once.

### 19.7 Not built

- A second story, or a chapter with rooms only it has (its own events, a boss of its own).
- Quest dungeons in the notice board's own "In Progress" list (they are in the dungeon's window and on the board's cards).
- A rumour that names what the far dungeon holds, or costs more for a better one.
- Clan dungeons (§7: not for now).

## 20. Built 2026-11-30: the loot table and chests

Asked for by the owner on 2026-11-30: a loot table with a steady progression (easy dungeons give uncommon things and some rare ones, harder dungeons rarer ones, and the purple and orange things are fairly hard to get), and chests that are opened on a screen of their own. The rules are `lib/dungeon_loot.js`; the proof is `scripts/dungeon_loot_test.js` (26 checks) and section 18 of the frontend's `verify/dungeons_proofs.js`.

### 20.1 Where chests are

A chest holds **one piece of gear**. There are three kinds:

| Chest | Where |
|---|---|
| 📦 Wooden | One treasure room in three (which rooms is the dungeon's own, by its seed). |
| 🧰 Iron-bound | Every elite. |
| 👑 Gilded | The boss, so every clear. |

This is on top of what those rooms gave before (wealth and materials; an elite's keepsake). The piece of gear a boss chest used to hold by rote (`GEAR` in `lib/dungeon_gen.js`) is gone: the gilded chest's roll takes its place. An event's own treasure and fight leave no chest.

### 20.2 The table

The chance of each rarity, in hundredths, by the dungeon's skull and the kind of chest.

**👑 Gilded (the boss)**

| Skull | Common | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| 🟢 Easy | 20 | 62 | 18 | – | – |
| 🟡 Moderate | 8 | 55 | 34 | 3 | – |
| 🟠 Hard | – | 38 | 50 | 11 | 1 |
| 🔴 Deadly | – | 18 | 56 | 23 | 3 |
| 🟣 Nightmare | – | 5 | 50 | 37 | 8 |

**🧰 Iron-bound (an elite)**

| Skull | Common | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| 🟢 | 40 | 50 | 10 | – | – |
| 🟡 | 25 | 53 | 21 | 1 | – |
| 🟠 | 10 | 48 | 37 | 5 | – |
| 🔴 | 4 | 34 | 49 | 12 | 1 |
| 🟣 | – | 22 | 52 | 23 | 3 |

**📦 Wooden (a treasure room)**

| Skull | Common | Uncommon | Rare | Epic | Legendary |
|---|---|---|---|---|---|
| 🟢 | 60 | 37 | 3 | – | – |
| 🟡 | 42 | 48 | 10 | – | – |
| 🟠 | 25 | 52 | 21 | 2 | – |
| 🔴 | 12 | 48 | 34 | 6 | – |
| 🟣 | 4 | 38 | 44 | 13 | 1 |

What the rows keep to (the tests check each): every skull up, rare-and-better is likelier and common never more likely; a better chest is a better chance at every skull; nothing purple or orange from an easy dungeon; no legendary below a hard one; and legendary is 8 in a hundred at the very top.

**What a rarity can be** (`POOL`; a piece is left out where a database does not have it, and a rarity with nothing gives the next one down):

- **Common:** iron dagger, wooden buckler, iron sword, shortbow, oak staff, ember lantern, silver ring, and the five tools (hoe, plane, pick, axe, hammer).
- **Uncommon:** chainmail, iron shield, war hammer, scale mail, longbow, rowan staff, brass hearth-lantern, the four trade charms, fisher's rod, obsidian axe, pack frame.
- **Rare:** steel sword, halberd, falchion, composite bow, plate armour, tower shield, obsidian blade, gem pendant, moonsilver charm, gemset ring, healer's satchel, signet ring, gold chalice.
- **Epic:** mithril blade, mithril mail, moonsilver circlet, gilded crown.
- **Legendary:** heartwood bow, heartwood staff, the Everburning Lantern, the Heart of the Mountain.

**Luck.** `DUNGEON_LOOT_LUCK` (Dev Tools → Life → Dungeons; 1 to begin with) multiplies the chance of the two rarest kinds, taking it from the commonest. It cannot make a chance where the table has none. This is the place for research or a building to weigh the odds one day.

**The roll is the room's own:** the dungeon's seed, the town, the floor, the room and the kind of chest. It is the same whenever it is asked for, so nothing is gained by opening a chest again; two towns in the same dungeon get different pieces.

The table can be read in the game: The Road → Dungeons → **What chests hold**.

### 20.3 Opening one

What a chest holds is **settled the moment it is found** and goes into what the run carries then. The opening is a show, so closing the window, or the game, loses nothing.

1. The chest sits large in the middle of the screen, rocking from side to side and hopping. Nothing on the screen says how rare its piece is.
2. Tapped (or Enter), it squashes, the lid is thrown back, the lock drops off and light pours out.
3. A reel of **shadowed** pieces runs in the light, fast, then slower. The server sends the reel: pieces of every rarity (the rare ones seldom, to tease), never the same twice running, ending on what was won.
4. The last shadow holds a breath, then takes its colour: the piece, its name and its rarity.
5. **Take it.**

**The rarer, the bigger the show:**

| | Reel | Sparks | Rays | Rings | Flash | The screen shakes |
|---|---|---|---|---|---|---|
| Common | 2.4 s | 8 | – | – | – | – |
| Uncommon | 2.9 s | 14 | faint | – | – | – |
| Rare | 3.3 s | 24 | yes | 1 | – | – |
| Epic | 3.8 s | 40 | strong | 2 | yes | – |
| Legendary | 4.2 s | 70 | full, turning faster | 3, twice | yes | yes |

**Skip** (or Escape) goes straight to the reveal. For players who ask their device for less motion there is no reel and no sparks: the chest is open and says what it held.

**When.** On the path screen, never over a battle: a chest from a fight is opened when the battle is left. The battle's last screen says "an iron-bound chest, still shut". Until a chest has been opened its piece is left out of the lists of what the run carries, so they do not give it away. Chests wait one behind another if there are several. The server is told when one has been opened (`POST /api/dungeons/run/chest`), so it is not shown again on another device.

Dev Tools → 💀 Dungeons → **Chests** opens a showing at each rarity (nothing is given).

### 20.4 What it does to the numbers

Not simulated. A gilded chest is worth about 65 wealth at green (mostly uncommon gear) and about 220 at purple by sale value, against a clear's budget of 120 and 1,600 (`DUNGEON_CONTENT.md` §8.2): at green it is a real part of the take, at purple it is the chance of the piece that matters, not its sale value. **Watch:** whether common pieces from a wooden chest at green feel like nothing (they sell for 12 to 35).

### 20.5 Not built

- Pieces only a dungeon gives (named gear), and a rarity above legendary.
- A chest for a quest's reward (a contract pays wealth; the story pays what it says).
- Sound made for it (it borrows the fishing reel and a card's flip).
- Research that changes the luck number.

## 21. Built 2026-11-30: the dungeon, full screen

Decided by the owner on 2026-11-30. The dungeon's window is the whole screen (`KWWindow` size `full`, with no margin). On a screen at least 1,000 px wide the run is three columns:

| Left | Middle | Right |
|---|---|---|
| The party, one under another, with faces, health and bonds. Under them, what they carry: blessings and curses, keepsakes, the pack, the chests opened. | The path, taller than it was (the rooms are bigger). At the door, the omen's cards above it. | This room: what happened, the talk by the fire, what it wants (a rest, an event, a fight). With nothing to decide, **the ways on**: a button for each, saying what the room is and who is in it. |

Along the foot, always in view: what the run carries, and **Turn back**.

Narrower than that, and on every phone, the four parts stack in the same order (the party, the path, the room, what they carry), as before. The road there and the ending are one column, no wider than a page.

What it is for: nothing scrolls on a desktop any more (the talk scene and an event used to push the party off the top), and going from the path into a battle and back no longer changes the size of the screen.

## 22. Built 2026-11-30: choosing a party

Asked for by the owner on 2026-11-30. Wherever a dungeon's party is chosen (the tavern's board, and a dungeon's panel on the map) there is one picker (`KWCrew` in the frontend's `js/citizen-picker.js`):

- **Search** by name, as it is typed.
- **Show one class** (each class the free adults have, with how many), or only the **fighters** (guards, archers, wizards, hearthkeepers).
- **Order** by level in their trade (to begin with) or by name.
- Each citizen shows their class and level.
- A **gold star** on each. Starred citizens are always listed first, here and in the tavern's own picker for solo and party quests. The star is kept by the server (`citizens.starred`; `POST /api/citizens/:id/star`), so it is the same on every device. It changes nothing else about the citizen.
- Those already chosen are listed before everyone, whatever is being searched or shown.

**Not built:** the star in the citizens' own panels, and the filters in the tavern's solo and party pickers (they have the star's order only).

## 23. From the owner's play, 2026-12-01

Nine things the owner found or asked for after playing the merged build. The proofs are section 19 of the frontend's `verify/dungeons_proofs.js`, `scripts/dungeon_bonds_test.js` (29 checks) and `scripts/tactics_ground_test.js` (Defend).

### 23.1 A dungeon on the map: an entry, a window, then who goes

The tile's panel was overloaded: the dungeon's whole card, the party picker and the pack were all in it. Now:

1. **The tile's panel** is the land's usual panel with one short entry for the dungeon: its name, its skull, one line on where the town stands with it, and a button, **The dungeon**.
2. **The dungeon's window** (a small one): what it is, in a few facts (floors, who lives there, who it is written for, what is at the end, when it goes), the race for it, and one thing to do: **Dispatch a party**. Nobody is listed yet.
3. **Dispatch** opens the party picker (§22) and the pack, with a way back; then **Send them**.

The Land → Dungeons leads to the same window.

### 23.2 The road is a window, with the party walking along it

While the party is on the road the dungeon's screen is a small window, not the whole screen: a strip from home to the door with the party's faces walking along it (the clock moves them), the time left, who went, and **Call them back**. When they reach the door the same window becomes the whole screen (§21); when the run is over it is a window again, and a party walking home is the same strip the other way.

### 23.3 An omen at every floor's door

Going deeper used to show the first floor's three cards turning over again. Now **each floor has a draw of its own**: three new cards, face down, none of them a mark the party already carries, and what is drawn is added to what was. A two-floor dungeon gives two omens; they stack. (`dungeon_runs.omen` is `{ floors: { "0": { picked, cards }, … } }`.)

### 23.4 What a chest's piece does

Hovering what a chest gave (or tabbing to it; always, on a touch screen) shows a bubble: the piece's name, where it is worn and what it adds ("Weapon · Combat +7"), and its own words. The same bubble is on a chest's chip under the party and on the ending.

### 23.5 Two bugs

- **Everyone started a fight a little hurt.** A citizen bound to someone in the party has more health for it (§18.1), but the board capped the health they walked in with to their health *before* bonds. A party all bound to each other (+12%) began every fight about a tenth down. They walk in with the health the run has for them now.
- **The land flashed by between a battle and the dungeon.** The battle was taken away before the dungeon's screen had been read again and put up. The dungeon's screen is put up first.

### 23.6 Skull colours and boxes

On the owner's machine the coloured-circle emoji (and several newer ones) drew as empty boxes. A skull's colour is a dot drawn by the page now, everywhere on the dungeon's screens; the title's subtitle says the difficulty in words. For the rest, the game's two fonts fall back to the device's own emoji and then to **Noto Color Emoji** (a web font, fetched only for the emoji a device lacks). That covers the windows drawn with the design tokens; the older screens' own font rules do not have the fallback yet. The lasting answer is the game's own icons (`TACTICS_ASSETS.md` §7.1).

### 23.7 Injuries: what the odds are

Asked: two citizens fell in one dungeon, were stood back up, and both came home with a limb "permanently broken". Unlucky, not broken. Anyone who went down rolls once at the end of the run (`lib/injury_table.js`), a number from 1 to 100:

| Roll | | For a citizen stood back up |
|---|---|---|
| 1–34 | nothing | 34% |
| 35–64 | a scratch (a day) | 30% |
| 65–82 | a wound (five days) | 18% |
| 83–93 | a scar (for good, no effect) | 11% |
| 94–98 | crippling (for good, with a stat penalty) | **7%** |
| 99–100 | fatal | cannot happen to them: it becomes crippling, which is why the line above is 7 and not 5 |

Two cripplings from two rolls is about 1 in 200 for plain adults. It is likelier for some: an elder rolls 10 higher (17% crippling), a frail citizen 12 higher, each lasting injury already carried 3 higher.

**Decided by the owner, 2026-12-01, and built: a citizen who was stood back up tops out at a scar.** A board fight puts citizens down far more often than the old battles did, so a 7% chance of a lasting penalty every time was harsher in dungeons than it was meant to be. For them the table is now: nothing 34%, a scratch 30%, a wound 18%, a scar 18% (for good, no effect), and nothing worse, whatever their age or traits. A citizen still down when the run ends, and everyone in a party that is driven out, roll on the whole table as before (crippling 5%, fatal 2%). (`lib/combat_resolver.js` `rollInjuryFor`, `no_fatal`.)

### 23.8 A start that is refused is never silent

Reported by the owner on 2026-12-01: starting debug dungeons and sending citizens to nearby dungeons, "nothing happened"; the console showed a party setting out (`dungeon_started`) and then every start after it answered 400. Run locally, the live server and site start dungeons from Dev Tools and from the map without trouble on a town with no party out, so the 400s were most likely the rule that **a town sends one party at a time**, met by screens that had been drawn before the party set out and still offered to start. The refusal was written beside the button (or, in Dev Tools, at the foot of a long panel), which is easy to miss. (Not confirmed on the live town: the 400's own words were not in the report.)

Now, wherever a run is started (the map, the tavern's board, Dev Tools):

- A refusal is a **toast** as well as words beside the button.
- If the reason is that the town's party is already out, **that party's dungeon is opened**, and the map and the lists are read again.
- When a party sets out, every dungeon screen that is open reads its data again (the live event `dungeon_started` had no handler), so a stale screen does not go on offering.
- Dev Tools says why its start buttons are closed ("A party is already out … one party at a time") and points to **The run**, where it can be opened or ended.
- A dungeon's window, while the town's party is in another dungeon, has no Dispatch and a button to where the party is.

### 23.9 Health missing at the start of a fight: the other cause (2026-12-01)

§23.5 put right bonds. The same thing was still seen with a **blessing that gives health** (The Wood's Favour: endurance +2, which is six more health): the path showed everyone full, and the fight began with each of them six short, because the run's count of their health was carried in as a number and the fight's maximum had grown. Now health is carried in as a **share**: whoever the path shows at full health begins the fight at full health, and one at half begins at half of whatever their health is in that fight (more under a blessing or with a bond beside them, less under a curse). The proof is in `scripts/dungeon_bonds_test.js`.

## 24. Built 2026-12-01: something met on the road home

§15 named this as the next step. Decided by the owner on 2026-12-01: events, some of which lead to a fight; at worst a share of the loot; about one walk in three; and the party waits for the player. The rules are `lib/dungeon_road.js`; the proof is `scripts/dungeon_road_test.js` (32 checks) and section 21 of the frontend's `verify/dungeons_proofs.js`.

### 24.1 When

A party that **walks** home (a map dungeon, or one from the tavern's board) **carrying something** may meet someone half way.

| | |
|---|---|
| How likely | `DUNGEON_ROAD_MEET` (Dev Tools → Life → Dungeons), one walk in three to begin with. A tenth more if what they carry is worth 150 or more (its wealth, and 20 for each thing in the packs); a tenth more on a road of five tiles or more. 0 turns meetings off. |
| Never | On a walk of under two tiles; with nothing carried; for a party driven out (it has nothing); for one called back on the road; for a run that ended because nobody was there (left idle). |
| Settled when | As the run ends, by the dungeon's seed, the town and the run. Nothing on the screen gives it away until they reach it. One meeting a walk at most. |

### 24.2 The party waits

Half way home the party **stops**. The town is told ("your party has met something… they are waiting for you"), and the dungeon's window shows the stopped party before anything else, even if the town has sent another party out meanwhile.

- **Nothing they carry reaches the stores** until the meeting is settled, however long that is. The four stay busy.
- **Left for a day** (`DUNGEON_IDLE_HOURS`), they take the meeting's cautious choice by themselves and walk on. A road fight nobody came back to is given up as lost.
- Settled, they walk the rest of the road: the half that was left, longer if they sheltered or went out of their way.

### 24.3 The five meetings

Each is an event in the shape of an event room's (§16): a certain choice, a try (the same odds: the stat, +35% for a suited career, the best of the party tries), or a gamble; the roll is the run's own. The first choice listed is the cautious one.

| Meeting | Choices |
|---|---|
| 🌉 **Brigands at the Bridge** | **Pay the toll:** lose 15% of the wealth carried. **Talk them down** (charisma; a Merchant, Tavernkeep or Shopkeeper): nothing, or lose 30%. **Fight them for the bridge:** won, 30 wealth from the hat; lost, lose 50%. |
| 🧳 **A Lost Traveller** | **Point the way and walk on:** nothing. **See them to the right road:** 15 wealth, and the rest of the walk is a quarter longer. **Ask what brings them out here** (55%): an ancient coin, or lose 10% (a cutpurse). |
| ⛈️ **A Storm Breaks** | **Shelter until it passes:** the rest of the walk is half as long again. **Heads down and push on** (endurance; a Porter, Woodcutter or Miner): nothing, or one thing from the packs is lost. |
| 🐺 **Wolves on the Scent** | **Throw them the rations and go:** lose 10%. **Run for the ford** (agility; a Scout, Archer or Forager): nothing, or lose 25%. **Turn and drive them off:** won, 20 wealth; lost, lose 40%. |
| 🛒 **An Overturned Cart** | **Step round it and walk on:** nothing. **Right the cart** (strength; a Builder, Blacksmith or Woodcutter): 25 wealth, or the rest of the walk is a quarter longer. **Take what has spilled** (50%): three wool, or it was bait: a fight with brigands (lost, lose 40%). |

**The stakes.** A toll is a share of the *wealth* carried, never more than half (`MAX_TOLL`); a party with no wealth loses one thing from its packs in its place. Nothing takes the rest. Chests' pieces are in the packs like anything else, so a storm can take one; nothing targets them.

### 24.4 A fight on the road

A battle on the board like any other, against three brigands or three wolves **at the dungeon's skull**, on the dungeon's land. The party fights as the run left it (the same health; whoever was down stays down); the run's blessings, curses and pack are over and do not come. With nobody on their feet, the choices that fight or try are closed.

- **Won:** what the meeting promised, experience for the fight, and they walk on. Whoever fell is picked up: a scar at most (§23.7).
- **Lost:** they are not driven out of anything; the meeting takes its share and they walk on. Whoever fell rolls on the whole injury table.
- The battle can be stepped away from and come back to; the party stands where it is until it is over.

### 24.5 On screen

The road strip (§23.2) with the party standing half way and the meeting's mark above them; the meeting, with what they are carrying; its choices as buttons with their odds and what each can bring or cost; and a note of what happens if nobody answers. Afterwards the run's last screen has "On the road home": the choice, the roll, the fight if there was one, and what changed; the town's news says it too. Dev Tools → 💀 Dungeons → **Meet something on the road now** makes the party walking home meet a chosen meeting.

Where it lives: `dungeon_runs.meet` (`ahead`, `waiting`, `fighting`, `done`); `lib/dungeons.js` `meetingFor` (in `finishTx`), `arrivals` (reaching it), `answerMeeting`, `roadResolved` and `afterRoad` (the fight), `sweep` (nobody answers); `POST /api/dungeons/run/meet`; live events `dungeon_met` and `dungeon_road`.

### 24.6 What it does to the numbers

Not simulated. Over many walks the cautious choices cost a little (the toll, the rations) or nothing, and the bold ones pay on average for a party that can win a fight at its dungeon's skull after a whole run, which is the point: the walk home is where a party that came out strong is rewarded and one that limped out is careful. **Watch:** whether a road fight at red or purple, after the boss, is winnable at all by a party that has just cleared it; if not, the fight choices there are a trap and should be at a skull lower.

### 24.7 Not built

- More meetings, and ones that know the land (a ferry on a river road, a rockfall in the hills) or the season.
- A neighbour's patrol, a clanmate's party met on the same road.
- A meeting on the way **there**.
- The stopped party drawn as stopped on the world map: the map's travel layer shows it walking until the time it would first have been home, then not at all until the meeting is settled.

## 25. Built 2026-12-01: named gear that only a dungeon gives

Decided by the owner on 2026-12-01: each boss has pieces of its own, and they are won as **a chance in the boss's chest**. The rules are `lib/dungeon_loot.js` (`NAMED`, `NAMED_ODDS`, `named`); the items are made by the dungeons' migration; the proof is `scripts/dungeon_loot_test.js` (40 checks) and section 22 of the frontend's `verify/dungeons_proofs.js`.

### 25.1 The pieces

Two for each boss: something it wore (**epic**), and its own weapon (**legendary**). Nothing else gives them, no workshop makes them, and they are **not for trade**: a town that has one beat that boss.

| Boss (where it is met) | Worn | Weapon |
|---|---|---|
| Redtooth (plains) | 🧥 The Brigand King's Coat: armour, combat +5, mood +4 | ⚔️ Redtooth's Cutlass: a sword, combat +8, 1d10+3 |
| Old Greyfeather (forest) | ✨ Cloak of Stars: trinket, scouting +4, combat +2, fewer injuries | 🌙 Greyfeather's Moon Staff: a staff, combat +7 |
| The Storm Matriarch (mountain) | 👑 The Matriarch's Circlet: trinket, scouting +3, combat +2, mood +5 | 🪶 Stormfeather Bow: a longbow, combat +8 |
| Grum (hills) | 🛞 The Cart-wheel Shield: a shield, combat +4, blocks 9 (a tower shield is 8), fewer injuries | 🌳 Grum's Tree: a hammer, combat +8, 1d12+2 |
| Old Snapjaw (river) | 🐢 The Toll-keeper's Shell: armour, combat +4, armour class 9 | ⚓ Snapjaw's Anchor: a polearm, combat +8, 1d10+2 |
| The Bog Mother (marsh) | 🍄 Crown of Toadstools: trinket, farming +4, crafting +2, mood +4 | 🏮 The Bog Mother's Lantern: a lantern, combat +7 |
| The Hollow King (ruins) | 👑 The Rusted Crown: trinket, combat +4, fewer injuries | 🗡️ The Hollow King's Blade: a sword, combat +8, 1d10+3 |

Each weapon is of a kind (`lib/gear_kinds.js`) and does on the board what its kind does: the Tree hits a quarter harder and its bearer walks one less, the Anchor reaches two tiles, the Moon Staff makes Wild magic a fifth stronger, and so on. They are a little better than the best a workshop makes (a mithril blade is combat +7, 1d10+2), not a different game.

### 25.2 How one is won

A boss's **gilded chest** is asked first whether it holds one of that boss's pieces. If it does, that is the chest's piece, in place of the loot table's (§20); if not, the table's roll stands as before.

| Skull | 🟢 | 🟡 | 🟠 | 🔴 | 🟣 |
|---|---|---|---|---|---|
| A named piece | 3% | 5% | 9% | 14% | 20% |
| …of which the weapon | 0.9% | 1.5% | 2.7% | 4.2% | 6% |

- Three in ten are the weapon, the rest the worn piece.
- **A piece the town has never won comes before one it has**: a town with the Coat that rolls a named piece gets the Cutlass. With both won, another is a second of one.
- The roll is the run's own (the seed, the town, the run), so it is the same however often it is asked; a town goes into a dungeon once, and meets the boss again in another of that land's dungeons, where it is asked afresh.
- `DUNGEON_LOOT_LUCK` multiplies this chance as it does the rare end of the table.
- The Lantern Road's three bosses are bosses like any other: their chests can hold their pieces.

### 25.3 On screen

The chest's reveal marks a named piece (⚜, "Redtooth's own") under its name, and its bubble says "Only that chest gives it", and "Your town's first" when it is. Among a run's chests it has a double border and the same line in its tip. **What chests hold** has a new part, *The bosses' own*: how many of the fourteen the town has won, the chance by skull, and each boss with where it is met and its two pieces (what each is, what it does, won or not yet).

### 25.4 What it does to the numbers

Not simulated. At red, a town that clears a boss's dungeon every day sees one of its pieces about once a week and its weapon about once in three weeks; at green, about once a month and once in three. The pieces are a step above crafted gear, so a town with several is a little stronger in every fight: **watch** whether that makes red and purple too easy for a town that has farmed orange.

### 25.5 Not built

- A thing on the board that only the named piece does (the Cutlass answering a blow, the Cloak hiding its wearer). Today they are their kind, with better numbers.
- A hall or a wall at home where the fourteen are shown; the star in a citizen's panel for one who carries one.
- Pieces for elites, and for the Lantern Road's ending.
- Art: each piece wants an icon of its own (`TACTICS_ASSETS.md` §7).

## 26. Built 2026-12-01: the first lesson, a teaching dungeon

Asked for by the owner on 2026-12-01. One short, **safe** dungeon for every town, on the tavern's board until the town has cleared it: **The Cellar Under the Hill**. It is a quest dungeon like the others (`lib/dungeon_quests.js` `LESSON`, kind `lesson`); the proof is `scripts/dungeon_lesson_test.js` (25 checks) and section 23 of the frontend's `verify/dungeons_proofs.js`.

### 26.1 What it is

One floor, five rooms in a straight line, at the easiest skull, one tile off (a walk of `DUNGEON_WALK_SECS` each way). Each room teaches one thing, in a few lines:

| Room | Teaches | The lesson says |
|---|---|---|
| A fight: one rat | Walking and striking | A turn is a walk and one thing, in either order; the blue tiles; Attack, confirm, End turn. |
| A fight on a hill: a rat and a slinger | Sides, backs and high ground | A blow from the side does a quarter more, from behind half as much again; height; choosing which way to face. |
| A rest | Resting | Health does not come back between rooms; a rest mends once; two can talk by the fire; read the path ahead. |
| A treasure room (a wooden chest, for certain) | Chests | What a treasure room gives; who guards the iron-bound and the gilded chests; harder dungeons hold rarer things. |
| The last room, among trees: a fox and a polecat | Abilities, Defend, and who to strike first | Abilities and their turns to be ready again; Defend; put the healer down first; cover; and that a real boss has a trick and changes at half health. |

An omen is drawn at the door as anywhere, and the last room leaves a gilded chest like any dungeon's (it is not a boss's, so it holds nothing named).

### 26.2 Why it is safe

- **Nobody is hurt.** Whoever falls there rolls for no injury, whether the party clears it or is driven out.
- **The foes are feeble**: ordinary brigands with about three fifths of the health and half the bite of an easy dungeon's. No real boss is down there.
- **It can be tried again at once.** A party driven out finds it on the board again the same day, as a new attempt; the board says how many times it has been tried.
- The walk is too short for anything to be met on the road (§24.1).

A clear pays 30 wealth, two bandages and a torch (the first supplies, so the next dungeon can be packed for), on top of what is found. Cleared once, it is off the board for good; the board keeps a line, "learned".

### 26.3 On screen

- **The board:** the lesson's card is the first thing on it: who asks, what each of the five rooms teaches, that it is safe, what it pays, and "Choose a party" (the same picker and packing as a contract).
- **The path:** a box at the top of the room's column says what the room ahead teaches (or, in a room that waits on something, that room); the run's heading says it is a safe place.
- **The fight:** the lesson is the first thing on the placing screen, and through the fight a card over the top left of the board, which can be put away (on a phone it begins put away, as a chip).

How it is made: a room of a hand-written layout may carry `lesson: { title, text }`, a land of its own for its fight (`land`), a chest for certain (`chest: 'wooden'`), and its layout `safe: true`. Any story could use them. Dev Tools → 💀 Dungeons → the board's reset, with the story, puts the lesson back.

### 26.4 Not built

- Lessons that watch what the player does (a prompt that waits for the walk, then the Attack). These are words beside a real fight.
- Fields made for the lesson: the hill and the trees are the land's own, by the seed, so the high ground is there but not always between the party and the slinger.
- A second lesson for what comes later: events, supplies, bonds, omens in depth, the road home.
- Pointing a new town at the board when it is founded (a note in the town's first news, a mark on the tavern).

