# Tactics battles: art, sound and music to make

For `docs/TACTICS.md`. Written 2026-11-20; the cast, the icons and the effect art reworked 2026-11-21. The same file is in both repos.

Everything here has a stand-in today, so nothing blocks anything: foes are drawn as an emoji, abilities show an emoji, effects are drawn by code, older sounds fill in, and the card battles' music plays.

**How a file gets into the game.** Four kinds of file are wired up now: foe pictures (§1), ability icons (§4.1), sounds (§5) and music (§6). Put the file in the folder named, with the name given, then run this in the frontend repo:

```bash
node scripts/pack_tactics.js
```

It lists what is there in `assets/tactics/manifest.json`, and the game uses it from the next load. A half-finished set is fine. **Since 2026-12-06 the board's own art is wired too: ground, trees and things, backdrops, portraits, effects and a skin for the panels. §8 says what to make, at what size, and with which tool.** Everything else in this document is not wired yet; make it when you like and it will be put in when it exists. Each section says which it is.

## What to make, in order

| # | What | Tool | Why now |
|---|---|---|---|
| 1 | Sounds: the nineteen in §5 | freesound, Kenney, pixabay | an afternoon's work; the battle is nearly silent without them |
| 2 | ~~Music~~ | | **In (2026-11-23):** thirteen pieces. Still wanted: the hills, the ruins, a second for the meadows, winter (§6) |
| 3 | The Stoat Captain and Redtooth (§1) | PixelLab | **Five Brigands are in (2026-11-23)**; these two finish the band. Then walking for the four diagonals |
| 4 | Ability icons: the villager's and the trades' eight (§4.1) | the same generator as the classes' | **The four classes' twenty are in (2026-11-23).** These eight finish the set |
| 5 | The mouse's battle animations (§2) | PixelLab | attacks read as a nudge until these exist |
| 6 | Class looks for the mouse (§2) | PixelLab | a Guard and a Wizard look the same |
| 7 | The other three bands (§1), then their bosses | PixelLab | **The Night Pack's four are in (2026-12-01)**, with Old Greyfeather. A band at a time: each is a dungeon's worth |
| 8 | Icons for what foes do (§4.1): 21 shared icons | PixelLab or a pixel editor | one set covers every foe |
| 9 | Portraits, band emblems, backdrops (§4.4) | PixelLab or ChatGPT | polish that makes it look finished. **The six status pips are in (2026-11-23)** |
| 10 | Trees, rocks and ground (§3) | PixelLab or ChatGPT | the code-drawn ones are decent |
| 11 | Effect art (§4.3) | PixelLab | last: the code-drawn effects already work, and only a few would gain |
| 12 | The other six species | PixelLab | the largest job in the game; last |

## 1. Foes

**Wired. Folder:** `assets/sprites/creatures/`

**Who they are.** Everyone in Kindlewood walks on two legs and wears clothes, and so do those who mean it harm. No animal here walks on four legs: a foe is an outlaw, a raider, one of the marsh folk, a villager the blight has hollowed out, or something out of a story (an ogre, a harpy; the owner's rule is "no four-legged animals", and anything mythical is welcome). There are 30, in five bands, and every band has someone who fights up close, someone who strikes from far off, and someone who heals or casts. The list, with what each does, is `lib/tactics_foes.js` on the server.

**In the game (2026-11-23): all seven Redtooth Brigands**, from the owner's PixelLab exports: the Rat Cutpurse, Weasel Slinger, Fox Footpad, Polecat Sawbones, Boar Bruiser, the Stoat Captain and Redtooth himself. They turn to face all four ways, stand at their own height beside a citizen (Redtooth at 1.9 of a mouse), and show their faces in the row of who acts next. **And four of the Night Pack (2026-12-01):** the Wolf Raider, the Wolf Bowhunter, the Pack Chieftain and Old Greyfeather, from the owner's PixelLab exports; they suit the band's brief (blue war paint, grey hide and bone; the owl's cloak of stars and moon staff) and stand at 1.3, 1.25, 1.65 and 1.9 of a mouse. Two things about these four exports:

- **Their idle animations are not used yet.** They came facing north, east, south and west. Standing side on, a foe facing down-right and one facing up-right would look the same, and which way a foe faces matters in a fight; so an idle is used only when it is drawn for the four diagonals. The frames are kept in `art/tactics/foes/<key>/idle/` and the four breathe by the game's own breath meanwhile.
- **The Wolf Raider came without its walk to the west.** Its walk east is mirrored for it (the hatchet changes hands while it walks). Export the west walk, or better the four diagonals, and the mirror goes.

**Next to make:** the Crag Reavers (the hills and the mountain), then the Mire Folk.

**How a foe gets in.** Export the character from PixelLab with its **eight rotations** (that is what the five came as), unzip it into `art/tactics/foes/<key>/` in the frontend repo so that it has a `rotations` folder (`south-east.png` and the other seven), then:

```bash
python3 scripts/pack_foes.py
```

```bash
node scripts/pack_tactics.js
```

The first makes, for each foe, a sheet of the four views the board uses (south-east, south-west, north-east, north-west: a unit on the board always faces one of them, so nothing is mirrored) and a 64 × 64 face. The second lists them for the game.

**How tall it stands** is set in `art/tactics/foes/sizes.json`, in mouse-heights (a citizen is 1): the Rat Cutpurse 0.85, the Boar Bruiser 1.3, a boss about 1.9. The art can be drawn at any size; the game scales it to that height. Add a line there for each new foe (the "Small / as tall as / twice the mouse's height" in the tables below).

**Moving and standing (wired 2026-11-23).** A foe on the board moves and looks along one of the four diagonals. What the first seven came with:

- **A walk, facing north, east, south and west** (eight frames each). The board cannot use north and south, so for now **the walk east serves both ways right and the walk west both ways left**. It reads as walking, where before a foe hopped in its standing pose, but it turns side-on to walk and back to its three-quarter stance when it stops.
- **No idle animation.** The export's folder is called `Idle`, but it holds the eight standing pictures only. So the game makes a standing foe **breathe by itself** (it grows and settles by a hair, from the feet up).

**What to export to make it right**, for each foe, in PixelLab's animation list, choosing the four diagonal directions (**south-east, south-west, north-east, north-west**):

1. **Walking** (the same one as now, in those four directions).
2. **Breathing idle** (or whichever idle you like best; four to eight frames is plenty).

Unzip so that the frames sit at `art/tactics/foes/<key>/walking/<direction>/frame_000.png …` and `art/tactics/foes/<key>/idle/<direction>/…`, run the two commands above, and the game uses them in place of the side walk and the made-up breath: nothing else to change. An attack and a hurt animation would be the next step after that, and are not wired yet.

**Size and style:** a 128 × 128 canvas, transparent background, the foe standing in the middle. Pixel art in the same style as the mouse villager: a 1-pixel dark brown outline, flat shading in three or four tones, a warm storybook palette. The size it is drawn at does not matter: its height on the board is set in `sizes.json` (above).

**Tone:** fierce, never gory. Rogues from a picture book, not monsters. The Withered are sad more than frightening.

**Telling friend from foe.** Some foes are of a kind a player can be (a fox, a rat). So each band has one thing every member wears, in a colour no citizen's class uses, and it should be the first thing the eye finds:

| Band | Its mark | Where they are met |
|---|---|---|
| The Redtooth Brigands | a **red neckerchief** or red sash; patched brown leather | plains, forest, hills; stragglers by rivers and in ruins |
| The Night Pack | **blue war paint** on the face and arms; grey hide and bone | forest, hills, mountain |
| The Crag Reavers | a **black leather harness** with brass rings; storm-grey cloth | mountain, hills |

For an ogre or a harpy, change the opener's "An anthropomorphic woodland animal standing upright on two legs like a person, wearing clothes" to "A storybook [ogre / harpy], standing upright, wearing clothes" and keep the rest.
| The Mire Folk | a **cloak of woven green reeds**; a small glowing fungus lantern | marsh, river |
| The Withered | **grey, dull fur and hollow eyes with a dim green glow**; the torn, faded clothes of a villager | ruins, marsh, the deep forest |

**In PixelLab**, attach the mouse's idle sheet as the style reference every time, make the character at a three-quarter top-down ("high top-down") view with **eight directions**, and export the whole character. Start each with this, unchanged:

> Pixel art game sprite for a tactics battle, three-quarter top-down view from above and in front. An anthropomorphic woodland animal standing upright on two legs like a person, wearing clothes, the same build and proportions as the attached mouse villager. Full body, standing still, weapon in hand, facing down and to the left towards the viewer. Chunky, readable silhouette. One-pixel dark brown outline (#2a180c), flat cel shading with three or four tones per colour, warm storybook palette, the same style and pixel size as the attached mouse villager. A storybook rogue: fierce but charming, not gory. Transparent background, no ground, no shadow, no text.

Then the foe's own line from the tables.

"Stands in for" is the creature of the card battles whose place the foe takes on the board, so a dungeon written for cards still works.

### The Redtooth Brigands

| File key | Foe | What it does | Its line |
|---|---|---|---|
| `rat_cutpurse` | Rat Cutpurse (minion; stands in for the Marsh Rat) | quick; a shiv | A scrawny brown rat in a patched hooded jerkin, a red neckerchief pulled up over the nose, a short curved knife in one paw and a small coin purse on the belt. Long pink tail, one notched ear. Small: three quarters of the mouse's height. |
| `weasel_slinger` | Weasel Slinger (minion) | **ranged**: sling stones | A long thin weasel in a sleeveless leather vest and a red neckerchief, whirling a leather sling over one shoulder, a pouch of stones at the hip. Narrow sly eyes. As tall as the mouse, and slimmer. |
| `fox_footpad` | Fox Footpad (stands in for the Wild Fox) | a cutlass; throws sand (weakens) | A lean red fox with a black cloth mask over the eyes, a red sash round the waist, a patched brown coat with the collar up, a notched cutlass in one paw and the other paw closed on a fistful of sand. A sly grin. A little taller than the mouse. |
| `polecat_sawbones` | Polecat Sawbones | **heals** its friends; throws stinging tonic | A dark-masked polecat in a stained leather apron over a shirt with rolled sleeves, a red neckerchief, round spectacles, a leather satchel of bottles and bandages, holding a small corked green bottle ready to throw. As tall as the mouse. |
| `boar_bruiser` | Boar Bruiser (heavy; stands in for the Thornback Boar) | a maul; a charge that knocks back; braces | A stocky wild boar standing upright, in a leather jerkin studded with iron spikes along the shoulders and back, a red sash, two curved tusks, small angry eyes, a heavy wooden maul over one shoulder. One and a third times the mouse's height, and broad. |
| `stoat_captain` | Stoat Captain (elite) | two blades; a low blow; **rallies** the band | A proud stoat in a long faded blue coat with brass buttons, a wide hat with a red feather, a red sash, a slim sword in each paw. Chin up, a scar across the muzzle. One and a quarter times the mouse's height. |
| `redtooth` | Redtooth, the Brigand King (boss, plains) | twin cutlasses; throwing knives; barks orders | A big scarred stoat in a stolen crimson coat with gold braid, far too fine for him, a dented gold circlet tipped over one ear, one front tooth capped in red metal, a broad cutlass in each paw, knives across the chest. Fills the frame: twice the mouse's height. |

### The Night Pack

| File key | Foe | What it does | Its line |
|---|---|---|---|
| `wolf_raider` | Wolf Raider (stands in for the Night Wolf) | a hatchet; a howl that **emboldens** the pack | A charcoal-grey wolf standing upright in rough hide armour laced with bone toggles, blue war paint in stripes across the muzzle and forearms, a hatchet in one paw, head thrown slightly back. Pale blue eyes. One and a third times the mouse's height. |
| `wolf_bowhunter` | Wolf Bowhunter | **ranged**: a shortbow; a shot that slows | A lean grey wolf in a hooded hide cloak, blue war paint across the eyes like a band, a short horn bow drawn half back, a quiver of grey-feathered arrows on the back. One and a quarter times the mouse's height. |
| `pack_chieftain` | Pack Chieftain (elite) | a greataxe; cleaves all round; howls | A huge dark wolf in a mantle of pale fur and a necklace of teeth, a bone pauldron on one shoulder, blue war paint over half the face, a long two-handed axe held across the body. One and two thirds times the mouse's height. |
| `greyfeather` | Old Greyfeather (boss, forest) | talons; **casts** moonbolts; a swoop on everyone near | A vast grey owl standing upright in a long midnight-blue cloak stitched with small silver stars, a tall staff of twisted wood topped with a crescent moon, huge round amber eyes, wings half open under the cloak. Fills the frame: twice the mouse's height. |

### The Crag Reavers

| File key | Foe | What it does | Its line |
|---|---|---|---|
| `mountain_harpy` | Mountain Harpy | fast and leaps high; talons; a shriek that weakens | A harpy: a fierce bird-woman with brown-grey wings for arms, a feathered body, a sharp hooked nose like a beak and wild feathered hair, in a black leather harness with brass rings and a short storm-grey kilt, a hooked knife strapped to each taloned heel, wings half spread. One and a third times the mouse's height. |
| `crow_stormcaller` | Crow Stormcaller | **casts**: a spark lash; a gale that slows a whole row | A black crow in a ragged storm-grey cloak and a black leather harness, a copper rod with a forked tip raised in one wing-hand, small sparks at its tip, a string of copper charms round the neck. As tall as the mouse. |
| `hill_ogre` | Hill Ogre (heavy) | slow; a club; a ground slam that stuns | A big pot-bellied ogre with mossy green-grey skin, in a patched hide kilt and a black leather shoulder strap, a tree-branch club over one shoulder, a small head with one tusk and a bored look. Fills most of the frame: one and three quarters times the mouse's height. |
| `stormcrow` | Stormcrow (elite) | dives; **casts** lightning and a thunderclap over an area | A great raven in a high-collared mantle of black feathers over a black harness, wingtips crackling with pale blue sparks, a crown of copper wire, eyes glowing white-blue. One and a half times the mouse's height. |
| `storm_matriarch` | The Storm Matriarch (boss, mountain) | dives; a gale; a shriek | A harpy queen: a tall bird-woman with great storm-grey wings spread wide, wind lines curling off them, a mantle trimmed with white feathers, a silver circlet in wild feathered hair, a black harness set with a blue stone, a fierce golden glare. Fills the frame: twice the mouse's height. |
| `grum` | Grum, the Ogre Chief (boss, hills) | a great club; **throws boulders** over an area; a roar | An enormous ogre with grey-green skin, a breastplate made from a cart wheel strapped on with black leather, a necklace of brass rings, a whole young tree for a club, one ear torn, two tusks, small bright eyes. Fills the frame: twice the mouse's height and very broad. |

### The Mire Folk

| File key | Foe | What it does | Its line |
|---|---|---|---|
| `newt_darter` | Newt Darter (stands in for the Bog Lurker) | **ranged**: a blowpipe of venom darts (poison); a bone knife | A slim dark green newt with an orange belly, standing upright in a short cloak of woven green reeds, a long reed blowpipe raised to its mouth, a bandolier of small feathered darts, bulging eyes. As tall as the mouse. |
| `toad_sporecaller` | Toad Sporecaller (stands in for the Fungal Toad) | **casts** a spore cloud over an area (poison); a staff | A fat brown toad standing upright in a reed cloak and a wide hat with red-and-white toadstools growing on it, a gnarled staff with a glowing green puffball on top, half-closed eyes, a wide flat mouth. As tall as the mouse and twice as wide. |
| `heron_lancer` | Heron Lancer (stands in for the River Pike) | a long spear that reaches two tiles and through a row | A tall grey heron standing upright in a short reed cape and a rope belt, a long fishing spear held level in both wing-hands, a black crest feather, a thin yellow beak, cold patient eyes. One and a half times the mouse's height, and thin. |
| `snapper_shellback` | Snapper Shellback (heavy) | a bite; pulls into its shell (a lot of block) | A snapping turtle standing upright, its shell studded with iron and hung with reed netting, a hooked beak, thick scaly arms, a small green lantern hanging from the shell's rim. One and a quarter times the mouse's height, and wide. |
| `bog_witch` | Bog Witch (elite) | **casts** hex bolts and a curse over an area; **heals** with a foul brew | An old warty toad standing upright in a tall hat of woven reeds and a ragged shawl, a lantern with a purple flame on a crooked pole in one hand and a small steaming black pot in the other. One and a quarter times the mouse's height. |
| `old_snapjaw` | Old Snapjaw (boss, river) | a snap; a thrash; an anchor on a chain that stuns | An ancient snapping turtle standing upright, its mossy shell hung with old toll-chains and a brass bell, a rusted anchor on a heavy chain swung in one hand, one eye clouded white, a jaw like a trap. Fills the frame: twice the mouse's height and broad. |
| `bog_mother` | The Bog Mother (boss, marsh) | a slam; a tongue lash; a spore storm; heals herself | An enormous pale green toad queen sitting upright on a low throne of roots, a crown of red toadstools, a reed robe spread round her, heavy-lidded golden eyes, a glowing puffball sceptre. Fills the frame: twice the mouse's height and wider than tall. |

### The Withered

For every Withered, add to the opener: "A villager hollowed out by a blight: dull grey fur, hollow eye sockets with a dim green glow, dead leaves and small pale fungus on the shoulders, clothes faded and torn. Sad more than frightening."

| File key | Foe | What it does | Its line |
|---|---|---|---|
| `hollow_thrall` | Hollow Thrall (stands in for the Withered Husk) | slow; claws; a rotting touch (vulnerable) | A withered vole villager in a torn apron and one remaining boot, arms hanging, one paw reaching forward, head tilted. A little taller than the mouse. |
| `hollow_bowman` | Hollow Bowman (minion) | **ranged**: bone arrows | A thin withered shrew in the rotted tabard of a town watch, a cracked longbow in hand, an arrow of pale bone on the string, a dented kettle helm. As tall as the mouse. |
| `rot_shaman` | Rot Shaman | **casts** hexes; **heals** its kin | A hunched withered shrew in a ragged moss-green hood and mouldering robes, a crooked staff hung with small bones and a lantern of sickly green light; its face in shadow except the glow of the eyes. As tall as the mouse. |
| `husk_brute` | Husk Brute (heavy) | a smash; rot breath down a row (poison) | A withered badger blacksmith twice the size it was, a scorched leather apron, a cracked anvil-hammer in one swollen arm, pale mould breathing out of its mouth like mist. One and two thirds times the mouse's height. |
| `husk_knight` | Husk Knight (elite) | a cleaver; a shield; reaps all round | A withered hare in rusted plate armour over grey fur, a torn green surcoat, a notched cleaver in one hand and a round shield furred with mould in the other, a helm with one broken ear-guard. One and a half times the mouse's height. |
| `hollow_king` | The Hollow King (boss, ruins) | a rusted blade; a wail; a crown of rot over an area | The tall, thin, withered figure of a long-dead mouse king: a rusted crown, the rags of a purple royal cloak trailing, a long pitted sword point-down in both hands, the green glow strongest in the chest. Solemn, bowed head. Fills the frame: twice the mouse's height. |

**A good first batch:** the six Brigands. They are the commonest foes, they are what the practice box shows first, and they prove the style (an upright animal in clothes with a band mark) before the other twenty-four are made.

**Later:** a short attack pose and a flinch for each foe (two more pictures per view), so a foe swings its weapon in place of sliding forward. Not wired; say when the stills are in and it will be.

## 2. Citizens in a battle

**Not wired yet.** Citizens are drawn from the villager sheets (`assets/sprites/villagers/`), which have standing and walking in eight directions for the mouse. Made the same way as the mouse's other animations (PixelLab; GIFs into `art/villagers/mouse/`, then the sprite packer; `docs/ART_GUIDE.md`).

**Battle animations**, each for the mouse facing **south-east** and **north-east** (the other two diagonals are mirrored), 6 frames, the same frame size as the walk:

| File (`art/villagers/mouse/`) | Ask for |
|---|---|
| `strike_se.gif`, `strike_ne.gif` | "attacking: draws a short blade back and swings it forward in one cut, then returns to standing" |
| `shoot_se.gif`, `shoot_ne.gif` | "shooting a bow: raises a short bow, draws the string, looses, lowers it" |
| `cast_se.gif`, `cast_ne.gif` | "casting a spell: lifts both paws, a small glow gathers between them, thrusts it forward" |
| `guard_se.gif`, `guard_ne.gif` | "bracing: crouches slightly and raises one arm across the body as if behind a shield, holds" (4 frames) |
| `hurt_se.gif`, `hurt_ne.gif` | "taking a hit: flinches backward, then recovers" (4 frames) |
| `down_se.gif` | "collapsing: staggers, drops to the knees and lies down" (6 frames; one direction is enough). **Needed more now:** a citizen who goes down stays on the board, lying, until healed. Today the standing sprite is turned on its side and greyed; the last frame of this would replace it. |
| `cheer_s.gif` | already asked for in the art guide; reused for a victory |

**Class looks.** Today a class is a coloured dot beside the health bar. The real answer is the mouse dressed for each class, as its own set of sheets: standing and walking first, the animations above after.

| Folder | The look |
|---|---|
| `art/villagers/mouse_guard/` | A round wooden shield on the left arm, a short blade, a simple iron cap. Steel blue. |
| `art/villagers/mouse_archer/` | A short bow in hand, a quiver on the back, a green hood. |
| `art/villagers/mouse_wizard/` | A pointed soft hat with a bent tip, a long robe, a staff with a small crystal. Violet. |
| `art/villagers/mouse_hearthkeeper/` | A warm orange shawl and a small hanging lantern on a short crook. |

The opener for each: "The attached mouse villager, unchanged in size, proportions and colours, now wearing and carrying: [the look]. Same pixel art style, same outline, same eight directions."

## 3. The ground, trees and rocks

**Wired 2026-12-06: the folders, names and sizes are in §8.1 and §8.2, which replace the table below.** What follows was written before that.

**Not wired yet.** The board is drawn by code: flat diamond tiles in three shades of a ground colour, a round-topped tree and a grey rock. They are decent; this is polish.

If made, for PixelLab or ChatGPT with the mouse attached for style:

> Pixel art for an isometric tactics board, viewed from above at the classic two-to-one angle. [The thing.] One-pixel dark brown outline, flat cel shading, warm storybook palette, matching the attached mouse sprite. Transparent background, no shadow.

| File (`assets/sprites/tactics/`) | The thing |
|---|---|
| `tile_grass.png`, `tile_mud.png`, `tile_stone.png`, `tile_water.png` | "One ground tile as a flat diamond 64 pixels wide and 32 tall with a 16-pixel earth edge below it: [meadow grass with a few darker tufts / wet brown mud with a puddle / grey flagstones with moss in the cracks / still blue water with two pale ripples]." Three variants of each if possible. |
| `tree_1.png`, `tree_2.png` | "A small round-crowned woodland tree on a short trunk, about 64 pixels tall, standing on nothing." One leafy, one a pine. |
| `rock_1.png`, `rock_2.png` | "A mossy grey boulder about 36 pixels wide and 28 tall." |
| `reeds.png`, `stump.png`, `pillar.png` | "A clump of marsh reeds", "a tree stump with an axe cut", "a broken stone pillar from a ruin". |

## 4. Icons, effects and the rest of the board's art

### 4.1 Ability icons

**Wired. Folder:** `assets/tactics/icons/`. One PNG for each ability, **named by the ability's key** (`g_strike.png`). It replaces the emoji on the ability's button and in the list of what a unit can do.

**In the game (2026-11-23):** the first twenty of the Guard's, Archer's, Wizard's and Hearthkeeper's, from the owner's four sheets. Still to make: **the twenty of the higher rungs** (class levels 8 to 20, added 2026-11-23: four more sheets of five, below; until they exist those abilities show their emoji), the eight for a villager and the trades, and the twenty-one for what foes do.

**From a sheet to icons.** A generator gives a row of icons on white. This cuts the row into one PNG each, takes the white away from around each icon (and only from around it: a snowflake keeps its white), and sets each square at 64 pixels:

```bash
python3 scripts/cut_icons.py the-sheet.png assets/tactics/icons g_strike g_shield g_cover g_shove g_heavy
```

```bash
node scripts/pack_tactics.js
```

The names are the icons from left to right. The sheets themselves are kept in `art/tactics/icons/`. (Status pips: the same, into `assets/tactics/status`, with `--size=48`.)

**Size and style:** drawn large and cut down to 64 × 64 (the sheets that worked were about 350 pixels an icon), on plain white, which the cutter removes. One bold shape that reads at a glance, a 1-pixel dark brown outline (#2a180c), flat shading in two or three tones, and one main colour for each class so a kit reads as a set: **steel blue** for the Guard, **leaf green** for the Archer, **violet** for the Wizard, **warm orange** for the Hearthkeeper, **straw yellow** for a Villager, **red-brown** for what foes do. No letters or numbers.

Make them five to a sheet and cut them apart. The opener:

> A sheet of five pixel-art ability icons in a row with clear gaps between them, each 32 × 32 pixels, for a cosy storybook tactics game. Each is one bold, simple object or gesture that reads at small size, centred, with a one-pixel dark brown outline (#2a180c) and flat cel shading in two or three tones. Main colour: [the class colour]. Transparent background, no frame, no text, no numbers. The five, left to right: [the five lines].

**The Guard** (steel blue)

| File | Ability | What the icon shows |
|---|---|---|
| `g_strike.png` | Strike | a short sword swung in a downward cut, a white arc behind the blade |
| `g_shield.png` | Shield Up | a round wooden shield with an iron boss, raised, facing the viewer |
| `g_cover.png` | Cover | a shield held out in front of a small second figure's outline |
| `g_shove.png` | Shove | an open paw pushing forward, with three short speed lines |
| `g_heavy.png` | Heavy Blow | a sword held high in both paws, a starburst where it will land |

**The Archer** (leaf green)

| File | Ability | What the icon shows |
|---|---|---|
| `a_shoot.png` | Shoot | a bow drawn back with one arrow on the string |
| `a_side.png` | Sidestep | a pair of boots mid-hop to one side, a curved arrow showing the dodge |
| `a_part.png` | Parting Shot | an arrow flying one way and a small footprint stepping the other |
| `a_pierce.png` | Piercing Arrow | one long arrow passing through two rings in a line |
| `a_mark.png` | Mark | a red target ring with a small cross in the centre |

**The Wizard** (violet)

| File | Ability | What the icon shows |
|---|---|---|
| `w_spark.png` | Spark | a small jagged bolt of yellow-white light |
| `w_ward.png` | Ward | a thin glowing dome over a small star |
| `w_bolt.png` | Firebolt | a streak of orange fire with a bright head, flying up and to the right |
| `w_burst.png` | Ember Burst | a ring of five embers bursting outward from a bright centre |
| `w_chill.png` | Chill | a pale blue six-pointed snowflake with a cold mist curl |

**The Hearthkeeper** (warm orange)

| File | Ability | What the icon shows |
|---|---|---|
| `h_cinder.png` | Cinder | a glowing coal in flight with a short trail of sparks |
| `h_ward.png` | Hearth Ward | a shield shape made of a warm flame |
| `h_kindle.png` | Kindle | a small heart with a flame inside it |
| `h_steady.png` | Steady Now | a lantern with soft rings of light spreading from it |
| `h_bold.png` | Embolden | a small banner on a pole with an upward arrow of light behind it |

**The higher rungs (class levels 8, 10, 13, 16 and 20).** One sheet of five for each class, in the class's colour, cut with the names in this order:

```bash
python3 scripts/cut_icons.py guard-2.png assets/tactics/icons g_stand_fast g_shield_bash g_oath g_hold_line g_hammer
```

| File | Ability | What the icon shows |
|---|---|---|
| `g_stand_fast.png` | Stand Fast (Guard, 8) | two boots planted wide on the ground behind a tall shield, small stones flying from the heels |
| `g_shield_bash.png` | Shield Bash (10) | a round shield thrust forward edge-on, a ring of small stars where it lands |
| `g_oath.png` | Guard's Oath (13) | a raised paw in a gauntlet, palm out, with a small shield glowing above it |
| `g_hold_line.png` | Hold the Line (16) | three shields side by side in a row, overlapping, a line of light along their tops |
| `g_hammer.png` | Hammer Blow (20) | a great two-handed war hammer coming down, cracks spreading in the ground beneath |
| `a_aimed.png` | Aimed Shot (Archer, 8) | an arrowhead seen point-on at the centre of a thin sight ring, very still |
| `a_hamstring.png` | Hamstring (10) | an arrow low to the ground crossing a bent leg in outline |
| `a_arrow_rain.png` | Arrow Rain (13) | five arrows falling at a slant like rain |
| `a_pin.png` | Pin Down (16) | an arrow stuck upright through the hem of a cloak, pinning it to the ground |
| `a_hail.png` | Hail of Arrows (20) | a dark cloud of many arrows arcing down together, the sky behind them bright |
| `w_scorch.png` | Scorch (Wizard, 8) | a paw-print burning with small orange flames, smoke curling up |
| `w_ice_ward.png` | Ice Ward (10) | a wall of three pale blue ice shards standing in a curve |
| `w_frost_lance.png` | Frost Lance (13) | one long spear of ice flying point-first, frost trailing behind |
| `w_chain.png` | Chain Lightning (16) | a jagged bolt that forks through three small rings in a line |
| `w_fireball.png` | Fireball (20) | a large ball of fire with a bright core and a wide flaming tail |
| `h_ember_ward.png` | Ember Ward (Hearthkeeper, 8) | a shield shape of glowing coals with a ring of small embers round it |
| `h_banish.png` | Banish the Blight (10) | a bright white-gold coal bursting through a wisp of grey rot |
| `h_battle_cry.png` | Battle Cry (13) | a hunting horn with three bold rings of sound coming from it |
| `h_hearthlight.png` | Hearthlight (16) | a hearth fire in a small stone ring, soft light spreading wide to either side |
| `h_rekindle.png` | Rekindle (20) | a large heart with a tall flame rising out of it, sparks lifting |

**A Villager and their trade** (straw yellow)

| File | Ability | What the icon shows |
|---|---|---|
| `v_swing.png` | Swing | a wooden rolling pin or stick mid-swing |
| `v_duck.png` | Duck | a small figure crouched low with a line passing over its head |
| `t_tool.png` | Tool of the Trade | a crossed pickaxe and pitchfork |
| `t_spot.png` | Spot the Weakness | an eye with a small red target mark beside it |
| `t_shore.png` | Shore Up | two planks nailed across each other |
| `t_ration.png` | Share Rations | a loaf of bread torn in two |
| `t_drink.png` | Strong Drink | a wooden tankard with foam on top |
| `t_signs.png` | Read the Signs | an open book with a paw-print on the page |

**What foes do** (red-brown). A foe's ability with no icon of its own takes the one for how it looks, so these twenty-one cover all thirty foes. Each is named `look_<look>.png`:

| File | Used by | What the icon shows |
|---|---|---|
| `look_slash.png` | cutlasses, hatchets, cleavers | a curved blade with a white cut-arc |
| `look_claw.png` | talons, claws, bites | three red parallel claw marks |
| `look_smash.png` | mauls, clubs, cleaving swings | a heavy hammer head striking, with a shock ring |
| `look_quake.png` | Ground Slam | a fist on cracked ground with two small stars |
| `look_thrust.png` | spears, the tongue lash | a spear point thrust straight forward, speed lines behind |
| `look_arrow.png` | bows | a grey-feathered arrow in flight |
| `look_stone.png` | Sling Stone | a sling with a stone leaving it |
| `look_dart.png` | venom darts, throwing knives | a small dart with a red feather and a green drop on its tip |
| `look_vial.png` | Stinging Tonic | a round corked bottle of green liquid, tumbling |
| `look_boulder.png` | Boulder, Anchor Chain | a large grey rock in the air with a shadow below |
| `look_sand.png` | Pocket Sand | an open paw scattering a fan of sand |
| `look_spark.png` | Spark Lash, Lightning | a forked blue-white lightning bolt |
| `look_thunder.png` | Thunderclap | a dark cloud with a bolt striking down |
| `look_gale.png` | Gale | three curling lines of wind |
| `look_hex.png` | Hex, Hex Bolt, Moonbolt | a purple orb with a small crescent inside |
| `look_curse.png` | Curse, Rotting Touch, Crown of Rot | a dark candle with a purple flame and a drooping line |
| `look_spores.png` | Spore Cloud, Rot Breath | a red toadstool puffing a green cloud |
| `look_wail.png` | howls, shrieks, wails | an open muzzle with three spreading sound rings |
| `look_cheer.png` | Rally, Bark Orders | a raised fist in front of a small red flag |
| `look_shield.png` | Brace, Mantle, shells | a battered round shield, braced |
| `look_heal.png` | Patch Up, Dark Mend, Foul Brew | a bandage roll with a small green cross |

### 4.2 Status pips

**Wired, and in (2026-11-23).** A unit under an effect shows its pip above the health bar with how much of it, and beside its name in the unit's card. **Folder:** `assets/tactics/status/<status>.png` (`weak`, `vulnerable`, `slow`, `poison`, `stun`, `bold`), cut from one sheet with `scripts/cut_icons.py`. A status with no picture keeps its glyph. For a new set: 16 × 16 pixels as drawn on the board, transparent, readable on any ground colour, so each has a dark outline and one bright colour.

> A sheet of six pixel-art status icons in a row with gaps, each 16 × 16 pixels, for a storybook tactics game. Very simple, one shape each, one-pixel dark brown outline, one bright flat colour each, transparent background, no text. Left to right: [the six].

| File | Status | What it shows |
|---|---|---|
| `weak.png` | Weak (hits softer) | a drooping purple arrow pointing down |
| `vulnerable.png` | Vulnerable (hit harder) | a red cracked ring |
| `slow.png` | Slowed | a pale blue boot stuck in ice |
| `poison.png` | Poisoned | a green drop with a small skull's two eyes |
| `stun.png` | Stunned | three yellow stars in a small arc |
| `bold.png` | Emboldened | a gold arrow pointing up with a spark |

### 4.3 Effect art

**Drawn by code today, so nothing is missing**: arrows, stones, darts, bottles and boulders fly in an arc; fire, frost, hexes, spores and curses fly as glowing orbs; lightning leaps or strikes from the sky; wind curls down a row; blades slash, claws rake, spears poke, clubs thud; bursts bloom over an area; wards, heals, cheers and howls show on those they touch. Forty-odd looks, listed in `docs/TACTICS.md` §3.

**Not wired yet.** Drawn art would be polish, and only some looks would gain much. If you make any, make these, in this order. **Folder (when wired):** `assets/tactics/fx/`.

**Things in flight**: one picture each, 32 × 32, transparent, the thing **pointing to the right** (the game turns it to face where it flies):

> A single small pixel-art projectile for a storybook tactics game, 32 × 32 pixels, pointing and travelling to the right, centred. One-pixel dark brown outline where it is solid, flat cel shading, a short bright trail behind it. Transparent background, nothing else. It is: [the thing].

| File | The thing |
|---|---|
| `fly_fire.png` | a ball of orange fire with a white-yellow core and a tail of flame |
| `fly_frost.png` | a pale blue shard of ice with a mist trail |
| `fly_hex.png` | a purple orb with a darker swirl inside and violet wisps behind |
| `fly_arrow.png` | a wooden arrow with white fletching and an iron head |
| `fly_boulder.png` | a rough grey rock, tumbling |
| `fly_vial.png` | a round corked bottle of green liquid, tumbling |

**Things that land or surround**: a strip of six frames side by side, each 48 × 48 (so 288 × 48), transparent, the effect centred, growing and fading across the six:

> A pixel-art effect animation for a storybook tactics game as one horizontal strip of six frames, each 48 × 48 pixels, side by side with no gaps. The effect is centred in every frame, starts small in the first, is largest in the third or fourth and fades by the sixth. Flat cel shading, bright clear colours, no outline on glows. Transparent background, no ground, no characters, no text. The effect: [the effect].

| File | The effect |
|---|---|
| `hit_boom.png` | a fire explosion: a white flash, an orange ring, sparks flying out, then smoke |
| `hit_slash.png` | a white curved sword cut that sweeps and fades |
| `aura_heal.png` | soft green light rising from the ground with small plus-shaped motes |
| `aura_shield.png` | a pale blue shield that pops into place, shines once and fades |
| `hit_thunder.png` | a blue-white bolt striking down from the top of the frame, a flash at the bottom |
| `hit_cloud.png` | a green spore cloud puffing up and thinning, with small bubbles |
| `hit_murk.png` | a dark purple haze curling up with a drooping wisp |
| `hit_ice.png` | pale ice crystals bursting outward and falling |

### 4.4 Portraits, emblems, the board's frame and its sky

**Portraits and skies were wired 2026-12-06: their folders, names and sizes are in §8.3 and §8.4, which replace what is said of them below.** Emblems and the board's marks are still not wired (the marks are drawn, and better drawn: §8.7).

**Not wired yet.** Each is small, and together they are what make the screen look finished.

**Portraits.** The row of turn-order chips along the top shows an emoji for each unit. A head-and-shoulders portrait would replace it: 48 × 48, transparent, facing a little to the left, for each foe (file `portrait_<key>.png`) and one for each class of citizen (`portrait_guard.png` and so on). Same style and palette as the full sprite.

> A pixel-art portrait for a game's turn-order bar, 48 × 48 pixels: head and shoulders only, facing slightly left, of the attached character. Same colours and outfit, the band's mark clearly visible. One-pixel dark brown outline, flat cel shading. Transparent background, no frame, no text.

**Band emblems.** The title card that names a battle would show the band's emblem beside its name. Five, 64 × 64, transparent, each a simple badge in two or three colours:

| File | Emblem |
|---|---|
| `band_brigand.png` | a red neckerchief knotted round two crossed cutlasses |
| `band_pack.png` | a wolf's head in profile, howling, in a blue crescent moon |
| `band_crag.png` | a black feather over a jagged grey peak with a small lightning bolt |
| `band_mire.png` | a green reed circle round a red toadstool and a single water drop |
| `band_withered.png` | a cracked, rusted crown with a small green flame inside it |

> A pixel-art emblem for a storybook game, 64 × 64 pixels, a simple badge that reads at small size: [the emblem]. One-pixel dark brown outline, flat shading in two or three colours, transparent background, no text.

**The board's own marks** (drawn by code today as coloured tiles and lines; each a flat diamond 64 wide and 32 tall to lie on a tile, transparent):

| File | What it is |
|---|---|
| `mark_move.png` | where a unit can walk: a soft blue diamond with a lighter rim |
| `mark_target.png` | where an ability can reach: a soft red diamond with a dashed rim |
| `mark_area.png` | what an area ability will cover: an orange diamond with a brighter centre |
| `mark_cursor.png` | the tile chosen: a white-gold diamond outline with four small corner ticks |
| `mark_turn.png` | whose turn it is: a gold ring to lie under a unit's feet |
| `arrow_face.png` | the facing chooser's arrow: a gold chevron pointing up and to the right, 32 × 24 |

> Pixel art for an isometric tactics board at the classic two-to-one angle: a flat marker that lies on one ground tile, a diamond 64 pixels wide and 32 tall. [What it is.] Clean and bright, slightly see-through, no outline heavier than one pixel. Transparent background.

**A sky for each land.** Behind the board is a plain dark gradient. A painted backdrop for each land would set the place: 960 × 540, no characters, soft and low in contrast so the board stands out, darker towards the bottom where the panel sits. Seven: `sky_plains.png` (rolling barley and a far windmill at dusk), `sky_forest.png` (tall trunks and green gloom, shafts of light), `sky_hills.png` (heather hills and standing stones), `sky_mountain.png` (snow peaks and driven cloud), `sky_river.png` (a wide slow river, reeds, a far bridge), `sky_marsh.png` (mist, dead trees, a few fungus lights), `sky_ruins.png` (broken arches against a pale moon).

> A soft painted pixel-art background for a storybook tactics game, 960 × 540: [the place]. Seen from a height, far away and out of focus, muted colours and low contrast, no characters, no text, darker at the bottom edge. It sits behind a game board, so nothing in it should draw the eye.

**For the ways in** (the five transitions, `docs/TACTICS.md` §3; each battle picks one). Two of them would look better with a little art: a **parchment texture** for the page that turns (`way_page.png`, 512 × 512, old cream paper with faint fibres and a darker edge, seamless), and **four leaves** for the gust of leaves (`way_leaf_1.png` to `way_leaf_4.png`, 32 × 32 each, transparent: an oak leaf, a beech leaf, a maple leaf and a birch leaf in autumn colours, each drawn flat as if seen from above).

## 5. Sounds

**Wired. Folder:** `assets/audio/tactics/`. **The file name is what matters**: `melee.mp3` plays for a melee hit. MP3, OGG or WAV. Short, clean, no music behind it, and no long tail of silence.

**After adding or changing a file, run `node scripts/pack_tactics.js`** (in the frontend repo) and commit `assets/tactics/manifest.json` with it. The game plays only what that list names: a sound in the folder that is not in the list is silent.

**In the game now (2026-11-22, the owner's first set):** `start`, `select`, `confirm`, `cancel`, `step`, `melee`, `sword`, `arrow`, `magic`, `bite`, `block`, `heal`, `buff`, `push`, `down_foe`, `victory`, `defeat`. **Still to find:** `turn`, `debuff`, `down_friend`. What was done to that set on the way in: the list was made (it had not been, so nothing played); `shove` was renamed `push`, the name the game plays; `step` was all but silent and two and a half seconds long, so it was cut to the first steps and made louder; `sword`, `buff`, `melee` and `push` lost the silence before and after them (a silent start makes a hit land late); `cancel` and `confirm` were the same file, so `cancel` is now that click a little lower. The originals are in the repository's history.

**Where to look** (all allow use in a game; check each file's licence line):

- **kenney.nl** (everything is CC0, no credit needed): the packs "RPG Audio", "Impact Sounds", "Interface Sounds" and "Music Jingles" cover nearly all of this list.
- **freesound.org**: search, then filter by licence "Creative Commons 0".
- **pixabay.com/sound-effects**: free for games, no credit needed.
- **opengameart.org**: filter by CC0.

The example file names are from memory of those packs: go by the sound, not the name.

| Save as | When it plays | What it should be | Search words; Kenney names to try |
|---|---|---|---|
| `start` | Going into a battle | A rising whoosh into a soft drum hit, about a second | "battle start whoosh", "encounter sting", "swoosh rise". Silent until this file exists |
| `select` | An ability is chosen | A soft, short tick | "ui select", "soft click"; Interface Sounds `select_00x`, `click_00x` |
| `confirm` | Confirm, and choosing a facing | A firmer, slightly lower click | "ui confirm"; Interface Sounds `confirmation_00x` |
| `cancel` | Cancel or Back | A short falling blip | "ui back", "ui cancel"; Interface Sounds `back_00x` |
| `turn` | Your citizen's turn begins | A small bright chime, under half a second | "notification chime soft", "bell ting"; Interface Sounds `pluck_00x`, `glass_00x` |
| `step` | A unit starts walking | Two or three quick footsteps on grass | "footsteps grass short"; Impact Sounds `footstep_grass_00x`, RPG Audio `footstep0x` |
| `sword` | A blade or a spear lands (a Guard's strike, a brigand's cutlass). Without this file, `melee` plays | A ring of steel and a cut | "sword slash", "blade hit metal"; RPG Audio `knifeSlice`, `drawKnife` |
| `melee` | A club, a tool, a fist or a boulder lands (a Villager's swing, an ogre's club) | A swish and a solid thud | "sword hit", "blade slash impact"; RPG Audio `knifeSlice`, `chop`; Impact Sounds `impactPunch_heavy_00x` |
| `arrow` | An Archer's shot; a foe's arrow, sling stone or dart | A bowstring twang, a whistle, a thunk | "bow shot", "arrow impact"; freesound "arrow whoosh hit" |
| `magic` | A Wizard's or Hearthkeeper's attack; a foe's spell | A quick whoosh of flame or a crackle | "fire spell", "magic bolt short", "fireball whoosh" |
| `bite` | A claw, talon or bite lands; a howl or a shriek | A snarl and a snap | "animal bite", "monster snap", "growl short" |
| `block` | Block is gained (Shield Up, Ward) | A wooden or metal clack, braced | "shield block", "wood impact"; Impact Sounds `impactWood_heavy_00x`, `impactPlate_medium_00x` |
| `heal` | Kindle, Share Rations | A warm rising shimmer, under a second | "heal spell", "magic chime warm", "sparkle rise" |
| `buff` | Embolden, Rally | A short bright rising tone | "power up soft", "buff"; Interface Sounds `maximize_00x` |
| `debuff` | Mark, Chill, a hex | A short dark falling tone | "debuff", "curse short"; Interface Sounds `minimize_00x` |
| `push` | A Shove sends someone back | A grunt-less shove and a skid | "body shove", "cloth scuffle"; RPG Audio `cloth_x`, Impact Sounds `impactSoft_medium_00x` |
| `down_foe` | A creature falls | A heavy thump and a small puff | "body fall thud", "creature defeated" |
| `down_friend` | A citizen falls. Without this file, `down_foe` plays | A softer thump with a sad falling note | "fall down soft", "lose life" |
| `victory` | The battle is won | A three-second cheerful fanfare, folk instruments | "victory jingle", "win fanfare short"; Music Jingles `jingles_PIZZI_x`, `jingles_STEEL_x` |
| `defeat` | The battle is lost | A three-second gentle sad phrase, not grim | "defeat jingle soft", "game over gentle"; Music Jingles `jingles_SAX_x` |

Until a file is there: `select`, `confirm`, the four attack sounds, both falls and the two endings borrow older sounds from the game; the rest are silent.

**Two more the end of a battle could use** (not wired; say when they exist): `levelup` (a bright rising chime for "Level up!"; `buff` plays today) and `roll` (a soft rattle or tick for an injury roll spinning; `select` ticks today).

If you use a sound generator, a line that works: "A [length] sound effect for a cosy storybook tactics game: [the description]. Clean, dry, no music, no voice."

## 6. Music

**Wired. Folder:** `assets/audio/tactics/music/`. **A file is named `<place>-<title-in-words>.mp3`**, and the name is everything the game knows about it:

- **The place** is a land (`plains`, `forest`, `hills`, `mountain`, `river`, `marsh`, `ruins`), or `boss`, or `boss-withered`. A battle plays a piece of its own land; a boss fight plays a `boss` piece, and a boss of the Withered a `boss-withered` one. A land with no piece of its own borrows a neighbour's: the hills the mountains', the ruins the marsh's, and so on.
- **The title** is the rest of the name, read as words: `forest-under-the-old-oaks.mp3` is "Under the Old Oaks". To rename a piece, rename its file.

After adding, renaming or removing one, run `node scripts/pack_tactics.js`.

**In the game (2026-11-23), thirteen pieces:**

| Place | Pieces |
|---|---|
| The meadows (`plains`) | The Meadow Gambit |
| The deep wood (`forest`) | Under the Old Oaks · Lanterns in the Deep Wood |
| The mountains (`mountain`; the hills borrow these) | The High Pass · Stormcrow Ridge |
| The river (`river`) | The Ford at Dawn · Reeds and Rapids |
| The marsh (`marsh`; the ruins borrow these) | Mist on the Fen · The Sunken Road |
| A boss (`boss`) | The Last Door · No Way but Through |
| The Withered's boss (`boss-withered`) | The Hollow King · A Crown of Rot |

The owner's twelve new files were given these names (they came as `deep_wood-1`, `boss-wither-2` and the like; the titles are placeholders chosen by place, not by ear: rename any that do not fit) and encoded again at 96 kbps: 73 MB became 29 MB, about 2 MB a piece. **Still wanted:** a piece each for the hills and the ruins, a second for the meadows, and winter (prompts 3, 4 and 8 below).

**The jukebox** (`jukebox.html` on the site: a page of its own, with nothing to sign in to) plays every piece over the kind of battle it is for, the battle playing itself, and takes stars and a comment from anyone with the link. It is for asking friends which pieces work. The stars' averages show to everyone; the comments show only to an admin of the game, signed in on the same browser, at the foot of that page.

**For every track:** instrumental, no singing; 90 seconds to two and a half minutes; the same tempo and energy from start to end so it loops without a lurch; ends as it began; MP3 at about 96 kbps (the game's own were made at that; `ffmpeg -i in.mp3 -codec:a libmp3lame -b:a 96k out.mp3`). Battle music here should feel like a game of chess in a meadow with something at stake, not a war film.

Prompts for a music generator (Suno, Udio or the like). Make two or three takes of each and keep the one that loops best.

**1. The meadow skirmish** (the everyday battle):
> Instrumental battle theme for a cosy storybook tactics game. Brisk and determined, around 120 bpm. Plucked strings, fiddle and tin whistle carry a bright, catchy melody over hand drums and a walking upright bass. Folk and Celtic colour, light and nimble, a little mischievous. No vocals. Steady energy throughout, loopable.

**2. The deep wood** (forest, a little darker):
> Instrumental tactics battle music, woodland at dusk. About 110 bpm. A low clarinet and cello trade a wary minor-key melody over pizzicato strings, soft frame drum and wooden percussion. Tense but warm, like creeping through tall trees. Small bursts of fiddle. No vocals, even intensity, loopable.

**3. The high pass** (hills and mountains, heroic):
> Instrumental battle theme, windswept mountain pass. Around 126 bpm. French horn and strings play a bold rising melody over driving snare, tambourine and low strings. Heroic and open, with a folk fiddle answering the horns. Not grim, not epic-film bombast: brave small heroes. No vocals, loopable.

**4. Marsh and ruin** (eerie):
> Instrumental tactics battle music for a misty marsh and old ruins. About 100 bpm. Bass clarinet, bowed dulcimer and soft marimba over a slow, lurching drum pattern; a music-box phrase drifts in and out. Uneasy and curious, a little spooky, never horror. No vocals, steady mood, loopable.

**5. The river crossing** (light, quick):
> Instrumental battle music, a fight at a river ford. Around 132 bpm. Mandolin and accordion in a quick dancing rhythm, wooden flute melody, light brushes on snare, playful bass. Lively and bouncing, like a reel that has turned serious. No vocals, loopable.

**6. The boss** (save as `boss-1.mp3`):
> Instrumental boss battle theme for a storybook tactics game. Around 138 bpm. Urgent low strings and timpani, a strong brass motif, fast fiddle runs, pounding hand drums. Dramatic and dangerous but still tuneful and folk-coloured, with a short hopeful phrase that keeps returning. No vocals, loopable, high energy throughout.

**7. A second boss, for the Withered** (save as `boss-2.mp3`):
> Instrumental boss battle music, an ancient hollow king in a ruined hall. About 116 bpm in a heavy three-four. Low choir-like pads without words, church organ pedal, cello ostinato, rattling bone-like percussion, a cracked bell. Solemn, cold and grand; sorrowful more than evil. No vocals, loopable.

**8. Winter** (for when the seasons reach the board):
> Instrumental tactics battle music in deep snow. Around 108 bpm. Celesta and glockenspiel over muted strings and soft sleigh-bell percussion, a lone oboe melody, brave and a little melancholy. Crisp and quiet at heart with steady forward motion. No vocals, loopable.

The two short endings (`victory`, `defeat`) are sounds, in §5.

## 7. Dungeons: what the dungeon content still needs

Asked for by the owner on 2026-12-01: everything in sound, music and art that the dungeons (`docs/DUNGEONS.md`) use or stand in for. **None of this is wired yet** unless a line says so: today the dungeon's screens are drawn with emoji, CSS shapes and the borrowed sounds named below. Say when a file exists and it is wired the same day. The folders are proposals: `assets/dungeons/` for art, `assets/audio/dungeons/` for sound.

**Why the icons come first.** Emoji are drawn by the player's device, and an older one has none of the newer ones: on the owner's machine the skull colours, several class icons and a trophy drew as empty boxes (2026-12-01). The skull colours are dots drawn by the page now, and newer emoji fall back to a web font (Noto Color Emoji), but a game's own icons should not depend on either. §7.1 is the list that replaces them.

### 7.1 Icons (the first thing to make)

One sheet each, 64 × 64 a cell, transparent, in the style of §4.1's ability icons (bold shape, dark outline, three or four flat colours, readable at 24 × 24).

| Sheet | Cells | What |
|---|---|---|
| `icons_rooms.png` | 7 | The rooms of the path: fight (crossed swords), elite (a horned skull), boss (a crown), treasure (a small chest), rest (a campfire), landing (a stair going down), event (a question mark on a door). Used on the path and in "The way on". |
| `icons_marks.png` | 12 | Blessings and curses (`DUNGEONS.md` §16.2): Keen Edges, the Wood's Favour, Light Step, Thorn's Strength, Warmed Through, the Whisperer's Bargain; Sodden, Chilled, Chilled to the Bone, Slighted, the Alarm is Raised, Blight Spores. Blessings on a warm ground, curses on a cold one. |
| `icons_keepsakes.png` | 6 | Whetted Edge, Owl Feather, Old Banner, Hearthstone, Travelling Kettle, Lucky Acorn. |
| `icons_supplies.png` | 5 | Bandage, Field Rations, Tonic, Torch, Rope. (These are items too: the same picture serves the stores.) |
| `icons_bonds.png` | 4 | Partners (two rings), kin (a family tree), close friends (clasped hands), side by side (two figures, shoulder to shoulder). |
| `icons_gear.png` | 47 | Every piece in the loot table (`lib/dungeon_loot.js` `POOL`): 12 common, 14 uncommon, 13 rare, 4 epic, 4 legendary. **These are what spin on a chest's reel**, as shadows, so each needs a strong outline that reads in black. The same pictures serve the stores and a citizen's gear. |
| `icons_classes.png` | 21 | One for each career (forager … artisan). The party picker, the citizens' panels and the careers screen all show them; several are among the emoji that draw as boxes. |
| `icons_trophies.png` | 7 | One for each boss's trophy (`lib/dungeon_trophies.js`): Redtooth's Crown, Greyfeather's Pinion, Grum's Tusk, the Matriarch's Talon, Snapjaw's Shell-plate, the Bog Mother's Lantern, the Hollow King's (crown or blade). The mounts (oak, copper, silver, gold, …) are five frames: `trophy_mount_<skull>.png`, 96 × 96. |

### 7.2 Chests (`DUNGEONS.md` §20.3; drawn in CSS today)

| Save as | Size | What |
|---|---|---|
| `chest_wooden.png`, `chest_iron.png`, `chest_gilded.png` | a strip of 4 frames, 256 × 208 each | Each chest: shut; squashed (the moment it is tapped); lid half up; open, with the lid thrown back. Pixel art, front on, the lock in the middle. Wooden: plain planks, dull bands. Iron-bound: grey iron bands and studs. Gilded: gold bands, a little filigree, a faint shine. |
| `chest_lock.png` | 48 × 56 | The lock that drops off. |
| `chest_beam.png` | 300 × 380 | The light out of the chest: a soft upward cone, white, to be tinted by rarity. |
| `chest_rays.png` | 900 × 900 | A wheel of rays, white on transparent, to be tinted and turned behind an uncommon or better piece. |
| `chest_spark.png` | 16 × 16 | One spark (a four-pointed glint). |
| `rarity_frame_<rarity>.png` | 96 × 96, five | A frame round a piece's icon in the stores, the chest's chips and the ending: grey, green, blue, purple, orange. |

> Pixel art for a cosy storybook game: a treasure chest seen from the front, [wooden with dull iron bands / bound in grey iron with studs / banded in gold with filigree], warm brown wood, a brass lock in the middle, a dark outline, soft shading, on a transparent ground. Four frames in a row: shut; squashed a little; the lid half open with light showing; fully open with the lid thrown back and the inside glowing.

### 7.3 The omen (`DUNGEONS.md` §18.3; CSS cards today)

| Save as | Size | What |
|---|---|---|
| `omen_back.png` | 220 × 300 | The back of an omen card: a woodland pattern (leaves, a star or an eye in the middle), in the game's dark brown and gold. One back for all. |
| `omen_front_blessing.png`, `omen_front_curse.png` | 220 × 300 | The two faces: a warm parchment for a blessing, a cold one for a curse, with room for the mark's icon (§7.1), its name and a line. |

### 7.4 The path, the road and the board

| Save as | Size | What |
|---|---|---|
| `path_<land>.png` | 960 × 540, seven | A backdrop behind the path of rooms, one for each land's dungeon: a cut-away of burrows and roots (forest), a barrow under grass (plains), a mine gallery (hills, mountain), a flooded tunnel (river), a sunken chapel (marsh), a broken keep's undercroft (ruins). Dark, low in contrast, so the rooms and the lines between them stand out. |
| `lair_<boss>.png` | 960 × 540, seven | A sky for each boss's lair (the battle's backdrop, as §4.4's "a sky for each land"): Redtooth's hall of stolen lamps, Greyfeather's dark hollow oak, the Matriarch's storm crag, Grum's bone-yard, Snapjaw's drowned ford, the Bog Mother's lantern fen, the Hollow King's throne room. |
| `road_home.png`, `road_door.png` | 64 × 64 | The two ends of the road strip ("On the road"): the town's gate, and a dungeon's mouth. |
| `road_ground.png` | a 64 × 16 tile | The road between them: a dirt track that repeats. |
| `tavern_board.png` | 980 × 300 | The top of the tavern's dungeon board: a pinboard of notices with a lantern hung beside it. |
| `notice_<skull>.png` | 320 × 60, five | The strip across the top of a contract: a torn paper edge and a wax seal in the skull's colour. |

### 7.5 The Lantern Road (`DUNGEONS.md` §19.3)

| Save as | Size | What |
|---|---|---|
| `maren.png` | 256 × 256 | Maren Tallowick, the lamplighter: an old mouse (or the town's own folk) in a patched coat, with a long lighting-pole and a handcart. A portrait for the board and the story's endings. |
| `lamp_unlit.png`, `lamp_lit.png` | 88 × 88 | A road lamp on its post, dark and lit: the three chapters' markers. |
| `lantern_road_1.png`, `_2.png`, `_3.png` | 640 × 360 | A plate for each chapter's ending: the brigands' hollow with Maren's cart outside; the ford at night with lamp glass shining under the water; the keep at the road's end with one steady flame. |

### 7.6 Events (`DUNGEONS.md` §16.1)

Sixteen small plates, 480 × 270, one for each event room, shown above its choices: the Clear Spring, an Old Campfire, the Whetstone, the Mossy Shrine, the Lookout's Cache, a Rockfall, the Sucking Mire, Blight Spores, a Cold Draught, the Sealed Door, the Brigands' Toll, the Gambling Crow, the Chained Chest, the Altar of Thorns, the Wounded Stranger, Whispers in the Dark. No characters of the party; the thing itself, lit by a torch from off the edge. (Low in the order: the text carries them today.)

### 7.7 Sounds

Folder `assets/audio/dungeons/`, as §5 (the file name is what matters; short, clean, dry). **What plays today** is borrowed: a chest's opening uses `card-flip.wav`, its reel the fishing `reel.wav`, its reveal `bowl.wav` or `fishcatch.wav`; everything else on the dungeon's screens is silent.

| Save as | When it plays | What it should be |
|---|---|---|
| `chest_rattle` | A chest waits to be tapped (a loop) | A wooden box shaking and hopping: two rattles and a thump, about two seconds, loops cleanly |
| `chest_open` | It is tapped | A lock snapping, a creak, a whoosh of light |
| `reel_tick` | Each piece that passes on the reel | One soft wooden tick (the game speeds and slows them) |
| `reel_stop` | The reel stops | A firm clack, a held breath |
| `reveal_common`, `reveal_uncommon`, `reveal_rare`, `reveal_epic`, `reveal_legendary` | The piece shows itself | Five steps of the same idea: a small chime; a brighter chime; a chime with a shimmer; a short fanfare with a swell; a full, ringing fanfare with a low boom under it (the screen shakes) |
| `chest_take` | Take it | A soft pocketing sound: cloth, a clink |
| `omen_draw` | A card is drawn at the door | A card slid from a deck and turned |
| `omen_blessing`, `omen_curse` | It turns over | A warm rising tone; a cold falling one |
| `room_enter` | The party walks into a room | Footsteps on stone and a door settling |
| `room_treasure` | A treasure room's find | Coins and a lid |
| `room_rest` | A rest begins | A fire catching and crackling, two seconds |
| `talk_murmur` | Two of them talk by the fire | Low, wordless voices, two or three seconds |
| `talk_good`, `talk_flat` | How it went | A small warm phrase; a short awkward one |
| `event_try_good`, `event_try_bad` | A try or a gamble in an event comes off, or does not | A bright two-note rise; a dull two-note fall |
| `keepsake` | A keepsake is found | A small bell and a sparkle |
| `deeper` | Going down a floor | Steps going down, an echo opening out |
| `dispatch` | A party is sent | A gate, and boots setting off |
| `arrive` | They reach the door | A low horn, far off |
| `home` | They are home | The town's gate, and a few voices |
| `contract_paid` | A contract or a chapter pays | A purse set down on wood |
| `rumour` | A round is bought | A tankard set down, a murmur |
| `lamp_lit` | A chapter of The Lantern Road is done | A lamp catching: a soft whoomph and a steady hum |
| `cleared`, `turned_back`, `driven_out` | A run's ending | A proud six-second fanfare; a calm settling phrase; a low, rueful one (not grim) |
| `defend` | Defend, in a battle (`docs/TACTICS.md` §7e) | A shield brought up and feet set. `block` plays today |

### 7.8 Music

As §6 (`assets/audio/tactics/music/` for battles). New:

| Save as (folder `assets/audio/dungeons/music/`) | Where | What |
|---|---|---|
| `path-<land>-<title>.mp3`, seven or more | The path screen, between fights (silent today) | Quiet, held, a little wary: a slow pulse, low strings or a hurdy-gurdy drone, one soft melody. It must sit under reading, and fade into the battle's music. Two to three minutes, loops. |
| `lair-<boss>-<title>.mp3`, seven | A boss's fight (a `boss` piece plays today, the same for six of them) | One for each boss, so each lair sounds like itself: Redtooth brash and swaggering; Greyfeather hushed and sudden; the Matriarch wind and drums; Grum heavy and slow; Snapjaw deep and patient; the Bog Mother thin and eerie; the Hollow King cold and grand. |
| `omen-<title>.mp3` | At a door, while the cards wait | Thirty seconds that loops: a held chord and a slow tick, like a breath before a choice. |
| `tavern-<title>.mp3` | The tavern's dungeon board | Warm, wooden, a fiddle and a low room: the opposite of the path's music. |
| `lantern-road-<title>.mp3` | The Lantern Road's board and its chapter endings | One gentle tune for the story: a music-box or a tin whistle, a little sad, hopeful at the end. |
| `road-<title>.mp3` | A party on the road (the window with the walking strip) | A walking tune, light and steady, about a minute, loops. |

### 7.9 In what order

1. **The icons** (§7.1): rooms, classes and gear first. They fix the empty boxes for good and are on every screen.
2. **The three chests** and the five reveal sounds (§7.2, §7.7): the chest is the reward's moment, and it is drawn with shapes and borrowed sounds.
3. **The omen's card back and two faces**, with their three sounds.
4. **The path's seven backdrops** and the path's music: the screen a player looks at longest, and it is a dark panel in silence.
5. **The seven lairs** (a sky and a piece of music each).
6. The Lantern Road's portrait, lamps and plates; then the events' plates; then the rest of the sounds.

### 7.10 The road home (`DUNGEONS.md` §24; added 2026-12-01)

| Save as | Size | What |
|---|---|---|
| `meet_bridge.png`, `meet_traveller.png`, `meet_storm.png`, `meet_wolves.png`, `meet_cart.png` | 640 × 270 | A plate for each meeting, shown above its choices: three stoats on the rail of a plank bridge with a hat on the planks; somebody on a milestone with a map upside down; a slate sky coming sideways across a road; grey shapes on a ridge at dusk; a cart on its side in a ditch with sacks spilled. No party in the picture. |
| `icons_meetings.png` | 5 cells of 64 × 64 | The five as icons (a bridge, a pack, a storm cloud, a wolf's head, a cart): the mark over the stopped party on the road strip, and in the town's news. |

Sounds (folder `assets/audio/dungeons/`, none wired): `road_stop` (boots halting, a held breath: the party stops), `road_toll` (coins counted into a hat), `road_storm` (wind and the first rain, two seconds), `road_wolves` (one howl, far off), `road_on` (packs shouldered, boots setting off again). A road fight uses the battle's own sounds and its land's music.

### 7.11 Bosses' second forms and their own gear (`TACTICS.md` §7f, `DUNGEONS.md` §25; added 2026-12-01)

| Save as | Size | What |
|---|---|---|
| `art/tactics/foes/<boss>_form/` (the same export as the boss) | 128 × 128, eight rotations | **A second look for each boss**, used from the moment it changes. Redtooth with the coat torn and both cutlasses up; Greyfeather with wings wide and the crescent dark; the Matriarch wreathed in lightning; Grum red-faced with the floor in his fist; Snapjaw with his head drawn in; the Bog Mother risen off her throne with the mire climbing her; the Hollow King with a pale frost-fire in the crown. Not wired: today a boss keeps one picture. |
| `icons_named.png` | 14 cells of 64 × 64 | An icon for each named piece, in the order of the table in `DUNGEONS.md` §25.1 (worn, then weapon, boss by boss). They are the rarest things in the game and are emoji today. |
| `boss_form.mp3` | under 2 s | The change: a low hit and a rising swell. Today it borrows the sound of a citizen going down. |
| `hold.mp3` | under 1 s | A stun or a shove that does not take: a dull clang. |

### 7.12 Battlefields (`TACTICS.md` §7g, §7h; added 2026-12-03)

Everything here is drawn by the game today, plainly. Art would replace the drawing; nothing else changes.

| Save as | Size | What |
|---|---|---|
| `props_field.png` | 6 cells of 96 × 96 | A ridge **tent**, a **crate**, a **barrel** marked with a red sign, a **campfire** (three frames of flame as a second row), a **standing stone**, a broken **tower wall**. Three-quarter view from above, as the trees and rocks are. |
| `ground_field.png` | 4 tiles of 64 × 32 | **Planks** (a bridge, a jetty), **rapids** (white water, two frames), **brambles** (a tangle over the land's own ground, on a clear background), **ash** where a fire was. |
| `sky_day.png`, `sky_dusk.png`, `sky_night.png`, `sky_rain.png`, `sky_fog.png` | 1920 × 1080 | What is behind the board: far hills and sky for each hour and each weather. Today it is a plain fade of colour. |
| `block.mp3`, `ward.mp3`, `dodge.mp3`, `cover.mp3` | under 1 s each | A shield raised; a ward going on (a soft chime); a blow missing (a whoosh); a friend stepping in (a scuff and a clang). |
| `burn.mp3`, `bramble.mp3`, `crate_break.mp3`, `barrel_burst.mp3`, `rapids.mp3` | under 2 s each | A burn; a scratch; wood breaking; a barrel bursting; water carrying someone off. |
| `rain_loop.mp3`, `night_loop.mp3`, `fire_loop.mp3` | loops of 20 to 40 s | Rain on leaves; crickets and an owl; a fire crackling (played when one is on the field). |
| `icons_defence.png` | 6 cells of 64 × 64 | Status pips for **ward**, **dodge**, **shared hurt**, **mending**, and marks for **covered** and **block**, in the style of the six pips already in. |

## 8. The battle's look: what is wired now, what to make, and where to make it (added 2026-12-06)

For `TACTICS.md` §7i. The board and the screen round it were redrawn in code on 2026-12-06 (earth under the ground, shadows, light, the bar as a row of pictures). **Nothing here is needed for the game to work or to look finished**: every piece below has a drawn stand-in. Each piece that is made replaces its stand-in on the next load, one file at a time, in any order.

**This section replaces the file names and sizes in §3, §4.3 ("things that land") and §4.4 (portraits and skies).** Those were written before any of it was wired; the prompts there are still good, the folders and sizes are the ones below.

**How a file gets in.** Put it in the folder named, with the name given, then in the frontend repo:

```bash
node scripts/pack_tactics.js
```

The game reads `assets/tactics/manifest.json` and uses whatever is listed. The upload script (`scripts/check_live.js --zip`) picks the new files up.

### 8.0 Where to make each piece: the short answer

| Piece | Make it with | Why that tool |
|---|---|---|
| Ground tiles (§8.1) | **PixelLab**, its isometric tile tool, with a finished tile attached as the style | the same pixel grid and palette as the creatures; it is built for the 2:1 diamond |
| Trees, rocks, tents, crates, barrels (§8.2) | **PixelLab**, its map object tool, with the mouse sprite attached as the style | transparent background, one-pixel outline, the size asked for |
| Backdrops (§8.3) | **ChatGPT image generation** (or Midjourney if you have it), then pixelated by the recipe in §8.3 | a pixel-art tool cannot make a picture this large; a painterly model follows "soft, far away, darker at the bottom" well |
| Class portraits (§8.4) | **PixelLab**, from the class's own sprite as the reference | they must match the sprite on the board exactly; wait for the class looks (§2) |
| Effect strips (§8.5) | **Do not generate these.** Keep the drawn effects; if a few are wanted, take them from a CC0 pack and recolour | generators do not hold a shape steady across six frames, and the drawn ones already read well |
| Panel and slot skin (§8.6) | **A CC0 interface pack** (Kenney's "Fantasy UI Borders"), recoloured to wood and gold in a pixel editor | a nine-slice frame has to be exact to the pixel and symmetrical; generators are poor at that |
| Ability icons still missing (§4.1) | the same generator the twenty were made with, with two finished icons attached | one hand across the whole bar |
| Foes, bosses, the mouse's animations (§1, §2) | **PixelLab**, as before | unchanged |
| Sounds (§5, §7.7, §7.12) | freesound, Kenney, pixabay; **ElevenLabs sound effects** for the few that cannot be found | most are common sounds that exist already |
| Music (§6) | whatever made the thirteen that are in | one composer's hand |

The tools' menus change; the names above are as they were when this was written.

**One rule for all of it:** attach something finished from the game as the style reference every time (the mouse sprite, a foe, a finished tile), and say "one-pixel dark brown outline, flat cel shading, warm storybook palette". Pieces made without a reference will not sit together.

**In what order.** One land first, so a whole battle can be seen finished before the rest is made: the forest's backdrop, then grass and the tree, then the rock, the tent, the crate and the barrel. Then the other lands' backdrops. Then portraits. The skin last.

### 8.1 Ground tiles — `assets/tactics/tiles/`

**Size:** 128 × 64 PNG. The diamond fills the picture corner to corner (the game clips it to the diamond, so the corners may be transparent or not). Only the top is a picture: the earth under it, the light, the shade and the rims are drawn by the game.

**Names:** `<ground>.png`. Variants `<ground>_2.png`, `<ground>_3.png` are mixed tile by tile (make three of grass at least; one tile repeated a hundred times shows). A season's own: `<ground>-autumn.png` (also `-spring`, `-summer`, `-winter`; with variants `grass-autumn_2.png`).

| File | The ground | Where it is used |
|---|---|---|
| `grass.png` (+ `_2`, `_3`) | short meadow grass, a few darker tufts, one or two tiny flowers | plains, forest, hills |
| `mud.png` (+ `_2`) | damp brown earth, a small puddle, a few pebbles | marsh, river banks |
| `stone.png` (+ `_2`) | grey flagstones with moss in the cracks | mountain, ruins |
| `water.png` | still blue water, two pale ripples | rivers and ponds (cannot be walked) |
| `shallows.png` | pale clear water over a sandy bed | fords (slow) |
| `rapids.png` | white water breaking over stones | a ford that carries downstream |
| `mire.png` | dark sucking mud with a sheen | marsh (slow) |
| `snow.png` | soft snow with a blue shadow in the hollows | winter |
| `ice.png` | pale ice with a few white cracks | winter water |
| `bridge.png` | planks laid across, nail heads at the ends | bridges and jetties |
| `flag.png` | dark squared flagstones, worn | a boss's lair |
| `earth.png` | trodden bare earth with root lines | a lair in a hollow tree |
| `grass-autumn.png`, `grass-winter.png` | the same grass gone gold; under thin snow | by season |

> One ground tile for an isometric tactics board at the classic two-to-one angle: a flat diamond 128 pixels wide and 64 tall, seen from above, no sides, no shadow. [The ground.] Pixel art, soft texture with little contrast so that characters standing on it stay clear, matching the attached tile in palette. The pattern should run to the edges so that tiles laid side by side join without a seam.

The last sentence matters most. Lay four of them together before keeping one.

### 8.2 Things on the board — `assets/tactics/props/`

**Size:** made for a tile 128 wide, drawn at half size. So a tree about 160 × 230, a rock about 110 × 80. Transparent background, **no shadow** (the game draws one, falling to the lower right). The thing's **foot is at the bottom middle** of the picture: leave no empty rows under it.

**Names:** `<thing>.png`; variants `tree_2.png`; a season's own for trees, `tree-autumn.png`, `tree-winter.png`. A strip of frames is named `<thing>_strip<N>.png`, N frames side by side, all the same size (`fire_strip6.png`).

| File | The thing | Size |
|---|---|---|
| `tree.png`, `tree_2.png`, `tree_3.png` | a round-crowned oak; a taller beech; a dark pine | about 160 × 230 |
| `tree-autumn.png`, `tree-winter.png` | the oak in red and gold; bare with snow on the boughs | the same |
| `rock.png`, `rock_2.png` | a mossy grey boulder; two smaller stones leaning together | about 110 × 80 |
| `pillar.png` | a broken stone pillar from a ruin, ivy on one side | about 80 × 170 |
| `root.png` | a great arched root (a lair in a hollow tree) | about 120 × 90 |
| `tent.png` | a ridge tent of patched canvas, its flap open and dark | about 130 × 120 |
| `crate.png` | a wooden crate of planks with a rope handle | about 80 × 80 |
| `barrel.png` | an oak barrel with two iron hoops and a red mark painted on it (it bursts) | about 70 × 90 |
| `fire_strip6.png` | a campfire on crossed logs, six frames of the flame moving | 6 × (64 × 96) = 384 × 96 |

> Pixel art for an isometric tactics board, viewed from above at the classic two-to-one angle. [The thing], standing on nothing. One-pixel dark brown outline, flat cel shading, warm storybook palette, matching the attached sprite. Lit from the upper left. Transparent background, no ground, no shadow, the base of it at the bottom middle of the picture.

The fire is the one piece here worth doing by hand or leaving drawn: ask for a single flame, then make the other five frames from it in the animation tool.

Brambles, reeds and the tufts on the ground are still drawn by the game.

### 8.2a The first art, and what it taught (in since 2026-12-06)

**In the repo now:** ground for `grass` (eight tops), `mud` (two), `stone` (three), `water` (three) and `earth`; `tree.png` (an oak), `tree_2.png` (a pine), `rock.png`, `rock_2.png`, `pillar.png` (a broken column in ivy). All for summer. Tried in a browser on five fields, desktop and phone.

**How it came, and how it is cut.** The generator gave sheets: several pieces on one picture, each some 400 to 800 pixels wide, on a clear or a white ground, and the ground as whole blocks with earth sides. That is fine: **`scripts/cut_art.py`** (Python with Pillow and numpy) cuts a sheet into pieces, takes the ground away, brings each down to size, and for a block keeps only its top. So there is no need to ask the generator for exact sizes or for flat diamonds:

    python3 scripts/cut_art.py props sheet.png tree:150 tree_2
    python3 scripts/cut_art.py tiles sheet.png grass grass_2 grass_3 earth mud mud_2 --calm grass
    node scripts/pack_tactics.js

Names are given in reading order; `-` skips a piece; a width is for a tile 128 wide (a tree 150, a rock 104, a broken pillar 96, and these are smaller than the sizes in the table above, which proved too big on the board).

**What it taught.**

- *Ground must be quiet.* Three grass tops each with flowers, tufts and a pebble made a field of wallpaper that the party was lost on. `--calm grass` takes those off most tops and keeps two as they came. When asking for more ground, ask for it nearly plain ("soft mottling only, at most one small detail"), and for one or two richer tops to be the odd tile out.
- *A clear background, as PNG.* A white one can be taken off, but it leaves pale specks to clean and eats a pixel of the outline.
- *The style is right:* dark brown outline, warm greens, the same hand as the creatures. Attach one of these pieces as the style reference for everything else.
- *The pieces need not be true pixel art.* They are drawn on the board at about three quarters of a screen pixel to each of their own, as the creatures are.

**Seasons.** Autumn and winter recolour grass (and winter, mud and stone) and change the trees. A picture without a season in its name is taken to be summer's: it is used in spring and summer, and **in a season that gives that piece its own look the game draws its own instead, until `grass-autumn.png`, `tree-winter.png` and the like exist.** Rocks, water and whatever a season does not change are used all year.

**Still to make, in the order that shows most:** `tree-autumn.png` and `tree-winter.png` (and the pine under snow as `tree-winter_2.png`); `grass-autumn.png` and `grass-winter.png`, nearly plain, two or three of each; `tent.png`, `crate.png`, `barrel.png`; `shallows.png`, `mire.png`, `bridge.png`; `mud-winter.png`, `stone-winter.png`; a plainer bare-rock `stone` for mountains (the cobbles suit ruins better); then the backdrops (§8.3).

**Made but with no place yet:** a tree stump with an axe in it, and a clump of reeds. Neither is a kind of thing the board knows. Reeds would suit shallows and mire as dressing, and the stump a camp; each needs a small hook.

### 8.3 Backdrops — `assets/tactics/backdrops/`

**Size:** 1920 × 1080 PNG (or 1280 × 720). It fills the screen behind the board, cropped at the sides on a phone, so keep everything that matters in the middle third and nothing that matters at all in the centre, where the board sits.

**Names:** `<land>.png` for `plains`, `forest`, `hills`, `mountain`, `river`, `marsh`, `ruins`, and `lair` for a boss's lair. An hour's own: `<land>-night.png`, `<land>-dusk.png`. Without one the game tints the day picture towards the hour, and greys it under rain and fog, so **one picture a land is enough** to begin with.

| File | The place |
|---|---|
| `forest.png` | tall trunks going back into green gloom, shafts of late light between them, ferns at the foot |
| `plains.png` | rolling barley under a wide sky, a far windmill, low hills behind |
| `hills.png` | heather hills and one line of standing stones on the skyline |
| `mountain.png` | grey crags and a high pass, cloud caught on the peaks |
| `river.png` | a slow river through willows, reeds at the near bank, mist on the water |
| `marsh.png` | flat fen, dead trees, pale pools, a low sun through haze |
| `ruins.png` | broken walls and arches overgrown with ivy, a fallen tower |
| `lair.png` | the inside of a great dark hollow: roots, hanging lanterns, far glints |
| `forest-night.png` | the same wood under a moon, blue, with a few fireflies |

> A soft painted background for a storybook woodland game: [the place]. Seen from a height, far away and slightly out of focus. Muted colours, low contrast, no characters, no animals, no text. The middle of the picture is plain and quiet, the detail is at the left and right edges, and the bottom third is darker. It sits behind a game board, so nothing in it should draw the eye. Wide, 16 by 9.

**To make it sit with pixel sprites** (otherwise a smooth painting behind pixel art looks pasted in): shrink the picture to 640 × 360 with a smooth filter, cut its colours to about 48 (any pixel editor: Aseprite, Pixelorama, Libresprite), then enlarge it three times with nearest-neighbour to 1920 × 1080. The backdrop's pixels are then about the size of the board's.

### 8.4 Portraits — `assets/tactics/portraits/`

**Size:** 128 × 128 PNG, head and shoulders, facing a little to the right, on a plain dark background or transparent (it is shown in a ring).

**Names:** `<class>.png` for `guard`, `archer`, `wizard`, `hearthkeeper`, `villager`. For one kind of citizen only: `<species>_<class>.png` (`mice_guard.png`); that is used first where it exists.

It shows on the unit's card, in the row of who acts next, and in the forecast. Until one is made, the head is cut from the villager sheet (every class looks the same) with the class's mark at its foot.

Foes already have faces (§1: `scripts/pack_foes.py` cuts one from each export); nothing more is needed for them.

> A pixel-art portrait for a game's turn bar, 128 × 128 pixels: head and shoulders only, facing slightly right, of the attached character dressed as [a Guard: a round iron cap and a quilted collar / an Archer: a green hood and a quiver strap / a Wizard: a pointed purple hat with a star / a Hearthkeeper: an orange shawl and a small lantern]. Same colours as the attached sprite. One-pixel dark brown outline, flat cel shading. Plain dark brown background, no frame, no text.

Make these **after** the class looks for the sprite (§2), from that sprite, so the face in the bar is the figure on the board.

### 8.5 Effects — `assets/tactics/fx/`

**Size:** one strip of **square** frames side by side: 96 × 96 each is best (six frames = 576 × 96). The game counts the frames from the picture's width and height and plays them once over the place.

**Names:** `<effect>.png`, where the effect is one of the game's own names for what lands or surrounds: `slash`, `claw`, `poke`, `thud`, `crack`, `puff`, `flare`, `boom`, `ice`, `hexpop`, `splat`, `cloud`, `murk`, `gust`, `shield`, `heal`, `cheer`, `bubbles`, `droop`, `stars`, `dust`, `sparks`. Things in flight (arrows, orbs, stones) stay drawn: they turn to face where they fly.

**Recommendation: leave these drawn.** They already read well, the new sparks and the bigger numbers carry the hit, and a generated strip rarely keeps its shape from frame to frame. If a few are wanted, `boom`, `slash`, `heal` and `shield` gain the most; take them from a CC0 effects pack and recolour them, or draw six frames by hand.

### 8.6 A skin for the panels and the bar — `assets/tactics/ui/`

Two nine-slice pictures. The corners are kept as they are, the edges are stretched, the middle is filled.

| File | Size | Corners | Used for |
|---|---|---|---|
| `panel.png` | 96 × 96 | 32 px | the unit's card, the forecast, an ability's card, the goal |
| `slot.png` | 64 × 64 | 16 px | each slot of the bar |

Dark wood with a thin gold line inside the edge, the middle a little lighter and almost flat (text sits on it). Keep the middle dark: the words on it are cream.

**Recommendation:** start from a CC0 pack (Kenney's "Fantasy UI Borders" has frames cut for exactly this) and recolour it. A generated frame is almost never symmetrical to the pixel, and a nine-slice shows every fault.

### 8.7 Still drawn, and why

| Drawn by the game | Why it stays that way |
|---|---|
| The earth under each tile, the rims, the shade under high ground | they follow the height of the land, tile by tile |
| Shadows, the light of the hour, fire's glow at night, rain, fog, snow | they move, and follow the sky the battle was made with |
| Where a unit can walk, the way there, a shot's arc, the ring on the target | they change with every move of the pointer |
| Health and block bars, the numbers | they must be exact |
| Brambles, reeds, tufts, foam at a bank | small, many, and placed by the tile |

### 8.8 Not wired yet

Band banners on the field (a Night Pack standard by their tent), a boss's own lair pieces, class looks and battle animations for the mouse (§2: the largest thing still missing from how a battle looks, and the one to make first with PixelLab), and the other six species.
