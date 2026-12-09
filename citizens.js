// ── Citizen generation system ──

const MALE_NAMES = [
  "Alder","Bram","Cedric","Dain","Edric","Fenn","Garrick","Hale","Ivor","Jory",
  "Kellan","Loric","Merric","Nyle","Orin","Perrin","Quill","Roder","Soren","Thane",
  "Ulric","Varyn","Wick","Xander","Yorick","Zane","Arlo","Bennet","Corin","Dorian",
  "Elden","Flint","Gavin","Harkin","Isen","Jasper","Keir","Linden","Milo","Noren",
  "Orris","Pike","Quorin","Riven","Sylas","Torin","Ulden","Varro","Wren","Zorin",
  "Basil","Crispin","Darrow","Ember","Falk","Greeley","Hob","Igan","Jonty","Kip",
  "Ludo","Moss","Nib","Ollin","Pip","Rook","Samwell","Tobin","Umber","Vick",
  "Willet","Yarrow","Zeb","Ash","Birch","Clay","Dew","Elm","Frost","Glen",
  "Heath","Iron","Jun","Knox","Leaf","Marl","North","Oak","Pine","Reed"
];

const FEMALE_NAMES = [
  "Ayla","Briony","Celia","Daphne","Elara","Faye","Gwen","Hazel","Iris","Juna",
  "Kiera","Liora","Mira","Nessa","Orla","Poppy","Quilla","Rhea","Sylvie","Tara",
  "Una","Vera","Willow","Xena","Yara","Zinnia","Arden","Blythe","Clover","Delia",
  "Eira","Flora","Greta","Holly","Isla","Juniper","Kaia","Luna","Mabel","Nola",
  "Opal","Petra","Quinn","Rosie","Sable","Tilly","Ursa","Violet","Wren","Zara",
  "Bramble","Cinder","Daisy","Ember","Fern","Glimmer","Honey","Ivory","Jewel","Kestrel",
  "Lark","Meadow","Nettle","Olive","Pearl","Rue","Snow","Thistle","Umber","Velvet",
  "Willow","Yarrow","Zephyr","Amber","Blossom","Dewdrop","Eden","Frostine","Gossamer","Hearth"
];

const LAST_NAMES = [
  "Bramblefoot","Oakenshade","Thistlewhisk","Mossburrow","Fernbrook","Dewglen","Stonepaw","Riverroot",
  "Ashenfur","Willowtail","Briarcloak","Cinderwhisk","Greenholt","Meadowrun","Stormfur","Duskwarren",
  "Silverpaw","Brightburrow","Emberfall","Hollowroot","Ironclaw","Mistgrove","Nightfur","Sunburrow",
  "Amberleaf","Barkhide","Cloudrunner","Dawnwhisk","Elderroot","Frostfur","Goldleaf","Hearthwhisk",
  "Ivorytail","Juniperpaw","Keeneye","Leafrunner","Moonburrow","Northfur","Oakstride","Pinecloak",
  "Quickwhisk","Rainfur","Softpaw","Thornhide","Umberfall","Valefoot","Windrunner","Yewbranch",
  "Boulderback","Creekwhisk","Driftfur","Echofoot","Flintpaw","Grovekeeper","Hillrunner","Ironroot",
  "Jaggedclaw","Knollburrow","Lakestride","Marshpaw","Noblefur","Oakenpaw","Pebblefoot","Quarryclaw",
  "Ridgewhisk","Stonehide","Timberfur","Underroot","Valeclaw","Wheatfur","Yarrowpaw","Zephyrclaw"
];

// `does`: what the trait does in play, in the player's words, one line per
// effect. The citizen's profile shows these (GET /api/citizens/meta/traits),
// so keep them true to the code: the stat in `effect` is given at birth; the
// rest live in lib/careers/profiles.js (work), lib/career_math.js (learning),
// happiness.js, famine.js, lib/citizen_unit.js (battle), lib/injury_table.js,
// lib/social.js and routes/diplomacy.js.
const VISIBLE_TRAITS = [
  { id: 'strong',       label: 'Strong',       desc: 'Born with exceptional physical power.',        effect: { strength: 3 },
    does: ['+3 Strength', '+5% output in work that leans on strength', 'Strikes harder in battle (+2 Strength there)'] },
  { id: 'quick',        label: 'Quick',        desc: 'Moves faster than most of their kin.',         effect: { agility: 3 },
    does: ['+3 Agility', '5% faster on the road', 'Quicker in battle (+2 Agility there)'] },
  { id: 'hardy',        label: 'Hardy',        desc: 'Built to endure hardship without complaint.',  effect: { endurance: 3 },
    does: ['+3 Endurance', 'Wounds are lighter (-10 on the injury roll)', 'More health in battle (+2 Endurance there)'] },
  { id: 'genius',       label: 'Genius',       desc: 'An unusually sharp and curious mind.',         effect: { intelligence: 3 },
    does: ['+3 Intelligence', 'Learns their trade a quarter faster', 'Better work at a craft station (+3 quality)', 'More likely to discover a new recipe'] },
  { id: 'charming',     label: 'Charming',     desc: 'Others naturally warm to their presence.',     effect: { charisma: 3 },
    does: ['+3 Charisma', '+2 happiness', 'A talk they lead goes well more often', 'A better envoy (+3 with other towns)', 'As a merchant or shopkeeper: 5% lower fees', 'As a tavernkeep: the town is a little happier'] },
  { id: 'frail',        label: 'Frail',        desc: 'Struggles with physical demands.',             effect: { endurance: -2 },
    does: ['-2 Endurance', '-6 happiness', '-10% output in physical work', 'Wounds are worse (+12 on the injury roll)', 'Less health in battle (-1 Endurance there)'] },
  { id: 'clumsy',       label: 'Clumsy',       desc: 'Their hands and feet rarely agree.',           effect: { agility: -2 },
    does: ['-2 Agility', 'More accidents in physical work (+4% injury)', 'Poorer work at a craft station (-6 quality)'] },
  { id: 'slow_learner', label: 'Slow Learner', desc: 'Skills take longer to develop.',              effect: { intelligence: -2 },
    does: ['-2 Intelligence', 'Learns their trade a quarter slower'] },
  { id: 'night_worker', label: 'Night Worker', desc: 'Does their best work after dark.',             effect: {},
    does: ['+25% output in the night hours (about +8% over a day)', 'Learns up to a quarter faster for hours worked at night'] },
  { id: 'greedy',       label: 'Greedy',       desc: 'Eats more than their share and drives a hard bargain.', effect: {},
    does: ['Eats half as much again', '-4 happiness', 'As a merchant: 5% lower fees'] },
  { id: 'loyal',        label: 'Loyal',        desc: 'Content here, and stays the course.',          effect: { charisma: 1 },
    does: ['+1 Charisma', '+3 happiness', 'Reaches service milestones a fifth sooner', 'A slightly better envoy (+1 with other towns)'] },
  { id: 'wanderer',     label: 'Wanderer',     desc: 'Restless. Best suited to the open road.',     effect: { agility: 1 },
    does: ['+1 Agility', '8% faster on the road'] },
];

// Earned, never rolled at birth (moment M17, lib/moments_quest).
const EARNED_TRAITS = [
  { id: 'brave',  label: 'Brave',  desc: 'Faced their fear and stood their ground.', effect: { strength: 2 }, does: ['+2 Strength, for good'] },
  { id: 'shaken', label: 'Shaken', desc: 'Lost heart after a fight.',                effect: { strength: -1 }, does: ['-1 Strength, for good'] },
  { id: 'shield', label: "Town's Shield", desc: 'Named the shield of the town after holding the gate.', effect: {}, does: ['A title, kept in the chronicle. It changes nothing else.'] },   // M29
];

const HIDDEN_TRAITS = [
  { id: 'latent_strength',  label: 'Latent Strength',  desc: 'A strength not yet revealed.' },
  { id: 'natural_leader',   label: 'Natural Leader',   desc: 'Others follow without knowing why.' },
  { id: 'fertile',          label: 'Fertile',          desc: 'Exceptionally likely to have children.' },
  { id: 'sickly',           label: 'Sickly',           desc: 'Prone to illness and weakness.' },
  { id: 'long_lived',       label: 'Long-lived',       desc: 'Time treats them gently.' },
];

const SKILLS = ['farming','woodcutting','fishing','mining','crafting','scouting','combat'];
const ROLES = ['farmer','woodcutter','fisher','miner','crafter','scout','soldier','idle'];

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function rollStat(base = 5, variance = 4) {
  // Roll between (base - variance) and (base + variance), clamped 1-20
  return Math.max(1, Math.min(20, base + rand(-variance, variance)));
}

function generateCitizen(generation = 1) {
  const isFemale = Math.random() < 0.5;
  const firstName = pickRandom(isFemale ? FEMALE_NAMES : MALE_NAMES);
  const lastName = pickRandom(LAST_NAMES);
  const name = `${firstName} ${lastName}`;

  // Core stats (1-20 range)
  const stats = {
    strength:     rollStat(8, 5),
    agility:      rollStat(8, 5),
    endurance:    rollStat(8, 5),
    intelligence: rollStat(8, 5),
    charisma:     rollStat(8, 5),
  };

  // Skills (1-10 range, low at start)
  const skills = {};
  for (const skill of SKILLS) {
    skills[skill] = rand(1, 5);
  }

  // Life stats
  const age = rand(16, 35);
  const life = {
    age,
    health:    rand(70, 100),
    happiness: rand(60, 90),
    hunger:    rand(20, 50),
    energy:    rand(60, 100),
  };

  // Reproduction
  const repro = {
    fertility:        rand(30, 80),
    genetic_quality:  rand(40, 80),
    compatibility:    rand(30, 70),
  };

  // Visible traits (0-2 per citizen, weighted toward 0-1)
  const numVisible = Math.random() < 0.15 ? 2 : Math.random() < 0.45 ? 1 : 0;
  const visibleTraits = [];
  const shuffled = [...VISIBLE_TRAITS].sort(() => Math.random() - 0.5);
  for (let i = 0; i < numVisible; i++) {
    visibleTraits.push(shuffled[i].id);
    // Apply trait effects to stats
    const effect = shuffled[i].effect || {};
    for (const [stat, val] of Object.entries(effect)) {
      if (stats[stat] !== undefined) {
        stats[stat] = Math.max(1, Math.min(20, stats[stat] + val));
      }
    }
  }

  // Hidden traits (rare, 0-1 per citizen, ~20% chance)
  const hiddenTraits = [];
  if (Math.random() < 0.2) {
    hiddenTraits.push(pickRandom(HIDDEN_TRAITS).id);
  }

  // Careers: hidden talents and aversions, found out by working.
  const CT = require('./lib/careers/traits');
  for (const t of CT.rollCareerTraits(Object.keys(require('./lib/careers/classes').CLASSES))) {
    if (!hiddenTraits.includes(t)) hiddenTraits.push(t);
  }

  // Starting role based on highest skill
  const topSkill = Object.entries(skills).sort((a,b) => b[1]-a[1])[0][0];
  const roleMap = {
    farming: 'farmer', woodcutting: 'woodcutter', fishing: 'fisher',
    mining: 'miner', crafting: 'crafter', scouting: 'scout', combat: 'soldier',
  };
  const role = roleMap[topSkill] || 'idle';

  return {
    name,
    gender: isFemale ? 'female' : 'male',
    generation,
    role,
    stats,
    skills,
    life,
    repro,
    visible_traits: visibleTraits,
    hidden_traits: hiddenTraits,
  };
}

function generateStartingCitizens(count = 10) {
  return Array.from({ length: count }, () => generateCitizen(1));
}

module.exports = { generateStartingCitizens, generateCitizen, VISIBLE_TRAITS, EARNED_TRAITS, HIDDEN_TRAITS, SKILLS, MALE_NAMES, FEMALE_NAMES, LAST_NAMES };
