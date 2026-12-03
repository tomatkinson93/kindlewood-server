-- Dungeons (docs/DUNGEONS.md §9.1). Idempotent: re-run on every boot.
--
-- dungeons      one row per dungeon. `source` is 'map', 'quest' or 'test'
--               (a hand-written story started from Dev Tools). A story
--               dungeon names its definition in `story_key`
--               (lib/dungeon_defs.js); a generated one is rebuilt from `seed`.
-- dungeon_runs  one row per town per dungeon: the party, where it stands,
--               each citizen's health and who is down, the loot held until
--               the run ends, and how it ended.

CREATE TABLE IF NOT EXISTS dungeons (
  id          SERIAL PRIMARY KEY,
  source      TEXT NOT NULL DEFAULT 'map',
  q           INTEGER,
  r           INTEGER,
  terrain     TEXT,
  tier        TEXT NOT NULL DEFAULT 'green',
  seed        INTEGER NOT NULL DEFAULT 1,
  story_key   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS dungeon_runs (
  id             SERIAL PRIMARY KEY,
  dungeon_id     INTEGER NOT NULL REFERENCES dungeons(id) ON DELETE CASCADE,
  settlement_id  INTEGER NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
  user_id        INTEGER NOT NULL,
  party_ids      JSONB NOT NULL DEFAULT '[]',
  -- travelling | active | cleared | left | fled | defeat | timed_out | recalled
  status         TEXT NOT NULL DEFAULT 'active',
  floor          INTEGER NOT NULL DEFAULT 0,
  room           TEXT,                         -- the room the party stands in; NULL at the door of a floor
  room_open      BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE while that room still wants a fight or an answer
  path_taken     JSONB NOT NULL DEFAULT '[]',
  party_state    JSONB NOT NULL DEFAULT '{}',  -- { citizenId: { hp, max, down, was_down } }
  deck           JSONB,                        -- the drafted deck (build step 5)
  draft          JSONB,
  effects        JSONB NOT NULL DEFAULT '[]',  -- blessings, curses, keepsakes (build step 6)
  pack           JSONB NOT NULL DEFAULT '[]',  -- supplies (build step 9)
  loot           JSONB NOT NULL DEFAULT '{}',  -- { wealth, items: [{ item, qty }] } held until the run ends
  battle_run_id  INTEGER,                      -- the settlement_quests row of the open fight
  last_enemy     TEXT,                         -- for injury lines when the run ends outside a fight
  result         JSONB,                        -- written once, when the run ends
  started_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_action_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at       TIMESTAMPTZ,
  UNIQUE (dungeon_id, settlement_id)
);
-- At most one unfinished run per town.
CREATE UNIQUE INDEX IF NOT EXISTS idx_dungeon_runs_one_live ON dungeon_runs (settlement_id) WHERE status IN ('travelling', 'active');
CREATE INDEX IF NOT EXISTS idx_dungeon_runs_idle ON dungeon_runs (last_action_at) WHERE status IN ('travelling', 'active');

-- A generated dungeon keeps what the generator made (lib/dungeon_gen.js): the
-- floors, rooms, creature groups and treasure. Stored, not rebuilt from the
-- seed each time, so a later change to the creature list cannot change a
-- dungeon that towns are already walking through.
ALTER TABLE dungeons ADD COLUMN IF NOT EXISTS layout JSONB;

-- Dungeons on the world map (lib/dungeon_map.js). Word of a dungeon reaches
-- every town within reach of it: one row per town that has been told, so
-- each is told once (its tile is lit on that town's map at the same time).
CREATE TABLE IF NOT EXISTS dungeon_sightings (
  dungeon_id    INTEGER NOT NULL REFERENCES dungeons(id) ON DELETE CASCADE,
  settlement_id INTEGER NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
  told_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (dungeon_id, settlement_id)
);
CREATE INDEX IF NOT EXISTS idx_dungeons_map_live ON dungeons (expires_at) WHERE source = 'map';

-- The walk (lib/dungeons.js; DUNGEONS.md §15). A party sent to a map dungeon
-- walks there ('travelling' until arrives_at) and walks home when the run
-- ends (home_at). What it carries home, and what the town is to be told, are
-- held in `owed` until it arrives; NULL once settled, or when there was no
-- walk. A party called back on the road is 'recalled' until it is home, and
-- then its row goes, so the town still has its go at that dungeon.
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS arrives_at TIMESTAMPTZ;
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS home_at    TIMESTAMPTZ;
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS walk_secs  INTEGER NOT NULL DEFAULT 0;
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS owed       JSONB;
CREATE INDEX IF NOT EXISTS idx_dungeon_runs_owed ON dungeon_runs (home_at) WHERE owed IS NOT NULL;

-- What the first town to clear a map dungeon wins (lib/dungeon_trophies.js):
-- a trophy from its boss, on a mount for its skull. One a dungeon. Not an
-- item: it hangs in the town's hall. Everything shown is kept on the row, so
-- a trophy outlives its dungeon.
CREATE TABLE IF NOT EXISTS dungeon_trophies (
  id            SERIAL PRIMARY KEY,
  dungeon_id    INTEGER NOT NULL UNIQUE,
  settlement_id INTEGER NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
  run_id        INTEGER,
  foe_key       TEXT NOT NULL,
  tier          TEXT NOT NULL,
  dungeon_name  TEXT NOT NULL,
  terrain       TEXT,
  party         JSONB NOT NULL DEFAULT '[]',
  wealth        INTEGER NOT NULL DEFAULT 0,
  won_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_dungeon_trophies_town ON dungeon_trophies (settlement_id, won_at DESC);

-- Class decks (docs/DUNGEON_CLASS_DECKS.md). Each citizen's deck for the run
-- lives in dungeon_runs.deck: { cards: { citizenId: { card: copies } },
-- spent: { citizenId: [heal cards gone until the party rests] } }. A choice
-- of cards that is waiting (at the door, after a fight) lives in
-- dungeon_runs.draft. Cards the player has set aside, never to be offered:
CREATE TABLE IF NOT EXISTS settlement_card_prefs (
  settlement_id  INTEGER NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
  card_key       TEXT NOT NULL,
  prepared       BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (settlement_id, card_key)
);

-- A fight inside a run is an ordinary battle row that names its run.
ALTER TABLE settlement_quests ADD COLUMN IF NOT EXISTS dungeon_run_id INTEGER;

-- The title of that battle (not on any board: quest_source 'dungeon').
INSERT INTO quest_definitions (id, title, description, icon, category, quest_type, skill_key, base_success, duration_s, reward_gold, quest_source, archived)
VALUES ('dungeon_room', 'In the Dungeon', 'A fight in a dungeon room.', '💀', 'combat', 'party', 'combat', 1.0, 600, 0, 'dungeon', FALSE)
ON CONFLICT (id) DO NOTHING;

-- ── Event rooms, blessings, curses and keepsakes (2026-11-29; lib/dungeon_events.js, DUNGEONS.md §16) ──
-- carried: what a run holds besides loot until it ends: [{ key, kind: 'mark' | 'keepsake', fights? }].
-- event:   an event's fight while it is being fought: { fight: { enemies, kind, boost }, after: outcome | null }.
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS carried JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS event   JSONB;

-- ── Supplies (2026-11-29; lib/dungeon_supplies.js, DUNGEONS.md §17) ──────────
-- pack (a column the table has had since step 1, unused until now): what a party
-- carries from the town's stores: { bandage: 2, rope: 1 }. A row from before
-- holds '[]', which reads as an empty pack.
ALTER TABLE dungeon_runs ALTER COLUMN pack SET DEFAULT '{}'::jsonb;
-- The five supplies are items like any other: made by a carpenter at the
-- workshop, kept in the stores, tradeable. No new resources.
INSERT INTO item_templates (item_key, name, description, icon, category, rarity, rarity_order, quality, equip_slot, stat_bonuses, sell_value, armor_class, item_effects) VALUES
  ('bandage',       'Bandage',       'Clean cloth, a splint and a pinch of herbs. For a dungeon: heals one citizen a third of their health, and stands a fallen one up.', '🩹', 'misc', 'common',   1, 'basic', NULL, '{}',  6, NULL, NULL),
  ('field_rations', 'Field Rations', 'Hard bread, cheese and dried fruit in a tin. For a dungeon: everyone on their feet gets back a tenth of their health.',          '🥖', 'misc', 'common',   1, 'basic', NULL, '{}',  6, NULL, NULL),
  ('tonic',         'Tonic',         'Bitter, and it works. For a dungeon: one citizen''s blows are a fifth stronger for a fight.',                                      '🧪', 'misc', 'uncommon', 2, 'basic', NULL, '{}', 20, NULL, NULL),
  ('torch',         'Torch',         'Pitch on a stave. For a dungeon: lit in a fight, it lights a dark place for the whole party.',                                     '🕯️', 'misc', 'common',   1, 'basic', NULL, '{}',  4, NULL, NULL),
  ('rope',          'Rope',          'Thirty feet of it, and a hook. For a dungeon: in an event, the first try that misses costs nothing.',                              '🪢', 'misc', 'common',   1, 'basic', NULL, '{}', 10, NULL, NULL)
ON CONFLICT (item_key) DO NOTHING;
INSERT INTO recipes (recipe_key, name, class_key, spec, station, min_level, min_station_level, inputs, output_key, output_qty, base_seconds, base_xp, unlock_node, quality_cap, sort_order) VALUES
  ('bandage',       'Bandages',      'carpenter', NULL, 'workshop', 1, 1, '{"resources":{"timber":2,"food":6}}',                                   'bandage',       2,  600,  8, NULL, 'basic', 80),
  ('field_rations', 'Field Rations', 'carpenter', NULL, 'workshop', 1, 1, '{"resources":{"food":20,"timber":2}}',                                  'field_rations', 2,  600,  8, NULL, 'basic', 81),
  ('torch',         'Torches',       'carpenter', NULL, 'workshop', 1, 1, '{"resources":{"timber":6}}',                                            'torch',         2,  450,  6, NULL, 'basic', 82),
  ('rope',          'Rope',          'carpenter', NULL, 'workshop', 2, 1, '{"resources":{"timber":8}}',                                            'rope',          1,  900, 12, NULL, 'basic', 83),
  ('tonic',         'Tonic',         'carpenter', NULL, 'workshop', 3, 1, '{"resources":{"food":10},"items":[{"item_key":"rare_sap","qty":1}]}',   'tonic',         1, 1200, 16, NULL, 'basic', 84)
ON CONFLICT (recipe_key) DO NOTHING;
-- (A tonic was first put at the smelter; a smelter's recipes make resources and nothing else, so it is the workshop's.)
UPDATE recipes SET class_key='carpenter', station='workshop', min_level=3 WHERE recipe_key='tonic' AND station='smelter';

-- ── The omen at the door (2026-11-29; lib/dungeon_bonds.js, DUNGEONS.md §18) ──
-- omen: the card the party drew before going in, and the two it did not: { picked, cards: [mark keys] }.
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS omen JSONB;

-- ── Quest dungeons (2026-11-30; lib/dungeon_quests.js, DUNGEONS.md §19) ──
-- A dungeon taken from the tavern's board is one town's (settlement_id), not
-- on the map (q, r NULL). `quest` says what it is: { kind: 'contract' |
-- 'story', title, tiles (how far off: the walk), reward: { wealth, items },
-- chapter, of, outro, honour }. quest_key names it on the board
-- ('contract:<day>:<slot>', 'story:<chapter>:<day>'): one row a town for each.
ALTER TABLE dungeons ADD COLUMN IF NOT EXISTS settlement_id INTEGER REFERENCES settlements(id) ON DELETE CASCADE;
ALTER TABLE dungeons ADD COLUMN IF NOT EXISTS quest JSONB;
ALTER TABLE dungeons ADD COLUMN IF NOT EXISTS quest_key TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_dungeons_quest ON dungeons (settlement_id, quest_key) WHERE source = 'quest';
-- A rumour bought at the tavern: one a day for each town, and the far dungeon it told of. A town that heard of a
-- dungeon this way may walk to it though it is beyond the usual reach (dungeon_sightings.rumour).
ALTER TABLE dungeon_sightings ADD COLUMN IF NOT EXISTS rumour BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS dungeon_rumours (
  settlement_id INTEGER NOT NULL REFERENCES settlements(id) ON DELETE CASCADE,
  day           TEXT NOT NULL,
  dungeon_id    INTEGER,
  heard_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (settlement_id, day)
);

-- ── Chests (2026-11-30; lib/dungeon_loot.js, DUNGEONS.md §20) ──
-- The chests a run has found: [{ id, kind, floor, room, tier, item, name, icon, rarity, reel, seen }]. What a
-- chest holds is settled when it is found; `seen` is whether the screen has opened it yet.
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS chests JSONB NOT NULL DEFAULT '[]'::jsonb;
-- A citizen the player has starred: they come first wherever citizens are picked (routes/citizens.js).
ALTER TABLE citizens ADD COLUMN IF NOT EXISTS starred BOOLEAN NOT NULL DEFAULT FALSE;

-- ── Something met on the road home (2026-12-01; lib/dungeon_road.js, DUNGEONS.md §24) ──
-- { key, state: 'ahead' | 'waiting' | 'fighting' | 'done', at, left, since, battle_id, pending, happened }.
-- While it is waiting or fighting the party stands still: nothing it carries reaches the stores.
ALTER TABLE dungeon_runs ADD COLUMN IF NOT EXISTS meet JSONB;

-- ── Named pieces (2026-12-01; lib/dungeon_loot.js NAMED, DUNGEONS.md §25) ────
-- Each boss's own two pieces: a worn piece (epic) and its weapon (legendary).
-- Only that boss's gilded chest gives them: there is no recipe, and they are
-- not for trade (they say a town beat that boss). metadata.named: the boss.
INSERT INTO item_templates (item_key, name, description, icon, category, rarity, rarity_order, quality, equip_slot, stat_bonuses, sell_value, armor_class, damage_dice, damage_bonus, item_effects, metadata, tradeable) VALUES
  ('brigand_kings_coat',      'The Brigand King''s Coat',  'Crimson, gold braid, and far too fine for him. Knife-proof where it matters.',          '🧥', 'equipment', 'epic',      4, 'basic', 'armour',  '{"combat": 5}',                 450, 8,    NULL,   0, '[{"type": "mood", "value": 4}]',    '{"named": "redtooth"}',        FALSE),
  ('redtooths_cutlass',       'Redtooth''s Cutlass',       'One of the pair. The notches along the back are a tally.',                              '⚔️', 'equipment', 'legendary', 5, 'basic', 'weapon',  '{"combat": 8}',                 600, NULL, '1d10', 3, NULL,                                '{"named": "redtooth"}',        FALSE),
  ('cloak_of_stars',          'Cloak of Stars',            'Midnight blue, stitched with small silver stars that are never in the same place twice.', '✨', 'equipment', 'epic',      4, 'basic', 'trinket', '{"scouting": 4, "combat": 2}',  450, NULL, NULL,   0, '[{"type": "injury", "value": -5}]', '{"named": "greyfeather"}',     FALSE),
  ('greyfeathers_moon_staff', 'Greyfeather''s Moon Staff', 'Twisted wood under a crescent that keeps its own light.',                               '🌙', 'equipment', 'legendary', 5, 'basic', 'weapon',  '{"combat": 7}',                 600, NULL, NULL,   0, NULL,                                '{"named": "greyfeather"}',     FALSE),
  ('matriarchs_circlet',      'The Matriarch''s Circlet',  'Silver, light as a feather, and the wind parts round whoever wears it.',                 '👑', 'equipment', 'epic',      4, 'basic', 'trinket', '{"scouting": 3, "combat": 2}',  450, NULL, NULL,   0, '[{"type": "mood", "value": 5}]',    '{"named": "storm_matriarch"}', FALSE),
  ('stormfeather_bow',        'Stormfeather Bow',          'Strung with something that hums before rain. Its arrows are fletched in storm-grey.',    '🪶', 'equipment', 'legendary', 5, 'basic', 'weapon',  '{"combat": 8}',                 600, NULL, NULL,   0, NULL,                                '{"named": "storm_matriarch"}', FALSE),
  ('cartwheel_shield',        'The Cart-wheel Shield',     'Grum wore it as a breastplate. On anyone else it is a door.',                           '🛞', 'equipment', 'epic',      4, 'basic', 'shield',  '{"combat": 4}',                 450, NULL, NULL,   0, '[{"type": "injury", "value": -9}]', '{"named": "grum"}',            FALSE),
  ('grums_tree',              'Grum''s Tree',              'A whole young oak, roots and all. It takes both hands and most of a day to lift.',       '🌳', 'equipment', 'legendary', 5, 'basic', 'weapon',  '{"combat": 8}',                 600, NULL, '1d12', 2, NULL,                                '{"named": "grum"}',            FALSE),
  ('tollkeepers_shell',       'The Toll-keeper''s Shell',  'A plate of Old Snapjaw''s shell on straps. Older than the bridge, and harder.',          '🐢', 'equipment', 'epic',      4, 'basic', 'armour',  '{"combat": 4}',                 450, 9,    NULL,   0, NULL,                                '{"named": "old_snapjaw"}',     FALSE),
  ('snapjaws_anchor',         'Snapjaw''s Anchor',         'An anchor on a length of chain. It reaches further than anyone expects.',               '⚓', 'equipment', 'legendary', 5, 'basic', 'weapon',  '{"combat": 8}',                 600, NULL, '1d10', 2, NULL,                                '{"named": "old_snapjaw"}',     FALSE),
  ('crown_of_toadstools',     'Crown of Toadstools',       'It is still growing. Things planted near whoever wears it come up early.',              '🍄', 'equipment', 'epic',      4, 'basic', 'trinket', '{"farming": 4, "crafting": 2}', 450, NULL, NULL,   0, '[{"type": "mood", "value": 4}]',    '{"named": "bog_mother"}',      FALSE),
  ('bog_mothers_lantern',     'The Bog Mother''s Lantern', 'A fungus lantern with a green flame that warms like a hearth and smells of rain.',       '🏮', 'equipment', 'legendary', 5, 'basic', 'weapon',  '{"combat": 7}',                 600, NULL, NULL,   0, NULL,                                '{"named": "bog_mother"}',      FALSE),
  ('rusted_crown',            'The Rusted Crown',          'It fits everyone, and nobody wears it for long. Sorrowful more than cruel.',            '👑', 'equipment', 'epic',      4, 'basic', 'trinket', '{"combat": 4}',                 450, NULL, NULL,   0, '[{"type": "injury", "value": -6}]', '{"named": "hollow_king"}',     FALSE),
  ('hollow_kings_blade',      'The Hollow King''s Blade',  'Rust to the hilt, and it has not lost its edge in a hundred years.',                    '🗡️', 'equipment', 'legendary', 5, 'basic', 'weapon',  '{"combat": 8}',                 600, NULL, '1d10', 3, NULL,                                '{"named": "hollow_king"}',     FALSE)
ON CONFLICT (item_key) DO NOTHING;
