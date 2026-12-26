'use strict';

/* =========================================================
   Enemy AI (also used for the player in simulations).
   AI.next(g, s) returns one action:
     {type:'play', hi, target}
     {type:'attack', ci, target:{kind:'commander'}|{kind:'champion', idx}}
     {type:'pass'}
   AI.chooseBlock(g, defSide, attackerChamp) returns a field index or null.
   ========================================================= */

var AI = {};

// Score for a spell/equipment: returns {score, target}. Higher = better.
AI.hint = {
  heal: function (g, s) { var m = g.sides[s].maxLife - g.sides[s].life; return { score: m >= 5 ? 2 + m / 4 : 0 }; },
  bigheal: function (g, s) { var m = g.sides[s].maxLife - g.sides[s].life; return { score: m >= 12 ? 3 + m / 5 : 0 }; },
  study: function (g, s) { return { score: g.sides[s].hand.length <= 3 ? 3 : 1 }; },
  reinforce: function (g, s) { return { score: g.sides[s].hand.length <= 2 ? 3.5 : 0.5 }; },
  rewind: function (g, s) { return { score: g.sides[s].hand.length >= 2 ? 1.5 : 0 }; },
  barrier: function (g, s) {
    var threat = 0;
    champs(g, opp(s)).forEach(function (x) { threat += power(x.c); });
    var life = g.sides[s].life;
    return { score: (life <= 20 || threat >= life * 0.4) && threat > 0 ? 4 : 0 };
  },
  cry: function (g, s) {
    var n = champs(g, s).filter(function (x) { return !x.c.suspended && !x.c.sick; }).length;
    return { score: n >= 2 ? 1.5 * n : 0 };
  },
  recall: function (g, s) {
    var best = 0;
    g.sides[s].void.forEach(function (c) { var d = CARDS[c.id]; if (d.type === 'champion' && d.power > best) best = d.power; });
    return { score: best ? best * 0.7 : 0 };
  },
};

/* ---- scoring helpers for themed / boss spells ---- */
function missingLife(g, s) { return g.sides[s].maxLife - g.sides[s].life; }
function readyAttackers(g, s) { return champs(g, s).filter(function (x) { return !x.c.suspended && !x.c.sick; }); }
function threatOf(g, s) { var t = 0; champs(g, opp(s)).forEach(function (x) { t += power(x.c); }); return t; }

// "Deal n damage to the enemy commander": strong when it is lethal or the enemy is low.
function burnHint(n, bonus) {
  return function (g, s) {
    var foe = g.sides[opp(s)];
    if (foe.ward) return { score: 0 };
    if (foe.life <= n) return { score: 100 };
    return { score: 2.2 + n * 0.35 + (bonus || 0) + (foe.life <= n * 3 ? 1.5 : 0) };
  };
}
// "Heal X (and draw): worth it when hurt or low on cards"
function healDrawHint(amount, drawN) {
  return function (g, s) {
    var m = missingLife(g, s), hand = g.sides[s].hand.length, sc = 0;
    if (m >= Math.min(amount, 4)) sc += 1.5 + Math.min(m, amount) / 4;
    if (drawN && hand <= 3) sc += 1.5 * drawN;
    return { score: sc };
  };
}
// Commander immunity (optionally + a card): only when under real pressure
function wardHint(extra) {
  return function (g, s) {
    var threat = threatOf(g, s), life = g.sides[s].life;
    return { score: (life <= 20 || threat >= life * 0.4) && threat > 0 ? 4 + (extra || 0) : 0 };
  };
}
// "+N Power to my champions this turn" (filter: optional predicate on the champion)
function rallyHint(filter, per) {
  return function (g, s) {
    var n = readyAttackers(g, s).filter(function (x) { return !filter || filter(x.c); }).length;
    return { score: n >= 2 || (filter && n >= 1) ? per * n : 0 };
  };
}
// Suspend all enemy champions: opens the commander and lets my attackers kill them
function freezeHint(g, s) {
  var mine = readyAttackers(g, s), foes = champs(g, opp(s)).filter(function (x) { return !x.c.suspended; });
  if (!mine.length || !foes.length) return { score: 0 };
  return { score: 1.5 + 1.2 * mine.length + (foes.length >= 2 ? 1 : 0) };
}
function drawHint(n, bonus) {
  return function (g, s) { return { score: (g.sides[s].hand.length <= 4 ? 2.5 : 0.5) + (bonus || 0) }; };
}

AI.hint.pal_bless = healDrawHint(5, 1);
AI.hint.b2_bloom = healDrawHint(6, 1);
AI.hint.pal_ward = wardHint(1);
AI.hint.shi_vanish = wardHint(0);
AI.hint.pal_rally = function (g, s) { var r = rallyHint(null, 1.5)(g, s); return { score: r.score + (missingLife(g, s) >= 2 ? 0.5 : 0) }; };
AI.hint.shi_ambush = rallyHint(function (c) { return hasKw(c, 'evasive'); }, 2);
AI.hint.mag_arcane = burnHint(6);
AI.hint.shi_flurry = burnHint(7);
AI.hint.rations = healDrawHint(6, 1);
AI.hint.volley = burnHint(8);
AI.hint.b3_drain = function (g, s) { var r = burnHint(4, 0.5)(g, s); return r; };
AI.hint.mag_frost = freezeHint;
AI.hint.b2_entangle = freezeHint;
AI.hint.mag_insight = drawHint(2);
AI.hint.b4_hoard = drawHint(2);
AI.hint.mag_time = function (g, s) { return { score: g.sides[s].hand.length >= 2 ? 1.5 : 0 }; };
AI.hint.b3_raise = function (g, s) { var r = AI.hint.recall(g, s); return { score: r.score ? r.score + 0.5 : 0 }; };
AI.hint.pal_mending = healDrawHint(7, 0);
AI.hint.pal_sanctuary = function (g, s) { var r = wardHint(1)(g, s); return { score: r.score + (missingLife(g, s) >= 4 ? 1 : 0) }; };
AI.hint.pal_litany = healDrawHint(8, 2);
AI.hint.mag_spark = burnHint(4);
AI.hint.mag_channel = function (g, s) { return { score: g.sides[s].hand.length >= 2 ? 2 : 0.5 }; };
AI.hint.mag_storm = burnHint(9);
AI.hint.mag_nova = function (g, s) { var r = freezeHint(g, s); return { score: r.score + 1 }; };
AI.hint.mag_cataclysm = burnHint(16, 1);
AI.hint.shi_fan = burnHint(6);
AI.hint.shi_mist = function (g, s) { var r = wardHint(0)(g, s); var extra = rallyHint(function (c) { return hasKw(c, 'evasive'); }, 1.5)(g, s); return { score: r.score + extra.score }; };
AI.hint.shi_eclipse = burnHint(10);
AI.hint.pal_smitewave = burnHint(5, 0.4);
AI.hint.mag_still = function (g, s) { var r = freezeHint(g, s); return { score: r.score + 0.8 }; };
AI.hint.wound = function () { return { score: 0 }; };

function bestEnemyTarget(g, s, targets, maxPower) {
  var best = null;
  targets.forEach(function (t) {
    var c = g.sides[t.s].field[t.i], p = power(c);
    if (maxPower != null && p > maxPower) return;
    if (!best || p > best.p) best = { t: t, p: p };
  });
  return best;
}

AI.targeted = function (g, s, id, d, targets) {
  if (id === 'bolt' || id === 'smite') {
    var b = bestEnemyTarget(g, s, targets, null);
    return b ? { score: id === 'smite' ? (b.p >= 5 ? b.p : 0) : b.p + 1, target: b.t } : { score: 0 };
  }
  if (d.aiKind === 'removal') {
    // themed / boss removal spells: valid() already limits the targets, so just hit the strongest one
    var rb = bestEnemyTarget(g, s, targets, null);
    return rb && rb.p >= 2 ? { score: rb.p + 1, target: rb.t } : { score: 0 };
  }
  if (id === 'mag_lock' || id === 'shi_mark') {
    var mine2 = champs(g, s).filter(function (x) { return !x.c.suspended && !x.c.sick; });
    var bt2 = bestEnemyTarget(g, s, targets, null);
    if (!bt2) return { score: 0 };
    if (id === 'shi_mark' && g.sides[bt2.t.s].field[bt2.t.i].suspended) return { score: bt2.p + 3, target: bt2.t };
    if (!mine2.length && id === 'mag_lock') return { score: 1.2, target: bt2.t };
    return { score: 2 + bt2.p * 0.4, target: bt2.t };
  }
  if (id === 'shackle') {
    var mine = champs(g, s).filter(function (x) { return !x.c.suspended && !x.c.sick; });
    if (!mine.length) return { score: 0 };
    var strongest = Math.max.apply(null, mine.map(function (x) { return power(x.c); }));
    var cands = targets.filter(function (t) { return power(g.sides[t.s].field[t.i]) < strongest; });
    if (!cands.length) return { score: 0 };
    var bt = bestEnemyTarget(g, s, cands, null);
    return { score: 2 + bt.p * 0.5, target: bt.t };
  }
  if (d.type === 'equipment') {
    // put it on the strongest champion without too much gear
    var best = null;
    targets.forEach(function (t) {
      var c = g.sides[t.s].field[t.i], sc = power(c) + (c.suspended ? -2 : 0);
      if (!best || sc > best.sc) best = { sc: sc, t: t };
    });
    var val = (d.power || 0) * 1.2 + (d.keywords ? 1.5 : 0) + (d.onAttack || d.onHitCommander ? 1.5 : 0);
    return { score: val, target: best.t };
  }
  return { score: 0 };
};

AI.scorePlay = function (g, s, hi) {
  var me = g.sides[s], inst = me.hand[hi], d = cardView(inst.id, inst.up);
  if (!canPlay(g, s, hi).ok) return null;
  var targets = targetsFor(g, s, d);
  if (d.type === 'champion') {
    var sc = d.power + (d.onPlay || d.onAttack || d.onDestroy || d.onHitCommander ? 1.5 : 0)
           + (d.keywords && d.keywords.length ? 1.5 : 0);
    if (champs(g, s).length === 0) sc += 2;
    if (d.id === 'wyrmrider' || d.id === 'x_lich') {
      var w = weakestChamp(g, opp(s));
      if (!w) sc -= 2;
    }
    var target = null;
    if (me.field.indexOf(null) < 0) {
      if (!canReplace(g, s, hi)) return null;
      var best = null;
      me.field.forEach(function (c, i) {
        if (!c) return;
        var gain = d.power - power(c) - c.equips.length * 1.2 - ((c.sources || []).length * 0.8);
        if (!best || gain > best.gain) best = { gain: gain, i: i };
      });
      if (!best || best.gain < 1) return null;
      sc = best.gain + d.cost * 0.2;
      target = { s: s, i: best.i };
    }
    return { score: sc + d.cost * 0.3, target: target };
  }
  if (d.type === 'equipment') {
    var r = AI.targeted(g, s, d.id, d, targets);
    return r.score > 0 ? { score: r.score + d.cost * 0.3, target: r.target } : null;
  }
  // spell
  if (targets) {
    var r2 = AI.targeted(g, s, d.id, d, targets);
    return r2.score > 0 ? { score: r2.score + d.cost * 0.3, target: r2.target } : null;
  }
  var h = AI.hint[d.id];
  if (!h) return null;
  var r3 = h(g, s);
  return r3.score > 0 ? { score: r3.score + d.cost * 0.3, target: null } : null;
};

// Evolving a champion: {score, slot} or null. Costs evolveCost, so it is usually much cheaper than a normal play.
AI.scoreEvolve = function (g, s, hi) {
  if (g.over || g.turn !== s) return null;
  var instE = g.sides[s].hand[hi], d = cardView(instE.id, instE.up);
  var slots = evolveTargets(g, s, hi);
  if (!slots.length) return null;
  var best = null;
  slots.forEach(function (i) {
    var c = g.sides[s].field[i];
    var gain = d.power - def(c).power + c.equips.length * 0.5;
    var sc = gain * 1.3 + 3.5                                   // card draw + power upgrade
           + (d.onEvolve || d.onAttack || d.onDestroy || d.onHitCommander ? 1.5 : 0)
           + (d.keywords && d.keywords.length ? 0.5 : 0);
    if (!best || sc > best.score) best = { score: sc, slot: i };
  });
  return best;
};

// All plays the side could make right now: normal plays and evolutions.
AI.options = function (g, s) {
  var out = [];
  g.sides[s].hand.forEach(function (inst, hi) {
    var d = cardView(inst.id, inst.up);
    var r = AI.scorePlay(g, s, hi);
    if (r) out.push({ type: 'play', hi: hi, cost: d.cost, score: r.score, target: r.target });
    var e = AI.scoreEvolve(g, s, hi);
    if (e) out.push({ type: 'evolve', hi: hi, cost: d.evolveCost, score: e.score, slot: e.slot });
  });
  return out;
};

// Best attack for an active champion: {score, target}
AI.scoreAttack = function (g, s, ci) {
  var me = g.sides[s], foe = g.sides[opp(s)], c = me.field[ci];
  var pa = power(c), best = { score: -1, target: null };

  var enemyMax = 0;
  champs(g, opp(s)).forEach(function (x) { enemyMax = Math.max(enemyMax, power(x.c)); });
  var exposed = enemyMax >= pa;            // an enemy champion could kill me while I'm suspended
  var riskCost = exposed ? pa * 0.7 : 0;

  // kill a suspended enemy champion
  attackableChamps(g, opp(s)).forEach(function (idx) {
    var t = foe.field[idx], pt = power(t);
    if (pa > pt) {
      var sc = pt + 2 - riskCost * 0.5;
      if (sc > best.score) best = { score: sc, target: { kind: 'champion', idx: idx } };
    } else if (pa === pt && pt >= 4) {
      var sc2 = pt * 0.5 - 0.5;
      if (sc2 > best.score) best = { score: sc2, target: { kind: 'champion', idx: idx } };
    }
  });

  // hit the commander
  var blockers = blockCandidates(g, opp(s), c).filter(function (bi) { return power(foe.field[bi]) >= pa; });
  var warded = foe.ward;
  var dmg = warded ? 0 : pa;
  var lethal = !warded && dmg >= foe.life && blockers.length === 0;
  var value = dmg * me.aggr - (blockers.length ? pa * 0.9 : 0) - riskCost + (lethal ? 100 : 0);
  if (c.equips.length || def(c).onAttack) value += 1;
  if (value > best.score) best = { score: value, target: { kind: 'commander' } };
  return best;
};

function optionToAction(o) {
  return o.type === 'evolve' ? { type: 'evolve', hi: o.hi, slot: o.slot } : { type: 'play', hi: o.hi, target: o.target };
}

AI.next = function (g, s) {
  var me = g.sides[s];
  var mem = memOf(g, s);
  var opts = AI.options(g, s);

  // Lethal Imperial Decree comes before other plays.
  if (typeof canImperialDecree === 'function' && canImperialDecree(g, s) && g.sides[opp(s)].life <= 3) {
    return { type: 'decree' };
  }

  // 1. spend memory on plays/evolutions that fit
  var bestPlay = null;
  opts.forEach(function (o) {
    if (o.cost > mem) return;
    if (!bestPlay || o.score > bestPlay.score) bestPlay = o;
  });
  if (bestPlay && bestPlay.score > 1) return optionToAction(bestPlay);

  // 2. attacks
  var bestAtk = null;
  me.field.forEach(function (c, ci) {
    if (!canAttack(g, s, ci)) return;
    var a = AI.scoreAttack(g, s, ci);
    if (a.score > 1 && (!bestAtk || a.score > bestAtk.score)) bestAtk = { ci: ci, score: a.score, target: a.target };
  });
  if (bestAtk) return { type: 'attack', ci: bestAtk.ci, target: bestAtk.target };

  // Boss decree: spend leftover Echoes on direct damage before passing.
  if (typeof canImperialDecree === 'function' && canImperialDecree(g, s)) return { type: 'decree' };

  // 3. an overspend play ends the turn; prefer it when it hands the opponent less than a pass would
  var bestOver = null;
  opts.forEach(function (o) {
    var over = o.cost - mem;
    if (over <= 0 || over > RULES.PASS_MEM) return;
    var val = o.score + (RULES.PASS_MEM - over) * 0.8;
    if (o.score > 2 && (!bestOver || val > bestOver.val)) bestOver = { o: o, val: val };
  });
  if (bestOver) return optionToAction(bestOver.o);

  return { type: 'pass' };
};
AI.chooseBlock = function (g, defSide, attacker) {
  var me = g.sides[defSide];
  var cands = blockCandidates(g, defSide, attacker);
  if (!cands.length || me.ward) return null;
  var pa = power(attacker), life = me.life;
  var sorted = cands.slice().sort(function (a, b) { return power(me.field[a]) - power(me.field[b]); });
  if (pa >= life) return sorted[sorted.length - 1];               // must block
  var winners = sorted.filter(function (i) { return power(me.field[i]) > pa; });
  if (winners.length) return winners[0];                           // free kill
  var ties = sorted.filter(function (i) { return power(me.field[i]) === pa; });
  if (ties.length && pa >= 4) return ties[0];                      // trade
  if (pa >= life * 0.35) return sorted[0];                          // chump to protect life
  return null;
};

