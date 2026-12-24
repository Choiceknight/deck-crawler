'use strict';

/* =========================================================
   Engine: rules for one battle. No DOM in here, so it can be
   simulated in node (see sim.js).

   Side 0 = player, side 1 = enemy.
   g.memory is signed from the player's view:
     > 0  memory is on the player's side
     < 0  memory is on the enemy's side
   Spending memory moves the counter toward the opponent.
   If it crosses 0 the turn passes (the opponent starts with the overflow).
   ========================================================= */

var CARDS = {};
var uidSeq = 1;

var RULES = {
  SLOTS: 4,          // champion zones per side
  HAND_MAX: 10,
  MEM_MAX: 7,
  PASS_MEM: 3,       // memory the opponent gets when you pass
  START_MEM: 0,      // the battle opens with the memory gauge at 0
  START_HAND: 5,
  EQUIP_MAX: 2,      // equipment per champion
  TURN_LIMIT: 90,    // safety stop (used by sim)
};

function mkInst(id) { return { uid: uidSeq++, id: id }; }
function shuffleArr(a) {
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/* ---------- setup ---------- */
function newSide(i, cfg) {
  return {
    idx: i, name: cfg.name, icon: cfg.icon,
    life: cfg.life, maxLife: cfg.maxLife,
    ward: false,                       // immune to damage until start of own next turn
    deck: shuffleArr(cfg.deck.slice()),
    hand: [], void: [],
    field: [null, null, null, null],
    replaced: false,                   // one replace per turn
    aggr: cfg.aggr || 1,
  };
}

function newGame(playerCfg, enemyCfg) {
  var g = {
    sides: [newSide(0, playerCfg), newSide(1, enemyCfg)],
    memory: RULES.START_MEM, turn: 0, turnNo: 0,
    over: false, winner: null,
    log: [], events: [], firstTurn: true,
  };
  placeRookieInHand(g, 0);
  draw(g, 0, RULES.START_HAND - g.sides[0].hand.length);
  draw(g, 1, RULES.START_HAND);
  g.turnNo = 1;
  startTurn(g, 0);
  g.events = [];
  log(g, 'Both decks are shuffled. Battle begins! Memory starts at ' + RULES.START_MEM + '.');
  return g;
}

/* ---------- helpers ---------- */
function opp(s) { return 1 - s; }
function log(g, msg) { g.log.push(msg); if (g.log.length > 80) g.log.shift(); }
function ev(g, type, side, idx, amount, text) {
  g.events.push({ type: type, side: side, idx: idx, amount: amount, text: text });
}
function memOf(g, s) { return s === 0 ? g.memory : -g.memory; }
function setMemOf(g, s, v) {
  v = Math.max(-RULES.MEM_MAX, Math.min(RULES.MEM_MAX, v));
  g.memory = s === 0 ? v : -v;
}
function def(c) { return CARDS[c.card.id]; }

function power(c) {
  var p = def(c).power + c.buff;
  for (var i = 0; i < c.equips.length; i++) p += CARDS[c.equips[i].id].power || 0;
  return Math.max(0, p);
}
function hasKw(c, k) {
  if ((def(c).keywords || []).indexOf(k) >= 0) return true;
  for (var i = 0; i < c.equips.length; i++) {
    if ((CARDS[c.equips[i].id].keywords || []).indexOf(k) >= 0) return true;
  }
  return false;
}
function champs(g, s) {
  var out = [];
  g.sides[s].field.forEach(function (c, i) { if (c) out.push({ c: c, i: i, s: s }); });
  return out;
}
function weakestChamp(g, s) {
  var best = null;
  champs(g, s).forEach(function (x) { if (!best || power(x.c) < power(best.c)) best = x; });
  return best;
}
function fire(g, s, champ, hook, extra) {
  var list = [champ.card].concat(champ.equips);
  for (var i = 0; i < list.length; i++) {
    var d = CARDS[list[i].id];
    if (d[hook]) d[hook](g, s, Object.assign({ champ: champ }, extra || {}));
  }
}

/* ---------- effects (used by card definitions) ---------- */
// The chosen Rookie starts in hand. It is taken out of the shuffled deck before the rest of the opening hand is drawn.
function placeRookieInHand(g, s) {
  var me = g.sides[s];
  for (var i = 0; i < me.deck.length; i++) {
    var d = CARDS[me.deck[i].id];
    if (d && d.lineCard && d.stage === 'rookie') {
      me.hand.push(me.deck.splice(i, 1)[0]);
      return;
    }
  }
}

function draw(g, s, n) {
  var me = g.sides[s], drawn = 0;
  for (var k = 0; k < n; k++) {
    if (me.deck.length === 0) {
      if (me.void.length === 0) break;
      me.deck = shuffleArr(me.void); me.void = [];
      log(g, me.name + ' shuffles the Void back into the deck (' + me.deck.length + ' cards).');
      ev(g, 'shuffle', s, null, me.deck.length);
    }
    var c = me.deck.pop();
    if (me.hand.length >= RULES.HAND_MAX) {
      me.void.push(c);
      log(g, me.name + "'s hand is full: " + CARDS[c.id].name + ' goes to the Void.');
    } else { me.hand.push(c); drawn++; }
  }
  if (drawn) ev(g, 'draw', s, null, drawn);
  return drawn;
}

function heal(g, s, n) {
  var me = g.sides[s];
  var gain = Math.min(n, me.maxLife - me.life);
  me.life += gain;
  if (gain > 0) { ev(g, 'heal', s, null, gain); log(g, me.name + ' heals ' + gain + '.'); }
}

// Damage to a commander. Returns damage actually dealt.
function dealCommander(g, s, n) {
  var me = g.sides[s];
  if (n <= 0) return 0;
  if (me.ward) { ev(g, 'ward', s, null, 0); log(g, me.name + ' is immune to damage!'); return 0; }
  me.life = Math.max(0, me.life - n);
  ev(g, 'dmg', s, null, n);
  log(g, me.name + ' takes ' + n + ' damage (' + me.life + ' left).');
  checkWin(g);
  return n;
}

function setWard(g, s) {
  g.sides[s].ward = true;
  ev(g, 'wardup', s, null, 0);
  log(g, g.sides[s].name + ' cannot be damaged until their next turn.');
}

function gainMemory(g, s, n) {
  setMemOf(g, s, memOf(g, s) + n);
  ev(g, 'mem', s, null, n);
  log(g, g.sides[s].name + ' gains ' + n + ' memory.');
}

function destroyChamp(g, s, i) {
  var side = g.sides[s], c = side.field[i];
  if (!c) return;
  var d = def(c);
  var back = hasKw(c, 'return');
  log(g, d.name + ' is destroyed.');
  ev(g, 'destroy', s, i, 0);
  fire(g, s, c, 'onDestroy');
  side.field[i] = null;
  c.equips.forEach(function (e) { side.void.push(e); });
  (c.sources || []).forEach(function (e) { side.void.push(e); });   // evolution sources go too
  if (back && side.hand.length < RULES.HAND_MAX) { side.hand.push(c.card); log(g, d.name + ' returns to hand.'); }
  else side.void.push(c.card);
}

function suspendChamp(g, s, i) {
  var c = g.sides[s].field[i];
  if (c) { c.suspended = true; ev(g, 'suspend', s, i, 0); }
}

function recallBest(g, s) {
  var me = g.sides[s], best = -1, bp = -1;
  me.void.forEach(function (c, i) {
    var d = CARDS[c.id];
    if (d.type === 'champion' && d.power > bp) { bp = d.power; best = i; }
  });
  if (best < 0 || me.hand.length >= RULES.HAND_MAX) return;
  var card = me.void.splice(best, 1)[0];
  me.hand.push(card);
  log(g, me.name + ' recalls ' + CARDS[card.id].name + ' from the Void.');
}

function checkWin(g) {
  if (g.over) return;
  if (g.sides[0].life <= 0) { g.over = true; g.winner = 1; }
  else if (g.sides[1].life <= 0) { g.over = true; g.winner = 0; }
}

/* ---------- turn flow ---------- */
function startTurn(g, s) {
  var me = g.sides[s];
  me.ward = false;
  g.sides.forEach(function (sd) { sd.field.forEach(function (c) { if (c) c.buff = 0; }); });
  me.field.forEach(function (c) { if (c) { c.suspended = false; c.sick = false; } });
  me.replaced = false;
  if (!g.firstTurn) draw(g, s, 1);
  g.firstTurn = false;
  log(g, '--- ' + me.name + "'s turn (" + memOf(g, s) + ' memory) ---');
  me.field.forEach(function (c) { if (c) fire(g, s, c, 'onTurnStart'); });
}

/* ---------- evolving (Digimon-style) ----------
   A card with evolveFrom can be played ONTO a champion of that card on your field for evolveCost
   (usually cheaper than its normal cost). The old card stays underneath as an evolution source,
   the champion keeps its equipment, suspended/sick state and this turn's buffs, and you draw 1. */
function evolveTargets(g, s, hi) {
  var inst = g.sides[s].hand[hi];
  if (!inst) return [];
  var d = CARDS[inst.id], out = [];
  if (!d.evolveFrom) return out;
  g.sides[s].field.forEach(function (c, i) { if (c && c.card.id === d.evolveFrom) out.push(i); });
  return out;
}

function evolveCard(g, s, hi, slot) {
  if (g.over || g.turn !== s) return { ok: false, reason: 'Not your turn' };
  if (evolveTargets(g, s, hi).indexOf(slot) < 0) return { ok: false, reason: 'Invalid evolution target' };
  var me = g.sides[s], inst = me.hand[hi], d = CARDS[inst.id], champ = me.field[slot];
  var oldName = def(champ).name;
  me.hand.splice(hi, 1);
  spend(g, s, d.evolveCost);
  log(g, me.name + ' evolves ' + oldName + ' into ' + d.name + ' (cost ' + d.evolveCost + ').');
  champ.sources.push(champ.card);
  champ.card = inst;
  champ.uid = inst.uid;
  ev(g, 'evolve', s, slot, 0);
  draw(g, s, 1);
  fire(g, s, champ, 'onEvolve');
  checkWin(g);
  checkTurn(g);
  return { ok: true };
}

function switchTo(g, s) {
  g.turn = s; g.turnNo++;
  startTurn(g, s);
}

function checkTurn(g) {
  if (g.over) return;
  if (g.turnNo > RULES.TURN_LIMIT) { g.over = true; g.winner = null; return; }
  if (g.turn === 0 && g.memory < 0) switchTo(g, 1);
  else if (g.turn === 1 && g.memory > 0) switchTo(g, 0);
}

function pass(g, s) {
  if (g.over || g.turn !== s) return false;
  log(g, g.sides[s].name + ' passes. ' + g.sides[opp(s)].name + ' gets ' + RULES.PASS_MEM + ' memory.');
  g.memory = s === 0 ? -RULES.PASS_MEM : RULES.PASS_MEM;
  checkTurn(g);
  return true;
}

/* ---------- playing cards ---------- */
// Valid targets for a card that needs one, or null if it needs none.
function targetsFor(g, s, d) {
  if (!d.target) return null;
  var sides = d.target === 'ownChamp' ? [s] : d.target === 'enemyChamp' ? [opp(s)] : [s, opp(s)];
  var out = [];
  sides.forEach(function (ts) {
    g.sides[ts].field.forEach(function (c, i) {
      if (!c) return;
      if (d.type === 'equipment' && c.equips.length >= RULES.EQUIP_MAX) return;
      if (d.valid && !d.valid(g, s, c)) return;
      out.push({ s: ts, i: i });
    });
  });
  return out;
}

// A champion or ally may take an occupied zone once per turn. The old unit returns to hand.
function canReplace(g, s, hi) {
  if (g.over || g.turn !== s) return false;
  var me = g.sides[s];
  if (me.replaced) return false;
  var card = me.hand[hi];
  if (!card || CARDS[card.id].type !== 'champion') return false;
  return me.field.some(function (c) { return !!c; });
}

function bounceChamp(g, s, i) {
  var side = g.sides[s], c = side.field[i];
  if (!c) return;
  var d = def(c);
  side.field[i] = null;
  c.equips.forEach(function (e) { side.void.push(e); });
  (c.sources || []).forEach(function (e) { side.void.push(e); });
  if (side.hand.length < RULES.HAND_MAX) {
    side.hand.push(c.card);
    log(g, d.name + ' returns to hand.');
  } else {
    side.void.push(c.card);
    log(g, d.name + ' goes to the Void. The hand is full.');
  }
}

function canPlay(g, s, hi) {
  if (g.over || g.turn !== s) return { ok: false, reason: 'Not your turn' };
  var card = g.sides[s].hand[hi];
  if (!card) return { ok: false, reason: 'No such card' };
  var d = CARDS[card.id];
  if (d.type === 'champion' && g.sides[s].field.indexOf(null) < 0 && !canReplace(g, s, hi)) {
    return { ok: false, reason: g.sides[s].replaced ? 'You already replaced a champion or ally this turn' : 'No free champion or ally zone' };
  }
  var t = targetsFor(g, s, d);
  if (t && t.length === 0) return { ok: false, reason: 'No valid target' };
  return { ok: true };
}

function spend(g, s, cost) {
  setMemOf(g, s, memOf(g, s) - cost);
}

function playCard(g, s, hi, target) {
  var chk = canPlay(g, s, hi);
  if (!chk.ok) return chk;
  var me = g.sides[s], card = me.hand[hi], d = CARDS[card.id];
  var t = targetsFor(g, s, d);
  if (t) {
    var okT = target && t.some(function (x) { return x.s === target.s && x.i === target.i; });
    if (!okT) return { ok: false, reason: 'Invalid target' };
  }
  if (d.type === 'champion' && target) {
    if (target.s !== s || target.i < 0 || target.i >= me.field.length)
      return { ok: false, reason: 'That zone is not yours' };
    if (me.field[target.i] && !canReplace(g, s, hi))
      return { ok: false, reason: me.replaced ? 'You already replaced a champion or ally this turn' : 'That zone is not empty' };
  }
  me.hand.splice(hi, 1);
  spend(g, s, d.cost);
  log(g, me.name + ' plays ' + d.name + ' (cost ' + d.cost + ').');

  if (d.type === 'champion') {
    var slot = (target && target.s === s) ? target.i : me.field.indexOf(null);
    if (slot < 0) slot = me.field.findIndex(function (c) { return !!c; });
    if (me.field[slot]) {
      log(g, me.name + ' replaces ' + def(me.field[slot]).name + '.');
      bounceChamp(g, s, slot);
      me.replaced = true;
    }
    // sick = summoning sickness: cannot attack until the start of its owner's next turn
    var champ = { uid: card.uid, card: card, equips: [], sources: [], suspended: false, buff: 0, sick: true };
    me.field[slot] = champ;
    ev(g, 'summon', s, slot, 0);
    fire(g, s, champ, 'onPlay');
  } else if (d.type === 'equipment') {
    var host = g.sides[target.s].field[target.i];
    host.equips.push(card);
    ev(g, 'equip', target.s, target.i, 0);
    if (d.onEquip) d.onEquip(g, s, { champ: host });
  } else {
    var tc = target ? g.sides[target.s].field[target.i] : null;
    d.play(g, s, { target: target, champ: tc });
    me.void.push(card);
  }
  checkWin(g);
  checkTurn(g);
  return { ok: true };
}

/* ---------- combat ---------- */
// Champions on defending side that may block an attack on the commander.
function blockCandidates(g, defSide, attacker) {
  if (hasKw(attacker, 'evasive')) return [];
  var out = [];
  g.sides[defSide].field.forEach(function (c, i) {
    if (c && !c.suspended && hasKw(c, 'guard')) out.push(i);
  });
  return out;
}
// Enemy champions that can be attacked directly (must be suspended).
function attackableChamps(g, defSide) {
  var out = [];
  g.sides[defSide].field.forEach(function (c, i) { if (c && c.suspended) out.push(i); });
  return out;
}
function canAttack(g, s, ci) {
  var c = g.sides[s].field[ci];
  return !g.over && g.turn === s && !!c && !c.suspended && !c.sick;
}

function battle(g, aS, aI, dS, dI) {
  var a = g.sides[aS].field[aI], d = g.sides[dS].field[dI];
  var pa = power(a), pd = power(d);
  log(g, def(a).name + ' (' + pa + ') fights ' + def(d).name + ' (' + pd + ').');
  ev(g, 'clash', dS, dI, 0);
  if (pa > pd) destroyChamp(g, dS, dI);
  else if (pd > pa) destroyChamp(g, aS, aI);
  else { destroyChamp(g, aS, aI); destroyChamp(g, dS, dI); }
}

// target: {kind:'commander'} or {kind:'champion', idx}. blockIdx only for commander attacks.
function attack(g, s, ci, target, blockIdx) {
  if (!canAttack(g, s, ci)) return { ok: false, reason: 'Cannot attack' };
  var d = opp(s), a = g.sides[s].field[ci];
  if (target.kind === 'champion') {
    var tc = g.sides[d].field[target.idx];
    if (!tc || !tc.suspended) return { ok: false, reason: 'Target must be suspended' };
  }
  a.suspended = true;
  ev(g, 'suspend', s, ci, 0);
  log(g, def(a).name + ' attacks!');
  fire(g, s, a, 'onAttack', { target: target });
  if (g.over) return { ok: true };

  if (target.kind === 'champion') {
    battle(g, s, ci, d, target.idx);
  } else if (blockIdx != null && blockIdx >= 0) {
    var b = g.sides[d].field[blockIdx];
    if (b && !b.suspended && hasKw(b, 'guard') && !hasKw(a, 'evasive')) {
      b.suspended = true;
      ev(g, 'suspend', d, blockIdx, 0);
      log(g, def(b).name + ' blocks!');
      battle(g, s, ci, d, blockIdx);
    } else {
      commanderHit(g, s, ci);
    }
  } else {
    commanderHit(g, s, ci);
  }
  checkWin(g);
  return { ok: true };
}

function commanderHit(g, s, ci) {
  var a = g.sides[s].field[ci];
  if (!a) return;
  ev(g, 'clash', opp(s), null, 0);
  var dealt = dealCommander(g, opp(s), power(a));
  if (dealt > 0) fire(g, s, a, 'onHitCommander', { dmg: dealt });
}
