'use strict';

/* =========================================================
   Run structure + card pools. No DOM: shared by ui.js and sim.js.

   The map is 4 acts. Every act is 4 floors:
       floor 1  fights (elites from act 3 on)
       floor 2  fights / elites (from act 2); Acts 3 and 4 sometimes add a second campfire here
       floor 3  one campfire before the boss, plus fights
       floor 4  the act's BOSS (single node)
   So a run always contains 4 boss fights (BOSS_ORDER in cards.js), the last one being the final boss.
   ========================================================= */

var RUN = { ACTS: 4, PER_ACT: 4 };
RUN.FLOORS = RUN.ACTS * RUN.PER_ACT;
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

function rpick(a) { return a[Math.floor(Math.random() * a.length)]; }
function actOf(f) { return Math.floor(f / RUN.PER_ACT); }
function isBossFloor(f) { return f % RUN.PER_ACT === RUN.PER_ACT - 1; }

function genMap() {
  var floors = [];
  for (var act = 0; act < RUN.ACTS; act++) {
    var rows = [[], [], []];
    var i, r;
    // Opening floor: fights, with elites from act 3.
    for (i = 0; i < 3; i++) rows[0].push({ type: act >= 2 && Math.random() < 0.25 ? 'elite' : 'fight' });
    // Middle floor: fights and elites. Acts 3 and 4 may add their extra campfire here.
    for (i = 0; i < 3; i++) {
      r = Math.random();
      rows[1].push({ type: r < 0.55 || act === 0 ? 'fight' : 'elite' });
    }
    // Floor before the boss. The act's campfire sits in the middle, which every path can reach.
    for (i = 0; i < 3; i++) rows[2].push({ type: 'fight' });
    rows[2][1].type = 'rest';
    // Acts 3 and 4 have a 50% chance of one extra campfire, never on the opening floor.
    if (act >= 2 && Math.random() < 0.5) {
      var slots = [];
      for (i = 0; i < 3; i++) {
        slots.push([1, i]);
        if (rows[2][i].type !== 'rest') slots.push([2, i]);
      }
      var extra = rpick(slots);
      rows[extra[0]][extra[1]].type = 'rest';
    }
    floors.push(rows[0], rows[1], rows[2], [{ type: 'boss', boss: BOSS_ORDER[act] }]);
  }
  return floors;
}

// Is there a path from node i on floor f to node j on floor f+1?
function connected(map, f, i, j) {
  return map[f].length === 1 || map[f + 1].length === 1 || Math.abs(i - j) <= 1;
}

// Which enemy deck do you face at this node, and how much extra life does it get?
function encounterFor(type, f) {
  var act = actOf(f);
  if (type === 'boss') return { key: BOSS_ORDER[act], scale: act === 0 ? RUN.ACT1_LIFE_SCALE : 1 };
  var tier = type === 'elite' ? 'elite' : act === 0 ? 'easy' : act === 1 ? (Math.random() < 0.5 ? 'easy' : 'hard') : 'hard';
  var scale = 1 + RUN.ACT_LIFE_SCALE * act;
  if (act === 0) scale = RUN.ACT1_LIFE_SCALE;
  return { key: rpick(ENCOUNTERS[tier]), scale: scale };
}

/* ---------------- Generic card pool ----------------
   Rewards and campfire drafts draw from cards that were NOT in your starting deck:
   no enemy/boss cards, no evolution-line cards and no other line's themed cards. */
function genericPool(lineKey) {
  var have = {};
  startDeckFor(lineKey).forEach(function (id) { have[id] = true; });
  return Object.keys(CARDS).filter(function (id) {
    var d = CARDS[id];
    return !d.enemyOnly && !d.lineCard && !d.theme && !have[id];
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

// After a fight: 3 cards, keep 1.
function rollReward(lineKey, elite) {
  var pool = genericPool(lineKey), out = [];
  while (out.length < 3) {
    var id = rollOne(pool, RARITY_WEIGHTS[elite ? 'elite' : 'fight'], out);
    if (!id) break;
    out.push(id);
  }
  return out;
}

// Campfire "Recruit" / boss reward: 5 cards, keep up to 2. Always includes at least one
// champion, one spell and one piece of equipment, the rest are random.
function rollDraft(lineKey, kind) {
  var pool = genericPool(lineKey), w = RARITY_WEIGHTS[kind || 'camp'], out = [];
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
