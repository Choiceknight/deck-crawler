'use strict';

/* =========================================================
   UI + run progression (map, rewards, campfires).
   Battle rules live in engine.js, AI in ai.js, data in cards.js.
   ========================================================= */

const $app = document.getElementById('app');
const $side = document.getElementById('side');
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
let SPEED = 1; // animation speed multiplier (set to ~0.05 to fast-forward in tests)
const sleep = ms => new Promise(r => setTimeout(r, ms * SPEED));

let G = null;     // run state
let fxQ = [];

/* ---------------- Run ---------------- */
let PICKING = false;   // true while choosing a starter champion line (no run exists yet)

function showPick() { G = null; PICKING = true; render(); }

function newRun(lineKey) {
  PICKING = false;
  G = {
    screen: 'map',
    line: lineKey,
    p: { life: RUN.START_LIFE, maxLife: RUN.START_LIFE },
    deck: startDeckFor(lineKey).map(mkInst),
    map: genMap(),
    floor: 0, last: null, path: [],
    g: null, ui: null, reward: null, draft: null, campDraft: null, modal: null, toast: null, pv: null, inspect: null,
  };
  render();
}

// The three cards of the chosen evolution line (Rookie, Elite, Hero) live in the deck from the start.
const isLineCard = inst => CARDS[inst.id].line === G.line;

/* ---------------- Map ---------------- */
// Map layout, structure and the 4 boss floors come from run.js
const NODE_ICON = { fight: '⚔️', elite: '👹', rest: '🔥', boss: '🐉' };
const NODE_NAME = { fight: 'Fight', elite: 'Elite fight', rest: 'Campfire' };
const ACT_NAMES = ['Act I · The Troll Mountains', 'Act II · The Whispering Wood', 'Act III · The Crypt of Kings', 'Act IV · The Dragon\'s Peak'];
function nodeIcon(n) { return n.type === 'boss' ? ENEMIES[n.boss].icon : NODE_ICON[n.type]; }
function nodeTitle(n) { return n.type === 'boss' ? 'BOSS: ' + ENEMIES[n.boss].name : NODE_NAME[n.type]; }
function reachable(f, i) {
  if (f !== G.floor) return false;
  return f === 0 || connected(G.map, f - 1, G.last, i);
}
function enterNode(f, i) {
  if (!reachable(f, i)) return;
  const type = G.map[f][i].type;
  G.path[f] = i; G.last = i; G.floor++;
  if (type === 'rest') { G.campDraft = null; G.screen = 'rest'; render(); return; }
  const enc = encounterFor(type, f);
  startBattle(enc.key, type, enc.scale, f);
}

/* ---------------- Battle flow ---------------- */
function startBattle(enemyKey, kind, scale, floor) {
  const e = ENEMIES[enemyKey];
  const pcfg = { name: 'You', icon: '🧙', life: G.p.life, maxLife: G.p.maxLife, deck: G.deck.slice() };
  const elife = Math.round(e.life * (scale || 1));
  const ecfg = { name: e.name, icon: e.icon, life: elife, maxLife: elife, aggr: e.aggr, deck: e.deck.map(mkInst) };
  G.g = newGame(pcfg, ecfg);
  G.ui = { kind, f: floor, sel: null, atk: null, busy: false, prompt: null, enemyKey, last: null };
  G.screen = 'combat';
  G.modal = null;
  fx('deck0', '🔀 Shuffled', 'buff'); fx('deck0', '', 'shufflefx');   // both decks are shuffled at the start of every battle
  fx('deck1', '🔀 Shuffled', 'buff'); fx('deck1', '', 'shufflefx');
  render();
}

const uiG = () => G.g;
const isMyTurn = () => G.g && !G.g.over && G.g.turn === 0 && !G.ui.busy;

function queueEvents() {
  G.g.events.forEach(e => {
    const key = e.type === 'shuffle' ? 'deck' + e.side : e.idx != null ? 's' + e.side + '-' + e.idx : 'c' + e.side;
    if (e.type === 'shuffle') { fx(key, '🔀 Shuffled', 'buff'); fx(key, '', 'shufflefx'); }
    else if (e.type === 'summon') fx(key, '', 'land');
    else if (e.type === 'equip') fx(key, '', 'equipfx');
    else if (e.type === 'dmg') fx(key, '-' + e.amount, 'dmg', true);
    else if (e.type === 'heal') fx(key, '+' + e.amount, 'heal');
    else if (e.type === 'ward') fx(key, '🛡️ Immune', 'blk');
    else if (e.type === 'wardup') fx(key, '✨ Ward', 'blk');
    else if (e.type === 'draw') fx(key, '🃏 +' + e.amount, 'buff');
    else if (e.type === 'mem') fx('gauge', '⏳ +' + e.amount, 'buff');
    else if (e.type === 'buff') fx(key, '+' + e.amount, 'buff');
    else if (e.type === 'destroy') fx(key, '💥', 'dmg');
    else if (e.type === 'clash') fx(key, '', 'shake');
    else if (e.type === 'evolve') { fx(key, '⬆ EVOLVE!', 'buff'); fx(key, '', 'flash'); }
  });
  G.g.events = [];
}
function fx(key, text, cls, shake) { fxQ.push({ key, text, cls }); if (shake) fxQ.push({ key, text: '', cls: 'shake' }); }

function showToast(msg) {
  G.toast = msg; render();
  setTimeout(() => { if (G && G.toast === msg) { G.toast = null; render(); } }, 1500);
}

async function afterPlayerAction() {
  queueEvents();
  render();
  await checkBattleEnd();
  if (G.screen !== 'combat' || G.g.over) return;
  if (G.g.turn === 1) await runEnemyTurn();
  else await beat(550);
}

// Short lock after player actions so results can be read before the next click.
async function beat(ms) {
  if (!G.ui) return;
  G.ui.busy = true; render();
  await sleep(ms);
  if (G.ui) { G.ui.busy = false; render(); }
}

async function checkBattleEnd() {
  const g = G.g;
  if (!g || !g.over || G.ui.ending) return;
  G.ui.ending = true;
  G.ui.busy = true;
  G.p.life = Math.max(0, g.sides[0].life);
  await sleep(1000);
  if (g.winner !== 0) { G.screen = 'dead'; render(); return; }
  const kind = G.ui.kind;
  if (kind === 'boss') {
    if (G.ui.f >= RUN.FLOORS - 1) { G.screen = 'victory'; render(); return; }   // the final boss
    const name = ENEMIES[G.ui.enemyKey].name;
    G.p.maxLife += RUN.BOSS_MAXLIFE;
    G.p.life = Math.min(G.p.maxLife, G.p.life + Math.round(G.p.maxLife * RUN.BOSS_HEAL_PCT));
    G.draft = { kind: 'boss', picked: [], cards: rollDraft(G.line, 'boss'),
      title: name + ' is defeated!', note: 'Boss spoils: +' + RUN.BOSS_MAXLIFE + ' max life and a heal. Choose up to ' + RUN.DRAFT_PICKS + ' cards to add to your deck.' };
    G.screen = 'draft';
    render();
    return;
  }
  const elite = kind === 'elite';
  if (elite) { G.p.maxLife += RUN.ELITE_MAXLIFE; G.p.life += RUN.ELITE_MAXLIFE; }
  else G.p.life = Math.min(G.p.maxLife, G.p.life + RUN.FIGHT_HEAL);
  G.reward = { cards: rollReward(G.line, elite), elite,
    note: elite ? 'Elite defeated! +' + RUN.ELITE_MAXLIFE + ' max life.' : 'Victory! Recovered ' + RUN.FIGHT_HEAL + ' life.' };
  G.screen = 'reward';
  render();
}

/* ---------------- Player actions ---------------- */
function clearSel() { G.ui.sel = null; G.ui.atk = null; }

function clickHand(i) {
  if (!isMyTurn()) return;
  const g = G.g, ui = G.ui, inst = g.sides[0].hand[i];
  const chk = canPlay(g, 0, i);
  const evo = evolveTargets(g, 0, i);
  if (!chk.ok && !evo.length) { showToast(chk.reason); return; }
  const d = CARDS[inst.id];
  ui.atk = null;
  if (ui.sel === i) {
    if (!d.target) {
      if (chk.ok) doPlay(i, null);     // confirm a normal play
      else showToast(chk.reason + ' (click a glowing champion to evolve instead)');
    } else { ui.sel = null; render(); } // cancel targeting
    return;
  }
  ui.sel = i;
  render();
}

// Evolve: play a card from hand onto one of your champions for its (cheaper) evolve cost.
async function doEvolve(hi, slot) {
  const g = G.g;
  const d = CARDS[g.sides[0].hand[hi].id];
  G.ui.last = { id: d.id, equips: [], who: 'You' };
  clearSel();
  await animatePlay(0, hi, null, slot);
  const r = evolveCard(g, 0, hi, slot);
  if (!r.ok) { showToast(r.reason); return; }
  await afterPlayerAction();
}

async function doPlay(i, target) {
  const g = G.g;
  const d = CARDS[g.sides[0].hand[i].id];
  G.ui.last = { id: d.id, equips: [], who: 'You' };
  clearSel();
  await animatePlay(0, i, target, null);
  const r = playCard(g, 0, i, target);
  if (!r.ok) { showToast(r.reason); return; }
  await afterPlayerAction();
}

// Clicking a zone: if a card/attack is waiting for a target this picks it,
// otherwise left-clicking a champion opens the inspect window.
function clickSlot(side, idx) {
  const g = G.g, ui = G.ui;
  const c = g.sides[side].field[idx];
  if (isMyTurn()) {
    if (ui.sel !== null) {
      const d = CARDS[g.sides[0].hand[ui.sel].id];
      if (side === 0 && evolveTargets(g, 0, ui.sel).includes(idx)) { doEvolve(ui.sel, idx); return; }
      if (d.type === 'champion' && side === 0 && !c) { doPlay(ui.sel, null); return; }
      const ts = targetsFor(g, 0, d);
      if (ts && ts.some(t => t.s === side && t.i === idx)) { doPlay(ui.sel, { s: side, i: idx }); return; }
    } else if (ui.atk !== null && side === 1 && c && c.suspended) {
      doAttack(ui.atk, { kind: 'champion', idx });
      return;
    }
  }
  if (c) { G.inspect = { side, idx }; render(); }
}

// Start an attack with one of your champions (from the inspect window).
function beginAttack(idx) {
  G.inspect = null;
  if (!isMyTurn()) { render(); return; }
  if (!canAttack(G.g, 0, idx)) { showToast('That champion cannot attack right now'); return; }
  G.ui.sel = null; G.ui.atk = idx;
  render();
}

function clickCommander(side) {
  if (!isMyTurn() || side !== 1 || G.ui.atk === null) return;
  doAttack(G.ui.atk, { kind: 'commander' });
}

/* ---------------- Attack arrow ---------------- */
const fieldEl = (side, idx) => $app.querySelector(`.cell[data-s="${side}"][data-i="${idx}"] .fc`);
const targetEl = (side, t) => t.kind === 'commander' ? $app.querySelector(`.cmdr[data-s="${side}"]`) : fieldEl(side, t.idx);

// An arrow leaves the attacking card, arcs over the board and lands on the target.
// kind: 'me' (gold) or 'foe' (red). Resolves when the arrow has landed and faded.
function flyArrow(fromEl, toEl, kind) {
  if (!fromEl || !toEl) return Promise.resolve();
  const layer = document.getElementById('fx-layer');
  const NS = 'http://www.w3.org/2000/svg';
  const mid = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const a = mid(fromEl), b = mid(toEl);
  const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - Math.min(150, dist * 0.32) };   // arc up and over the field
  const color = kind === 'foe' ? '#ff5a5f' : '#ffd166';

  const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.keys(attrs).forEach(k => e.setAttribute(k, attrs[k])); return e; };
  const g = mk('g', { style: `filter: drop-shadow(0 0 8px ${color})` });
  const d = `M${a.x},${a.y} Q${c.x},${c.y} ${b.x},${b.y}`;
  const guide = mk('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-dasharray': '4 8', opacity: 0.35 });
  const trail = mk('path', { d, fill: 'none', stroke: color, 'stroke-width': 9, 'stroke-linecap': 'round', opacity: 0.95 });
  const head = mk('polygon', { points: '0,0 -30,-17 -22,0 -30,17', fill: color, stroke: '#fff', 'stroke-width': 2, 'stroke-linejoin': 'round' });
  const ring = mk('circle', { cx: b.x, cy: b.y, r: 10, fill: 'none', stroke: color, 'stroke-width': 4, opacity: 0 });
  const origin = mk('circle', { cx: a.x, cy: a.y, r: 12, fill: color, opacity: 0.8 });
  [guide, trail, origin, head, ring].forEach(e => g.appendChild(e));
  layer.appendChild(g);

  const L = trail.getTotalLength();
  const TAIL = Math.min(L, 220);                               // visible length of the comet tail
  const flight = Math.max(1, 700 * SPEED), hold = Math.max(1, 450 * SPEED);
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  return new Promise(resolve => {
    const t0 = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - t0) / flight), len = L * ease(t);
      // Aim along the path using a point just behind and just ahead. Looking only ahead would give a
      // zero-length direction at the very end of the path and snap the head to 0 degrees (a "flip").
      const p = trail.getPointAtLength(len);
      const back = trail.getPointAtLength(Math.max(0, len - 3)), ahead = trail.getPointAtLength(Math.min(L, len + 3));
      const ang = Math.atan2(ahead.y - back.y, ahead.x - back.x) * 180 / Math.PI;
      const tail = Math.min(len, TAIL);
      trail.setAttribute('stroke-dasharray', `${tail} ${L * 2}`);
      trail.setAttribute('stroke-dashoffset', -(len - tail));
      head.setAttribute('transform', `translate(${p.x},${p.y}) rotate(${ang})`);
      if (t < 1) { requestAnimationFrame(frame); return; }
      // landed: impact ring, then fade out
      ring.setAttribute('opacity', 1);
      ring.animate([{ r: 10, opacity: 1 }, { r: 60, opacity: 0 }], { duration: Math.max(1, 450 * SPEED), fill: 'forwards' });
      setTimeout(() => {
        g.style.transition = `opacity ${Math.max(1, 250 * SPEED)}ms`;
        g.style.opacity = 0;
        setTimeout(() => { g.remove(); resolve(); }, Math.max(1, 260 * SPEED));
      }, hold);
    }
    requestAnimationFrame(frame);
  });
}

/* ---------------- Card play animation ---------------- */
const ANIM = 0.6;   // card-play animation time scale (lower = faster)
// A copy of the card flies from `fromEl` (hand card / enemy commander) to its destination.
//  champ  -> the empty zone it will occupy        equip  -> the champion it is attached to
//  evolve -> the champion it evolves onto         spell  -> centre of the board, held so it can be read, then dissolves
// Resolves when the card arrives, in the same task the caller applies the real game change and re-renders.
function flyCard(id, fromEl, toEl, mode, slow) {
  if (!fromEl || !toEl) return Promise.resolve();
  const el = document.createElement('div');
  el.className = 'flycard ' + mode;
  el.innerHTML = bigCardHTML(id, { size: 'md' });
  document.body.appendChild(el);
  const W = el.offsetWidth, H = el.offsetHeight;
  const ctr = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; };
  const a = ctr(fromEl), b = ctr(toEl);
  const sA = Math.max(0.3, Math.min(0.9, a.h / H));
  const sB = mode === 'spell' ? 1.05 : Math.max(0.3, Math.min(0.9, b.h / H));
  const T = (p, s, rot, dy) => `translate(${p.x - W / 2}px, ${p.y - H / 2 + (dy || 0)}px) scale(${s}) rotate(${rot || 0}deg)`;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const k = (slow ? 1.35 : 1) * SPEED * ANIM, dur = ms => Math.max(1, ms * k);
  const dir = b.x >= a.x ? 1 : -1;
  const fly = el.animate([
    { transform: T(a, sA, -6 * dir), opacity: 0.9 },
    { transform: T(mid, Math.max(sA, sB) * 1.2, 4 * dir, -70), opacity: 1, offset: 0.5 },
    { transform: T(b, sB, 0), opacity: 1 },
  ], { duration: dur(mode === 'spell' ? 650 : 750), easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards' });

  return fly.finished.catch(() => {}).then(() => {
    if (mode !== 'spell') { el.remove(); return; }
    // Spell: pause face-up in the middle of the board, then burst away while its effect resolves.
    return sleep(900 * (slow ? 1.35 : 1) * ANIM).then(() => {
      el.animate([{ transform: T(b, sB, 0), opacity: 1 }, { transform: T(b, sB * 1.35, 0), opacity: 0 }],
        { duration: dur(420), easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove());
    });
  });
}

// Animate playing hand card `hi` for side `s` (evoSlot = champion zone when evolving). Real state changes after.
async function animatePlay(s, hi, target, evoSlot) {
  const g = G.g, inst = g.sides[s].hand[hi], d = CARDS[inst.id];
  if (s === 0) { G.ui.busy = true; render(); }
  let from, to, mode;
  if (s === 0) { from = $app.querySelector(`[data-act="hand"][data-i="${hi}"]`); if (from) from.style.visibility = 'hidden'; }
  else from = $app.querySelector('.cmdr[data-s="1"]');
  if (evoSlot != null) { to = fieldEl(s, evoSlot); mode = 'evolve'; }
  else if (d.type === 'champion') { to = $app.querySelector(`.cell[data-s="${s}"][data-i="${g.sides[s].field.indexOf(null)}"]`); mode = 'champ'; }
  else if (d.type === 'equipment') { to = fieldEl(target.s, target.i); mode = 'equip'; }
  else { to = $app.querySelector('.gauge'); mode = 'spell'; }
  await flyCard(inst.id, from, to, mode, s === 1);
  if (s === 0) G.ui.busy = false;
}

async function doAttack(ci, target) {
  const g = G.g;
  const a = g.sides[0].field[ci];
  let blk = null;
  if (target.kind === 'commander') blk = AI.chooseBlock(g, 1, a);
  clearSel();
  G.ui.busy = true; render();                                    // lock input while the arrow flies
  await flyArrow(fieldEl(0, ci), targetEl(1, target), 'me');
  G.ui.busy = false;
  const r = attack(g, 0, ci, target, blk);
  if (!r.ok) { showToast(r.reason); return; }
  await afterPlayerAction();
}

async function passTurn() {
  if (!isMyTurn()) return;
  clearSel();
  pass(G.g, 0);
  await afterPlayerAction();
}

/* ---------------- Enemy turn ---------------- */
function askBlock(attacker, cands) {
  return new Promise(resolve => {
    G.ui.prompt = { attacker, cands, resolve };
    render();
  });
}

async function runEnemyTurn() {
  const g = G.g, ui = G.ui;
  ui.busy = true; clearSel();
  render();
  await sleep(2000);   // let the turn change sink in
  let guard = 0;
  while (!g.over && g.turn === 1 && guard++ < 60) {
    const a = AI.next(g, 1);
    await sleep(800);                              // the opponent "thinks" before every action
    if (a.type === 'pass') {
      showToast(g.sides[1].name + ' passes');
      await sleep(1200);
      pass(g, 1);
    } else if (a.type === 'play') {
      const inst = g.sides[1].hand[a.hi];
      ui.last = { id: inst.id, equips: [], who: g.sides[1].name };
      showPV(inst.id, []);
      await animatePlay(1, a.hi, a.target, null);  // card flies out of their hand onto the board
      const r = playCard(g, 1, a.hi, a.target);
      if (!r.ok) pass(g, 1);
    } else if (a.type === 'evolve') {
      const inst = g.sides[1].hand[a.hi];
      ui.last = { id: inst.id, equips: [], who: g.sides[1].name };
      showPV(inst.id, []);
      await animatePlay(1, a.hi, null, a.slot);
      const r = evolveCard(g, 1, a.hi, a.slot);
      if (!r.ok) pass(g, 1);
    } else if (a.type === 'attack') {
      const atk = g.sides[1].field[a.ci];
      ui.acting = { side: 1, idx: a.ci };        // highlight the attacker first
      showPV(atk.card.id, atk.equips.map(e => e.id), power(atk));
      render();
      await sleep(1200);
      await flyArrow(fieldEl(1, a.ci), targetEl(0, a.target), 'foe');
      let blk = null;
      if (a.target.kind === 'commander') {
        const cands = g.sides[0].ward ? [] : blockCandidates(g, 0, atk);
        if (cands.length) blk = await askBlock(atk, cands);
      }
      attack(g, 1, a.ci, a.target, blk);
      ui.acting = null;
    }
    queueEvents();
    render();
    await sleep(2100);                            // let the result be read
  }
  ui.acting = null;
  ui.busy = false;
  queueEvents();
  render();
  await checkBattleEnd();
}

/* ---------------- Rendering helpers ---------------- */
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function typeLabel(d) {
  if (d.type === 'champion') return 'Champion' + (d.stage ? ' · ' + cap(d.stage) : '');
  return d.type === 'spell' ? 'Spell' : 'Equipment';
}

function kwBadges(d, champ) {
  const kws = [];
  const all = (d.keywords || []).slice();
  if (champ) champ.equips.forEach(e => (CARDS[e.id].keywords || []).forEach(k => { if (!all.includes(k)) all.push(k); }));
  all.forEach(k => kws.push(({ guard: '🛡️', evasive: '👁️', return: '🔁' })[k] || ''));
  return kws.join('');
}

const RAR_GEM = { common: '◆', uncommon: '◆', rare: '◆', theme: '✦', boss: '☠' };
const RAR_NAME = { theme: 'Signature card of your line', boss: 'Boss card' };
// ONE card template for every card in the game (hand, field, zoomed views, rewards, deck lists, flying cards).
//   [cost]  Name            <- play cost is always top-left
//   [      art box       ]
//   TYPE LINE      keywords
//   [ effect / description ]
//                  [power]  <- power (or +N for equipment) is always bottom-right
// o.size: 'hand' | 'field' | 'md' | 'xl' | 'pv' (CSS sets the card width, everything inside scales with it)
// o.power: current power to show (defaults to base power); o.champ: field champion (adds equipment keywords)
function cardHTML(id, o) {
  o = o || {};
  const d = CARDS[id];
  let pow = '', powCls = '';
  if (d.type === 'champion') {
    const p = o.power != null ? Number(o.power) : d.power;
    pow = p; powCls = p > d.power ? 'up' : p < d.power ? 'down' : '';
  } else if (d.type === 'equipment' && d.power) { pow = '+' + d.power; powCls = 'eq'; }
  const rar = RAR_GEM[d.rarity] ? `<span class="c-rar ${d.rarity}" title="${RAR_NAME[d.rarity] || cap(d.rarity)}">${RAR_GEM[d.rarity]}</span>` : '';
  return `<div class="card ${d.type} ${d.rarity} sz-${o.size || 'pv'} ${o.cls || ''}" ${o.attrs || ''}>
    <div class="c-head"><div class="c-cost">${d.cost}</div><div class="c-name">${d.name}</div></div>
    <div class="c-art"><span>${d.icon}</span></div>
    <div class="c-type"><span class="c-tl">${typeLabel(d)}</span><span class="c-kw">${rar}${kwBadges(d, o.champ)}</span></div>
    ${evoTag(d)}
    <div class="c-text">${d.text || (d.keywords || []).map(k => KW_HELP[k]).join(' ')}</div>
    ${pow !== '' ? `<div class="c-pow ${powCls}">${pow}</div>` : ''}
    ${o.extra || ''}
  </div>`;
}

function handCardHTML(inst, i, cls) {
  return cardHTML(inst.id, { size: 'hand', cls: 'hc ' + (cls || ''), attrs: `data-act="hand" data-i="${i}" data-pv="${inst.id}"` });
}

function plainCardHTML(idOrInst, attrs) {
  const id = idOrInst.id || idOrInst;
  return cardHTML(id, { size: 'hand', cls: 'hc', attrs: `${attrs || ''} data-pv="${id}"` });
}

function champHTML(c, side, idx, extraCls) {
  const p = power(c);
  const acting = G.ui && G.ui.acting && G.ui.acting.side === side && G.ui.acting.idx === idx;
  // The cell is square so a suspended (fully rotated) card still fits inside its zone.
  // Equipment sits *under* the champion and sticks out of its right side so you can see it is stacked there.
  const eqs = c.equips.map((e, i) =>
    `<div class="eqcard" style="--n:${i + 1}" data-pv="${e.id}" title="${CARDS[e.id].name}"><span class="eqicon">${CARDS[e.id].icon}</span></div>`).join('');
  // Earlier stages of an evolved champion stay underneath too, sticking out of the LEFT side.
  const srcs = (c.sources || []).map((e, i) =>
    `<div class="srccard ${CARDS[e.id].stage || ''}" style="--n:${i + 1}" data-pv="${e.id}" title="${CARDS[e.id].name} (evolved from)"><span class="srcicon">${CARDS[e.id].icon}</span></div>`).join('');
  return `<div class="cell" data-act="slot" data-s="${side}" data-i="${idx}" data-fx="s${side}-${idx}"
      data-pv="${c.card.id}|${c.equips.map(e => e.id).join(',')}|${p}">
    <div class="stack ${c.suspended ? 'susp' : ''} ${c.sick ? 'sick' : ''} ${acting ? 'acting' : ''} ${extraCls || ''}">
      ${srcs}${eqs}
      ${cardHTML(c.card.id, { size: 'field', cls: 'fc', power: p, champ: c,
        extra: c.sick ? '<div class="sickbadge" title="Summoning sickness: cannot attack until your next turn">🌱</div>' : '' })}
    </div>
  </div>`;
}

function zoneHTML(label, count, extra, attrs, top) {
  return `<div class="cell" ${attrs || ''}><div class="zone ${extra || ''}">
    ${top || ''}<div class="zl">${label}</div><div class="zn">${count}</div></div></div>`;
}

function commanderHTML(s) {
  const g = G.g, sd = g.sides[s], ui = G.ui;
  const targetable = s === 1 && ui.atk !== null && isMyTurn();
  const pct = Math.max(0, sd.life / sd.maxLife * 100);
  return `<div class="cmdr ${s === 1 ? 'enemy' : 'me'} ${targetable ? 'targetable' : ''} ${g.turn === s && !g.over ? 'active' : ''}"
      data-act="cmdr" data-s="${s}" data-fx="c${s}">
    <div class="csprite">${sd.icon}</div>
    <div class="cn">${sd.name}</div>
    <div class="lifebar"><div class="fill" style="width:${pct}%"></div><div class="txt">❤️ ${sd.life} / ${sd.maxLife}</div></div>
    ${sd.ward ? '<div class="wardchip">✨ Immune</div>' : '<div class="wardchip none">&nbsp;</div>'}
    <div class="cinfo">🃏 ${sd.hand.length} in hand</div>
  </div>`;
}

function fieldHTML(s) {
  const g = G.g, sd = g.sides[s], ui = G.ui;
  const sel = ui.sel !== null ? CARDS[g.sides[0].hand[ui.sel].id] : null;
  const targets = sel && targetsFor(g, 0, sel);
  const evoSlots = ui.sel !== null ? evolveTargets(g, 0, ui.sel) : [];
  const cells = [];
  const slotCell = i => {
    const c = sd.field[i];
    let cls = '';
    if (isMyTurn()) {
      if (s === 0 && evoSlots.includes(i)) cls = 'target evo';
      else if (sel && targets && targets.some(t => t.s === s && t.i === i)) cls = 'target';
      else if (s === 0 && c && canAttack(g, 0, i) && ui.atk === i) cls = 'picked';
      else if (s === 0 && c && canAttack(g, 0, i) && !sel) cls = 'ready';
      else if (s === 1 && c && c.suspended && ui.atk !== null) cls = 'target atk';
    }
    if (!c) {
      const place = sel && sel.type === 'champion' && s === 0 && isMyTurn() && canPlay(g, 0, ui.sel).ok;
      return `<div class="cell" data-act="slot" data-s="${s}" data-i="${i}"><div class="slot ${place ? 'target' : ''}">${place ? 'Place' : ''}</div></div>`;
    }
    return champHTML(c, s, i, cls);
  };
  cells.push(slotCell(0), slotCell(1),
    zoneHTML('Deck', sd.deck.length, 'deck', `data-fx="deck${s}"`),
    slotCell(2), slotCell(3),
    zoneHTML('Void', sd.void.length, 'void', `data-act="void" data-s="${s}"`,
      sd.void.length ? `<div class="vtop">${CARDS[sd.void[sd.void.length - 1].id].icon}</div>` : ''));
  return `<div class="field">${cells.join('')}</div>`;
}

function gaugeHTML() {
  const g = G.g, ui = G.ui;
  let preview = null;
  if (ui.sel !== null && isMyTurn()) {
    const d = CARDS[g.sides[0].hand[ui.sel].id];
    const evoOnly = !canPlay(g, 0, ui.sel).ok && evolveTargets(g, 0, ui.sel).length > 0;
    preview = Math.max(-RULES.MEM_MAX, g.memory - (evoOnly ? d.evolveCost : d.cost));
  }
  // Left = your side (10 ... 1), centre = 0, right = the enemy's side (1 ... 10).
  // A ▼ above a cell points at the current memory; a hollow ▽ previews where a selected card would leave it.
  let cells = '';
  for (let v = RULES.MEM_MAX; v >= -RULES.MEM_MAX; v--) {
    const side = v > 0 ? 'me' : v < 0 ? 'foe' : 'zero';
    const here = v === g.memory;
    const ghost = preview !== null && v === preview && preview !== g.memory;
    cells += `<div class="gcw">
      <div class="ptr ${here ? 'here' : ghost ? 'ghost' : ''}">${here ? '▼' : ghost ? '▽' : ''}</div>
      <div class="gc ${side} ${here ? 'on' : ''}">${Math.abs(v)}</div>
    </div>`;
  }
  let note = '';
  if (preview !== null) {
    if (preview < 0) note = `<b>Ends your turn</b>: opponent starts with ${-preview} memory.`;
    else note = `After playing: <b>${preview}</b> memory left.`;
    if (ui.sel !== null && evolveTargets(g, 0, ui.sel).length) {
      const d = CARDS[g.sides[0].hand[ui.sel].id], left = g.memory - d.evolveCost;
      note += ` &nbsp;|&nbsp; Evolving instead costs <b>${d.evolveCost}</b>: ${left < 0 ? `<b>ends your turn</b> (opponent starts with ${-left})` : `<b>${left}</b> left`}.`;
    }
  } else if (g.over) note = '';
  else if (g.turn === 0) note = `Your turn: <b>${g.memory}</b> memory. Passing gives the opponent ${RULES.PASS_MEM}.`;
  else note = `${g.sides[1].name}'s turn: ${-g.memory} memory.`;
  return `<div class="gauge" data-fx="gauge">
    <div class="glabel me">◀ YOU</div>
    <div class="gcells">${cells}</div>
    <div class="glabel foe">ENEMY ▶</div>
    <button class="btn end passbtn" data-act="pass" ${isMyTurn() ? '' : 'disabled'}>Pass <small>(opp. gets ${RULES.PASS_MEM})</small></button>
    <div class="gnote">${note}</div>
  </div>`;
}

function topbar() {
  const fl = Math.min(G.screen === 'map' ? G.floor + 1 : G.floor, RUN.FLOORS);
  const where = `Act ${actOf(fl - 1) + 1} · Floor ${fl}`;
  return `<div class="topbar">
    <div class="stat">❤️ ${G.p.life}/${G.p.maxLife}</div>
    <div class="stat">📍 ${where} <span class="dimtxt">of ${RUN.FLOORS}</span></div>
    <div class="stat">🃏 ${G.deck.length} cards</div>
    <div class="stat" title="Your evolution line">${LINES[G.line].icon} ${LINES[G.line].name} line</div>
    <div class="sp"></div>
    <button class="link" data-act="viewdeck">View deck</button>
    <button class="link" data-act="restart">Restart</button>
  </div>`;
}

/* ---------------- Screens ---------------- */
function render() {
  if (!G) { $app.innerHTML = PICKING ? screenPick() : screenTitle(); $side.style.display = 'none'; return; }
  let html = '';
  switch (G.screen) {
    case 'map': html = topbar() + screenMap(); break;
    case 'combat': html = topbar() + screenCombat(); break;
    case 'reward': html = topbar() + screenReward(); break;
    case 'rest': html = topbar() + screenRest(); break;
    case 'draft': html = topbar() + screenDraft(); break;
    case 'purge': html = topbar() + screenPurge(); break;
    case 'dead': html = screenEnd(false); break;
    case 'victory': html = screenEnd(true); break;
  }
  if (G.modal) html += modalHTML();
  if (G.inspect) html += inspectHTML();
  if (G.ui && G.ui.prompt) html += promptHTML();
  if (G.toast) html += `<div class="toast">${G.toast}</div>`;
  $app.innerHTML = html;
  $side.style.display = G.screen === 'combat' ? 'flex' : 'none';
  if (G.screen === 'combat') renderSide();
  const mw = $app.querySelector('.mapwrap');
  if (mw) {   // keep the current floor in view
    const H = RUN.FLOORS * MAP_ROW_H + 20, y = H - 50 - Math.min(G.floor, RUN.FLOORS - 1) * MAP_ROW_H;
    mw.scrollTop = Math.max(0, y + 10 - mw.clientHeight / 2);
  }
  flushFx();
}

function renderSide() {
  const g = G.g;
  const lines = g.log.slice(-14).map(l => `<div class="${l.startsWith('---') ? 'turnline' : ''}">${l}</div>`).join('');
  const logEl = document.getElementById('log');
  logEl.innerHTML = lines;
  logEl.scrollTop = logEl.scrollHeight;
}

// FX that just toggle a CSS class on the target element for a while (ms)
const CLASS_FX = { shake: 400, flash: 780, land: 600, equipfx: 550, shufflefx: 660 };

function flushFx() {
  const q = fxQ; fxQ = [];
  q.forEach(f => {
    const el = $app.querySelector(`[data-fx="${f.key}"]`);
    if (!el) return;
    if (CLASS_FX[f.cls]) {
      el.classList.add(f.cls);
      setTimeout(() => el.classList.remove(f.cls), CLASS_FX[f.cls]);
    } else {
      const s = document.createElement('div');
      s.className = 'float ' + f.cls;
      s.textContent = f.text;
      s.style.marginLeft = rand(-16, 16) + 'px';
      el.appendChild(s);
      setTimeout(() => s.remove(), 1700);
    }
  });
}

function screenTitle() {
  return `<div class="screen">
    <div class="big-emoji">🃏</div>
    <h1>DECK CRAWLER</h1>
    <p>You are the commander. Build a deck of champions, spells and equipment, then command them through the spire.
    Every card costs <b>memory</b>. Overspend it and the turn is gone.</p>
    <button class="btn big" data-act="start">Begin Descent</button>
    <p style="font-size:.85rem">Click a card to select it, click again to play. Click an untapped champion, then a target to attack (new champions have summoning sickness 🌱 and can't attack until your next turn). Press <b>E</b> to pass.</p>
  </div>`;
}

function stageRowHTML(id) {
  const d = CARDS[id];
  const kws = (d.keywords || []).map(k => ({ guard: '🛡️ Guard', evasive: '👁️ Evasive', return: '🔁 Return' })[k]).join(' ');
  return `<div class="stagerow ${d.stage}">
    <div class="sthead"><span class="stagepill ${d.stage}">${cap(d.stage)}</span> <b>${d.icon} ${d.name}</b></div>
    <div class="stmeta">Cost ${d.cost} &middot; Power ${d.power}${kws ? ' &middot; ' + kws : ''}</div>
    ${d.evolveFrom ? `<div class="stevo">Evolve from ${CARDS[d.evolveFrom].name} for a cost of <b>${d.evolveCost}</b></div>` : ''}
    <div class="sttext">${d.text || '<i>No effect</i>'}</div>
  </div>`;
}

function sigChips(key) {
  const n = {};
  startDeckFor(key).forEach(id => { if (CARDS[id].theme) n[id] = (n[id] || 0) + 1; });
  return Object.keys(n).map(id => `<span class="chip ${CARDS[id].type}" data-pv="${id}">${CARDS[id].icon} ${CARDS[id].name}${n[id] > 1 ? ' ×' + n[id] : ''}</span>`).join('');
}

function screenPick() {
  const opts = Object.keys(LINES).map(key => {
    const L = LINES[key], rookie = CARDS[L.stages[0]];
    return `<div class="pickcol">
      <div class="pickhead"><span class="pickicon">${L.icon}</span> ${L.name}</div>
      <div class="pickblurb">${L.blurb}</div>
      <button class="pickcard" data-act="choose" data-line="${key}">${bigCardHTML(L.stages[0], { size: 'md' })}<span class="pickgo">Choose ${L.name}</span></button>
      <div class="ilabel" style="margin:8px 0 2px">Signature cards in your starting deck</div>
      <div class="chips">${sigChips(key)}</div>
      <div class="ilabel" style="margin:8px 0 2px">Adds these 3 cards to your deck</div>
      <div class="stages">${L.stages.map((id, i) => stageRowHTML(id) + (i < L.stages.length - 1 ? '<div class="starrow">▼ evolve</div>' : '')).join('')}</div>
    </div>`;
  }).join('');
  return `<div class="screen pick">
    <h2>Choose your champion</h2>
    <p>Your choice adds a <b>Rookie</b>, an <b>Elite</b> and a <b>Hero</b> to your deck. In battle, play the Elite from your hand
    <b>onto your Rookie</b> to evolve it for a memory discount (and draw a card), then the Hero onto the Elite.</p>
    <div class="pickrow">${opts}</div>
  </div>`;
}

const MAP_ROW_H = 96;
function screenMap() {
  const W = 480, rowH = MAP_ROW_H, H = RUN.FLOORS * rowH + 20, F = RUN.FLOORS;
  const xs = n => n === 1 ? [240] : [90, 240, 390];
  const pos = (f, i) => ({ x: xs(G.map[f].length)[i], y: H - 50 - f * rowH });
  let lines = '', nodes = '', labels = '';
  for (let f = 0; f < F; f++) {
    if (f % RUN.PER_ACT === 0) labels += `<div class="actlabel" style="top:${pos(f, 0).y + 38}px">${ACT_NAMES[actOf(f)]}</div>`;
    G.map[f].forEach((n, i) => {
      const a = pos(f, i);
      if (f < F - 1) {
        G.map[f + 1].forEach((_, j) => {
          if (connected(G.map, f, i, j)) {
            const b = pos(f + 1, j);
            const used = G.path[f] === i && G.path[f + 1] === j;
            const live = G.floor === f + 1 && G.path[f] === i && reachable(f + 1, j);
            lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${used ? '#4cc38a' : live ? '#f2c14e' : '#3a3156'}" stroke-width="${used || live ? 3 : 2}" stroke-dasharray="${used ? '' : '5 5'}"/>`;
          }
        });
      }
      const done = G.path[f] === i;
      const reach = reachable(f, i);
      nodes += `<button class="node ${n.type} ${done ? 'done' : ''} ${reach ? 'reach' : ''}" style="left:${a.x}px;top:${a.y}px" ${reach ? `data-act="node" data-f="${f}" data-i="${i}"` : 'disabled'} title="${nodeTitle(n)}">${nodeIcon(n)}</button>`;
      if (n.type === 'boss') nodes += `<div class="bosslabel ${done ? 'done' : ''}" style="left:${a.x}px;top:${a.y + 46}px">${ENEMIES[n.boss].name}</div>`;
    });
  }
  return `<div class="mapwrap"><div class="map" style="height:${H}px">${labels}<svg width="${W}" height="${H}">${lines}</svg>${nodes}</div></div>`;
}

function screenCombat() {
  const g = G.g, ui = G.ui, me = g.sides[0];
  const sel = ui.sel;
  const hand = me.hand.map((inst, i) => {
    const d = CARDS[inst.id];
    const cant = !canPlay(g, 0, i).ok;
    return handCardHTML(inst, i, `${sel === i ? 'selected' : ''} ${cant || !isMyTurn() ? 'dim' : ''}`);
  }).join('');
  let hint = '';
  if (isMyTurn()) {
    if (sel !== null) {
      const d = CARDS[me.hand[sel].id];
      const t = targetsFor(g, 0, d);
      const evo = evolveTargets(g, 0, sel);
      hint = t ? 'Choose a highlighted target (click the card again to cancel)'
               : evo.length ? `Click a glowing champion to EVOLVE it for a cost of ${d.evolveCost} (draws 1), or click the card again to play it for a cost of ${d.cost}`
               : d.type === 'champion' ? 'Click the card again (or an empty zone) to summon it' : 'Click the card again to play it';
    } else if (ui.atk !== null) hint = 'Choose a target: the enemy commander or a suspended enemy champion';
  } else if (g.turn === 1 && !g.over) hint = `${g.sides[1].name} is acting...`;
  const eHand = Array.from({ length: g.sides[1].hand.length }, () => '<div class="back"></div>').join('');
  return `<div class="board">
    <div class="row foe">
      <div class="handbacks">${eHand}</div>
      ${commanderHTML(1)}
      ${fieldHTML(1)}
    </div>
    ${gaugeHTML()}
    <div class="row mine">
      ${commanderHTML(0)}
      ${fieldHTML(0)}
    </div>
    <div class="handwrap">
      ${hint ? `<div class="hint">${hint}</div>` : ''}
      <div class="hand">${hand}</div>
    </div>
  </div>`;
}

function screenReward() {
  const r = G.reward;
  return `<div class="screen">
    <h2>${r.note}</h2>
    <p>Add a card to your deck, or skip to keep it lean.</p>
    <div class="row">${r.cards.map(id => plainCardHTML(id, `data-act="take" data-id="${id}"`)).join('')}</div>
    <button class="btn ghost" data-act="skip">Skip</button>
  </div>`;
}

function screenRest() {
  const amt = Math.floor(G.p.maxLife * RUN.REST_PCT);
  return `<div class="screen">
    <div class="big-emoji">🔥</div>
    <h2>Campfire</h2>
    <p>You find a quiet moment before the next fight. Choose how to spend it.</p>
    <div class="row">
      <button class="choice" data-act="rest"><div style="font-size:2.4rem">💤</div><b>Rest</b><span>Heal ${amt} life (${Math.round(RUN.REST_PCT * 100)}% of max).</span></button>
      <button class="choice" data-act="recruit"><div style="font-size:2.4rem">🎴</div><b>Recruit</b><span>See ${RUN.DRAFT_SIZE} champions, spells and equipment. Add up to ${RUN.DRAFT_PICKS} to your deck.</span></button>
      <button class="choice" data-act="purgeopen"><div style="font-size:2.4rem">🗑️</div><b>Purge</b><span>Permanently remove a card from your deck.</span></button>
    </div>
  </div>`;
}

function screenDraft() {
  const d = G.draft, n = d.picked.length;
  const cards = d.cards.map(id => cardHTML(id, { size: 'hand', cls: 'hc ' + (d.picked.includes(id) ? 'picked' : ''),
    attrs: `data-act="draftpick" data-id="${id}" data-pv="${id}"` })).join('');
  return `<div class="screen">
    <h2>${d.kind === 'camp' ? 'Recruit' : d.title}</h2>
    <p>${d.kind === 'camp' ? 'Choose up to ' + RUN.DRAFT_PICKS + ' of these cards to add to your deck. Right-click a card to inspect it.' : d.note}</p>
    <div class="row draftrow">${cards}</div>
    <div class="picknote">${n} / ${RUN.DRAFT_PICKS} selected</div>
    <div class="row">
      <button class="btn big" data-act="draftdone">${n ? 'Add ' + n + ' card' + (n > 1 ? 's' : '') + ' to deck' : 'Skip'}</button>
      ${d.kind === 'camp' ? '<button class="btn ghost" data-act="draftback">Back to campfire</button>' : ''}
    </div>
  </div>`;
}

function screenPurge() {
  return `<div class="screen">
    <h2>Choose a card to remove</h2>
    <div class="grid">${G.deck.map(c => plainCardHTML(c, `data-act="purge" data-uid="${c.uid}"`)).join('')}</div>
    <p>The cards of your evolution line (${LINES[G.line].name}) cannot be removed.</p>
    <button class="btn ghost" data-act="purgeback">Back</button>
  </div>`;
}

function screenEnd(win) {
  return `<div class="screen">
    <div class="big-emoji">${win ? '🏆' : '💀'}</div>
    <h1>${win ? 'VICTORY' : 'DEFEAT'}</h1>
    <p>${win ? `${ENEMIES[BOSS_ORDER[BOSS_ORDER.length - 1]].name} falls. You conquered the spire with a ${G.deck.length}-card deck.` : `Your commander fell on floor ${G.floor} (Act ${actOf(Math.max(0, G.floor - 1)) + 1}) with a ${G.deck.length}-card deck.`}</p>
    <button class="btn big" data-act="start">${win ? 'Play Again' : 'Try Again'}</button>
  </div>`;
}

function modalHTML() {
  const m = G.modal;
  let cards = [], title = '';
  if (m === 'deck') { cards = G.deck.slice(); title = 'Your Deck'; }
  else if (G.g && m.startsWith('void')) {
    const s = +m.slice(4);
    cards = G.g.sides[s].void.slice().reverse(); title = (s === 0 ? 'Your' : 'Enemy') + ' Void';
  }
  return `<div class="modal" data-act="closemodal">
    <h2>${title} (${cards.length})</h2>
    <div class="grid">${cards.map(c => plainCardHTML(c)).join('') || '<p>Empty.</p>'}</div>
    <button class="btn ghost">Close</button>
  </div>`;
}

function promptHTML() {
  const p = G.ui.prompt, g = G.g;
  const atk = p.attacker, pa = power(atk);
  const btns = p.cands.map(i => {
    const c = g.sides[0].field[i], pc = power(c);
    const result = pc > pa ? 'wins' : pc < pa ? 'loses' : 'trade';
    return `<button class="choice" data-act="block" data-i="${i}"><div style="font-size:2rem">${def(c).icon}</div><b>${def(c).name} (${pc})</b><span>${result} the fight</span></button>`;
  }).join('');
  return `<div class="modal prompt">
    <h2>${def(atk).icon} ${def(atk).name} (${pa}) attacks your commander!</h2>
    <p>Block with a Guard champion, or take ${pa} damage.</p>
    <div class="row">${btns}<button class="choice" data-act="block" data-i="-1"><div style="font-size:2rem">💔</div><b>Take the hit</b><span>-${pa} life</span></button></div>
  </div>`;
}

/* ---------------- Card preview (hover) and inspect window (click) ---------------- */
const KW_HELP = {
  guard: '<b>Guard</b>: while untapped, may block attacks on its commander.',
  evasive: '<b>Evasive</b>: cannot be blocked.',
  return: '<b>Return</b>: goes back to your hand when destroyed.',
};

// A large card face. Used by both the hover preview and the inspect window.
function bigCardHTML(id, opts) {
  opts = opts || {};
  return cardHTML(id, { size: opts.size || 'pv', power: opts.power });
}

// "Evolve 2 from Recruit" line shown on evolution cards
function evoTag(d) {
  return d.evolveFrom ? `<div class="c-evo">Evolve from ${CARDS[d.evolveFrom].name} for a cost of ${d.evolveCost}</div>` : '';
}

function showPV(id, equips, pw) {
  const d = CARDS[id];
  const eq = (equips || []).filter(Boolean).map(e => CARDS[e]);
  const kwText = (d.keywords || []).concat(...eq.map(e => e.keywords || []));
  document.getElementById('preview').innerHTML = `
    ${bigCardHTML(id, { power: pw || d.power })}
    ${eq.length ? `<div class="pveq">Attached: ${eq.map(e => e.icon + ' ' + e.name + (e.text ? ' (' + e.text + ')' : '')).join('<br>')}</div>` : ''}
    <div class="pvkw">${[...new Set(kwText)].map(k => `<div>${KW_HELP[k]}</div>`).join('')}</div>
    <div class="pvhint">${d.type === 'champion' ? 'Click it on the field to inspect the full stack.' : 'Right-click any card to inspect it.'}</div>`;
}

function inspectHTML() {
  const ins = G.inspect, g = G.g;
  let champ = null, id = ins.id;
  if (ins.side != null) {
    champ = g && g.sides[ins.side].field[ins.idx];
    if (!champ) { G.inspect = null; return ''; }
    id = champ.card.id;
  }
  const d = CARDS[id];
  let body = '';
  if (champ) {
    const eq = champ.equips.map(e => CARDS[e.id]);
    const eqPow = eq.reduce((n, e) => n + (e.power || 0), 0);
    const kws = [];
    [d].concat(eq).forEach(c => (c.keywords || []).forEach(k => { if (!kws.includes(k)) kws.push(k); }));
    const owner = ins.side === 0 ? 'Your champion' : 'Enemy champion';
    const state = [champ.suspended ? '💤 Suspended' : '✅ Active', champ.sick ? '🌱 Summoning sick' : ''].filter(Boolean).join(' &nbsp;·&nbsp; ');
    const canAtk = ins.side === 0 && isMyTurn() && canAttack(g, 0, ins.idx);
    body = `
      <div class="istate">${owner} &nbsp;·&nbsp; ${state}</div>
      <div class="ibig">${bigCardHTML(id, { power: power(champ), size: 'xl' })}</div>
      <div class="ipower">Power: <b>${d.power}</b> base${eqPow ? ` + <b>${eqPow}</b> equipment` : ''}${champ.buff ? ` + <b>${champ.buff}</b> this turn` : ''} = <b class="tot">${power(champ)}</b></div>
      ${kws.length ? `<div class="ikw">${kws.map(k => `<div>${KW_HELP[k]}</div>`).join('')}</div>` : ''}
      ${(champ.sources || []).length ? `<div class="istack">
        <div class="ilabel">Evolved from (stacked underneath)</div>
        <div class="irow">${champ.sources.map(s => `
          <div class="iattach src">
            <div class="ilink">▲ under ${d.name}</div>
            ${bigCardHTML(s.id, { size: 'md' })}
            <div class="ieffects"><div>Stage ${cap(CARDS[s.id].stage || 'card')}. Goes to the Void if this champion is destroyed.</div></div>
          </div>`).join('')}</div>
      </div>` : ''}
      <div class="istack">
        <div class="ilabel">Attached cards (${eq.length}/${RULES.EQUIP_MAX})</div>
        ${eq.length ? `<div class="irow">${champ.equips.map((e, i) => `
          <div class="iattach">
            <div class="ilink">▲ under ${d.name}</div>
            ${bigCardHTML(e.id, { size: 'md' })}
            <div class="ieffects">${effectLines(CARDS[e.id]).map(l => `<div>${l}</div>`).join('')}</div>
          </div>`).join('')}</div>`
          : '<div class="inone">Nothing is attached to this champion.</div>'}
      </div>
      ${canAtk ? `<button class="btn big" data-act="beginattack" data-i="${ins.idx}">⚔️ Attack with this champion</button>` : ''}`;
  } else {
    body = `<div class="ibig">${bigCardHTML(id, { size: 'xl' })}</div>
      ${(d.keywords || []).length ? `<div class="ikw">${d.keywords.map(k => `<div>${KW_HELP[k]}</div>`).join('')}</div>` : ''}`;
  }
  return `<div class="modal inspect" data-act="closeinspect">
    <div class="ibody" data-act="noop">${body}<button class="btn ghost" data-act="closeinspect">Close (Esc)</button></div>
  </div>`;
}

// Plain-language list of what an attached card does for its champion.
function effectLines(d) {
  const out = [];
  if (d.power) out.push(`<b>+${d.power} Power</b> to the champion`);
  (d.keywords || []).forEach(k => out.push('Grants ' + KW_HELP[k]));
  // triggered effects: spell out when they fire
  const text = (d.text || '').replace(/^\+\d+ Power\.\s*/, '').replace(/^Guard\.\s*/, '').replace(/^Evasive\.\s*/, '');
  if (d.onAttack) out.push('<i>When the champion attacks:</i> ' + text.replace(/^On attack:\s*/i, ''));
  else if (d.onHitCommander) out.push('<i>When the champion damages a commander:</i> ' + text.replace(/^.*?commander:\s*/i, ''));
  else if (d.onDestroy) out.push('<i>When the champion is destroyed:</i> ' + text.replace(/^When destroyed:\s*/i, ''));
  return out;
}

document.addEventListener('mouseover', ev => {
  const el = ev.target.closest('[data-pv]');
  if (!el) return;
  const parts = el.dataset.pv.split('|');
  showPV(parts[0], parts[1] ? parts[1].split(',') : [], parts[2]);
});

/* ---------------- Input ---------------- */
$app.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  switch (act) {
    case 'start': showPick(); break;
    case 'choose': newRun(el.dataset.line); break;
    case 'restart': if (confirm('Abandon this run?')) showPick(); break;
    case 'node': enterNode(+el.dataset.f, +el.dataset.i); break;
    case 'hand': clickHand(+el.dataset.i); break;
    case 'slot': clickSlot(+el.dataset.s, +el.dataset.i); break;
    case 'cmdr': clickCommander(+el.dataset.s); break;
    case 'pass': passTurn(); break;
    case 'void': G.modal = 'void' + el.dataset.s; render(); break;
    case 'viewdeck': G.modal = 'deck'; render(); break;
    case 'closemodal': G.modal = null; render(); break;
    case 'noop': break;
    case 'closeinspect': G.inspect = null; render(); break;
    case 'beginattack': beginAttack(+el.dataset.i); break;
    case 'block': {
      const p = G.ui.prompt; G.ui.prompt = null; render(); p.resolve(+el.dataset.i < 0 ? null : +el.dataset.i); break;
    }
    case 'take': G.deck.push(mkInst(el.dataset.id)); G.reward = null; G.screen = 'map'; render(); break;
    case 'skip': G.reward = null; G.screen = 'map'; render(); break;
    case 'rest': G.p.life = Math.min(G.p.maxLife, G.p.life + Math.floor(G.p.maxLife * RUN.REST_PCT)); G.screen = 'map'; render(); break;
    case 'recruit':
      if (!G.campDraft) G.campDraft = { kind: 'camp', picked: [], cards: rollDraft(G.line, 'camp') };   // kept so leaving and coming back can't reroll it
      G.draft = G.campDraft; G.screen = 'draft'; render(); break;
    case 'draftback': G.screen = 'rest'; render(); break;
    case 'draftpick': {
      const id = el.dataset.id, p = G.draft.picked, at = p.indexOf(id);
      if (at >= 0) p.splice(at, 1);
      else if (p.length >= RUN.DRAFT_PICKS) showToast('You can only take ' + RUN.DRAFT_PICKS + ' cards');
      else p.push(id);
      render(); break;
    }
    case 'draftdone':
      G.draft.picked.forEach(id => G.deck.push(mkInst(id)));
      G.draft = null; G.campDraft = null; G.screen = 'map'; render(); break;
    case 'purgeopen': G.screen = 'purge'; render(); break;
    case 'purgeback': G.screen = 'rest'; render(); break;
    case 'purge':
      if (G.deck.some(c => c.uid === +el.dataset.uid && isLineCard(c))) { showToast('Your evolution line cannot be removed'); break; }
      if (G.deck.length <= 12) { showToast('Keep at least 12 cards'); break; }
      G.deck = G.deck.filter(c => c.uid !== +el.dataset.uid);
      G.screen = 'map'; render(); break;
  }
});

// Right-click any card to inspect it (works for hand cards too, where left-click selects/plays).
$app.addEventListener('contextmenu', ev => {
  const el = ev.target.closest('[data-pv]');
  if (!el || !G) return;
  ev.preventDefault();
  const cell = el.closest('.cell[data-s]');
  if (cell && el === cell) G.inspect = { side: +cell.dataset.s, idx: +cell.dataset.i };
  else G.inspect = { id: el.dataset.pv.split('|')[0] };
  render();
});

document.addEventListener('keydown', ev => {
  if (!G) return;
  if (ev.key === 'Escape' && G.inspect) { G.inspect = null; render(); return; }
  if (G.screen !== 'combat') return;
  if (G.inspect) return;
  if (ev.key === 'e' || ev.key === 'E') passTurn();
  if (ev.key === 'Escape') { if (G.modal) G.modal = null; else clearSel(); render(); }
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= 9 && G.g.sides[0].hand[n - 1] && !G.modal) clickHand(n - 1);
});

render();
