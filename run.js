'use strict';

/* =========================================================
   Run structure + card pools. No DOM: shared by ui.js and sim.js.

   The map is 4 acts. Acts 2 to 4 are 5 floors:
       floor 1  fights (elites from act 3 on)
       floor 2  fights / elites (from act 2)
       floor 3  another fight tier
       floor 4  one campfire before the boss, plus fights
       floor 5  the act's BOSS (single node)
   Act 1 is longer: two extra floors add more fights, plus one extra shop, event, and campfire.
   Events and shops replace a fight on some paths. Acts 3 and 4 sometimes add a second campfire.
   So a run always contains 4 boss fights (BOSS_ORDER in cards.js), the last one being the final boss.
   ========================================================= */

var RUN = { ACTS: 4, PER_ACT: 5, ACT_LEN: [7, 5, 5, 5] };
RUN.FLOORS = RUN.ACT_LEN.reduce(function (n, len) { return n + len; }, 0);
RUN.DRAFT_SIZE = 5;      // campfire "Recruit": see 5 cards...
RUN.DRAFT_PICKS = 2;     // ...and keep up to 2
RUN.START_LIFE = 60;         // commander life at the start of a run
RUN.FIGHT_HEAL = 8;          // life recovered after every normal fight
RUN.REST_PCT = 0.3;           // campfire Rest heals this fraction of max life
RUN.ELITE_MAXLIFE = 5;       // max life gained for beating an elite
RUN.BOSS_MAXLIFE = 8;        // max life gained for beating a boss (plus a 40% heal and a draft)
RUN.BOSS_HEAL_PCT = 0.4;
RUN.ACT_LIFE_SCALE = 0.08;   // regular enemies get +8% life per act
RUN.ACT1_LIFE_SCALE = 0.85;  // act 1 enemies (fights and the boss) have 15% less life so those fights end sooner
RUN.START_ESSENCE = 45;
RUN.FIGHT_ESSENCE = 14;
RUN.ELITE_ESSENCE = 24;
RUN.BOSS_ESSENCE = 36;
RUN.POTION_MAX = 3;
RUN.TRINKET_MAX = 6;

function rpick(a) { return a[Math.floor(Math.random() * a.length)]; }
function shuffle(a) {
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = a[i];
    a[i] = a[j]; a[j] = t;
  }
  return a;
}
function actStart(act) {
  var s = 0;
  for (var i = 0; i < act; i++) s += RUN.ACT_LEN[i];
  return s;
}
function actOf(f) {
  var s = 0;
  for (var act = 0; act < RUN.ACTS; act++) {
    s += RUN.ACT_LEN[act];
    if (f < s) return act;
  }
  return RUN.ACTS - 1;
}
function isBossFloor(f) {
  var act = actOf(f);
  return f === actStart(act) + RUN.ACT_LEN[act] - 1;
}

function genMap() {
  var floors = [];
  for (var act = 0; act < RUN.ACTS; act++) {
    var rows = [[], [], [], []];
    var i, r;
    // Opening floor: fights, with elites from act 3.
    for (i = 0; i < 3; i++) rows[0].push({ type: act >= 2 && Math.random() < 0.25 ? 'elite' : 'fight' });
    // Middle floors: fights and elites.
    for (i = 0; i < 3; i++) {
      r = Math.random();
      rows[1].push({ type: r < 0.55 || act === 0 ? 'fight' : 'elite' });
    }
    for (i = 0; i < 3; i++) {
      r = Math.random();
      rows[2].push({ type: r < 0.5 || act < 2 ? 'fight' : 'elite' });
    }
    // Floor before the boss. The act's campfire sits in the middle, which every path can reach.
    for (i = 0; i < 3; i++) rows[3].push({ type: 'fight' });
    rows[3][1].type = 'rest';
    // Acts 3 and 4 have a 50% chance of one extra campfire, never on the opening floor.
    if (act >= 2 && Math.random() < 0.5) {
      var slots = [];
      for (i = 0; i < 3; i++) {
        slots.push([1, i]);
        slots.push([2, i]);
        if (rows[3][i].type !== 'rest') slots.push([3, i]);
      }
      var extra = rpick(slots);
      rows[extra[0]][extra[1]].type = 'rest';
    }
    placeActStops(rows);
    // Act 1 gets two extra floors before the pre-boss campfire: more fights, plus one extra shop, event, and campfire.
    if (act === 0) {
      rows.splice(3, 0,
        shuffle([{ type: 'fight' }, { type: 'shop' }, { type: 'event' }]),
        shuffle([{ type: 'fight' }, { type: 'rest' }])
      );
    }
    for (i = 0; i < rows.length; i++) floors.push(rows[i]);
    floors.push([{ type: 'boss', boss: BOSS_ORDER[act] }]);
  }
  assignEncounters(floors);
  return floors;
}

// Events and shops replace fight nodes. Each act gets one or two of these stops.
function placeActStops(rows) {
  var spots = [], f, i;
  for (f = 1; f < rows.length; f++) {
    for (i = 0; i < rows[f].length; i++) {
      if (rows[f][i].type === 'fight' || rows[f][i].type === 'elite') spots.push([f, i]);
    }
  }
  for (i = spots.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = spots[i];
    spots[i] = spots[j]; spots[j] = t;
  }
  var count = Math.random() < 0.5 ? 1 : 2;
  var kinds = count === 2 ? (Math.random() < 0.5 ? ['event', 'shop'] : ['shop', 'event']) : [Math.random() < 0.5 ? 'event' : 'shop'];
  for (i = 0; i < kinds.length && i < spots.length; i++) {
    rows[spots[i][0]][spots[i][1]] = { type: kinds[i] };
  }
}

// Is there a path from node i on floor f to node j on floor f+1?
function connected(map, f, i, j) {
  return map[f].length === 1 || map[f + 1].length === 1 || Math.abs(i - j) <= 1;
}

function actFightPool(act, type) {
  var pools = ACT_ENCOUNTERS[act] || ACT_ENCOUNTERS[0];
  return type === 'elite' ? pools.elite : pools.fight;
}

function encounterScale(type, f) {
  var act = actOf(f);
  if (type === 'boss') return act === 0 ? RUN.ACT1_LIFE_SCALE : 1;
  var scale = 1 + RUN.ACT_LIFE_SCALE * act;
  if (act === 0) scale = RUN.ACT1_LIFE_SCALE;
  return scale;
}

function makeBag(pool) {
  return { pool: pool.slice(), left: shuffle(pool.slice()) };
}

function drawBag(bag, banned) {
  banned = banned || [];
  function pickFromLeft() {
    var i, key;
    for (i = 0; i < bag.left.length; i++) {
      key = bag.left[i];
      if (banned.indexOf(key) < 0) {
        bag.left.splice(i, 1);
        return key;
      }
    }
    return null;
  }
  var key = pickFromLeft();
  if (key) return key;
  bag.left = shuffle(bag.pool.slice());
  key = pickFromLeft();
  if (key) return key;
  var opts = bag.pool.filter(function (k) { return banned.indexOf(k) < 0; });
  return rpick(opts.length ? opts : bag.pool);
}

// Enemies on connected fight nodes from the previous floor. Non-fight nodes are skipped
// only one floor, so a shop does not pull in the whole act.
function lastFightKeys(map, f, i) {
  var keys = [], seen = {}, j, n;
  function add(key) {
    if (key && !seen[key]) { seen[key] = 1; keys.push(key); }
  }
  if (f === 0) return keys;
  for (j = 0; j < map[f - 1].length; j++) {
    if (!connected(map, f - 1, j, i)) continue;
    n = map[f - 1][j];
    if (n.enemy) add(n.enemy);
    else if (n.type === 'boss' && n.boss) add(n.boss);
  }
  return keys;
}

// Stamp each fight and elite with an opponent from that act's pool.
// Shuffle bags keep the roster mixed. A node never repeats the fight that led into it.
function assignEncounters(map) {
  var bags = [], act, f, i, n, banned, floorUsed, key;
  for (act = 0; act < RUN.ACTS; act++) {
    bags[act] = { fight: makeBag(actFightPool(act, 'fight')), elite: makeBag(actFightPool(act, 'elite')) };
  }
  for (f = 0; f < map.length; f++) {
    act = actOf(f);
    floorUsed = [];
    for (i = 0; i < map[f].length; i++) {
      n = map[f][i];
      if (n.type === 'boss') { n.enemy = n.boss; continue; }
      if (n.type !== 'fight' && n.type !== 'elite') continue;
      banned = lastFightKeys(map, f, i);
      key = drawBag(bags[act][n.type === 'elite' ? 'elite' : 'fight'], banned.concat(floorUsed));
      if (banned.indexOf(key) >= 0) key = drawBag(bags[act][n.type === 'elite' ? 'elite' : 'fight'], banned);
      n.enemy = key;
      floorUsed.push(key);
    }
  }
}

function ensureMapEncounters(map) {
  var f, i, n, missing = false;
  if (!map) return;
  for (f = 0; f < map.length && !missing; f++) {
    for (i = 0; i < map[f].length; i++) {
      n = map[f][i];
      if ((n.type === 'fight' || n.type === 'elite') && !n.enemy) missing = true;
    }
  }
  if (missing) assignEncounters(map);
}

// Which enemy deck do you face at this node, and how much extra life does it get?
function encounterFor(type, f, node, lastEnemy) {
  var act = actOf(f);
  var scale = encounterScale(type, f);
  if (type === 'boss') return { key: (node && node.boss) || BOSS_ORDER[act], scale: scale };
  var pool = actFightPool(act, type === 'elite' ? 'elite' : 'fight');
  var key = node && node.enemy;
  if (!key || !ENEMIES[key]) key = rpick(pool);
  if (lastEnemy && key === lastEnemy) {
    var opts = pool.filter(function (k) { return k !== lastEnemy; });
    if (opts.length) key = rpick(opts);
  }
  return { key: key, scale: scale };
}

/* ---------------- Generic card pool ----------------
   Rewards and campfire drafts draw from cards that were NOT in your starting deck:
   no enemy/boss cards, no evolution-line cards and no other line's themed cards. */
function genericPool(lineKey) {
  var have = {};
  startDeckFor(lineKey).forEach(function (id) { have[id] = true; });
  return Object.keys(CARDS).filter(function (id) {
    var d = CARDS[id];
    return !d.enemyOnly && !d.lineCard && !d.theme && !d.lineReward && !d.curse && !have[id];
  });
}

var RARITY_WEIGHTS = {
  fight: { common: 0.6, uncommon: 0.33, rare: 0.07 },
  elite: { common: 0.3, uncommon: 0.45, rare: 0.25 },
  camp:  { common: 0.4, uncommon: 0.45, rare: 0.15 },
  boss:  { common: 0.0, uncommon: 0.5,  rare: 0.5 },
};

// One card of the pool (optionally only of `type`), picking the rarity by weight. Skips ids in `taken`.
function rollOne(pool, weights, taken, type) {
  var cands = pool.filter(function (id) { return taken.indexOf(id) < 0 && (!type || CARDS[id].type === type); });
  if (!cands.length) return null;
  var buckets = { common: [], uncommon: [], rare: [] };
  cands.forEach(function (id) { if (buckets[CARDS[id].rarity]) buckets[CARDS[id].rarity].push(id); });
  var total = 0;
  Object.keys(buckets).forEach(function (r) { if (buckets[r].length) total += weights[r] || 0; });
  if (total <= 0) return rpick(cands);
  var roll = Math.random() * total;
  var rarities = Object.keys(buckets);
  for (var k = 0; k < rarities.length; k++) {
    var r = rarities[k];
    if (!buckets[r].length) continue;
    roll -= weights[r] || 0;
    if (roll <= 0) return rpick(buckets[r]);
  }
  return rpick(cands);
}

function fightPool(lineKey) {
  return genericPool(lineKey).concat(lineRewardPool(lineKey));
}

function shuffleIds(a) {
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

// After a fight: 3 cards, keep 1. One offer is a card from the chosen champion's line.
function rollReward(lineKey, elite) {
  var generic = genericPool(lineKey), line = lineRewardPool(lineKey), out = [];
  var w = RARITY_WEIGHTS[elite ? 'elite' : 'fight'];
  var lineId = rollOne(line, w, out);
  if (lineId) out.push(lineId);
  while (out.length < 3) {
    var id = rollOne(generic, w, out) || rollOne(line, w, out);
    if (!id) break;
    out.push(id);
  }
  return shuffleIds(out);
}

function bossPool(lineKey) {
  return genericPool(lineKey).concat(lineRewardPool(lineKey));
}

// Campfire "Recruit": mix of generic cards and the chosen champion's extra cards.
// Boss reward: mix of the generic obtainable pool and the chosen champion's extra cards.
// 5 cards, keep up to 2. Always includes at least one champion, one spell and one piece of equipment.
function rollDraft(lineKey, kind) {
  var pool = (kind === 'boss' || kind === 'camp') ? bossPool(lineKey) : genericPool(lineKey), w = RARITY_WEIGHTS[kind || 'camp'], out = [];
  if (kind === 'boss' || kind === 'camp') {
    var linePool = lineRewardPool(lineKey);
    var need = kind === 'boss' ? 2 : 1;
    while (out.length < need) {
      var lineId = rollOne(linePool, w, out);
      if (!lineId) break;
      out.push(lineId);
    }
  }
  ['champion', 'spell', 'equipment'].forEach(function (t) {
    var id = rollOne(pool, w, out, t);
    if (id) out.push(id);
  });
  while (out.length < RUN.DRAFT_SIZE) {
    var id2 = rollOne(pool, w, out);
    if (!id2) break;
    out.push(id2);
  }
  // shuffle so the guaranteed ones aren't always in the same slots
  for (var i = out.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

/* ---------------- Trinkets, potions, events, shops ----------------
   Trinkets stay with the commander for the rest of the run.
   Some help, some hinder slightly. */
var TRINKETS = {
  lionheart: { name: 'Lionheart Pendant', icon: '❤️', kind: 'good', price: 52, text: '+8 maximum life.' },
  sunbrooch: { name: 'Sunlit Brooch', icon: '🌟', kind: 'good', price: 48, text: 'Heal 6 life after each battle.' },
  memorybead: { name: 'Echo Bead', icon: '🔵', kind: 'good', price: 50, text: 'Start each battle with 1 Echo.' },
  aegis: { name: 'Aegis Token', icon: '🛡️', kind: 'good', price: 56, text: 'Your commander is immune during the enemy\'s second turn of each battle.' },
  travelers: { name: 'Traveler\'s Mug', icon: '🍺', kind: 'good', price: 42, text: 'Heal 4 life at the start of each battle.' },
  cracked: { name: 'Cracked Idol', icon: '🗿', kind: 'bad', price: 18, text: '-5 maximum life.' },
  lead: { name: 'Lead Weight', icon: '⚓', kind: 'bad', price: 16, text: 'Lose 3 life at the start of each battle.' },
  ribbon: { name: 'Faded Ribbon', icon: '🎗️', kind: 'bad', price: 14, text: 'Recover 4 less life after fights.' },
  skull: { name: 'Whispering Skull', icon: '💀', kind: 'bad', price: 16, text: 'Start each battle with 5 less life.' },
  bent: { name: 'Bent Coin', icon: '🪙', kind: 'bad', price: 12, text: '-4 maximum life.' },
  oakband: { name: 'Oak Band', icon: '🌳', kind: 'good', price: 40, text: '+5 maximum life.' },
  dewdrop: { name: 'Morning Dew', icon: '💦', kind: 'good', price: 38, text: 'Heal 3 life after each battle.' },
  hourglass: { name: 'Brass Hourglass', icon: '⌛', kind: 'good', price: 44, text: 'Recover 3 extra life after fights.' },
  purse: { name: 'Silk Purse', icon: '👝', kind: 'good', price: 46, text: 'Gain 4 extra Temporal Essence after victories.' },
  hearth: { name: 'Hearth Charm', icon: '🔥', kind: 'good', price: 42, text: 'Campfire Rest heals 10 extra life.' },
  thorn: { name: 'Thorn Ring', icon: '🌹', kind: 'bad', price: 14, text: 'Lose 2 life at the start of each battle.' },
  dull: { name: 'Dull Charm', icon: '🪨', kind: 'bad', price: 13, text: 'Recover 2 less life after fights.' },
  moth: { name: 'Moth-eaten Purse', icon: '🕸️', kind: 'bad', price: 12, text: 'Gain 4 less Temporal Essence after victories.' },
  ashcup: { name: 'Ashen Cup', icon: '☕', kind: 'bad', price: 13, text: 'Campfire Rest heals 8 less life.' },
  pebble: { name: 'Heavy Pebble', icon: '🌑', kind: 'bad', price: 11, text: '-3 maximum life.' },
};

var POTIONS = {
  minor: { name: 'Minor Healing Potion', icon: '🧪', price: 16, heal: 10, text: 'Restore 10 life.' },
  greater: { name: 'Greater Healing Potion', icon: '⚗️', price: 28, heal: 18, text: 'Restore 18 life.' },
  focus: { name: 'Focus Draught', icon: '💧', price: 22, memory: 2, text: 'Gain 2 Echoes this battle.' },
};

var EVENTS = [
  { id: 'shrine', title: 'Mossy Shrine', icon: '🛕',
    text: 'Moss has swallowed a forgotten shrine. Something rests on the shelf, waiting without hurry.',
    choices: [
      { id: 'take', label: 'Take what rests there', hint: 'The shelf feels warmer than the stone around it.', trinket: true },
      { id: 'card', label: 'Study the carved lesson', hint: 'A champion technique is etched into the stone.', lineCard: true },
      { id: 'leave', label: 'Bow and walk on', hint: 'Some places are better left undisturbed.' },
    ] },
  { id: 'well', title: 'Cursed Well', icon: '🕳️',
    text: 'The well water catches the light in a way that feels almost inviting. The air above it is strangely still.',
    choices: [
      { id: 'drink', label: 'Taste the water', hint: 'It looks clear. That may not mean it is kind.', heal: 8, wound: true },
      { id: 'upgrade', label: 'Dip a card in the water', hint: 'The surface ripples around whatever you offer.', upgrade: true },
      { id: 'leave', label: 'Keep walking', hint: 'The path ahead is dry, and quiet.' },
    ] },
  { id: 'pack', title: 'Forgotten Pack', icon: '🎒',
    text: 'A worn pack lies beside the path. Something inside ticks once, then goes still.',
    choices: [
      { id: 'open', label: 'Unfasten the straps', hint: 'Whatever is inside has waited a long time.', trinket: true },
      { id: 'essence', label: 'Search the outer pockets', hint: 'The lining crackles faintly under your fingers.', essence: 12 },
      { id: 'notes', label: 'Read the folded notes', hint: 'Someone practiced a technique until the page tore.', lineCard: true, life: -3 },
    ] },
  { id: 'wanderer', title: 'Hooded Wanderer', icon: '🧙',
    text: 'A hooded figure waits at the fork. One hand is closed. The other is open.',
    choices: [
      { id: 'charm', label: 'Accept the open hand', hint: 'Something small glints beneath the cloak.', trinket: true },
      { id: 'pay', label: 'Take the closed hand', hint: 'The fingers uncurl slowly, as if reluctant.', essence: 16 },
      { id: 'train', label: 'Ask for a lesson', hint: 'The figure offers to sharpen one of your cards.', upgrade: true, essence: -8 },
    ] },
  { id: 'altar', title: 'Cracked Altar', icon: '🕯️',
    text: 'Old wax has pooled on a cracked altar. A small relic hums when you draw near.',
    choices: [
      { id: 'relic', label: 'Lift the relic', hint: 'The hum grows louder in your palm.', life: -4, trinket: true },
      { id: 'pray', label: 'Kneel, then leave', hint: 'The altar asks for nothing you can name.', heal: 6 },
      { id: 'offer', label: 'Offer a card to the flame', hint: 'The altar takes one card and leaves a stronger one.', transform: true },
    ] },
  { id: 'cache', title: 'Hidden Cache', icon: '📦',
    text: 'Loose stones hide a cache. One wrapped bundle feels heavier than the others.',
    choices: [
      { id: 'bundle', label: 'Take the heavier bundle', hint: 'The wrapping is warm, as if recently held.', trinket: true },
      { id: 'focus', label: 'Take the lighter bundle', hint: 'It hums with leftover Echoes.', nextMemory: 2 },
      { id: 'skip', label: 'Cover the stones again', hint: 'The path continues either way.' },
    ] },
];

function essenceFor(kind) {
  if (kind === 'boss') return RUN.BOSS_ESSENCE;
  if (kind === 'elite') return RUN.ELITE_ESSENCE;
  return RUN.FIGHT_ESSENCE;
}

function cardPrice(id) {
  var d = CARDS[id];
  var r = d && d.rarity;
  if (d && d.lineReward) {
    if (d.cost >= 10) return 78;
    if (d.cost >= 7) return 66;
  }
  if (r === 'rare') return 55;
  if (r === 'uncommon') return 36;
  return 22;
}

function ownedTrinket(list, id) { return list && list.indexOf(id) >= 0; }

function rollTrinket(owned, prefer) {
  var ids = Object.keys(TRINKETS).filter(function (id) { return !ownedTrinket(owned, id); });
  if (prefer) {
    var pref = ids.filter(function (id) { return TRINKETS[id].kind === prefer; });
    if (pref.length) ids = pref;
  }
  return ids.length ? rpick(ids) : null;
}

function rollEvent() { return rpick(EVENTS); }

function shopPool(lineKey) {
  return genericPool(lineKey).concat(lineRewardPool(lineKey));
}

function rollShop(lineKey, owned) {
  var generic = genericPool(lineKey), line = lineRewardPool(lineKey), mixed = shopPool(lineKey), cards = [], taken = [];
  // Mix: at least one chosen-champion card and one generic obtainable card, then fill from both.
  var lineId = rollOne(line, RARITY_WEIGHTS.camp, taken);
  if (lineId) { taken.push(lineId); cards.push({ id: lineId, price: cardPrice(lineId), sold: false }); }
  var genId = rollOne(generic, RARITY_WEIGHTS.camp, taken);
  if (genId) { taken.push(genId); cards.push({ id: genId, price: cardPrice(genId), sold: false }); }
  while (cards.length < 3) {
    var id = rollOne(mixed, RARITY_WEIGHTS.camp, taken);
    if (!id) break;
    taken.push(id);
    cards.push({ id: id, price: cardPrice(id), sold: false });
  }
  for (var i = cards.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1)), t = cards[i]; cards[i] = cards[j]; cards[j] = t;
  }
  var trinkets = [];
  var goods = Object.keys(TRINKETS).filter(function (id) { return TRINKETS[id].kind === 'good' && !ownedTrinket(owned, id); });
  while (trinkets.length < 2 && goods.length) {
    var pickId = goods.splice(Math.floor(Math.random() * goods.length), 1)[0];
    trinkets.push({ id: pickId, price: TRINKETS[pickId].price, sold: false });
  }
  var potions = ['minor', 'greater', 'focus'].map(function (id) {
    return { id: id, price: POTIONS[id].price, sold: false };
  });
  return { cards: cards, trinkets: trinkets, potions: potions };
}
