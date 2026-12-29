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
const PACE = 0.9; // all timed animations and waits run 10% faster than the previous build
let FOE_FAST = false; // opponent turn plays at double speed when the 2x toggle is on
function foePace() { return FOE_FAST && G && G.g && G.g.turn === 1 ? 0.5 : 1; }
function playPace() { return SPEED * PACE * foePace(); }
const sleep = ms => new Promise(r => setTimeout(r, ms * playPace()));

let G = null;     // run state
let fxQ = [];
const META_KEY = 'qfg-meta-v1';
const UNLOCK_CARD = { paladin: 'pal_zealot', mage: 'mag_lock', shinobi: 'shi_execute' };
const CHALLENGE_LIFE = 52;
function loadMeta() {
  try { return Object.assign({ clears: {}, challenge: false }, JSON.parse(localStorage.getItem(META_KEY) || '{}')); }
  catch (e) { return { clears: {}, challenge: false }; }
}
function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(META)); } catch (e) {} }
let META = loadMeta();
const RUN_KEY = 'qfg-run-v1';
function canSaveRun() {
  return !!(G && !G.tutorial && G.screen !== 'dead' && G.screen !== 'victory');
}
function maxUid(value, max) {
  if (!value || typeof value !== 'object') return max;
  if (typeof value.uid === 'number' && value.uid > max) max = value.uid;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) max = maxUid(value[i], max);
  } else {
    for (const key in value) max = maxUid(value[key], max);
  }
  return max;
}
function snapshotRun() {
  const copy = JSON.parse(JSON.stringify(G));
  copy.toast = null;
  copy.inspect = null;
  copy.pv = null;
  copy.modal = null;
  if (copy.ui) {
    copy.ui.busy = false;
    copy.ui.ending = false;
    copy.ui.sel = null;
    copy.ui.atk = null;
    copy.ui.prompt = null;
    copy.ui.react = null;
    copy.ui.voidPick = null;
    copy.ui.holdUids = null;
    copy.ui.acting = null;
    copy.ui.last = null;
  }
  return { v: 1, uidSeq: uidSeq, run: copy };
}
function saveRun() {
  if (!canSaveRun()) return;
  try { localStorage.setItem(RUN_KEY, JSON.stringify(snapshotRun())); } catch (e) {}
}
function clearRunSave() {
  try { localStorage.removeItem(RUN_KEY); } catch (e) {}
}
function loadRunSave() {
  try {
    const data = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
    const run = data && data.run;
    if (!data || data.v !== 1 || !run || run.tutorial) return null;
    if (!run.line || !LINES[run.line] || !Array.isArray(run.map) || !Array.isArray(run.deck) || !run.p) return null;
    if (run.screen === 'dead' || run.screen === 'victory') return null;
    return data;
  } catch (e) { return null; }
}
function hasRunSave() { return !!loadRunSave(); }
function savedRunSummary() {
  const data = loadRunSave();
  if (!data) return '';
  const run = data.run;
  const line = LINES[run.line].name;
  const cmdr = COMMANDERS[run.commander] ? COMMANDERS[run.commander].name : 'Commander';
  const fl = Math.min(run.screen === 'map' ? (run.floor || 0) + 1 : (run.floor || 1), RUN.FLOORS);
  return `${line} · ${cmdr} · Floor ${fl}`;
}
function syncRunSave() {
  if (!G || G.tutorial) return;
  if (G.screen === 'dead' || G.screen === 'victory') clearRunSave();
  else saveRun();
}
async function continueRun() {
  const data = loadRunSave();
  if (!data) { clearRunSave(); render(); return; }
  G = data.run;
  uidSeq = Math.max(data.uidSeq || 1, maxUid(G, 0) + 1);
  PICKING = false;
  PICKING_CMDR = false;
  PENDING_LINE = null;
  TUTORIAL = false;
  GLOSSARY = null;
  MENU_INSPECT = null;
  SOUND_OPEN = false;
  if (!G.trinkets) G.trinkets = [];
  if (!G.potions) G.potions = [];
  G.toast = null;
  G.inspect = null;
  G.pv = null;
  G.modal = null;
  if (G.ui) {
    G.ui.busy = false;
    G.ui.ending = false;
    G.ui.sel = null;
    G.ui.atk = null;
    G.ui.prompt = null;
    G.ui.react = null;
    G.ui.voidPick = null;
    G.ui.holdUids = null;
    G.ui.acting = null;
  }
  if (G.map) ensureMapEncounters(G.map);
  render();
  if (G && G.screen === 'combat' && G.g) {
    if (G.g.over) await checkBattleEnd();
    else if (G.g.turn === 1) await runEnemyTurn();
  }
}
function sfx(name) { if (typeof SFX !== 'undefined') SFX.play(name); }
let SOUND_OPEN = false;
function soundIsOn() {
  return typeof SFX !== 'undefined' && !SFX.muted() && (SFX.sfxVolume() > 0 || SFX.musicVolume() > 0);
}
function muteLabel() { return soundIsOn() ? 'Sound: On' : 'Sound: Off'; }
function soundButtonHTML(kind) {
  const on = soundIsOn();
  return `<button class="${kind} soundbtn ${on ? 'on' : 'off'}" data-act="mute" aria-pressed="${on ? 'true' : 'false'}" title="${on ? 'Sound is on' : 'Sound is off'}">${muteLabel()}</button>`;
}
function soundPopupHTML() {
  if (!SOUND_OPEN || typeof SFX === 'undefined') return '';
  const sfxVol = Math.round(SFX.sfxVolume() * 100);
  const musicVol = Math.round(SFX.musicVolume() * 100);
  const on = soundIsOn();
  return `<div class="modal soundpop" data-act="closesound">
    <div class="soundbox">
      <h2>Sound</h2>
      <p class="soundstate" id="soundstate">${on ? 'Sound is on' : 'Sound is off'}</p>
      <label class="soundslider">Sound effects <b id="sfxvolabel">${sfxVol}%</b>
        <input id="sfxvol" type="range" min="0" max="100" step="1" value="${sfxVol}">
      </label>
      <label class="soundslider">Music <b id="musicvolabel">${musicVol}%</b>
        <input id="musicvol" type="range" min="0" max="100" step="1" value="${musicVol}">
      </label>
      <button class="btn" data-act="togglemute">${on ? 'Turn sound off' : 'Turn sound on'}</button>
      <button class="btn ghost" data-act="closesound">Close</button>
    </div>
  </div>`;
}
function syncSoundUI() {
  const on = soundIsOn();
  document.querySelectorAll('.soundbtn').forEach(btn => {
    btn.textContent = muteLabel();
    btn.classList.toggle('on', on);
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = on ? 'Sound is on' : 'Sound is off';
  });
  const state = document.getElementById('soundstate');
  if (state) state.textContent = on ? 'Sound is on' : 'Sound is off';
  const toggle = document.querySelector('.soundbox [data-act="togglemute"]');
  if (toggle) toggle.textContent = on ? 'Turn sound off' : 'Turn sound on';
  if (typeof SFX === 'undefined') return;
  const sfxLabel = document.getElementById('sfxvolabel');
  if (sfxLabel) sfxLabel.textContent = Math.round(SFX.sfxVolume() * 100) + '%';
  const musicLabel = document.getElementById('musicvolabel');
  if (musicLabel) musicLabel.textContent = Math.round(SFX.musicVolume() * 100) + '%';
}

/* ---------------- Run ---------------- */
let PICKING = false;      // true while choosing a starter champion line (no run exists yet)
let PICKING_CMDR = false; // true while choosing a commander after the champion line
let PENDING_LINE = null;  // champion line chosen before the commander pick
let TUTORIAL = false;     // the pick leads to a single practice battle instead of a run
let GLOSSARY = null;      // { tab, q } while the card glossary is open
let MENU_INSPECT = null;  // right-click inspect outside a run (glossary)

function stillInBattle(g) { return !!(G && G.g === g && G.ui); }
function leaveToMenu() {
  if (G && G.ui) {
    if (G.ui.react) { const react = G.ui.react; G.ui.react = null; react.resolve(null); }
    if (G.ui.prompt && G.ui.prompt.resolve) { const prompt = G.ui.prompt; G.ui.prompt = null; prompt.resolve(null); }
  }
  if (G && !G.tutorial) saveRun();
  showTitle();
}
function showTitle() { G = null; PICKING = false; PICKING_CMDR = false; PENDING_LINE = null; TUTORIAL = false; GLOSSARY = null; MENU_INSPECT = null; SOUND_OPEN = false; render(); }
function showPick(tutorial) { G = null; PICKING = true; PICKING_CMDR = false; PENDING_LINE = null; TUTORIAL = !!tutorial; GLOSSARY = null; MENU_INSPECT = null; render(); }
function showCommanderPick(lineKey) { G = null; PICKING = false; PICKING_CMDR = true; PENDING_LINE = lineKey; GLOSSARY = null; MENU_INSPECT = null; render(); }
function showGlossary() { G = null; PICKING = false; PICKING_CMDR = false; PENDING_LINE = null; GLOSSARY = { tab: 'all', q: '' }; MENU_INSPECT = null; render(); }

// Guided lesson: a fixed opening hand against the Goblin Warband, with a coach that explains each mechanic.
const TUTO_HAND = {
  paladin: ['pal1', 'pal_squire', 'pal_blade', 'heal', 'pal2'],
  mage: ['mag1', 'mag_imp', 'mag_staff', 'mag_arcane', 'mag2'],
  shinobi: ['shi1', 'shi_scout', 'shi_katana', 'shi_flurry', 'shi2'],
};
function startTutorial(lineKey, cmdrKey) {
  PICKING = false;
  PICKING_CMDR = false;
  G = {
    screen: 'combat', tutorial: true, line: lineKey, commander: cmdrKey || 'heroics', coach: { step: 0 },
    p: { life: RUN.START_LIFE, maxLife: RUN.START_LIFE },
    deck: startDeckFor(lineKey).map(mkInst),
    map: [], floor: 1, last: null, path: [],
    g: null, ui: null, reward: null, draft: null, campDraft: null, modal: null, toast: null, pv: null, inspect: null,
  };
  startBattle('goblins', 'tutorial', 1, 1);
  dealTutorialHand();
  playOpeningDraw();
}
function dealTutorialHand() {
  const side = G.g.sides[0];
  const pile = side.hand.concat(side.deck);
  side.hand = []; side.deck = pile;
  (TUTO_HAND[G.line] || []).forEach(id => {
    const at = side.deck.findIndex(c => c.id === id);
    if (at >= 0) side.hand.push(side.deck.splice(at, 1)[0]);
  });
  while (side.hand.length < RULES.START_HAND && side.deck.length) side.hand.push(side.deck.pop());
}

const TUTO_FOCUS = {
  paladin: { champ: 'pal1', ally: 'pal_squire', equip: 'pal_blade', spell: 'heal', evolve: 'pal2' },
  mage: { champ: 'mag1', ally: 'mag_imp', equip: 'mag_staff', spell: 'mag_arcane', evolve: 'mag2' },
  shinobi: { champ: 'shi1', ally: 'shi_scout', equip: 'shi_katana', spell: 'shi_flurry', evolve: 'shi2' },
};
const COACH = [
  { title: 'Welcome', spot: 'cmdr0', text: 'You are the commander. Your life is the glowing bar under your portrait. Reduce the enemy commander to 0 life to win. If your life hits 0, you lose.' },
  { title: 'The field', spot: 'zones', text: 'Each side has 4 champion and ally zones, a deck and a void. The glowing zones are your deck and void. Played cards that leave the field go to the void. When the deck runs out, the void is shuffled back into the deck.' },
  { title: 'Echoes', spot: 'gauge', text: 'The glowing gauge in the middle is Echoes. A battle starts at 0. Playing a card spends its cost and slides the marker toward your opponent. If the marker crosses 0, your turn ends and the opponent starts with the overflow.' },
  { title: 'Cancel', wait: 'cancel', focus: 'champ', text: 'Click the glowing champion to select it. If you decide not to play a card, right-click to cancel. The card stays in your hand.' },
  { title: 'Play a champion', wait: 'summon', focus: 'champ', text: 'Play the glowing champion. Drag it onto any of your four zones, or click it and then click it again. Allies are played the same way. Right-click to cancel if you decide not to play it. A card that costs more than your Echoes can still be played: the extra cost is handed to the opponent and your turn ends.' },
  { title: 'Summoning sickness', spot: 'sick', text: 'When a champion or ally is first played they cannot attack due to summoning sickness.' },
  { title: 'Attack', wait: 'attack', needTurn: true, spot: 'ready', text: 'When your champion or ally is ready, hover the glowing champion or ally and click the Attack box that appears above it. Then click the enemy commander or a suspended enemy champion or ally.' },
  { title: 'Guard and blocking', text: 'A Guard champion or ally can block an attack aimed at its commander, but only while it is untapped. If a blocker is offered, you choose whether to block or take the hit.' },
  { title: 'Suspend', spot: 'susp', text: 'After a champion or ally attacks, or after it blocks, it is suspended: rotated and unable to block. The glowing champion or ally untaps at the start of your next turn.' },
  { title: 'Equipment', wait: 'equip', needTurn: true, focus: 'equip', text: 'Equip the glowing card. Drag it onto one of your champions or allies, or select it and click that champion or ally. Equipment adds power and stays attached. A champion or ally can hold 2 pieces.' },
  { title: 'Spells', wait: 'spell', needTurn: true, focus: 'spell', text: 'Play the glowing spell. Drag it onto the field, or click it twice. A spell has an instant effect and then goes to the void.' },
  { title: 'Evolve', wait: 'evolve', needTurn: true, focus: 'evolve', text: 'Evolve with the glowing Elite. If your Rookie is on the field, play the Elite onto it. Evolving costs less than playing the card normally, keeps its equipment, and draws a card.' },
  { title: 'Replace', wait: 'replace', needTurn: true, focus: 'ally', text: 'Once each turn, you can replace a champion or ally. Play the glowing ally onto an occupied zone, or drag it onto that unit. The old card returns to your hand and is not destroyed. Its equipment and earlier stages go to the void. The new card enters with summoning sickness.' },
  { title: 'Card icons', demo: 'icons', text: 'Icons sit on the type line.' },
  { title: 'Reading cards', wait: 'inspect', spot: 'minefield', text: 'Click the glowing champion or ally on the field, or right-click any card, to open the zoom window. That window shows the card details.' },
  { title: 'Turn log', spot: 'log', text: 'The Turn log sits beside your commander. It records what happens each turn, including plays, attacks, and damage.' },
  { title: 'Opponent speed', wait: 'foespeed', spot: 'foespeed', text: 'The 2x Speed button is under the opponent commander. Click the glowing button to play the opponent\'s turn at double speed. Click it again later to return to normal speed.' },
  { title: 'Passing', wait: 'pass', needTurn: true, spot: 'pass', text: 'Click the glowing Pass button, or press E, when you are done. The opponent then starts their turn with 3 Echoes.' },
  { title: 'The run', text: 'A real run is a map that moves left to right. Each act has fights, elites, campfires, and a boss. Later acts stay hidden until you reach them. Beating fights earns Temporal Essence, which shops accept. At a campfire you can rest to heal, recruit new cards into your deck, or purge a card you no longer want.' },
  { title: 'Your turn', free: true, text: 'That covers the rules. Finish this practice battle, or leave from the menu when you are ready. Good luck.' },
];
function coachStep() { return G && G.coach && COACH[G.coach.step]; }
function coachOn() { return !!(G && G.tutorial && G.coach && G.screen === 'combat' && coachStep()); }
function coachFocusId(focus) {
  const pack = G && TUTO_FOCUS[G.line];
  return pack && focus && pack[focus] ? pack[focus] : null;
}
function coachHandIndex(id) {
  if (!G || !G.g || !id) return -1;
  return G.g.sides[0].hand.findIndex(c => c.id === id);
}
function coachFieldHas(id) {
  if (!G || !G.g || !id) return false;
  return G.g.sides[0].field.some(c => c && (c.card.id === id || (c.sources || []).some(s => s.id === id)));
}
function coachEquipped(id) {
  if (!G || !G.g || !id) return false;
  return G.g.sides[0].field.some(c => c && c.equips.some(e => e.id === id));
}
function coachInVoid(id) {
  if (!G || !G.g || !id) return false;
  return G.g.sides[0].void.some(c => c.id === id);
}
function coachReadyChamp() {
  if (!G || !G.g) return -1;
  for (let i = 0; i < 4; i++) if (canAttack(G.g, 0, i)) return i;
  return -1;
}
function coachOwnChamp() {
  if (!G || !G.g) return -1;
  for (let i = 0; i < 4; i++) if (G.g.sides[0].field[i]) return i;
  return -1;
}
function coachTaskDone(s) {
  if (!s || !s.wait) return false;
  const id = coachFocusId(s.focus);
  if (s.wait === 'cancel') return !!(G.coach && G.coach.canceled);
  if (s.wait === 'summon') return coachFieldHas(id);
  if (s.wait === 'equip') return coachEquipped(id);
  if (s.wait === 'spell') return coachInVoid(id);
  if (s.wait === 'evolve') return coachFieldHas(id);
  if (s.wait === 'replace') return !!(G.coach && G.coach.replaced);
  if (s.wait === 'attack') return !!(G.coach && G.coach.attacked);
  if (s.wait === 'inspect') return !!(G.coach && G.coach.inspected);
  if (s.wait === 'pass') return !!(G.coach && G.coach.passed);
  if (s.wait === 'foespeed') return !!(G.coach && G.coach.foespeed);
  return false;
}
function coachTaskOpen(s) {
  if (!s || !s.wait) return true;
  const id = coachFocusId(s.focus);
  if (s.wait === 'cancel') return coachHandIndex(id) >= 0;
  if (s.wait === 'summon') return coachHandIndex(id) >= 0 || coachFieldHas(id);
  if (s.wait === 'equip') return (coachHandIndex(id) >= 0 && coachOwnChamp() >= 0) || coachEquipped(id);
  if (s.wait === 'spell') return coachHandIndex(id) >= 0 || coachInVoid(id);
  if (s.wait === 'evolve') return (coachHandIndex(id) >= 0 && evolveTargets(G.g, 0, coachHandIndex(id)).length > 0) || coachFieldHas(id);
  if (s.wait === 'replace') return coachOwnChamp() >= 0;
  if (s.wait === 'attack') return coachOwnChamp() >= 0;
  if (s.wait === 'inspect') return coachOwnChamp() >= 0;
  if (s.wait === 'pass') return true;
  if (s.wait === 'foespeed') return true;
  return true;
}
function coachCatchUp() {
  if (!coachOn()) return;
  let guard = 0;
  while (G.coach && guard++ < COACH.length) {
    const s = coachStep();
    if (!s || !s.wait) break;
    if (coachTaskDone(s)) {
      if (G.coach.step < COACH.length - 1) G.coach.step++;
      else G.coach = null;
      continue;
    }
    if (!coachTaskOpen(s)) {
      if (G.coach.step < COACH.length - 1) G.coach.step++;
      else G.coach = null;
      continue;
    }
    break;
  }
}
function coachAllowsHand(i) {
  if (!coachOn() || coachStep().free) return true;
  const s = coachStep();
  if (!s.wait || (s.wait !== 'cancel' && s.wait !== 'summon' && s.wait !== 'equip' && s.wait !== 'spell' && s.wait !== 'evolve' && s.wait !== 'replace')) return false;
  if (s.needTurn && !isMyTurn()) return false;
  const id = coachFocusId(s.focus);
  const inst = G.g.sides[0].hand[i];
  return !!(inst && id && inst.id === id);
}
function coachAllowsSlot(side, idx) {
  if (!coachOn() || coachStep().free) return true;
  const s = coachStep();
  const c = G.g.sides[side].field[idx];
  if (s.wait === 'inspect') return !!c;
  if (s.wait === 'attack') {
    if (!isMyTurn()) return false;
    if (side === 0) return !!(c && canAttack(G.g, 0, idx));
    return !!(c && c.suspended);
  }
  if (s.wait === 'summon' && G.ui.sel !== null && coachAllowsHand(G.ui.sel)) return side === 0 && !c;
  if (s.wait === 'evolve' && G.ui.sel !== null && coachAllowsHand(G.ui.sel)) return side === 0 && evolveTargets(G.g, 0, G.ui.sel).indexOf(idx) >= 0;
  if (s.wait === 'equip' && G.ui.sel !== null && coachAllowsHand(G.ui.sel)) return side === 0 && !!c;
  if (s.wait === 'replace' && G.ui.sel !== null && coachAllowsHand(G.ui.sel)) return side === 0 && !!c;
  if (!s.wait && (s.spot === 'sick' || s.spot === 'susp' || s.spot === 'minefield')) return side === 0 && !!c;
  return false;
}
function coachNote() {
  const s = coachStep();
  if (!s || !s.wait) return '';
  if (s.needTurn && G.g && G.g.turn !== 0) return 'Wait for your turn, then finish this task.';
  if (s.wait === 'attack' && coachReadyChamp() < 0) return 'Wait until your champion or ally can attack.';
  if (s.wait === 'foespeed') return 'Click the glowing 2x Speed button under the opponent commander.';
  return 'Finish this task to continue.';
}
function iconLessonHTML() {
  const row = (icon, label) => `<div class="iconrow"><span class="iconmark">${icon}</span><span class="iconleader"></span><span class="iconlbl">${label}</span></div>`;
  return `<div class="iconrail">
    ${row('🛡️', '<b>Guard</b> can block.')}
    ${row('👁️', '<b>Evasive</b> cannot be blocked.')}
    ${row('🔁', '<b>Return</b> goes back to your hand when destroyed, instead of the void.')}
    ${row('<span class="c-rar common">◆</span><span class="c-rar uncommon">◆</span><span class="c-rar rare">◆</span>', '<b>Rarity</b> is gray, blue, or gold.')}
    ${row('<span class="c-rar theme">✦</span>', '<b>Signature</b> card of your line.')}
    ${row('<span class="c-rar boss">☠</span>', '<b>Boss</b> card.')}
  </div>`;
}
function coachHTML() {
  if (!G || !G.tutorial || !G.coach || G.screen !== 'combat') return '';
  const s = coachStep();
  if (!s) return '';
  const last = G.coach.step >= COACH.length - 1;
  const note = coachNote();
  return `<div class="coach${s.demo ? ' has-demo' : ''}">
    <div class="coachtop"><b>${s.title}</b><span>${G.coach.step + 1} / ${COACH.length}</span></div>
    <p>${s.text}</p>
    ${s.demo === 'icons' ? iconLessonHTML() : ''}
    <div class="coachbtns">
      ${note ? `<span class="coachwait">${note}</span>` : ''}
      ${s.wait ? '' : `<button class="btn" data-act="coachnext">${last ? 'Got it' : 'Next'}</button>`}
      <button class="btn ghost" data-act="coachskip">Skip lesson</button>
    </div>
  </div>`;
}
function coachAdvance(kind) {
  if (!G || !G.coach || !kind) return;
  const s = coachStep();
  if (!s || s.wait !== kind) return;
  if (kind === 'inspect') G.coach.inspected = true;
  if (kind === 'pass') G.coach.passed = true;
  if (kind === 'foespeed') G.coach.foespeed = true;
  if (kind === 'attack') G.coach.attacked = true;
  if (kind === 'replace') G.coach.replaced = true;
  if (kind === 'cancel') G.coach.canceled = true;
  if (G.coach.step < COACH.length - 1) G.coach.step++;
  else G.coach = null;
  coachCatchUp();
}
function coachNext() {
  if (!G || !G.coach) return;
  const s = coachStep();
  if (s && s.wait) return;
  if (G.coach.step < COACH.length - 1) G.coach.step++;
  else G.coach = null;
  coachCatchUp();
}

function newRun(lineKey, cmdrKey) {
  PICKING = false;
  PICKING_CMDR = false;
  const challenge = !!META.challenge;
  const life = challenge ? CHALLENGE_LIFE : RUN.START_LIFE;
  const deck = startDeckFor(lineKey).map(id => mkInst(id));
  if (META.clears[lineKey] && UNLOCK_CARD[lineKey]) deck.push(mkInst(UNLOCK_CARD[lineKey]));
  G = {
    screen: 'map',
    line: lineKey,
    commander: cmdrKey || 'heroics',
    challenge,
    p: { life, maxLife: life },
    deck,
    map: genMap(),
    floor: 0, last: null, lastEnemy: null, path: [],
    essence: RUN.START_ESSENCE, trinkets: [], potions: [], nextMemory: 0,
    g: null, ui: null, reward: null, draft: null, campDraft: null, event: null, shop: null, modal: null, toast: null, pv: null, inspect: null,
  };
  sfx('click');
  render();
}

// The three cards of the chosen evolution line (Rookie, Elite, Hero) live in the deck from the start.
const isLineCard = inst => CARDS[inst.id].line === G.line;

/* ---------------- Map ---------------- */
// Map layout, structure and the 4 boss floors come from run.js
const NODE_ICON = { fight: '⚔️', elite: '👹', rest: '🔥', event: '❓', shop: '🛒', boss: '🐉' };
const NODE_NAME = { fight: 'Fight', elite: 'Elite fight', rest: 'Campfire', event: 'Event', shop: 'Shop' };
const ACT_NAMES = ['Act I · The Troll Mountains', 'Act II · The Whispering Wood', 'Act III · The Crypt of Kings', 'Act IV · The Dragon\'s Peak'];
function currentActIndex() {
  if (!G || G.tutorial) return 0;
  if (G.screen === 'map') return actOf(Math.min(G.floor, RUN.FLOORS - 1));
  return actOf(Math.max(0, (G.floor || 1) - 1));
}
function nodeIcon(n) { return n.type === 'boss' ? ENEMIES[n.boss].icon : NODE_ICON[n.type]; }
function nodeTitle(n) { return n.type === 'boss' ? 'BOSS: ' + ENEMIES[n.boss].name : NODE_NAME[n.type]; }
function reachable(f, i) {
  if (f !== G.floor) return false;
  return f === 0 || connected(G.map, f - 1, G.last, i);
}
function hasTrinket(id) { return G && G.trinkets && G.trinkets.indexOf(id) >= 0; }
function fightHealAmount() {
  let n = RUN.FIGHT_HEAL;
  if (hasTrinket('ribbon')) n -= 4;
  if (hasTrinket('dull')) n -= 2;
  if (hasTrinket('hourglass')) n += 3;
  return Math.max(0, n);
}
function restHealAmount() {
  let n = Math.floor(G.p.maxLife * RUN.REST_PCT);
  if (hasTrinket('hearth')) n += 10;
  if (hasTrinket('ashcup')) n -= 8;
  return Math.max(0, n);
}
function victoryEssence(kind) {
  let n = essenceFor(kind);
  if (hasTrinket('purse')) n += 4;
  if (hasTrinket('moth')) n -= 4;
  return Math.max(0, n);
}
function afterBattleTrinkets() {
  if (hasTrinket('sunbrooch')) G.p.life = Math.min(G.p.maxLife, G.p.life + 6);
  if (hasTrinket('dewdrop')) G.p.life = Math.min(G.p.maxLife, G.p.life + 3);
}
function grantTrinket(id) {
  if (!id || hasTrinket(id)) return null;
  if (!G.trinkets) G.trinkets = [];
  if (G.trinkets.length >= RUN.TRINKET_MAX) return null;
  G.trinkets.push(id);
  const t = TRINKETS[id];
  if (id === 'lionheart') { G.p.maxLife += 8; G.p.life += 8; }
  if (id === 'oakband') { G.p.maxLife += 5; G.p.life += 5; }
  if (id === 'cracked') { G.p.maxLife = Math.max(20, G.p.maxLife - 5); G.p.life = Math.min(G.p.life, G.p.maxLife); }
  if (id === 'bent') { G.p.maxLife = Math.max(20, G.p.maxLife - 4); G.p.life = Math.min(G.p.life, G.p.maxLife); }
  if (id === 'pebble') { G.p.maxLife = Math.max(20, G.p.maxLife - 3); G.p.life = Math.min(G.p.life, G.p.maxLife); }
  return t;
}
function applyBattleStart() {
  if (!G || !G.g) return;
  const g = G.g;
  let mem = G.nextMemory || 0;
  if (hasTrinket('memorybead')) mem += 1;
  if (mem) setMemOf(g, 0, memOf(g, 0) + mem);
  G.nextMemory = 0;
  if (hasTrinket('travelers')) {
    g.sides[0].life = Math.min(g.sides[0].maxLife, g.sides[0].life + 4);
    G.p.life = g.sides[0].life;
  }
  if (hasTrinket('lead')) {
    g.sides[0].life = Math.max(1, g.sides[0].life - 3);
    G.p.life = g.sides[0].life;
  }
  if (hasTrinket('skull')) {
    g.sides[0].life = Math.max(1, g.sides[0].life - 5);
    G.p.life = g.sides[0].life;
  }
  if (hasTrinket('thorn')) {
    g.sides[0].life = Math.max(1, g.sides[0].life - 2);
    G.p.life = g.sides[0].life;
  }
}
function eventArtHTML(d) {
  return `<img class="eventart" src="events/${d.id}.jpg" alt="${d.title}">`;
}
function trinketArtHTML(id, cls) {
  const t = TRINKETS[id];
  return `<img class="${cls || 'itemart'}" src="trinkets/${id}.jpg" alt="${t.name}">`;
}
function potionArtHTML(id, cls) {
  const p = POTIONS[id];
  return `<img class="${cls || 'itemart'}" src="potions/${id}.jpg" alt="${p.name}">`;
}
function trinketBarHTML() {
  if (!G || G.tutorial || !G.trinkets || !G.trinkets.length) return '';
  return `<div class="trinkets">${G.trinkets.map(id => {
    const t = TRINKETS[id];
    return `<span class="trinket ${t.kind}" title="${t.name}: ${t.text}">${trinketArtHTML(id, 'trinketart')}</span>`;
  }).join('')}</div>`;
}
function usePotion(i) {
  if (!G || G.screen !== 'combat' || !G.g || G.g.over) return;
  const id = G.potions[i];
  if (!id) return;
  const p = POTIONS[id];
  G.potions.splice(i, 1);
  if (p.heal) {
    G.g.sides[0].life = Math.min(G.g.sides[0].maxLife, G.g.sides[0].life + p.heal);
    G.p.life = G.g.sides[0].life;
  }
  if (p.memory) setMemOf(G.g, 0, memOf(G.g, 0) + p.memory);
  G.modal = 'inventory';
  showToast(p.name + ': ' + p.text);
}

function enterNode(f, i) {
  if (!reachable(f, i)) return;
  const type = G.map[f][i].type;
  G.path[f] = i; G.last = i; G.floor++;
  if (type === 'rest') { G.campDraft = null; G.screen = 'rest'; render(); return; }
  if (type === 'event') { G.event = { data: rollEvent(), done: false, result: '' }; G.screen = 'event'; render(); return; }
  if (type === 'shop') { G.shop = rollShop(G.line, G.trinkets); G.screen = 'shop'; render(); return; }
  const enc = encounterFor(type, f, G.map[f][i], G.lastEnemy);
  G.lastEnemy = enc.key;
  startBattle(enc.key, type, enc.scale * (G.challenge ? 1.15 : 1), f);
}

/* ---------------- Battle flow ---------------- */
function startBattle(enemyKey, kind, scale, floor) {
  const e = ENEMIES[enemyKey];
  const cmd = COMMANDERS[G.commander];
  const pcfg = { name: cmd ? cmd.name : 'You', icon: cmd ? cmd.icon : '🧙', life: G.p.life, maxLife: G.p.maxLife, deck: G.deck.slice(), commander: G.commander };
  const elife = Math.round(e.life * (scale || 1));
  const ab = typeof BOSS_ABILITIES !== 'undefined' ? BOSS_ABILITIES[enemyKey] : null;
  const ecfg = { name: e.name, icon: e.icon, life: elife, maxLife: elife, aggr: e.aggr, deck: e.deck.map(mkInst), bossAbility: ab ? ab.id : null };
  G.g = newGame(pcfg, ecfg);
  applyBattleStart();
  G.ui = { kind, f: floor, sel: null, atk: null, busy: true, prompt: null, enemyKey, last: null, holdUids: null };
  G.screen = 'combat';
  G.modal = null;
  fx('deck0', '🔀 Shuffled', 'buff'); fx('deck0', '', 'shufflefx');   // both decks are shuffled at the start of every battle
  fx('deck1', '🔀 Shuffled', 'buff'); fx('deck1', '', 'shufflefx');
  render();
  if (!G.tutorial) playOpeningDraw();
}

// A banner that sweeps across the board to announce whose turn it is. Never blocks input.
function turnBanner(mine) {
  const old = document.querySelector('.turnbanner:not(.abilbanner)');
  if (old) old.remove();
  const name = mine ? 'YOUR TURN' : (G.g.sides[1].name.toUpperCase() + "'S TURN");
  const el = document.createElement('div');
  el.className = 'turnbanner ' + (mine ? 'mine' : 'foe');
  el.innerHTML = '<span>' + name + '</span>';
  el.style.setProperty('--dur', (2.15 * playPace()) + 's');
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200 * playPace());
}
function abilityBanner(name) {
  const old = document.querySelector('.abilbanner');
  if (old) old.remove();
  const info = bossAbilityById(name);
  const el = document.createElement('div');
  el.className = 'turnbanner abilbanner';
  el.innerHTML = '<span><b>' + name.toUpperCase() + '</b>' + (info && info.banner ? '<i>' + info.banner + '</i>' : '') + '</span>';
  el.style.setProperty('--dur', (2.15 * playPace()) + 's');
  document.body.appendChild(el);
  sfx('react');
  setTimeout(() => el.remove(), 2200 * playPace());
}
function bossAbilityById(nameOrId) {
  if (typeof BOSS_ABILITIES === 'undefined') return null;
  const keys = Object.keys(BOSS_ABILITIES);
  for (let i = 0; i < keys.length; i++) {
    const ab = BOSS_ABILITIES[keys[i]];
    if (ab.id === nameOrId || ab.ability === nameOrId) return ab;
  }
  return null;
}

const uiG = () => G.g;
const isMyTurn = () => G.g && !G.g.over && G.g.turn === 0 && !G.ui.busy;

function queueEvents() {
  const banners = [];
  G.g.events.forEach(e => {
    const key = e.type === 'shuffle' ? 'deck' + e.side : e.idx != null ? 's' + e.side + '-' + e.idx : 'c' + e.side;
    if (e.type === 'summon') { fx(key, '', 'land'); sfx('play'); }
    else if (e.type === 'equip') { fx(key, '', 'equipfx'); sfx('equip'); }
    else if (e.type === 'dmg') { fx(key, '-' + e.amount, 'dmg', true); sfx('hit'); }
    else if (e.type === 'heal') { fx(key, '+' + e.amount, 'heal'); sfx('heal'); }
    else if (e.type === 'ward') { fx(key, '🛡️ Immune', 'blk'); sfx('block'); }
    else if (e.type === 'wardup') { fx(key, '✨ Ward', 'blk'); sfx('react'); }
    else if (e.type === 'draw') { fx(key, '🃏 +' + e.amount, 'buff'); sfx('draw'); }
    else if (e.type === 'mem') { fx('gauge', '⏳ +' + e.amount, 'buff'); sfx('memory'); }
    else if (e.type === 'buff') fx(key, '+' + e.amount, 'buff');
    else if (e.type === 'destroy') { fx(key, '💥', 'dmg'); sfx('destroy'); }
    else if (e.type === 'clash') { fx(key, '', 'shake'); sfx('attack'); }
    else if (e.type === 'evolve') { fx(key, '⬆ EVOLVE!', 'buff'); fx(key, '', 'flash'); sfx('evolve'); }
    else if (e.type === 'heroic') { fx(key, '🛡️ Saved', 'blk'); sfx('block'); }
    else if (e.type === 'shuffle') { fx(key, '🔀 Shuffled', 'buff'); fx(key, '', 'shufflefx'); sfx('shuffle'); }
    else if (e.type === 'bossabil') banners.push(e.text);
  });
  G.g.events = [];
  banners.forEach((name, i) => setTimeout(() => abilityBanner(name), i * 700 * playPace()));
}
function fx(key, text, cls, shake) { fxQ.push({ key, text, cls }); if (shake) fxQ.push({ key, text: '', cls: 'shake' }); }

function showToast(msg) {
  if (!G) return;
  G.toast = msg; render();
  setTimeout(() => { if (G && G.toast === msg) { G.toast = null; render(); } }, 1500);
}

async function afterPlayerAction(mark) {
  const g = G && G.g;
  queueEvents();
  if (mark) await settleMotion(mark);
  else render();
  if (!stillInBattle(g)) return;
  await checkBattleEnd();
  if (!stillInBattle(g) || G.screen !== 'combat' || G.g.over) return;
  if (G.g.turn === 1) await runEnemyTurn();
  else await beat(550);
}

function openVoidAffectionChoice() {
  if (!G || !G.g || !voidAffectionReady(G.g, 0)) return;
  G.modal = 'voidchoice';
  render();
}

function activateVoidAffection(idx) {
  if (!G || !G.g || !takeVoidAffection(G.g, 0, idx)) return;
  G.modal = null;
  if (G.ui) G.ui.voidPick = null;
  queueEvents();
  render();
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
  if (g.winner !== 0) { sfx('lose'); G.screen = 'dead'; render(); return; }
  if (G.tutorial) { sfx('win'); G.screen = 'victory'; render(); return; }
  const kind = G.ui.kind;
  if (kind === 'boss') {
    G.essence += victoryEssence('boss');
    afterBattleTrinkets();
    if (G.ui.f >= RUN.FLOORS - 1) {
      sfx('win');
      META.clears[G.line] = (META.clears[G.line] || 0) + 1;
      saveMeta();
      G.actVictory = { act: RUN.ACTS, final: true };
      G.screen = 'actvictory';
      render();
      return;
    }
    const name = ENEMIES[G.ui.enemyKey].name;
    G.p.maxLife += RUN.BOSS_MAXLIFE;
    G.p.life = Math.min(G.p.maxLife, G.p.life + Math.round(G.p.maxLife * RUN.BOSS_HEAL_PCT));
    G.draft = { kind: 'boss', picked: [], cards: rollDraft(G.line, 'boss'),
      title: name + ' is defeated!', note: 'Boss spoils: +' + RUN.BOSS_MAXLIFE + ' max life, a heal, and ' + victoryEssence('boss') + ' Temporal Essence. Choose up to ' + RUN.DRAFT_PICKS + ' cards to add to your deck.' };
    sfx('win');
    G.actVictory = { act: actOf(G.ui.f) + 1, final: false };
    G.screen = 'actvictory';
    render();
    return;
  }
  const elite = kind === 'elite';
  const gained = victoryEssence(elite ? 'elite' : 'fight');
  G.essence += gained;
  if (elite) { G.p.maxLife += RUN.ELITE_MAXLIFE; G.p.life += RUN.ELITE_MAXLIFE; }
  else G.p.life = Math.min(G.p.maxLife, G.p.life + fightHealAmount());
  afterBattleTrinkets();
  G.reward = { cards: rollReward(G.line, elite), elite,
    note: (elite ? 'Elite defeated! +' + RUN.ELITE_MAXLIFE + ' max life.' : 'Victory! Recovered ' + fightHealAmount() + ' life.') + ' Gained ' + gained + ' Temporal Essence.' };
  G.screen = 'reward';
  sfx('reward');
  render();
}

/* ---------------- Player actions ---------------- */
function clearSel() { G.ui.sel = null; G.ui.atk = null; }

function clickHand(i) {
  if (!isMyTurn()) return;
  if (!coachAllowsHand(i)) { showToast(coachStep() && coachStep().wait ? 'Play the glowing card first' : 'Click Next to continue the lesson'); return; }
  const g = G.g, ui = G.ui, inst = g.sides[0].hand[i];
  const chk = canPlay(g, 0, i);
  const evo = evolveTargets(g, 0, i);
  if (!chk.ok && !evo.length) { showToast(chk.reason); return; }
  const d = CARDS[inst.id];
  ui.atk = null;
  if (ui.sel === i) {
    if (!d.target) {
      if (coachOn() && coachStep().wait === 'cancel') { showToast('Right-click to cancel'); return; }
      if (coachOn() && coachStep().wait === 'evolve') { showToast('Play it onto your glowing champion to evolve'); return; }
      if (coachOn() && coachStep().wait === 'replace') { showToast('Play it onto a champion or ally to replace it'); return; }
      if (d.type === 'champion' && g.sides[0].field.indexOf(null) < 0) { showToast('Click a champion or ally to replace it'); return; }
      if (chk.ok) doPlay(i, null);     // confirm a normal play
      else showToast(chk.reason + ' (click a glowing champion to evolve instead)');
    } else { ui.sel = null; render(); } // cancel targeting
    return;
  }
  ui.sel = i;
  render();
}

const EVO_STARS = [
  [8,14,2,0],[18,28,1,1],[27,9,2,0],[36,22,1,0],[44,7,2,1],[53,18,1,0],
  [62,11,2,0],[71,26,1,1],[82,8,2,0],[91,20,1,0],[12,46,1,0],[22,58,2,1],
  [33,41,1,0],[41,63,2,0],[57,49,1,1],[66,61,2,0],[76,44,1,0],[88,55,2,1],
  [6,74,1,0],[16,86,2,0],[29,78,1,1],[39,90,2,0],[49,72,1,0],[60,84,2,1],
  [70,76,1,0],[81,88,2,0],[93,70,1,1],[48,34,2,0]
];

function evolveTheme(d) {
  if (d.line === 'mage') return 'sonya';
  if (d.line === 'shinobi') return 'reno';
  return 'jaden';
}

function evolveCineHTML(fromId, toId) {
  const stars = EVO_STARS.map(p => '<i class="' + (p[3] ? 'gold' : '') + '" style="left:' + p[0] + '%;top:' + p[1] + '%;width:' + (p[2] + 2) + 'px;height:' + (p[2] + 2) + 'px"></i>').join('');
  return '<div class="veil"></div><div class="rays"></div><div class="stars">' + stars + '</div>' +
    '<svg class="astro" viewBox="0 0 800 500" aria-hidden="true"><g class="spin">' +
    '<circle cx="400" cy="230" r="168"></circle><circle class="ring2" cx="400" cy="230" r="208"></circle><circle cx="400" cy="230" r="118"></circle>' +
    '<line x1="232" y1="230" x2="568" y2="230"></line><line x1="400" y1="62" x2="400" y2="398"></line>' +
    '<polyline points="250,150 318,118 372,168 430,96 508,142 548,210"></polyline>' +
    '<polyline points="268,318 334,286 392,332 470,292 536,340"></polyline>' +
    '<circle class="starpt" cx="250" cy="150" r="3.2"></circle><circle class="starpt" cx="318" cy="118" r="2.4"></circle>' +
    '<circle class="starpt" cx="372" cy="168" r="3.6"></circle><circle class="starpt" cx="430" cy="96" r="2.6"></circle>' +
    '<circle class="starpt" cx="508" cy="142" r="3"></circle><circle class="starpt" cx="548" cy="210" r="2.2"></circle>' +
    '<circle class="starpt" cx="268" cy="318" r="2.8"></circle><circle class="starpt" cx="334" cy="286" r="2.2"></circle>' +
    '<circle class="starpt" cx="392" cy="332" r="3.4"></circle><circle class="starpt" cx="470" cy="292" r="2.5"></circle>' +
    '<circle class="starpt" cx="536" cy="340" r="3"></circle></g></svg>' +
    '<div class="mist">' +
    '<span class="core" style="--dx:0px;--dy:0px"></span>' +
    '<span style="width:340px;height:220px;--dx:-280px;--dy:-90px"></span>' +
    '<span style="width:360px;height:230px;--dx:290px;--dy:-80px"></span>' +
    '<span style="width:320px;height:210px;--dx:-250px;--dy:120px"></span>' +
    '<span style="width:340px;height:220px;--dx:260px;--dy:130px"></span>' +
    '<span style="width:300px;height:200px;--dx:-50px;--dy:-190px"></span>' +
    '<span style="width:310px;height:190px;--dx:40px;--dy:200px"></span>' +
    '<span style="width:280px;height:180px;--dx:-340px;--dy:16px"></span>' +
    '<span style="width:290px;height:190px;--dx:350px;--dy:20px"></span></div>' +
    '<div class="burst"></div>' +
    '<div class="portrait"><img class="from" src="art/' + fromId + '.jpg" alt=""><img class="next" src="art/' + toId + '.jpg" alt=""><div class="flash"></div></div>' +
    '<div class="caption"><div class="stage-name">' + (CARDS[toId].stage === 'hero' ? 'HERO' : 'ELITE') + '</div><div class="who">' + CARDS[toId].name + '</div></div>';
}

function evolveCineBox() {
  const board = $app.querySelector('.board');
  if (!board) return null;
  const br = board.getBoundingClientRect();
  const hand = $app.querySelector('.handwrap');
  const foeField = $app.querySelector('.row.foe .field');
  const myField = $app.querySelector('.row.mine .field');
  const top = br.top + 8;
  const bottom = (hand ? hand.getBoundingClientRect().top : br.bottom) - 8;
  const left = br.left + 8;
  const right = br.right - 8;
  let cx = (left + right) / 2;
  let cy = (top + bottom) / 2;
  if (foeField && myField) {
    const fr = foeField.getBoundingClientRect();
    const mr = myField.getBoundingClientRect();
    cx = (fr.left + fr.right + mr.left + mr.right) / 4;
    cy = (fr.top + mr.bottom) / 2;
  }
  const w = Math.min(920, Math.max(360, right - left));
  const h = Math.min(540, Math.max(260, bottom - top));
  let x = cx - w / 2;
  let y = cy - h / 2;
  if (x < left) x = left;
  if (y < top) y = top;
  if (x + w > right) x = right - w;
  if (y + h > bottom) y = bottom - h;
  return { left: x, top: y, width: w, height: h };
}

async function playEvolveCinematic(fromId, toId) {
  const to = CARDS[toId];
  if (!to || !to.lineCard) return;
  const box = evolveCineBox();
  if (!box) return;
  const old = document.querySelector('.evocine');
  if (old) old.remove();
  const el = document.createElement('div');
  const kind = to.stage === 'hero' ? 'hero' : 'elite';
  el.className = 'evocine play ' + evolveTheme(to) + ' ' + kind;
  el.style.setProperty('--cine-dur', (3 * playPace()) + 's');
  el.innerHTML = evolveCineHTML(fromId, toId);
  el.style.left = box.left + 'px';
  el.style.top = box.top + 'px';
  el.style.width = box.width + 'px';
  el.style.height = box.height + 'px';
  document.body.appendChild(el);
  await sleep(3000);
  if (el.parentNode) el.remove();
}

// Evolve: play a card from hand onto one of your champions for its (cheaper) evolve cost.
async function doEvolve(hi, slot) {
  const g = G.g;
  const d = CARDS[g.sides[0].hand[hi].id];
  const fromId = g.sides[0].field[slot] && g.sides[0].field[slot].card.id;
  G.ui.last = { id: d.id, equips: [], who: 'You' };
  clearSel();
  await animatePlay(0, hi, null, slot);
  G.ui.busy = true;
  if (d.lineCard && fromId) await playEvolveCinematic(fromId, d.id);
  const mark = beginMotion();
  const r = evolveCard(g, 0, hi, slot);
  if (!r.ok) { G.ui.busy = false; showToast(r.reason); return; }
  coachAdvance('evolve');
  await afterPlayerAction(mark);
}

async function doPlay(i, target) {
  if (coachOn() && coachStep().wait === 'cancel') { showToast('Right-click to cancel'); return; }
  const g = G.g;
  const d = CARDS[g.sides[0].hand[i].id];
  if (d.type === 'champion' && target && target.s !== 0) {
    showToast('That zone is not yours');
    return;
  }
  if (d.type === 'champion' && target && g.sides[0].field[target.i] && !canReplace(g, 0, i)) {
    showToast(g.sides[0].replaced ? 'You already replaced a champion or ally this turn' : 'That zone is not empty');
    return;
  }
  const replacing = !!(d.type === 'champion' && target && g.sides[0].field[target.i]);
  G.ui.last = { id: d.id, equips: [], who: 'You' };
  clearSel();
  await animatePlay(0, i, target, null);
  const mark = beginMotion();
  const r = playCard(g, 0, i, target);
  if (!r.ok) { showToast(r.reason); return; }
  if (replacing) coachAdvance('replace');
  else if (d.type === 'champion') coachAdvance('summon');
  else if (d.type === 'equipment') coachAdvance('equip');
  else coachAdvance('spell');
  await afterPlayerAction(mark);
}

// Clicking a zone: if a card/attack is waiting for a target this picks it,
// otherwise left-clicking a champion opens the inspect window.
function clickSlot(side, idx) {
  const g = G.g, ui = G.ui;
  const c = g.sides[side].field[idx];
  if (coachOn() && !coachAllowsSlot(side, idx)) {
    showToast('Finish the highlighted task first');
    return;
  }
  if (isMyTurn()) {
    if (ui.sel !== null) {
      const d = CARDS[g.sides[0].hand[ui.sel].id];
      if (side === 0 && evolveTargets(g, 0, ui.sel).includes(idx)) { doEvolve(ui.sel, idx); return; }
      if (d.type === 'champion' && side === 0 && !c) { doPlay(ui.sel, { s: 0, i: idx }); return; }
      if (d.type === 'champion' && side === 0 && c && canReplace(g, 0, ui.sel) && !(coachOn() && coachStep().wait === 'evolve')) {
        doPlay(ui.sel, { s: 0, i: idx });
        return;
      }
      const ts = targetsFor(g, 0, d);
      if (ts && ts.some(t => t.s === side && t.i === idx)) { doPlay(ui.sel, { s: side, i: idx }); return; }
    } else if (ui.atk !== null && side === 1 && c && c.suspended) {
      doAttack(ui.atk, { kind: 'champion', idx });
      return;
    }
  }
  if (c) { G.inspect = { side, idx }; coachAdvance('inspect'); render(); }
}

// Start an attack from the hover icon above one of your champions or allies.
function beginAttack(idx) {
  G.inspect = null;
  if (!isMyTurn()) { render(); return; }
  if (coachOn() && !coachStep().free && coachStep().wait !== 'attack') { showToast('Finish the highlighted task first'); render(); return; }
  if (!canAttack(G.g, 0, idx)) { showToast('That champion or ally cannot attack right now'); return; }
  G.ui.sel = null; G.ui.atk = idx;
  render();
}

function clickCommander(side) {
  if (!isMyTurn() || side !== 1 || G.ui.atk === null) return;
  if (coachOn() && !coachStep().free && coachStep().wait !== 'attack') { showToast('Finish the highlighted task first'); return; }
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
  const flight = Math.max(1, 700 * playPace()), hold = Math.max(1, 450 * playPace());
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
      ring.animate([{ r: 10, opacity: 1 }, { r: 60, opacity: 0 }], { duration: Math.max(1, 450 * playPace()), fill: 'forwards' });
      setTimeout(() => {
        g.style.transition = `opacity ${Math.max(1, 250 * playPace())}ms`;
        g.style.opacity = 0;
        setTimeout(() => { g.remove(); resolve(); }, Math.max(1, 260 * playPace()));
      }, hold);
    }
    requestAnimationFrame(frame);
  });
}

/* ---------------- Card play animation ---------------- */
const ANIM = 0.54;  // card-play animation time scale (0.6, then 10% faster)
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
  fitCardNames(el);
  const W = el.offsetWidth, H = el.offsetHeight;
  const ctr = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height }; };
  const a = ctr(fromEl), b = ctr(toEl);
  const sA = Math.max(0.3, Math.min(0.9, a.h / H));
  const sB = mode === 'spell' ? 1.05 : Math.max(0.3, Math.min(0.9, b.h / H));
  const T = (p, s, rot, dy) => `translate(${p.x - W / 2}px, ${p.y - H / 2 + (dy || 0)}px) scale(${s}) rotate(${rot || 0}deg)`;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const k = (slow ? 1.35 : 1) * SPEED * ANIM * foePace(), dur = ms => Math.max(1, ms * k);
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
      el.animate([{ transform: T(b, sB, 0), opacity: 1 }, { transform: T(b, sB * 1.08, 0), opacity: 0 }],
        { duration: dur(220), easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove());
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
  else if (d.type === 'champion') {
    const slot = (target && target.s === s && g.sides[s].field[target.i] == null) ? target.i : g.sides[s].field.indexOf(null);
    to = $app.querySelector(`.cell[data-s="${s}"][data-i="${slot}"]`);
    mode = 'champ';
  }
  else if (d.type === 'equipment') { to = fieldEl(target.s, target.i); mode = 'equip'; }
  else { to = $app.querySelector('.gauge'); mode = 'spell'; }
  await flyCard(inst.id, from, to, mode, s === 1);
  if (s === 0) G.ui.busy = false;
}

function rectCenter(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
}
function snapBoard() {
  if (!G || !G.g) return null;
  return G.g.sides.map(sd => ({
    hand: sd.hand.map(c => ({ uid: c.uid, id: c.id })),
    deck: sd.deck.map(c => ({ uid: c.uid, id: c.id })),
    void: sd.void.map(c => ({ uid: c.uid, id: c.id })),
    field: sd.field.map((c, i) => c ? {
      uid: c.uid, id: c.card.id, slot: i,
      equips: c.equips.map(e => ({ uid: e.uid, id: e.id })),
      sources: (c.sources || []).map(e => ({ uid: e.uid, id: e.id }))
    } : null)
  }));
}
function captureMotionRects() {
  const rects = { hand: {}, field: {}, deck: [null, null], void: [null, null], gauge: rectCenter($app.querySelector('.gauge')) };
  if (!G || !G.g) return rects;
  G.g.sides[0].hand.forEach(c => {
    rects.hand[c.uid] = rectCenter($app.querySelector('[data-act="hand"][data-uid="' + c.uid + '"]'));
  });
  G.g.sides.forEach((sd, s) => {
    rects.deck[s] = rectCenter($app.querySelector('[data-fx="deck' + s + '"] .zone'));
    rects.void[s] = rectCenter($app.querySelector('[data-act="void"][data-s="' + s + '"] .zone'));
    sd.field.forEach((c, i) => {
      if (!c) return;
      const box = rectCenter($app.querySelector('.cell[data-s="' + s + '"][data-i="' + i + '"] .fc')) ||
        rectCenter($app.querySelector('.cell[data-s="' + s + '"][data-i="' + i + '"]'));
      rects.field[c.uid] = box;
      c.equips.forEach(e => { rects.field[e.uid] = box; });
      (c.sources || []).forEach(e => { rects.field[e.uid] = box; });
    });
  });
  return rects;
}
function beginMotion() {
  return { snap: snapBoard(), rects: captureMotionRects() };
}
function uidIndex(list) {
  const out = {};
  (list || []).forEach(c => { out[c.uid] = c; });
  return out;
}
function fieldUidIndex(field) {
  const out = {};
  (field || []).forEach(c => {
    if (!c) return;
    out[c.uid] = c;
    c.equips.forEach(e => { out[e.uid] = e; });
    c.sources.forEach(e => { out[e.uid] = e; });
  });
  return out;
}
function flyMotion(id, from, toEl, faceDown, kind) {
  if (!from || !toEl) return Promise.resolve();
  const dest = rectCenter(toEl);
  if (!dest) return Promise.resolve();
  const el = document.createElement('div');
  el.className = 'flycard ' + kind + (faceDown ? ' facedown' : '');
  el.innerHTML = faceDown ? '<div class="cardback"></div>' : bigCardHTML(id, { size: kind === 'tovoid' ? 'field' : 'hand' });
  document.body.appendChild(el);
  if (!faceDown) fitCardNames(el);
  const W = el.offsetWidth, H = el.offsetHeight;
  const startScale = Math.max(0.28, Math.min(1, (from.h || H) / H));
  const endScale = kind === 'tovoid' ? 0.28 : Math.max(0.42, Math.min(1, (dest.h || H) / H));
  const T = (p, s, rot) => 'translate(' + (p.x - W / 2) + 'px, ' + (p.y - H / 2) + 'px) scale(' + s + ') rotate(' + (rot || 0) + 'deg)';
  const mid = { x: (from.x + dest.x) / 2, y: Math.min(from.y, dest.y) - 46 };
  const dur = Math.max(1, (kind === 'tovoid' ? 624 : 552) * playPace());
  const fly = el.animate([
    { transform: T(from, startScale, kind === 'draw' ? -8 : 6), opacity: 0.95 },
    { transform: T(mid, Math.max(startScale, endScale) * 1.08, 0), opacity: 1, offset: 0.55 },
    { transform: T(dest, endScale, 0), opacity: kind === 'tovoid' ? 0.15 : 1 }
  ], { duration: dur, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
  return fly.finished.catch(() => {}).then(() => { el.remove(); });
}
function drawDest(side, uid) {
  if (side === 0) return $app.querySelector('[data-act="hand"][data-uid="' + uid + '"]');
  return $app.querySelector('.handbacks .back[data-uid="' + uid + '"]');
}
async function runMotionJobs(jobs) {
  await Promise.all(jobs.map(async (job, n) => {
    if (job.delay) await sleep(job.delay);
    else if (n) await sleep(n * 84);
    const dest = job.kind === 'draw' ? drawDest(job.side, job.card.uid)
      : $app.querySelector('[data-act="void"][data-s="' + job.side + '"] .zone');
    await flyMotion(job.card.id, job.from, dest, job.faceDown, job.kind === 'draw' ? 'draw' : 'tovoid');
    if (job.kind === 'draw' && G && G.ui && G.ui.holdUids) {
      delete G.ui.holdUids[job.card.uid];
      const shown = drawDest(job.side, job.card.uid);
      if (shown) shown.classList.remove('arriving');
    }
  }));
}
async function settleMotion(mark) {
  if (!G || !G.g || !mark || !mark.snap) { render(); return; }
  const after = snapBoard();
  const jobs = [];
  const hold = {};
  for (let s = 0; s < 2; s++) {
    const before = mark.snap[s];
    const now = after[s];
    const oldHand = uidIndex(before.hand);
    const oldVoid = uidIndex(before.void);
    const oldDeck = uidIndex(before.deck);
    const oldField = fieldUidIndex(before.field);
    now.hand.forEach(c => {
      if (oldHand[c.uid]) return;
      hold[c.uid] = true;
      let from = mark.rects.deck[s];
      if (oldField[c.uid]) from = mark.rects.field[c.uid] || from;
      else if (oldVoid[c.uid] && before.deck.length) from = mark.rects.void[s] || from;
      jobs.push({ kind: 'draw', side: s, card: c, from: from, faceDown: s === 1 });
    });
    now.void.forEach(c => {
      if (oldVoid[c.uid]) return;
      let from = mark.rects.gauge;
      if (oldField[c.uid]) from = mark.rects.field[c.uid] || from;
      else if (oldHand[c.uid]) from = CARDS[c.id].type === 'spell' ? (mark.rects.gauge || mark.rects.hand[c.uid]) : (mark.rects.hand[c.uid] || from);
      else if (oldDeck[c.uid]) from = mark.rects.deck[s] || from;
      jobs.push({ kind: 'void', side: s, card: c, from: from, faceDown: false });
    });
  }
  G.ui.busy = true;
  G.ui.holdUids = hold;
  render();
  await runMotionJobs(jobs);
  if (!G || !G.ui) return;
  G.ui.holdUids = null;
  render();
}
async function playOpeningDraw() {
  if (!G || !G.g || !G.ui) return;
  G.ui.busy = true;
  const hold = {};
  G.g.sides.forEach(sd => sd.hand.forEach(c => { hold[c.uid] = true; }));
  G.ui.holdUids = hold;
  render();
  const jobs = [];
  G.g.sides.forEach((sd, s) => {
    const from = rectCenter($app.querySelector('[data-fx="deck' + s + '"] .zone'));
    sd.hand.forEach((c, i) => jobs.push({ kind: 'draw', side: s, card: { uid: c.uid, id: c.id }, from: from, faceDown: s === 1, delay: i * 144 }));
  });
  await runMotionJobs(jobs);
  if (!G || !G.ui) return;
  G.ui.holdUids = null;
  G.ui.busy = false;
  render();
  turnBanner(G.g.turn === 0);
}

// Move the blocking card out of its zone and park it in front of its commander.
// Returns the moving card so the attack arrow can land on it.
async function animateBlock(side, idx, commanderEl) {
  const cell = $app.querySelector('.cell[data-s="' + side + '"][data-i="' + idx + '"]');
  const stack = cell && cell.querySelector('.stack');
  if (!stack || !commanderEl) return null;
  const from = stack.getBoundingClientRect();
  const cmd = commanderEl.getBoundingClientRect();
  const clone = stack.cloneNode(true);
  clone.classList.add('interceptcard');
  clone.style.left = from.left + 'px';
  clone.style.top = from.top + 'px';
  clone.style.width = from.width + 'px';
  clone.style.height = from.height + 'px';
  document.body.appendChild(clone);
  stack.style.visibility = 'hidden';
  const tag = document.createElement('div');
  tag.className = 'float blk';
  tag.textContent = 'BLOCK';
  clone.appendChild(tag);
  // Enemy guards drop in front of their commander; yours rise in front of yours.
  let left = cmd.left + cmd.width / 2 - from.width / 2;
  let top = side === 1 ? cmd.bottom - from.height * 0.2 : cmd.top - from.height * 0.8;
  left = Math.max(8, Math.min(left, window.innerWidth - from.width - 8));
  top = Math.max(8, Math.min(top, window.innerHeight - from.height - 8));
  await sleep(30);
  clone.style.left = left + 'px';
  clone.style.top = top + 'px';
  clone.style.transform = 'scale(1.08)';
  await sleep(520);
  clone.blockStack = stack;
  return clone;
}

function endIntercept(clone) {
  if (!clone) return;
  if (clone.blockShield && clone.blockShield.parentNode) clone.blockShield.remove();
  if (clone.blockStack) clone.blockStack.style.visibility = '';
  if (clone.parentNode) clone.remove();
}

function showBlockShield(blockerEl, attackerSide) {
  if (!blockerEl) return null;
  const r = blockerEl.getBoundingClientRect();
  const shield = document.createElement('div');
  shield.className = 'blockshield';
  shield.innerHTML = '<svg viewBox="0 0 80 96" aria-hidden="true"><path d="M40 4 L72 16 V46 C72 68 58 84 40 92 C22 84 8 68 8 46 V16 Z" fill="rgba(176,214,255,.28)" stroke="rgba(220,238,255,.78)" stroke-width="3.2"/><path d="M40 16 L60 24 V46 C60 62 51 73 40 79 C29 73 20 62 20 46 V24 Z" fill="none" stroke="rgba(255,255,255,.42)" stroke-width="2"/></svg>';
  const w = Math.max(78, Math.min(r.width, r.height) * 0.92);
  const h = w * 1.18;
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2 + (attackerSide === 0 ? 16 : -16);
  shield.style.width = w + 'px';
  shield.style.height = h + 'px';
  shield.style.left = (cx - w / 2) + 'px';
  shield.style.top = (cy - h / 2) + 'px';
  document.body.appendChild(shield);
  blockerEl.blockShield = shield;
  return shield;
}

function playHitFx(x, y, dx, dy) {
  const fx = document.createElement('div');
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  fx.className = 'hitfx';
  fx.style.left = x + 'px';
  fx.style.top = y + 'px';
  fx.style.setProperty('--hit-ang', (ang + 90) + 'deg');
  fx.innerHTML = '<i class="slash"></i><i class="slash alt"></i><i class="ring"></i><i class="spark a"></i><i class="spark b"></i><i class="spark c"></i>';
  document.body.appendChild(fx);
  setTimeout(() => { if (fx.parentNode) fx.remove(); }, Math.max(1, 560 * playPace()));
}

function cornerStrike(from, to) {
  const ax = from.left + from.width / 2, ay = from.top + from.height / 2;
  const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
  const dx = tx - ax, dy = ty - ay;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;
  // Cock the card so a corner, not the face, is the point that reaches the target.
  const rot = (dx >= 0 ? 32 : -32) * (dy < 0 ? 1 : -1);
  const scale = 1.12;
  const rad = rot * Math.PI / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(p => {
    const x = p[0] * from.width / 2, y = p[1] * from.height / 2;
    return { x: (x * cos - y * sin) * scale, y: (x * sin + y * cos) * scale };
  });
  let tip = corners[0], best = -Infinity;
  corners.forEach(c => {
    const along = c.x * ux + c.y * uy;
    if (along > best) { best = along; tip = c; }
  });
  const tipX = tip.x, tipY = tip.y;
  const reach = Math.min(to.width, to.height) * 0.38;
  const contactX = tx - ux * reach;
  const contactY = ty - uy * reach;
  return {
    dx: dx, dy: dy, ux: ux, uy: uy, rot: rot,
    travelX: contactX - tipX - ax,
    travelY: contactY - tipY - ay,
    contactX: contactX, contactY: contactY
  };
}

async function animateBlockSuspend(clone) {
  if (!clone) return;
  clone.style.transition = 'none';
  const tag = document.createElement('div');
  tag.className = 'float blk suspendtag';
  tag.textContent = 'SUSPENDED';
  clone.appendChild(tag);
  const ring = document.createElement('div');
  ring.className = 'suspendring';
  clone.appendChild(ring);
  const anim = clone.animate([
    { transform: 'scale(1.08) rotate(0deg)', filter: 'brightness(1.45) drop-shadow(0 0 16px #9ad4ff)' },
    { transform: 'scale(1.16) rotate(62deg)', filter: 'brightness(1.7) drop-shadow(0 0 22px #f2c14e)', offset: 0.55 },
    { transform: 'scale(1.08) rotate(90deg)', filter: 'brightness(.72) saturate(.7) drop-shadow(0 0 14px rgba(120,190,255,.85))' }
  ], { duration: Math.max(1, 560 * playPace()), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
  await anim.finished.catch(() => {});
  clone.style.transform = 'scale(1.08) rotate(90deg)';
  clone.style.filter = 'brightness(.72) saturate(.7) drop-shadow(0 0 14px rgba(120,190,255,.85))';
  clone.classList.add('blocksusp');
  await sleep(320);
}

const champStack = (side, idx) => {
  const cell = $app.querySelector('.cell[data-s="' + side + '"][data-i="' + idx + '"]');
  return cell ? cell.querySelector('.stack') : null;
};

function bumpTarget(el, dx, dy) {
  if (!el || !el.animate) return Promise.resolve();
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;
  const held = el.classList.contains('blocksusp');
  const base = el.classList.contains('interceptcard') ? (held ? ' scale(1.08) rotate(90deg)' : ' scale(1.08)') : '';
  const rest = held ? 'brightness(.72) saturate(.7)' : 'brightness(1)';
  el.classList.add('struck');
  const anim = el.animate([
    { transform: 'translate(0, 0)' + base, filter: rest },
    { transform: 'translate(' + (nx * 16) + 'px, ' + (ny * 16) + 'px)' + base, filter: 'brightness(1.85)', offset: 0.32 },
    { transform: 'translate(0, 0)' + base, filter: rest }
  ], { duration: Math.max(1, 280 * playPace()), easing: 'ease-out' });
  return anim.finished.catch(() => {}).then(() => {
    el.classList.remove('struck');
    if (held) el.style.transform = 'scale(1.08) rotate(90deg)';
  });
}

// Hearthstone-style attack: the card winds up, lunges into the target, then returns to its zone.
async function animateStrike(side, idx, hitEl) {
  const stack = champStack(side, idx);
  if (!stack || !hitEl) return;
  const from = stack.getBoundingClientRect();
  const wrap = document.createElement('div');
  wrap.className = 'strikecard';
  wrap.style.left = from.left + 'px';
  wrap.style.top = from.top + 'px';
  wrap.style.width = from.width + 'px';
  wrap.style.height = from.height + 'px';
  const clone = stack.cloneNode(true);
  clone.classList.remove('acting', 'picked', 'ready', 'target');
  wrap.appendChild(clone);
  stack.style.visibility = 'hidden';
  document.body.appendChild(wrap);

  const to = hitEl.getBoundingClientRect();
  const strike = cornerStrike(from, to);
  const wind = 22;
  const pace = playPace();
  const pose = (x, y, scale, rot) => 'translate(' + x + 'px, ' + y + 'px) rotate(' + rot + 'deg) scale(' + scale + ')';
  const move = (x, y, scale, rot, ms, easing) => wrap.animate([
    { transform: wrap.style.transform || pose(0, 0, 1, 0) },
    { transform: pose(x, y, scale, rot) }
  ], { duration: Math.max(1, ms * pace), easing: easing, fill: 'forwards' }).finished.catch(() => {});

  try {
    await move(-strike.ux * wind, -strike.uy * wind, 1.06, -strike.rot * 0.35, 150, 'ease-out');
    wrap.style.transform = pose(-strike.ux * wind, -strike.uy * wind, 1.06, -strike.rot * 0.35);
    await move(strike.travelX, strike.travelY, 1.12, strike.rot, 240, 'cubic-bezier(.15,.75,.2,1)');
    wrap.style.transform = pose(strike.travelX, strike.travelY, 1.12, strike.rot);
    playHitFx(strike.contactX, strike.contactY, strike.dx, strike.dy);
    await bumpTarget(hitEl, strike.dx, strike.dy);
    await move(0, 0, 1, 0, 260, 'ease-in');
  } finally {
    stack.style.visibility = '';
    if (wrap.parentNode) wrap.remove();
  }
}

async function doAttack(ci, target) {
  const g = G.g;
  const a = g.sides[0].field[ci];
  let blk = null;
  if (target.kind === 'commander') blk = AI.chooseBlock(g, 1, a);
  clearSel();
  G.ui.busy = true; render();                                    // lock input while the attacker lunges
  let hitEl = targetEl(1, target);
  let intercept = null;
  if (blk != null && blk >= 0) {
    intercept = await animateBlock(1, blk, targetEl(1, { kind: 'commander' }));
    if (intercept) {
      await animateBlockSuspend(intercept);
      hitEl = showBlockShield(intercept, 0) || intercept;
      await sleep(280);
    }
  }
  if (blk != null && blk >= 0) sfx('block');
  await animateStrike(0, ci, hitEl);
  if (intercept) {
    intercept.classList.add('hit');
    if (intercept.blockShield) intercept.blockShield.classList.add('struck');
  }
  endIntercept(intercept);
  G.ui.busy = false;
  const mark = beginMotion();
  const r = attack(g, 0, ci, target, blk);
  if (!r.ok) { showToast(r.reason); return; }
  coachAdvance('attack');
  await afterPlayerAction(mark);
}

async function passTurn() {
  if (!isMyTurn()) return;
  if (coachOn() && !coachStep().free && coachStep().wait !== 'pass') { showToast('Finish the highlighted task first'); return; }
  clearSel();
  const mark = beginMotion();
  pass(G.g, 0);
  sfx('pass');
  coachAdvance('pass');
  await afterPlayerAction(mark);
}

/* ---------------- Enemy turn ---------------- */
function askBlock(attacker, cands) {
  return new Promise(resolve => {
    G.ui.prompt = { attacker, cands, resolve };
    render();
  });
}

function askReaction() {
  return new Promise(resolve => {
    G.ui.react = { resolve };
    render();
  });
}

function askSacrifice(attacker, targetIdx) {
  return new Promise(resolve => {
    G.ui.prompt = { kind: 'sacrifice', attacker, targetIdx, resolve };
    render();
  });
}

function applyAegisWard() {
  if (!G || !G.g || !hasTrinket('aegis')) return;
  if (G.g.turn !== 1 || G.g.turnNo !== 4) return;
  if (G.g.sides[0].ward) return;
  setWard(G.g, 0);
}
async function runEnemyTurn() {
  const g = G.g, ui = G.ui;
  ui.busy = true; clearSel();
  applyAegisWard();
  render();
  queueEvents();
  turnBanner(false);
  await sleep(2000);   // let the turn change sink in
  if (!stillInBattle(g)) return;
  if (!G.tutorial && G.commander === 'echoes' && (g.reactMem || 0) >= 2) {
    const choice = await askReaction();
    if (!stillInBattle(g)) return;
    if (choice && applyReaction(g, choice)) {
      G.p.life = g.sides[0].life;
      sfx('react');
      queueEvents();
      render();
      await sleep(700);
      if (!stillInBattle(g)) return;
    }
    g.reactMem = 0;
    if (G.ui) G.ui.react = null;
  }
  let guard = 0;
  while (!g.over && g.turn === 1 && guard++ < 60) {
    const a = AI.next(g, 1);
    await sleep(800);                              // the opponent "thinks" before every action
    if (!stillInBattle(g)) return;
    if (a.type === 'pass') {
      showToast(g.sides[1].name + ' passes');
      await sleep(1200);
      if (!stillInBattle(g)) return;
      const mark = beginMotion();
      pass(g, 1);
      queueEvents();
      await settleMotion(mark);
      await sleep(2100);
      if (!stillInBattle(g)) return;
      continue;
    } else if (a.type === 'play') {
      const inst = g.sides[1].hand[a.hi];
      ui.last = { id: inst.id, equips: [], who: g.sides[1].name };
      showPV(inst.id, []);
      await animatePlay(1, a.hi, a.target, null);  // card flies out of their hand onto the board
      if (!stillInBattle(g)) return;
      const mark = beginMotion();
      const r = playCard(g, 1, a.hi, a.target);
      if (!r.ok) pass(g, 1);
      queueEvents();
      await settleMotion(mark);
      await sleep(2100);
      if (!stillInBattle(g)) return;
      continue;
    } else if (a.type === 'evolve') {
      const inst = g.sides[1].hand[a.hi];
      ui.last = { id: inst.id, equips: [], who: g.sides[1].name };
      showPV(inst.id, []);
      await animatePlay(1, a.hi, null, a.slot);
      if (!stillInBattle(g)) return;
      const mark = beginMotion();
      const r = evolveCard(g, 1, a.hi, a.slot);
      if (!r.ok) pass(g, 1);
      queueEvents();
      await settleMotion(mark);
      await sleep(2100);
      if (!stillInBattle(g)) return;
      continue;
    } else if (a.type === 'attack') {
      const atk = g.sides[1].field[a.ci];
      ui.acting = { side: 1, idx: a.ci };        // highlight the attacker first
      showPV(atk.card.id, atk.equips.map(e => e.id), power(atk));
      render();
      await sleep(1200);
      if (!stillInBattle(g)) return;
      let blk = null;
      let sacrifice = false;
      if (a.target.kind === 'commander') {
        const cands = g.sides[0].ward ? [] : blockCandidates(g, 0, atk);
        if (cands.length) blk = await askBlock(atk, cands);
      } else if (a.target.kind === 'champion' && canHeroicSacrifice(g, 0, atk, a.target.idx)) {
        sacrifice = await askSacrifice(atk, a.target.idx);
      }
      if (!stillInBattle(g)) return;
      let hitEl = sacrifice ? targetEl(0, { kind: 'commander' }) : targetEl(0, a.target);
      let intercept = null;
      if (blk != null && blk >= 0) {
        intercept = await animateBlock(0, blk, targetEl(0, { kind: 'commander' }));
        if (!stillInBattle(g)) return;
        if (intercept) {
          await animateBlockSuspend(intercept);
          hitEl = showBlockShield(intercept, 1) || intercept;
          await sleep(280);
        }
      }
      if (!stillInBattle(g)) return;
      if (blk != null && blk >= 0) sfx('block');
      if (sacrifice) sfx('block');
      await animateStrike(1, a.ci, hitEl);
      if (!stillInBattle(g)) return;
      if (intercept) {
        intercept.classList.add('hit');
        if (intercept.blockShield) intercept.blockShield.classList.add('struck');
      }
      endIntercept(intercept);
      const mark = beginMotion();
      attack(g, 1, a.ci, a.target, blk, sacrifice);
      ui.acting = null;
      queueEvents();
      await settleMotion(mark);
      await sleep(2100);                            // let the result be read
      if (!stillInBattle(g)) return;
      continue;
    } else if (a.type === 'decree') {
      const mark = beginMotion();
      if (!useImperialDecree(g, 1)) pass(g, 1);
      queueEvents();
      await settleMotion(mark);
      await sleep(2100);
      if (!stillInBattle(g)) return;
      continue;
    }
    queueEvents();
    render();
    await sleep(2100);                            // let the result be read
    if (!stillInBattle(g)) return;
  }
  if (!stillInBattle(g)) return;
  ui.acting = null;
  ui.busy = false;
  queueEvents();
  render();
  await checkBattleEnd();
  if (G && G.screen === 'combat' && G.g && !G.g.over && G.g.turn === 0) turnBanner(true);
}

/* ---------------- Rendering helpers ---------------- */
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function typeLabel(d) {
  if (d.type === 'champion') {
    if (d.stage) return 'Champion · ' + cap(d.stage);
    if (d.lineCard || d.rarity === 'boss') return 'Champion';
    return 'Ally';
  }
  if (d.type === 'curse' || d.curse) return 'Curse';
  return d.type === 'spell' ? 'Spell' : 'Equipment';
}

function kwBadges(d, champ) {
  const kws = [];
  const all = (d.keywords || []).slice();
  if (champ) champ.equips.forEach(e => (CARDS[e.id].keywords || []).forEach(k => { if (!all.includes(k)) all.push(k); }));
  all.forEach(k => kws.push(({ guard: '🛡️', evasive: '👁️', return: '🔁' })[k] || ''));
  return kws.join('');
}

const RAR_GEM = { common: '◆', uncommon: '◆', rare: '◆', theme: '✦', boss: '☠', curse: '◆' };
const RAR_NAME = { theme: 'Signature card of your line', boss: 'Boss card', curse: 'Curse card' };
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
  const d = cardView(id, o.up);
  let pow = '', powCls = '';
  if (d.type === 'champion') {
    const p = o.power != null ? Number(o.power) : d.power;
    pow = p; powCls = p > d.power ? 'up' : p < d.power ? 'down' : '';
  } else if (d.type === 'equipment' && d.power) { pow = '+' + d.power; powCls = 'eq'; }
  const rar = RAR_GEM[d.rarity] ? `<span class="c-rar ${d.rarity}" title="${RAR_NAME[d.rarity] || cap(d.rarity)}">${RAR_GEM[d.rarity]}</span>` : '';
  const rules = d.text || (d.keywords || []).map(k => KW_HELP[k]).join(' ');
  const powHTML = pow !== '' ? `<div class="c-pow ${powCls}">${pow}</div>` : '';
  const textHTML = `<div class="c-text"><div class="c-rules">${rules}</div>${o.size !== 'field' ? powHTML : ''}</div>`;
  const footHTML = o.size === 'field' ? `${textHTML}${powHTML}` : textHTML;
  return `<div class="card ${d.type} ${d.rarity} sz-${o.size || 'pv'} ${d.evolveFrom ? 'has-evo' : ''} ${o.up ? 'upgraded' : ''} ${o.cls || ''}" ${o.attrs || ''}>
    <div class="c-top"><div class="c-cost">${d.cost}</div><div class="c-head"><div class="c-name"><span>${d.name}</span></div></div></div>
    <div class="c-art">${cardArtSVG(id)}</div>
    <div class="c-type"><span class="c-tl">${typeLabel(d)}</span><span class="c-kw">${rar}${kwBadges(d, o.champ)}</span></div>
    ${evoTag(d)}
    ${footHTML}
    ${o.extra || ''}
  </div>`;
}

function handCardHTML(inst, i, cls) {
  const arriving = G.ui && G.ui.holdUids && G.ui.holdUids[inst.uid] ? ' arriving' : '';
  return cardHTML(inst.id, { size: 'hand', up: !!inst.up, cls: 'hc inhand ' + (cls || '') + arriving, attrs: `data-act="hand" data-i="${i}" data-uid="${inst.uid}" data-pv="${inst.id}${inst.up ? '|1' : ''}"` });
}

function plainCardHTML(idOrInst, attrs) {
  const id = idOrInst.id || idOrInst;
  const up = !!(idOrInst && idOrInst.up);
  return cardHTML(id, { size: 'hand', up, cls: 'hc', attrs: `${attrs || ''} data-pv="${id}${up ? '|1' : ''}"` });
}

function canShowAttackIcon(side, idx) {
  if (!G || !G.g || side !== 0 || !isMyTurn()) return false;
  if (!G.ui || G.ui.sel !== null || G.ui.atk !== null) return false;
  if (!canAttack(G.g, 0, idx)) return false;
  if (coachOn() && !coachStep().free && coachStep().wait !== 'attack') return false;
  return true;
}
function attackIconHTML(idx) {
  const coach = coachOn() && coachStep().wait === 'attack' ? ' show coachglow' : '';
  return `<button type="button" class="atkbtn${coach}" data-act="beginattack" data-i="${idx}" title="Attack" aria-label="Attack">Attack</button>`;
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
  const attacking = G.ui && G.ui.atk !== null && isMyTurn();
  const noatk = attacking && !(side === 1 && c.suspended) ? ' noatk' : '';
  return `<div class="cell${noatk}" data-act="slot" data-s="${side}" data-i="${idx}" data-fx="s${side}-${idx}"
      data-pv="${c.card.id}|${c.equips.map(e => e.id).join(',')}|${p}">
    ${canShowAttackIcon(side, idx) ? attackIconHTML(idx) : ''}
    <div class="stack ${c.suspended ? 'susp' : ''} ${c.sick ? 'sick' : ''} ${acting ? 'acting' : ''} ${extraCls || ''}">
      ${srcs}${eqs}
      ${cardHTML(c.card.id, { size: 'field', up: !!c.card.up, cls: 'fc', power: p, champ: c,
        extra: c.sick ? '<div class="sickbadge" title="Summoning sickness: cannot attack until your next turn">🌱</div>' : '' })}
    </div>
  </div>`;
}

function zoneHTML(label, count, extra, attrs, top) {
  return `<div class="cell" ${attrs || ''}><div class="zone ${extra || ''}">
    ${top || ''}<div class="zl">${label}</div><div class="zn">${count}</div></div></div>`;
}

function commanderAbility(s) {
  if (!G) return null;
  if (s === 0) return G.commander ? COMMANDERS[G.commander] || null : null;
  const key = G.ui && G.ui.enemyKey;
  return key && typeof BOSS_ABILITIES !== 'undefined' ? BOSS_ABILITIES[key] || null : null;
}
function abilitySpent(s) {
  const g = G.g, sd = g.sides[s], cmd = commanderAbility(s);
  if (!cmd) return false;
  if (cmd.id === 'void') return !voidAffectionReady(g, 0);
  if (cmd.id === 'echoes') return !!sd.echoRetained;
  if (cmd.id === 'heroics') return !!sd.heroicUsed;
  if (cmd.id === 'rootbound') return !!g.sides[1].rootboundUsed;
  if (cmd.id === 'phylactery') return !!g.sides[1].phylacteryUsed;
  if (cmd.id === 'decree') return !!g.sides[1].decreeUsed;
  return false;
}
function abilityBoxHTML(s) {
  const cmd = commanderAbility(s);
  if (!cmd) return '';
  const ready = (cmd.id === 'void' && voidAffectionReady(G.g, 0)) ||
    (cmd.id === 'decree' && canImperialDecree(G.g, 1)) ||
    (cmd.id === 'rootbound' && !G.g.sides[1].rootboundUsed) ||
    (cmd.id === 'phylactery' && !G.g.sides[1].phylacteryUsed) ||
    cmd.id === 'feast';
  const spent = abilitySpent(s);
  const label = (s === 0 && cmd.boxLabel) ? cmd.boxLabel : cmd.ability;
  return `<button type="button" class="abilbox ${cmd.id}${ready ? ' ready' : ''}${spent ? ' spent' : ''}" data-act="abil" data-abil="${cmd.id}" aria-label="${label}">${label}</button>`;
}
function commanderHTML(s) {
  const g = G.g, sd = g.sides[s], ui = G.ui;
  const targetable = s === 1 && ui.atk !== null && isMyTurn();
  const coachCmdr = coachOn() && ((coachStep().spot === 'cmdr0' && s === 0) || (coachStep().wait === 'attack' && s === 1 && ui.atk !== null));
  const pct = Math.max(0, sd.life / sd.maxLife * 100);
  const chips = [];
  if (sd.ward) chips.push('<div class="wardchip">✨ Immune</div>');
  if (sd.brace) chips.push('<div class="wardchip bracechip">Brace -' + sd.brace + '</div>');
  const portrait = s === 0 && G.commander ? commanderPortraitSVG(G.commander) : portraitSVG(s === 0 ? 'you' : (G.ui && G.ui.enemyKey) || 'goblins');
  return `<div class="cmdrwrap${s === 0 ? ' mine' : ''}">
    <div class="cmdrstatus">${chips.join('')}</div>
    <div class="cmdr ${s === 1 ? 'enemy' : 'me'} ${targetable ? 'targetable' : ''} ${coachCmdr ? 'coachglow' : ''} ${g.turn === s && !g.over ? 'active' : ''}"
      data-act="cmdr" data-s="${s}" data-fx="c${s}">
    <div class="csprite">${portrait}</div>
    ${abilityBoxHTML(s)}
    <div class="cn">${sd.name}</div>
    <div class="lifebar"><div class="fill" style="width:${pct}%"></div><div class="txt">❤️ ${sd.life} / ${sd.maxLife}</div></div>
    ${s === 0 ? '' : `<div class="cinfo">🃏 ${sd.hand.length} in hand</div>`}
  </div>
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
      else if (s === 0 && c && ui.sel !== null && canReplace(g, 0, ui.sel) && !evoSlots.includes(i)) cls = 'target';
      else if (s === 1 && c && c.suspended && ui.atk !== null) cls = 'target atk';
    }
    if (!c) {
      const place = sel && sel.type === 'champion' && s === 0 && isMyTurn() && canPlay(g, 0, ui.sel).ok && !(coachOn() && coachStep().wait === 'replace');
      const glow = coachOn() && coachStep().wait === 'summon' && s === 0 && isMyTurn() ? ' coachglow' : '';
      return `<div class="cell" data-act="slot" data-s="${s}" data-i="${i}"><div class="slot ${place ? 'target' : ''}${glow}">${place ? 'Place' : ''}</div></div>`;
    }
    if (coachOn()) {
      const spot = coachStep().spot, wait = coachStep().wait;
      if (s === 0 && spot === 'sick' && c.sick) cls += ' coachglow';
      else if (s === 0 && spot === 'susp' && c.suspended) cls += ' coachglow';
      else if (s === 0 && (spot === 'ready' || wait === 'attack') && canAttack(g, 0, i)) cls += ' coachglow';
      else if (s === 0 && (spot === 'minefield' || wait === 'inspect')) cls += ' coachglow';
      else if (s === 0 && wait === 'evolve' && ui.sel !== null && evolveTargets(g, 0, ui.sel).includes(i)) cls += ' coachglow';
      else if (s === 0 && wait === 'equip' && ui.sel !== null) cls += ' coachglow';
      else if (s === 0 && wait === 'replace' && ui.sel !== null && coachAllowsHand(ui.sel)) cls += ' coachglow';
    }
    return champHTML(c, s, i, cls);
  };
  cells.push(slotCell(0), slotCell(1),
    zoneHTML('Deck', sd.deck.length, 'deck' + (coachOn() && coachStep().spot === 'zones' && s === 0 ? ' coachglow' : ''), `data-fx="deck${s}"`),
    slotCell(2), slotCell(3),
    zoneHTML('Void', sd.void.length, 'void' + (s === 0 && voidAffectionReady(g, 0) ? ' ready' : '') + (coachOn() && coachStep().spot === 'zones' && s === 0 ? ' coachglow' : ''), `data-act="void" data-s="${s}"`));
  return `<div class="field">${cells.join('')}</div>`;
}

function gaugeHTML(hint) {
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
    cells += `<div class="gcw${v === 0 ? ' iszero' : ''}${v === RULES.MEM_MAX ? ' sideme' : ''}${v === -RULES.MEM_MAX ? ' sidefoe' : ''}">
      <div class="ptr ${here ? 'here' : ghost ? 'ghost' : ''}">${here ? '▼' : ghost ? '▽' : ''}</div>
      <div class="gc ${side} ${here ? 'on' : ''}">${Math.abs(v)}</div>
      ${v === 0 ? `<button class="btn end passbtn${coachOn() && coachStep().wait === 'pass' && isMyTurn() ? ' coachglow' : ''}" data-act="pass" ${isMyTurn() && (!coachOn() || coachStep().free || coachStep().wait === 'pass') ? '' : 'disabled'}>PASS</button>${hint ? `<div class="hint">💡 ${hint}</div>` : ''}` : ''}
      ${v === RULES.MEM_MAX ? '<div class="glabel me">YOU</div>' : ''}
      ${v === -RULES.MEM_MAX ? '<div class="glabel foe">ENEMY</div>' : ''}
    </div>`;
  }
  return `<div class="gauge${coachOn() && coachStep().spot === 'gauge' ? ' coachglow' : ''}" data-fx="gauge">
    <div class="gcells">${cells}</div>
  </div>`;
}

function syncCombatLife() {
  if (!G || G.screen !== 'combat' || !G.g || !G.g.sides[0]) return;
  G.p.life = Math.max(0, G.g.sides[0].life);
  G.p.maxLife = G.g.sides[0].maxLife;
}
function topbar() {
  syncCombatLife();
  const fl = Math.min(G.screen === 'map' ? G.floor + 1 : G.floor, RUN.FLOORS);
  const where = G.tutorial ? 'Tutorial battle' : `Act ${actOf(fl - 1) + 1} · Floor ${fl}`;
  return `<div class="topbar">
    <div class="stat">❤️ ${G.p.life}/${G.p.maxLife}</div>
    <div class="stat">📍 ${where}${G.tutorial ? '' : ` <span class="dimtxt">of ${RUN.FLOORS}</span>`}</div>
    <div class="stat">🃏 ${G.deck.length} cards</div>
    ${G.tutorial ? '' : `<div class="stat" title="Temporal Essence">💠 ${G.essence || 0}</div>`}
    <div class="stat" title="Your evolution line">${LINES[G.line].icon} ${LINES[G.line].name} line</div>
    ${G.commander && COMMANDERS[G.commander] ? `<div class="stat" title="${COMMANDERS[G.commander].ability}">${COMMANDERS[G.commander].icon} ${COMMANDERS[G.commander].name}</div>` : ''}
    ${trinketBarHTML()}
    <div class="sp"></div>
    ${soundButtonHTML('link')}
    <button class="link" data-act="viewdeck">View deck</button>
    <button class="link" data-act="menu">Main Menu</button>
    <button class="link" data-act="restart">Restart</button>
  </div>`;
}

/* ---------------- Screens ---------------- */
function cardSizeKey(el) {
  const card = el.closest('.card');
  if (!card) return 'other';
  const hit = card.className.match(/sz-\w+/);
  return hit ? hit[0] : 'other';
}
function unifyFont(els) {
  // One long name or ability shouldn't shrink the rest of a battle hand or field.
  els = Array.from(els).filter(el => !el.closest('.sz-field'));
  const groups = {};
  els.forEach(el => {
    const key = cardSizeKey(el);
    const size = parseFloat(el.style.fontSize || getComputedStyle(el).fontSize);
    if (!groups[key] || size < groups[key]) groups[key] = size;
  });
  els.forEach(el => {
    const size = groups[cardSizeKey(el)];
    if (size) el.style.fontSize = size + 'px';
  });
}
function nameClipped(el) {
  const head = el.parentElement;
  if (!head) return false;
  const nameBox = el.getBoundingClientRect();
  const headBox = head.getBoundingClientRect();
  return el.scrollWidth > el.clientWidth + 1
    || el.scrollHeight > el.clientHeight + 1
    || el.scrollHeight > head.clientHeight + 1
    || nameBox.bottom > headBox.bottom + 1
    || nameBox.right > headBox.right + 1;
}
function fieldNameLabel(el) {
  return el.querySelector('span') || el;
}
function fieldNameFits(el) {
  const head = el.parentElement;
  const label = fieldNameLabel(el);
  if (!head) return true;
  return label.scrollWidth <= el.clientWidth + 1 && label.scrollWidth <= head.clientWidth + 1 && label.offsetHeight <= head.clientHeight + 1;
}
// Field names stay on one line. The font shrinks to the box, then scales only if the box is still too narrow.
function fitCardNames(root) {
  root = root || document;
  const names = root.querySelectorAll('.c-name');
  names.forEach(el => {
    const label = fieldNameLabel(el);
    el.style.fontSize = '';
    el.style.transform = '';
    label.style.transform = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    const field = !!el.closest('.sz-field');
    if (field) {
      const min = Math.max(5.5, size * 0.5);
      while (!fieldNameFits(el) && size > min) {
        size -= 0.1;
        el.style.fontSize = size + 'px';
      }
      if (!fieldNameFits(el) && label.scrollWidth > 0) {
        label.style.transform = 'scaleX(' + (el.clientWidth / label.scrollWidth) + ')';
      }
      return;
    }
    const min = 6.5;
    while (nameClipped(el) && size > min) {
      size -= 0.25;
      el.style.fontSize = size + 'px';
    }
  });
  const evos = root.querySelectorAll('.c-evo');
  evos.forEach(el => { el.style.fontSize = ''; });
  const texts = root.querySelectorAll('.card:not(.sz-field) .c-rules');
  const fitRules = el => {
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = Math.min(size, Math.max(4.5, size * 0.55));
    const overflows = () => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;
    while (overflows() && size > min) {
      size -= 0.25;
      el.style.fontSize = size + 'px';
    }
  };
  texts.forEach(fitRules);
  // Evolution banners can wrap onto a third line and squeeze the rules box. Shrink the banner when that happens.
  root.querySelectorAll('.card.has-evo').forEach(card => {
    const text = card.querySelector('.c-rules');
    const evo = card.querySelector('.c-evo');
    if (!text || !evo || !text.innerText.trim()) return;
    const start = parseFloat(getComputedStyle(evo).fontSize);
    let size = start;
    const min = Math.min(start, Math.max(6, start * 0.7));
    const bannerTall = () => evo.getBoundingClientRect().height > start * 3.4;
    while ((text.scrollHeight > text.clientHeight || bannerTall()) && size > min) {
      size -= 0.3;
      evo.style.fontSize = size + 'px';
    }
  });
  texts.forEach(fitRules);
  const blurbs = root.querySelectorAll('.shoptrinket span');
  let blurbMin = 0;
  blurbs.forEach(el => {
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    const min = Math.max(9, size * 0.72);
    while (el.scrollHeight > el.clientHeight + 1 && size > min) {
      size -= 0.3;
      el.style.fontSize = size + 'px';
    }
    size = parseFloat(el.style.fontSize || getComputedStyle(el).fontSize);
    if (!blurbMin || size < blurbMin) blurbMin = size;
  });
  if (blurbMin) blurbs.forEach(el => { el.style.fontSize = blurbMin + 'px'; });
}

function hideChipPop() {
  const pop = document.getElementById('chip-pop');
  if (pop) { pop.hidden = true; pop.innerHTML = ''; }
}
function hideAbilityPop() {
  const pop = document.getElementById('ability-pop');
  if (pop) { pop.hidden = true; pop.innerHTML = ''; }
}
function showAbilityPop(btn) {
  const pop = document.getElementById('ability-pop');
  const cmd = COMMANDERS[btn.dataset.abil] || bossAbilityById(btn.dataset.abil);
  if (!pop || !cmd) return;
  pop.innerHTML = `<b>${cmd.ability}</b><span>${cmd.text}</span>${cmd.extraAbility ? `<b>${cmd.extraAbility}</b><span>${cmd.extraText}</span>` : ''}`;
  pop.hidden = false;
  const r = btn.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight;
  let left = r.right + 10;
  if (left + w > window.innerWidth - 8) left = r.left - w - 10;
  if (left < 8) left = 8;
  let top = r.top + r.height / 2 - h / 2;
  if (top + h > window.innerHeight - 8) top = window.innerHeight - h - 8;
  if (top < 8) top = 8;
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}
function showChipPop(chip) {
  const pop = document.getElementById('chip-pop');
  const id = chip.dataset.pv;
  const d = CARDS[id];
  if (!pop || !d) return;
  const kws = (d.keywords || []).map(k => KW_HELP[k]).filter(Boolean).join('');
  pop.innerHTML = cardHTML(id, { size: 'pv' }) + (kws ? `<div class="pvkw">${kws}</div>` : '');
  pop.hidden = false;
  fitCardNames(pop);
  const r = chip.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight;
  let left = r.right + 10;
  if (left + w > window.innerWidth - 8) left = r.left - w - 10;
  if (left < 8) left = 8;
  let top = r.top + r.height / 2 - h / 2;
  if (top + h > window.innerHeight - 8) top = window.innerHeight - h - 8;
  if (top < 8) top = 8;
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}

function hideReplacePop() {
  const pop = document.getElementById('replace-pop');
  if (pop) pop.hidden = true;
}
function showReplacePop(html, x, y, beside) {
  const pop = document.getElementById('replace-pop');
  if (!pop) return;
  pop.innerHTML = html;
  pop.hidden = false;
  const w = pop.offsetWidth, h = pop.offsetHeight;
  let left = beside ? x + 12 : x + 14;
  let top = beside ? y - h / 2 : y - h - 12;
  if (left + w > window.innerWidth - 8) left = beside ? x - w - 12 : window.innerWidth - w - 8;
  if (left < 8) left = 8;
  if (top + h > window.innerHeight - 8) top = window.innerHeight - h - 8;
  if (top < 8) top = beside ? 8 : y + 16;
  pop.style.left = left + 'px';
  pop.style.top = top + 'px';
}
function replacePopHTML(name) {
  return '<b>Replace</b><br>' + (name ? name + ' returns to your hand and is not destroyed.' : 'The champion or ally returns to your hand and is not destroyed.') +
    ' Equipment and earlier stages go to the void. Once per turn.';
}
function syncReplacePop() {
  if (cardDrag && cardDrag.moved) return;
  if (!G || G.screen !== 'combat' || !G.ui || G.ui.sel === null || !isMyTurn()) { hideReplacePop(); return; }
  const inst = G.g.sides[0].hand[G.ui.sel];
  if (!inst || CARDS[inst.id].type !== 'champion' || G.g.sides[0].field.indexOf(null) >= 0 || !canReplace(G.g, 0, G.ui.sel)) {
    hideReplacePop();
    return;
  }
  const card = $app.querySelector('.hand .card.selected') || $app.querySelector('.hand .card');
  const r = card ? card.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight - 180, width: 0 };
  showReplacePop('<b>Field is full</b><br>Click or drag this card onto a champion or ally to replace it. The old card returns to your hand.', r.left + r.width / 2, r.top);
}

function syncAttackCursor() {
  const on = !!(G && G.screen === 'combat' && G.ui && G.ui.atk !== null);
  document.body.classList.toggle('atk-mode', on);
}

function ensureReplaceLesson() {
  if (!coachOn() || coachStep().wait !== 'replace' || !G.g) return;
  const id = coachFocusId('ally');
  if (!id || coachHandIndex(id) >= 0 || coachFieldHas(id)) return;
  const side = G.g.sides[0];
  let at = side.deck.findIndex(c => c.id === id);
  if (at >= 0) { side.hand.push(side.deck.splice(at, 1)[0]); return; }
  at = side.void.findIndex(c => c.id === id);
  if (at >= 0) side.hand.push(side.void.splice(at, 1)[0]);
}

function render() {
  hideChipPop();
  hideAbilityPop();
  syncAttackCursor();
  ensureReplaceLesson();
  if (G && G.screen === 'combat') { syncCombatLife(); coachCatchUp(); }
  if (!G) {
    if (typeof MUSIC !== 'undefined') MUSIC.playMenu();
    let html = GLOSSARY ? screenGlossary() : PICKING_CMDR ? screenCommanderPick() : PICKING ? screenPick() : screenTitle();
    if (MENU_INSPECT) html += inspectHTML(MENU_INSPECT);
    html += soundPopupHTML();
    $app.innerHTML = html;
    fitCardNames($app);
    $side.style.display = 'none';
    const logEl = document.getElementById('log');
    if (logEl) logEl.style.display = GLOSSARY ? 'none' : '';
    const search = document.getElementById('gloss-search');
    if (search && document.activeElement !== search && GLOSSARY && GLOSSARY.q) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
    return;
  }
  let html = '';
  switch (G.screen) {
    case 'map': html = topbar() + screenMap(); break;
    case 'combat': html = topbar() + screenCombat(); break;
    case 'reward': html = topbar() + screenReward(); break;
    case 'rest': html = topbar() + screenRest(); break;
    case 'event': html = topbar() + screenEvent(); break;
    case 'shop': html = topbar() + screenShop(); break;
    case 'draft': html = topbar() + screenDraft(); break;
    case 'purge': html = topbar() + screenPurge(); break;
    case 'smith': html = topbar() + screenSmith(); break;
    case 'dead': html = screenEnd(false); break;
    case 'actvictory': html = screenActVictory(); break;
    case 'victory': html = G.tutorial ? screenEnd(true) : screenVictory(); break;
  }
  if (G.modal) html += modalHTML();
  html += soundPopupHTML();
  if (G.inspect) html += inspectHTML();
  if (G.ui && G.ui.prompt) html += promptHTML();
  if (G.ui && G.ui.react) html += reactHTML();
  if (G.ui && G.ui.voidPick) html += voidPickHTML();
  if (G.toast) html += `<div class="toast">${G.toast}</div>`;
  html += coachHTML();
  $app.innerHTML = html;
  fitCardNames($app);
  $side.style.display = G.screen === 'combat' ? 'flex' : 'none';
  if (G.screen === 'combat') renderSide();
  if (G.screen === 'dead') {
    bindDefeatAnim();
    if (typeof MUSIC !== 'undefined') MUSIC.playDefeat();
  } else if (G.screen === 'victory' && !G.tutorial) {
    bindVictoryAnim();
    if (typeof MUSIC !== 'undefined') MUSIC.playVictory();
  } else if (typeof MUSIC !== 'undefined') MUSIC.playAct(currentActIndex());
  placeSide();
  placeBattleInspect();
  placeCoach();
  placeInventory();
  requestAnimationFrame(function () { placeSide(); placeBattleInspect(); placeCoach(); placeInventory(); syncReplacePop(); });
  fitMap();
  const mw = $app.querySelector('.mapwrap');
  if (mw) mw.scrollLeft = 0;   // each act is its own left-to-right map
  flushFx();
  syncRunSave();
}

function logText(l) { return typeof l === 'string' ? l : (l && l.msg) || ''; }
function isAbilityLog(l) {
  if (l && l.kind === 'ability') return true;
  const t = logText(l);
  return /Void Manipulation|Heroic Valor|Echo Retention|Void Affection|Heroic Sacrifice|leftover Echoes|King's Feast|Phylactery|Rootbound suspends|Imperial Decree/.test(t);
}
function renderSide() {
  const g = G.g;
  const lines = g.log.slice(-14).map(l => {
    const text = logText(l);
    const cls = text.startsWith('---') ? 'turnline' : isAbilityLog(l) ? 'abilityline' : '';
    return `<div class="${cls}">${text}</div>`;
  }).join('');
  const logEl = document.getElementById('log');
  logEl.innerHTML = lines;
  logEl.scrollTop = logEl.scrollHeight;
}

function placeSide() {
  if (!G || G.screen !== 'combat' || !$side) return;
  const me = document.querySelector('.cmdr.me');
  const hand = document.querySelector('.handwrap');
  if (!me) return;
  const mr = me.getBoundingClientRect();
  const handTop = hand ? hand.getBoundingClientRect().top : window.innerHeight;
  const logW = Math.max(156, Math.round(mr.width * 1.32));
  const logH = Math.max(140, Math.round(mr.height * 1.12));
  const labelH = 24;
  const gap = 10;
  const left = Math.round(mr.left - gap - logW);
  let top = Math.round(mr.top);
  const height = labelH + logH;
  if (top + height > handTop - 8) top = Math.max(46, Math.round(handTop - 8 - height));
  $side.style.display = 'flex';
  $side.classList.toggle('coachglow', !!(coachOn() && coachStep() && coachStep().spot === 'log'));
  $side.style.left = Math.max(8, left) + 'px';
  $side.style.top = top + 'px';
  $side.style.width = logW + 'px';
  $side.style.height = height + 'px';
  const logbox = document.getElementById('logbox');
  if (logbox) logbox.style.height = logH + 'px';
}

// FX that just toggle a CSS class on the target element for a while (ms)
const CLASS_FX = { shake: 360, flash: 700, land: 540, equipfx: 495, shufflefx: 595 };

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
  return `<div class="screen menu">
    <div class="menucard">
      <h1>Quest for Glory</h1>
      <p>You are the Commander of your chosen Champion. Build your deck with allies, spells and equipment cards. Venture through the trials and gain eternal glory.</p>
      <div class="menubtns">
        ${hasRunSave() ? `<button class="btn big" data-act="continue">Continue</button><p class="continuenote">${savedRunSummary()}</p>` : ''}
        <button class="btn big ${hasRunSave() ? 'ghost' : ''}" data-act="start">Start Game</button>
        <button class="btn big ghost" data-act="tutorial">Tutorial Battle</button>
        <button class="btn big ghost" data-act="glossary">Card Glossary</button>
        ${soundButtonHTML('btn big ghost')}
      </div>
    </div>
  </div>`;
}

function screenPick() {
  const opts = Object.keys(LINES).map(key => {
    const L = LINES[key], rookie = L.stages[0];
    return `<button class="pickhero" data-act="${TUTORIAL ? 'tutochoose' : 'choose'}" data-line="${key}" aria-label="${TUTORIAL ? 'Practice as ' : 'Choose '}${L.name}">
      <img class="pickart" src="art/${rookie}.jpg" alt="" draggable="false">
      <span class="pickname">${L.name}</span>
      <span class="pickstyle">${L.blurb}</span>
      ${META.clears[key] ? `<span class="pickunlock">Cleared · starts with ${CARDS[UNLOCK_CARD[key]].name}</span>` : ''}
    </button>`;
  }).join('');
  const anyClear = Object.keys(META.clears).some(k => META.clears[k]);
  return `<div class="screen pick">
    <h2>${TUTORIAL ? 'Tutorial: choose a champion' : 'Choose your champion'}</h2>
    ${TUTORIAL ? '<p>A guided battle against the Goblin Warband. Follow the glowing card or button, and finish each task before the lesson continues.</p>' : ''}
    <div class="pickrow">${opts}</div>
    ${!TUTORIAL && anyClear ? `<button class="btn ${META.challenge ? '' : 'ghost'}" data-act="challenge">${META.challenge ? 'Hard March: On' : 'Hard March: Off'}</button><p>Hard March starts you at ${CHALLENGE_LIFE} life and gives enemies more life.</p>` : ''}
    ${TUTORIAL ? '<button class="btn ghost" data-act="menu">Back to menu</button>' : '<button class="btn ghost" data-act="menu">Back to menu</button>'}
  </div>`;
}

function screenCommanderPick() {
  const opts = Object.keys(COMMANDERS).map(key => {
    const C = COMMANDERS[key];
    return `<button class="pickhero pickcmdr" data-act="choosecmdr" data-cmdr="${key}" aria-label="Choose ${C.name}">
      <img class="pickart cmdrart" src="${commanderArtSrc(key)}" alt="${C.name}" draggable="false">
      <span class="pickname">${C.name}</span>
      <span class="pickability">${C.icon} ${C.ability}</span>
      <span class="pickstyle">${C.text}</span>
      ${C.extraAbility ? `<span class="pickability">${C.icon} ${C.extraAbility}</span><span class="pickstyle">${C.extraText}</span>` : ''}
    </button>`;
  }).join('');
  const line = PENDING_LINE && LINES[PENDING_LINE] ? LINES[PENDING_LINE].name : 'champion';
  return `<div class="screen pick">
    <h2>${TUTORIAL ? 'Tutorial: choose a commander' : 'Choose your commander'}</h2>
    <p>You will fight as this commander with the ${line} line. Each commander has unique abilities.</p>
    <div class="pickrow">${opts}</div>
    <button class="btn ghost" data-act="backchamp">Back to champions</button>
  </div>`;
}

/* ---------------- Glossary ---------------- */
function glossaryTabs() {
  const tabs = [
    { id: 'all', label: 'All cards' },
    { id: 'found', label: '🎴 Obtained while playing' },
  ];
  Object.keys(LINES).forEach(k => tabs.push({ id: 'line:' + k, label: LINES[k].icon + ' ' + LINES[k].name + ' deck' }));
  Object.keys(ENEMIES).forEach(k => tabs.push({ id: 'foe:' + k, label: ENEMIES[k].icon + ' ' + ENEMIES[k].name }));
  return tabs;
}
// Cards a run can still add after you start: fight rewards, elite rewards, campfire recruits, shops, and boss drafts.
// A card counts if at least one champion can find it. Starters, signature cards and enemy cards do not.
function obtainableEntries() {
  const can = {};
  Object.keys(LINES).forEach(key => {
    genericPool(key).forEach(id => { can[id] = true; });
    lineRewardPool(key).forEach(id => { can[id] = true; });
  });
  return Object.keys(CARDS).filter(id => can[id]).map(id => ({ id, n: 1 }));
}
function glossaryEntries(tab) {
  let ids;
  if (tab === 'all') ids = Object.keys(CARDS).map(id => ({ id, n: 1 }));
  else if (tab === 'found') ids = obtainableEntries();
  else if (tab.indexOf('line:') === 0) ids = countIds(startDeckFor(tab.slice(5)).concat(lineRewardPool(tab.slice(5))));
  else ids = countIds(ENEMIES[tab.slice(4)].deck.map(c => c.id || c));
  const q = (GLOSSARY.q || '').trim().toLowerCase();
  if (!q) return ids;
  return ids.filter(e => {
    const d = CARDS[e.id];
    const hay = [d.name, d.text || '', d.type, typeLabel(d), d.stage || '', (d.keywords || []).join(' ')].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  });
}
function countIds(ids) {
  const n = {}, order = [];
  ids.forEach(id => { if (!n[id]) { n[id] = 0; order.push(id); } n[id]++; });
  return order.map(id => ({ id, n: n[id] }));
}
function glossaryGridHTML() {
  const list = glossaryEntries(GLOSSARY.tab);
  if (!list.length) return '<p class="glossempty">No cards match that search.</p>';
  return `<div class="grid">${list.map(e => {
    const count = e.n > 1 ? `<span class="glosscount">×${e.n}</span>` : '';
    return `<div class="glosscard">${plainCardHTML(e.id)}${count}</div>`;
  }).join('')}</div>`;
}
function screenGlossary() {
  const tabs = glossaryTabs().map(t =>
    `<button class="gtab ${GLOSSARY.tab === t.id ? 'on' : ''}" data-act="glosstab" data-tab="${t.id}">${t.label}</button>`).join('');
  const n = glossaryEntries(GLOSSARY.tab).length;
  return `<div class="screen glossary">
    <div class="glosshead">
      <h2>Card Glossary</h2>
      <div class="glossheadactions">
        ${soundButtonHTML('btn ghost')}
        <button class="btn ghost" data-act="menu">Back to menu</button>
      </div>
    </div>
    <input id="gloss-search" class="glosssearch" type="search" placeholder="Search by name, type or text" value="${(GLOSSARY.q || '').replace(/"/g, '&quot;')}" autocomplete="off">
    <div class="gtabs">${tabs}</div>
    <div class="glosscountline">${n} card${n === 1 ? '' : 's'}. Hover a card to enlarge it, right-click to inspect.</div>
    <div id="gloss-results">${glossaryGridHTML()}</div>
  </div>`;
}

const MAP_COL_W = 168;
function screenMap() {
  const act = actOf(Math.min(G.floor, RUN.FLOORS - 1));
  const f0 = actStart(act), f1 = f0 + RUN.ACT_LEN[act];
  const W = RUN.ACT_LEN[act] * MAP_COL_W + 90, H = 420;
  const ys = n => n === 1 ? [H / 2] : n === 2 ? [H / 2 - 80, H / 2 + 80] : [90, H / 2, H - 90];
  const pos = (f, i) => ({ x: 80 + (f - f0) * MAP_COL_W, y: ys(G.map[f].length)[i] });
  let lines = '', nodes = '';
  for (let f = f0; f < f1; f++) {
    G.map[f].forEach((n, i) => {
      const a = pos(f, i);
      if (f < f1 - 1) {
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
      if (n.type === 'boss') nodes += `<div class="bosslabel ${done ? 'done' : ''}" style="left:${a.x}px;top:${a.y + 52}px">${ENEMIES[n.boss].name}</div>`;
    });
  }
  const hidden = `<div class="mapfog">Choose a path indicated by the glowing icons.</div>`;
  return `<div class="mapwrap"><div class="mapfit"><div class="mapcol">
    <div class="actbanner">${ACT_NAMES[act]}</div>
    <div class="map map-lr" style="width:${W}px;height:${H}px"><svg width="${W}" height="${H}">${lines}</svg>${nodes}</div>
    ${hidden}
  </div></div></div>`;
}
function fitMap() {
  const wrap = $app.querySelector('.mapwrap');
  const fit = $app.querySelector('.mapfit');
  const col = $app.querySelector('.mapcol');
  if (!wrap || !fit || !col) return;
  col.style.transform = 'none';
  fit.style.width = '';
  fit.style.height = '';
  const cs = getComputedStyle(wrap);
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const scale = Math.min(1, (wrap.clientWidth - padX) / col.offsetWidth, (wrap.clientHeight - padY) / col.offsetHeight);
  col.style.transformOrigin = 'top left';
  col.style.transform = 'scale(' + scale + ')';
  fit.style.width = Math.ceil(col.offsetWidth * scale) + 'px';
  fit.style.height = Math.ceil(col.offsetHeight * scale) + 'px';
}

function screenCombat() {
  const g = G.g, ui = G.ui, me = g.sides[0];
  const sel = ui.sel;
  const hand = me.hand.map((inst, i) => {
    const d = CARDS[inst.id];
    const cant = !canPlay(g, 0, i).ok;
    const focus = coachOn() && coachFocusId(coachStep().focus);
    const glow = focus && inst.id === focus && (!coachStep().needTurn || isMyTurn()) ? ' coachglow' : '';
    const lock = coachOn() && !coachStep().free && !coachAllowsHand(i) ? ' coachlock' : '';
    return handCardHTML(inst, i, `${sel === i ? 'selected' : ''} ${cant || !isMyTurn() ? 'dim' : ''}${glow}${lock}`);
  }).join('');
  let hint = '';
  if (isMyTurn()) {
    if (sel !== null) {
      const d = CARDS[me.hand[sel].id];
      const t = targetsFor(g, 0, d);
      const evo = evolveTargets(g, 0, sel);
      hint = coachOn() && coachStep().wait === 'cancel' ? 'Right-click to cancel. The card stays in your hand.'
               : t ? (d.type === 'equipment' ? 'Drag it onto one of your champions or allies, or click a highlighted target. Right-click to cancel.' : 'Drag it onto a highlighted target, or click that target. Right-click to cancel.')
               : evo.length ? `Click a glowing champion to EVOLVE it for a cost of ${instEvolveCost(me.hand[sel])} (draws 1), or click the card again to play it for a cost of ${instCost(me.hand[sel])}. Right-click to cancel.`
               : d.type === 'champion' && coachOn() && coachStep().wait === 'replace' ? 'Click or drag onto a champion or ally to replace it. The old card returns to your hand. Right-click to cancel.'
               : d.type === 'champion' && g.sides[0].field.indexOf(null) < 0 ? 'Field is full. Click or drag onto a champion or ally to replace it. The old card returns to your hand. Right-click to cancel.'
               : d.type === 'champion' ? 'Drag it onto any empty zone, click an empty zone, or click the card again to summon it. You can also replace one champion or ally this turn. Right-click to cancel.'
               : 'Drag it onto the field, or click the card again to play it. Right-click to cancel.';
    } else if (ui.atk !== null) hint = 'Choose a target: the enemy commander or a suspended enemy champion or ally. Right-click to cancel.';
  } else if (g.turn === 1 && !g.over) hint = `${g.sides[1].name} is acting...`;
  const eHand = g.sides[1].hand.map(inst => {
    const arriving = ui.holdUids && ui.holdUids[inst.uid] ? ' arriving' : '';
    return `<div class="back${arriving}" data-uid="${inst.uid}"></div>`;
  }).join('');
  return `<div class="board">
    <div class="row foe">
      <div class="handbacks">${eHand}</div>
      <div class="cmdrcol">
        ${commanderHTML(1)}
        <button type="button" class="foespeed${FOE_FAST ? ' on' : ''}${coachOn() && coachStep().wait === 'foespeed' ? ' coachglow' : ''}" data-act="foespeed" aria-pressed="${FOE_FAST ? 'true' : 'false'}">${FOE_FAST ? '2x On' : '2x Speed'}</button>
      </div>
      ${fieldHTML(1)}
    </div>
    ${gaugeHTML(hint)}
    <div class="row mine">
      <div class="cmdrcol">
        ${commanderHTML(0)}
        ${G.tutorial ? '' : '<button type="button" class="invbtn" data-act="inventory">Inventory</button>'}
      </div>
      ${fieldHTML(0)}
    </div>
    <div class="handwrap">
      <div class="hand" style="--count:${me.hand.length}">${hand}</div>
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

function screenEvent() {
  const ev = G.event, d = ev.data;
  if (ev.pick) {
    const title = ev.pick === 'upgrade' ? 'Choose a card to upgrade' : 'Choose a card to replace';
    return `<div class="screen">
      <h2>${title}</h2>
      <div class="grid">${G.deck.map(c => plainCardHTML(c, `data-act="eventcard" data-uid="${c.uid}"`)).join('')}</div>
      <button class="btn ghost" data-act="eventcancelpick">Back</button>
    </div>`;
  }
  if (ev.done) {
    return `<div class="screen">
      ${eventArtHTML(d)}
      <h2>${d.title}</h2>
      <p>${ev.result}</p>
      <button class="btn big" data-act="eventleave">Continue</button>
    </div>`;
  }
  return `<div class="screen">
    ${eventArtHTML(d)}
    <h2>${d.title}</h2>
    <p>${d.text}</p>
    <div class="row">${d.choices.map((c, i) => `<button class="choice" data-act="eventpick" data-i="${i}"><b>${c.label}</b><span>${c.hint}</span></button>`).join('')}</div>
  </div>`;
}
function resolveEvent(i) {
  const choice = G.event.data.choices[i];
  if (!choice) return;
  if (choice.essence < 0 && G.essence < -choice.essence) { showToast('Not enough Temporal Essence'); return; }
  if (choice.upgrade || choice.transform) {
    G.event.pending = choice;
    G.event.pick = choice.upgrade ? 'upgrade' : 'transform';
    render();
    return;
  }
  finishEvent(choice, []);
}
function finishEvent(choice, extra) {
  const bits = extra.slice();
  if (choice.heal) { G.p.life = Math.min(G.p.maxLife, G.p.life + choice.heal); bits.push('You recover ' + choice.heal + ' life.'); }
  if (choice.life) {
    G.p.life = Math.max(1, G.p.life + choice.life);
    bits.push(choice.life < 0 ? 'You lose ' + (-choice.life) + ' life.' : 'You gain ' + choice.life + ' life.');
  }
  if (choice.essence) {
    G.essence += choice.essence;
    bits.push(choice.essence < 0 ? 'You pay ' + (-choice.essence) + ' Temporal Essence.' : 'You gain ' + choice.essence + ' Temporal Essence.');
  }
  if (choice.nextMemory) { G.nextMemory = (G.nextMemory || 0) + choice.nextMemory; bits.push('The next battle starts with ' + choice.nextMemory + ' extra ' + (choice.nextMemory === 1 ? 'Echo' : 'Echoes') + '.'); }
  if (choice.lineCard) {
    const pool = lineRewardPool(G.line);
    const id = pool.length ? rpick(pool) : null;
    if (id) { G.deck.push(mkInst(id)); bits.push('You add ' + CARDS[id].name + ' to your deck.'); }
  }
  if (choice.wound) { G.deck.push(mkInst('wound')); bits.push('A Wound card slips into your deck.'); }
  if (choice.trinket) {
    const prefer = Math.random() < 0.55 ? 'good' : 'bad';
    const id = rollTrinket(G.trinkets, prefer) || rollTrinket(G.trinkets);
    const t = grantTrinket(id);
    bits.push(t ? 'You receive ' + t.name + '. ' + t.text : (G.trinkets.length >= RUN.TRINKET_MAX ? 'Your trinket slots are full. You gain 10 Temporal Essence instead.' : 'You already carry every trinket you can find. You gain 10 Temporal Essence instead.'));
    if (!t) G.essence += 10;
  }
  if (!bits.length) bits.push('You leave the moment behind and continue on.');
  G.event.pick = null;
  G.event.pending = null;
  G.event.done = true;
  G.event.result = bits.join(' ');
  render();
}
function resolveEventCard(uid) {
  const inst = G.deck.find(c => c.uid === uid);
  const choice = G.event && G.event.pending;
  if (!inst || !choice) return;
  if (choice.upgrade) {
    if (inst.up) { showToast('That card is already upgraded'); return; }
    inst.up = true;
    sfx('upgrade');
    finishEvent(choice, ['You upgrade ' + CARDS[inst.id].name + '.']);
    return;
  }
  if (choice.transform) {
    if (isLineCard(inst)) { showToast('Your evolution line cannot be replaced'); return; }
    const pool = fightPool(G.line);
    const id = rpick(pool);
    inst.id = id;
    inst.up = false;
    finishEvent(choice, ['The flame remakes that card into ' + CARDS[id].name + '.']);
  }
}
function screenShop() {
  const s = G.shop;
  const cards = s.cards.map((c, i) => `<div class="shopitem ${c.sold ? 'sold' : ''}">
    ${cardHTML(c.id, { size: 'shop', cls: 'hc', attrs: `data-pv="${c.id}"` })}
    <button class="btn" data-act="buycard" data-i="${i}" ${c.sold || G.essence < c.price ? 'disabled' : ''}>${c.sold ? 'Sold' : c.price + ' Essence'}</button>
  </div>`).join('');
  const trinkets = s.trinkets.map((c, i) => {
    const t = TRINKETS[c.id];
    return `<div class="shopitem ${c.sold ? 'sold' : ''}">
      <div class="shoptrinket">${trinketArtHTML(c.id, 'shopart')}<b>${t.name}</b><span>${t.text}</span></div>
      <button class="btn" data-act="buytrinket" data-i="${i}" ${c.sold || G.essence < c.price || hasTrinket(c.id) || G.trinkets.length >= RUN.TRINKET_MAX ? 'disabled' : ''}>${c.sold || hasTrinket(c.id) ? 'Sold' : c.price + ' Essence'}</button>
    </div>`;
  }).join('') || '<p>No trinkets left that you do not already carry.</p>';
  const potions = s.potions.map((c, i) => {
    const p = POTIONS[c.id];
    const full = G.potions.length >= RUN.POTION_MAX;
    return `<div class="shopitem ${c.sold ? 'sold' : ''}">
      <div class="shoptrinket">${potionArtHTML(c.id, 'shopart')}<b>${p.name}</b><span>${p.text}</span></div>
      <button class="btn" data-act="buypotion" data-i="${i}" ${c.sold || G.essence < c.price || full ? 'disabled' : ''}>${c.sold ? 'Sold' : c.price + ' Essence'}</button>
    </div>`;
  }).join('');
  return `<div class="screen shop">
    <h2>Traveling Shop</h2>
    <p>Spend Temporal Essence on cards, trinkets, and potions.</p>
    <div class="shopessence"><span class="shopessence-icon">💠</span><span>${G.essence} Temporal Essence</span></div>
    <h3>Cards</h3>
    <div class="row shoprow">${cards}</div>
    <div class="shopbottom">
      <div class="shopgroup">
        <h3>Trinkets</h3>
        <div class="row shoprow">${trinkets}</div>
      </div>
      <div class="shopgroup">
        <h3>Potions</h3>
        <div class="row shoprow">${potions}</div>
      </div>
    </div>
    <button class="btn" data-act="shopleave">Leave shop</button>
  </div>`;
}

function screenRest() {
  const amt = restHealAmount();
  return `<div class="screen">
    <div class="big-emoji">🔥</div>
    <h2>Campfire</h2>
    <p>You find a quiet moment before the next fight. Choose how to spend it.</p>
    <div class="row">
      <button class="choice" data-act="rest"><div style="font-size:2.4rem">💤</div><b>Rest</b><span>Heal ${amt} life (${Math.round(RUN.REST_PCT * 100)}% of max).</span></button>
      <button class="choice" data-act="recruit"><div style="font-size:2.4rem">🎴</div><b>Recruit</b><span>See ${RUN.DRAFT_SIZE} champions, allies, spells and equipment. Add up to ${RUN.DRAFT_PICKS} to your deck.</span></button>
      <button class="choice" data-act="purgeopen"><div style="font-size:2.4rem">🗑️</div><b>Purge</b><span>Permanently remove a card from your deck.</span></button>
      <button class="choice" data-act="smithopen"><div style="font-size:2.4rem">🔨</div><b>Smith</b><span>Upgrade a card: it costs 1 less and gains +1 Power if it has Power.</span></button>
    </div>
  </div>`;
}

function screenSmith() {
  return `<div class="screen">
    <h2>Choose a card to upgrade</h2>
    <p>An upgraded card costs 1 less. Champions and equipment also gain +1 Power.</p>
    <div class="grid">${G.deck.map(c => plainCardHTML(c, `data-act="smith" data-uid="${c.uid}"`)).join('')}</div>
    <button class="btn ghost" data-act="smithback">Back to campfire</button>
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

function recapHTML() {
  if (!G || G.tutorial) return '';
  const ups = G.deck.filter(c => c.up).length;
  const relics = (G.trinkets || []).map(id => TRINKETS[id].name).join(', ') || 'none';
  return `<div class="recap">
    <p>${LINES[G.line].name} · ${G.deck.length} cards · ${ups} upgraded · floor ${G.floor}${G.challenge ? ' · Hard March' : ''}</p>
    <p>Trinkets: ${relics}</p>
  </div>`;
}

function defeatAnimSrc() {
  const cmdr = (G && G.commander) || 'heroics';
  return 'animations/defeat-' + cmdr + '.mp4';
}

function bindDefeatAnim() {
  const scene = document.getElementById('defeatscene');
  if (!scene) return;
  const video = scene.querySelector('.defeatvideo');
  const settle = () => {
    if (!scene.isConnected) return;
    if (video) video.pause();
    scene.classList.add('settled');
  };
  if (!video) { settle(); return; }
  video.addEventListener('ended', settle);
  video.addEventListener('error', settle);
  if (video.ended) { settle(); return; }
  const play = video.play();
  if (play && play.catch) play.catch(settle);
}

function screenEnd(win) {
  if (!win) {
    return `<div class="screen defeatscene" id="defeatscene">
      <video class="defeatvideo" src="${defeatAnimSrc()}" autoplay muted playsinline></video>
      <div class="defeatveil"></div>
      <h1 class="defeat">DEFEAT</h1>
      <div class="defeatafter">
        <p>${G.tutorial
          ? 'Your commander fell in the practice battle. Try again, or start a real run.'
          : `Your commander fell on floor ${G.floor} (Act ${actOf(Math.max(0, G.floor - 1)) + 1}) with a ${G.deck.length}-card deck.`}</p>
        ${recapHTML()}
        ${soundButtonHTML('btn ghost')}
        <button class="btn big" data-act="${G.tutorial ? 'menu' : 'start'}">${G.tutorial ? 'Back to menu' : 'Try Again'}</button>
      </div>
    </div>`;
  }
  return `<div class="screen">
    <div class="big-emoji">🏆</div>
    <h1>VICTORY</h1>
    <p>${G.tutorial
      ? 'You won the practice battle. Ready for a real run?'
      : `Your commander fell on floor ${G.floor} (Act ${actOf(Math.max(0, G.floor - 1)) + 1}) with a ${G.deck.length}-card deck.`}</p>
    ${recapHTML()}
    <button class="btn big" data-act="${G.tutorial ? 'menu' : 'start'}">${G.tutorial ? 'Back to menu' : 'Try Again'}</button>
  </div>`;
}

function victoryArtSrc() {
  const line = (G && G.line) || 'paladin';
  const cmdr = (G && G.commander) || 'heroics';
  return 'victory/' + line + '-' + cmdr + '.jpg';
}

function victoryAnimSrc() {
  const line = (G && G.line) || 'paladin';
  const cmdr = (G && G.commander) || 'heroics';
  return 'animations/victory-' + line + '-' + cmdr + '.mp4';
}

function actVictoryArtSrc() {
  const line = (G && G.line) || 'paladin';
  const cmdr = (G && G.commander) || 'heroics';
  const act = (G && G.actVictory && G.actVictory.act) || 1;
  return 'victory/act' + act + '-' + line + '-' + cmdr + '.jpg';
}

function screenActVictory() {
  const line = (G && G.line) || 'paladin';
  const cmdr = (G && G.commander) || 'heroics';
  const act = (G && G.actVictory && G.actVictory.act) || 1;
  const bossKey = BOSS_ORDER[act - 1];
  const bossName = (bossKey && ENEMIES[bossKey] && ENEMIES[bossKey].name) || 'the Act boss';
  const caption = act >= RUN.ACTS
    ? 'The Final Act has been Conquered. ' + bossName + ' has fallen.'
    : 'Act ' + act + ' has been Conquered. ' + bossName + ' has fallen.';
  return `<div class="screen victory actvictory">
    <img class="victoryart" src="${actVictoryArtSrc()}" alt="" onerror="this.onerror=null;this.src='victory/${line}-${cmdr}.jpg'">
    <p class="victorycaption">${caption}</p>
    <button class="btn big" data-act="actcontinue">Continue</button>
  </div>`;
}

function bindVictoryAnim() {
  const scene = document.getElementById('victoryscene');
  if (!scene) return;
  const video = scene.querySelector('.victoryvideo');
  const settle = () => {
    if (!scene.isConnected) return;
    if (video) video.pause();
    scene.classList.add('settled');
  };
  if (!video) { settle(); return; }
  video.addEventListener('ended', settle);
  video.addEventListener('error', settle);
  if (video.ended) { settle(); return; }
  const play = video.play();
  if (play && play.catch) play.catch(settle);
}

function screenVictory() {
  const line = (G && G.line) || 'paladin';
  const unlocked = UNLOCK_CARD[line] && META.clears[line] === 1;
  return `<div class="screen victory finalvictory" id="victoryscene">
    <video class="victoryvideo" src="${victoryAnimSrc()}" poster="${victoryArtSrc()}" autoplay muted playsinline></video>
    <div class="victorygold"></div>
    <div class="victoryafter">
      <p class="victorycaption">The Final Act has been Conquered. Your Glory Awaits.</p>
      ${recapHTML()}
      ${unlocked ? `<p>Next ${LINES[line].name} run starts with ${CARDS[UNLOCK_CARD[line]].name}. Hard March is now available.</p>` : ''}
      ${soundButtonHTML('btn ghost')}
      <button class="btn big" data-act="menu">Back to Main Menu</button>
    </div>
  </div>`;
}

function inventoryHTML() {
  const held = G.trinkets || [];
  let trinkets = '';
  for (let i = 0; i < RUN.TRINKET_MAX; i++) {
    const id = held[i];
    if (!id) { trinkets += '<div class="invtrinket empty"></div>'; continue; }
    const t = TRINKETS[id];
    trinkets += `<button type="button" class="invtrinket ${t.kind}" data-invpv="trinket:${id}">${trinketArtHTML(id, 'invart')}<b>${t.name}</b></button>`;
  }
  const carried = G.potions || [];
  let potions = '';
  for (let i = 0; i < RUN.POTION_MAX; i++) {
    const id = carried[i];
    if (!id) { potions += '<div class="invitem empty"></div>'; continue; }
    const p = POTIONS[id];
    potions += `<div class="invitem" data-invpv="potion:${id}">${potionArtHTML(id, 'invart')}<b>${p.name}</b><button class="btn" data-act="drink" data-i="${i}">Use</button></div>`;
  }
  return `<div class="modal inventory">
    <div class="invbox">
      <h2>Inventory</h2>
      <div class="invbody">
        <p>💠 ${G.essence || 0} Temporal Essence</p>
        <h3>Trinkets</h3>
        <div class="invgrid">${trinkets}</div>
        <h3>Usable items</h3>
        <div class="invrow">${potions}</div>
      </div>
      <div class="invpreview" id="invpreview" hidden></div>
      <button class="btn" data-act="closeinventory">Close</button>
    </div>
  </div>`;
}
function hideInvPreview() {
  const box = document.getElementById('invpreview');
  if (box) { box.hidden = true; box.innerHTML = ''; }
}
function showInvPreview(token) {
  const box = document.getElementById('invpreview');
  if (!box || !token) return;
  const parts = token.split(':');
  const kind = parts[0], id = parts[1];
  const item = kind === 'potion' ? POTIONS[id] : TRINKETS[id];
  if (!item) return;
  const tag = kind === 'potion' ? 'Potion' : (item.kind === 'bad' ? 'Burden' : 'Trinket');
  box.innerHTML = `${kind === 'potion' ? potionArtHTML(id, 'previewart') : trinketArtHTML(id, 'previewart')}<b>${item.name}</b><i>${tag}</i><span>${item.text}</span>`;
  box.className = 'invpreview' + (item.kind ? ' ' + item.kind : '');
  box.hidden = false;
}

function modalHTML() {
  const m = G.modal;
  if (m === 'inventory') return inventoryHTML();
  if (m === 'voidchoice') return voidChoiceHTML();
  let cards = [], title = '';
  if (m === 'deck') { cards = G.deck.slice(); title = 'Your Deck'; }
  else if (G.g && (m === 'void0' || m === 'void1')) {
    const s = +m.slice(4);
    cards = G.g.sides[s].void.slice().reverse(); title = (s === 0 ? 'Your' : 'Enemy') + ' Void';
  }
  return `<div class="modal" data-act="closemodal">
    <h2>${title} (${cards.length})</h2>
    <div class="grid">${cards.map(c => plainCardHTML(c)).join('') || '<p>Empty.</p>'}</div>
    <button class="btn ghost">Close</button>
  </div>`;
}

function reactHTML() {
  const mem = (G.g && G.g.reactMem) || 0;
  return `<div class="modal prompt">
    <h2>Leftover Echoes: ${mem}</h2>
    <p>You passed with 2 or more Echoes still on your side. Choose one, or hold nothing back.</p>
    <div class="row">
      <button class="choice" data-act="react" data-kind="draw"><b>Draw 1 card</b><span>Spend leftover Echoes. Draw 1 card.</span></button>
      <button class="choice" data-act="react" data-kind="heal"><b>Heal 2 health</b><span>Spend leftover Echoes. Restore 2 health.</span></button>
      <button class="choice" data-act="react" data-kind=""><b>No reaction</b><span>Keep the enemy turn moving.</span></button>
    </div>
  </div>`;
}

function voidChoiceHTML() {
  const n = G.g.sides[0].void.length;
  return `<div class="modal prompt">
    <h2>Your Void (${n})</h2>
    <p>Void Affection is ready. Return 1 Void card to your hand, then shuffle the rest of the Void back into your deck.</p>
    <div class="row">
      <button class="choice" data-act="voidactivate"><b>Activate Void Affection</b><span>Return 1 card to hand and shuffle the Void into the deck.</span></button>
      <button class="choice" data-act="voidview"><b>View the Void</b><span>Look at the cards without using the ability.</span></button>
    </div>
    <button class="btn ghost" data-act="closemodal">Close</button>
  </div>`;
}

function voidPickHTML() {
  const cards = G.g.sides[0].void;
  return `<div class="modal prompt voidpick">
    <h2>Void Affection</h2>
    <p>Choose 1 card to return to your hand. The rest of the Void will shuffle back into your deck.</p>
    <div class="grid">${cards.map((c, i) => `<button type="button" class="voidpickcard" data-act="voidpick" data-i="${i}">${plainCardHTML(c)}</button>`).join('')}</div>
    <button class="btn ghost" data-act="voidskip">Cancel</button>
  </div>`;
}

function promptHTML() {
  const p = G.ui.prompt, g = G.g;
  const atk = p.attacker, pa = power(atk);
  if (p.kind === 'sacrifice') {
    const saved = g.sides[0].field[p.targetIdx];
    const sName = saved ? def(saved).name : 'your champion or ally';
    return `<div class="modal prompt">
      <h2>${def(atk).icon} ${def(atk).name} (${pa}) attacks ${sName}!</h2>
      <p>Heroic Sacrifice: take ${pa} damage to save ${sName}. The saved unit instantly untaps.</p>
      <div class="row">
        <button class="choice" data-act="sacrifice" data-yes="1"><div style="font-size:2rem">🛡️</div><b>Heroic Sacrifice</b><span>Take ${pa} damage and untap ${sName}</span></button>
        <button class="choice" data-act="sacrifice" data-yes="0"><div style="font-size:2rem">💥</div><b>Let the attack land</b><span>${sName} fights ${def(atk).name}</span></button>
      </div>
    </div>`;
  }
  const btns = p.cands.map(i => {
    const c = g.sides[0].field[i], pc = power(c);
    const result = pc > pa ? 'wins' : pc < pa ? 'loses' : 'trade';
    return `<button class="choice" data-act="block" data-i="${i}"><div style="font-size:2rem">${def(c).icon}</div><b>${def(c).name} (${pc})</b><span>${result} the fight</span></button>`;
  }).join('');
  return `<div class="modal prompt">
    <h2>${def(atk).icon} ${def(atk).name} (${pa}) attacks your commander!</h2>
    <p>Block with a Guard champion or ally, or take ${pa} damage.</p>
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
  return cardHTML(id, { size: opts.size || 'pv', power: opts.power, up: !!opts.up });
}

// "Evolve 2 from Recruit" line shown on evolution cards
function evoTag(d) {
  return d.evolveFrom ? `<div class="c-evo">Evolve from ${CARDS[d.evolveFrom].name} for a cost of ${d.evolveCost}</div>` : '';
}

function showPV() {}

// Keep the battle inspect box beside that side's deck and void, on any screen size.
function placeInventory() {
  if (!G || G.modal !== 'inventory') return;
  const box = document.querySelector('.modal.inventory .invbox');
  const board = document.querySelector('.board');
  if (!box || !board) return;
  const br = board.getBoundingClientRect();
  const w = box.offsetWidth, h = box.offsetHeight;
  let left = br.left + (br.width - w) / 2;
  let top = br.top + (br.height - h) / 2;
  if (left < 8) left = 8;
  if (top < 8) top = 8;
  if (left + w > window.innerWidth - 8) left = Math.max(8, window.innerWidth - 8 - w);
  if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - 8 - h);
  box.style.left = Math.round(left) + 'px';
  box.style.top = Math.round(top) + 'px';
}

function placeBattleInspect() {
  if (!G || G.screen !== 'combat' || !G.inspect) return;
  const box = document.querySelector('.modal.inspect:not(.gloss) .ibody');
  if (!box) return;
  const side = G.inspect.side != null ? G.inspect.side : 0;
  const deck = document.querySelector('[data-fx="deck' + side + '"] .zone');
  const voidEl = document.querySelector('[data-act="void"][data-s="' + side + '"] .zone');
  if (!deck || !voidEl) return;
  const dr = deck.getBoundingClientRect();
  const vr = voidEl.getBoundingClientRect();
  const zoneLeft = Math.min(dr.left, vr.left);
  const zoneRight = Math.max(dr.right, vr.right);
  const zoneTop = Math.min(dr.top, vr.top);
  const zoneBot = Math.max(dr.bottom, vr.bottom);
  const w = box.offsetWidth, h = box.offsetHeight, gap = 12;
  let left = zoneRight + gap;
  if (left + w > window.innerWidth - 8) left = zoneLeft - gap - w;
  if (left < 8) left = 8;
  if (left + w > window.innerWidth - 8) left = Math.max(8, window.innerWidth - 8 - w);
  let top = (zoneTop + zoneBot) / 2 - h / 2;
  if (top < 8) top = 8;
  if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - 8 - h);
  box.style.left = left + 'px';
  box.style.top = top + 'px';
}

// Keep the tutorial lesson beside the memory gauge, clear of the hand and the side panel.
function placeCoach() {
  const coach = document.querySelector('.coach');
  const cells = document.querySelector('.gcells') || document.querySelector('.gauge');
  if (!coach || !cells) return;
  const cr = cells.getBoundingClientRect();
  const rightEdge = window.innerWidth;
  const w = coach.offsetWidth, h = coach.offsetHeight, gap = 16;
  let left = cr.left - gap - w;
  if (left < 12) {
    left = cr.right + gap;
    if (left + w > rightEdge - 12) left = Math.max(12, rightEdge - 12 - w);
  }
  let top = Math.round(cr.top + cr.height / 2 - h / 2);
  const hand = document.querySelector('.handwrap');
  const floor = hand ? hand.getBoundingClientRect().top - 10 : window.innerHeight - 10;
  if (top + h > floor) top = floor - h;
  if ($side && $side.style.display !== 'none') {
    const sr = $side.getBoundingClientRect();
    if (sr.width && left < sr.right && left + w > sr.left && top + h > sr.top - 8) top = sr.top - 8 - h;
  }
  if (top < 46) top = 46;
  coach.style.left = Math.round(left) + 'px';
  coach.style.top = top + 'px';
}

function inspectHTML(ins) {
  ins = ins || (G && G.inspect);
  if (!ins) return '';
  const g = G && G.g;
  let champ = null, id = ins.id;
  if (ins.side != null) {
    champ = g && g.sides[ins.side].field[ins.idx];
    if (!champ) { if (G) G.inspect = null; else MENU_INSPECT = null; return ''; }
    id = champ.card.id;
  }
  const d = CARDS[id];
  let body = '';
  if (champ) {
    const eq = champ.equips.map(e => CARDS[e.id]);
    const eqPow = champ.equips.reduce((n, e) => n + equipPower(e), 0);
    const kws = [];
    [d].concat(eq).forEach(c => (c.keywords || []).forEach(k => { if (!kws.includes(k)) kws.push(k); }));
    const unit = typeLabel(d) === 'Ally' ? 'ally' : 'champion';
    const owner = ins.side === 0 ? 'Your ' + unit : 'Enemy ' + unit;
    const state = [champ.suspended ? '💤 Suspended' : '✅ Active', champ.sick ? '🌱 Summoning sick' : ''].filter(Boolean).join(' &nbsp;·&nbsp; ');
    body = `
      <div class="istate">${owner} &nbsp;·&nbsp; ${state}</div>
      <div class="ibig">${bigCardHTML(id, { power: power(champ), size: 'xl', up: !!champ.card.up })}</div>
      <div class="ipower">Power: <b>${cardView(id, champ.card.up).power}</b> base${eqPow ? ` + <b>${eqPow}</b> equipment` : ''}${champ.buff ? ` + <b>${champ.buff}</b> this turn` : ''} = <b class="tot">${power(champ)}</b></div>
      ${kws.length ? `<div class="ikw">${kws.map(k => `<div>${KW_HELP[k]}</div>`).join('')}</div>` : ''}
      ${(champ.sources || []).length ? `<div class="istack">
        <div class="ilabel">Evolved from (stacked underneath)</div>
        <div class="irow">${champ.sources.map(s => `
          <div class="iattach src">
            <div class="ilink">▲ under ${d.name}</div>
            ${bigCardHTML(s.id, { size: 'md', up: !!s.up })}
            <div class="ieffects"><div>Stage ${cap(CARDS[s.id].stage || 'card')}. Goes to the Void if this champion is destroyed.</div></div>
          </div>`).join('')}</div>
      </div>` : ''}
      <div class="istack">
        <div class="ilabel">Attached cards (${eq.length}/${RULES.EQUIP_MAX})</div>
        ${eq.length ? `<div class="irow">${champ.equips.map((e, i) => `
          <div class="iattach">
            <div class="ilink">▲ under ${d.name}</div>
            ${bigCardHTML(e.id, { size: 'md', up: !!e.up })}
            <div class="ieffects">${effectLines(CARDS[e.id]).map(l => `<div>${l}</div>`).join('')}</div>
          </div>`).join('')}</div>`
          : `<div class="inone">Nothing is attached to this ${unit}.</div>`}
      </div>`;
  } else {
    body = `<div class="ibig">${bigCardHTML(id, { size: 'xl', up: !!ins.up })}</div>
      ${(d.keywords || []).length ? `<div class="ikw">${d.keywords.map(k => `<div>${KW_HELP[k]}</div>`).join('')}</div>` : ''}`;
  }
  const gloss = !G && GLOSSARY;
  return `<div class="modal inspect${gloss ? ' gloss' : ''}" data-act="closeinspect">
    <div class="ibody" data-act="noop">${body}<button class="btn ghost" data-act="closeinspect">Close (Esc)</button></div>
  </div>`;
}

// Plain-language list of what an attached card does for its champion or ally.
function effectLines(d) {
  const out = [];
  if (d.power) out.push(`<b>+${d.power} Power</b> to the champion or ally`);
  (d.keywords || []).forEach(k => out.push('Grants ' + KW_HELP[k]));
  // triggered effects: spell out when they fire
  const text = (d.text || '').replace(/^\+\d+ Power\.\s*/, '').replace(/^Guard\.\s*/, '').replace(/^Evasive\.\s*/, '');
  if (d.onAttack) out.push('<i>When the champion or ally attacks:</i> ' + text.replace(/^On attack:\s*/i, ''));
  else if (d.onHitCommander) out.push('<i>When the champion or ally damages a commander:</i> ' + text.replace(/^.*?commander:\s*/i, ''));
  else if (d.onDestroy) out.push('<i>When the champion or ally is destroyed:</i> ' + text.replace(/^When destroyed:\s*/i, ''));
  return out;
}

document.addEventListener('mouseover', ev => {
  const inv = ev.target.closest('[data-invpv]');
  if (inv) { showInvPreview(inv.dataset.invpv); return; }
  const chip = ev.target.closest('.chip[data-pv]');
  if (chip) { showChipPop(chip); return; }
  const abil = ev.target.closest('.abilbox');
  if (abil) { showAbilityPop(abil); return; }
});
document.addEventListener('mouseout', ev => {
  const inv = ev.target.closest && ev.target.closest('[data-invpv]');
  if (inv) {
    if (ev.relatedTarget && inv.contains(ev.relatedTarget)) return;
    hideInvPreview();
  }
  const chip = ev.target.closest && ev.target.closest('.chip[data-pv]');
  if (chip) {
    if (!(ev.relatedTarget && chip.contains(ev.relatedTarget))) hideChipPop();
  }
  const abil = ev.target.closest && ev.target.closest('.abilbox');
  if (!abil) return;
  if (ev.relatedTarget && abil.contains(ev.relatedTarget)) return;
  hideAbilityPop();
});

/* ---------------- Drag cards from hand onto the field ---------------- */
let cardDrag = null;
let suppressClick = false;

function canDragHand(hi) {
  if (!G || G.screen !== 'combat' || !isMyTurn() || G.ui.busy || G.modal || G.inspect) return false;
  if (!coachAllowsHand(hi)) return false;
  if (coachOn() && coachStep().wait === 'cancel') return false;
  const inst = G.g.sides[0].hand[hi];
  if (!inst) return false;
  return canPlay(G.g, 0, hi).ok || evolveTargets(G.g, 0, hi).length > 0;
}

function clearDropMarks() {
  $app.querySelectorAll('.cell.dropok, .cell.dropover').forEach(el => el.classList.remove('dropok', 'dropover'));
  const board = $app.querySelector('.board');
  if (board) board.classList.remove('spelldrop', 'spellover');
}

function markDropZones(hi) {
  clearDropMarks();
  const d = CARDS[G.g.sides[0].hand[hi].id];
  const can = canPlay(G.g, 0, hi).ok;
  if (d.type === 'champion') {
    const evo = evolveTargets(G.g, 0, hi);
    for (let i = 0; i < 4; i++) {
      const cell = $app.querySelector('.row.mine .cell[data-s="0"][data-i="' + i + '"]');
      if (!cell) continue;
      const empty = !G.g.sides[0].field[i];
      if ((empty && can) || evo.indexOf(i) >= 0 || (!empty && canReplace(G.g, 0, hi) && evo.indexOf(i) < 0)) cell.classList.add('dropok');
    }
    return;
  }
  const targets = targetsFor(G.g, 0, d);
  if (targets) {
    targets.forEach(t => {
      const cell = $app.querySelector('.cell[data-s="' + t.s + '"][data-i="' + t.i + '"]');
      if (cell) cell.classList.add('dropok');
    });
    return;
  }
  if (d.type === 'spell' && can) {
    const board = $app.querySelector('.board');
    if (board) board.classList.add('spelldrop');
  }
}

function pointInRect(x, y, r) {
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}

function dropCellAt(x, y) {
  // Use the slot box, not the element under the cursor. The hand can sit in front of the bottom row.
  const cells = document.querySelectorAll('.board .cell[data-s][data-i]');
  for (const cell of cells) {
    if (pointInRect(x, y, cell.getBoundingClientRect())) return { s: +cell.dataset.s, i: +cell.dataset.i };
  }
  return null;
}

function spellDropAt(x, y) {
  const cards = document.querySelectorAll('.hand .hc');
  for (const card of cards) {
    if (pointInRect(x, y, card.getBoundingClientRect())) return false;
  }
  const board = document.querySelector('.board');
  return !!(board && pointInRect(x, y, board.getBoundingClientRect()));
}

function moveDragCard(x, y) {
  if (!cardDrag || !cardDrag.ghost) return;
  cardDrag.ghost.style.left = x + 'px';
  cardDrag.ghost.style.top = y + 'px';
  $app.querySelectorAll('.cell.dropover').forEach(el => el.classList.remove('dropover'));
  const board = $app.querySelector('.board');
  if (board) board.classList.remove('spellover');
  cardDrag.over = null;
  hideReplacePop();
  const d = CARDS[G.g.sides[0].hand[cardDrag.hi].id];
  if (d.type === 'spell' && !targetsFor(G.g, 0, d)) {
    if (spellDropAt(x, y) && board) {
      board.classList.add('spellover');
      cardDrag.over = 'field';
    }
    return;
  }
  const hit = dropCellAt(x, y);
  if (!hit) return;
  const cell = $app.querySelector('.cell[data-s="' + hit.s + '"][data-i="' + hit.i + '"]');
  if (cell && cell.classList.contains('dropok')) {
    cell.classList.add('dropover');
    cardDrag.over = hit;
    const occupant = hit.s === 0 ? G.g.sides[0].field[hit.i] : null;
    if (d.type === 'champion' && occupant && canReplace(G.g, 0, cardDrag.hi) && evolveTargets(G.g, 0, cardDrag.hi).indexOf(hit.i) < 0) {
      const box = cell.getBoundingClientRect();
      showReplacePop(replacePopHTML(CARDS[occupant.card.id].name), box.right + 88, box.top + box.height / 2, true);
    }
  }
}

function beginCardDrag(hi, card, x, y) {
  cardDrag.moved = true;
  document.body.classList.add('carddrag');
  card.classList.add('dragging');
  const ghost = card.cloneNode(true);
  ghost.classList.add('dragcard');
  ghost.classList.remove('dragging', 'selected', 'dim');
  ghost.style.left = x + 'px';
  ghost.style.top = y + 'px';
  ghost.style.width = card.offsetWidth + 'px';
  ghost.style.height = card.offsetHeight + 'px';
  document.body.appendChild(ghost);
  cardDrag.ghost = ghost;
  markDropZones(hi);
}

function finishCardDrag(x, y) {
  const drag = cardDrag;
  cardDrag = null;
  document.body.classList.remove('carddrag');
  clearDropMarks();
  if (!drag) return;
  if (drag.card) drag.card.classList.remove('dragging');
  if (drag.ghost && drag.ghost.parentNode) drag.ghost.remove();
  hideReplacePop();
  if (!drag.moved) return;
  suppressClick = true;
  setTimeout(function () { suppressClick = false; }, 80);
  if (!canDragHand(drag.hi)) return;
  const d = CARDS[G.g.sides[0].hand[drag.hi].id];
  if (d.type === 'champion') {
    let hit = dropCellAt(x, y);
    if ((!hit || hit.s !== 0) && drag.over && drag.over.s === 0) hit = drag.over;
    if (!hit || hit.s !== 0) return;
    if (evolveTargets(G.g, 0, drag.hi).indexOf(hit.i) >= 0) { doEvolve(drag.hi, hit.i); return; }
    if (coachOn() && coachStep().wait === 'evolve') return;
    if (coachOn() && coachStep().wait === 'replace' && !G.g.sides[0].field[hit.i]) return;
    if (!G.g.sides[0].field[hit.i] && canPlay(G.g, 0, drag.hi).ok) doPlay(drag.hi, { s: 0, i: hit.i });
    else if (G.g.sides[0].field[hit.i] && canReplace(G.g, 0, drag.hi)) doPlay(drag.hi, { s: 0, i: hit.i });
    return;
  }
  const targets = targetsFor(G.g, 0, d);
  if (targets) {
    let hit = dropCellAt(x, y);
    if (!hit && drag.over && drag.over.s != null) hit = drag.over;
    if (!hit) return;
    if (targets.some(t => t.s === hit.s && t.i === hit.i)) doPlay(drag.hi, hit);
    return;
  }
  if (d.type === 'spell' && (spellDropAt(x, y) || drag.over === 'field')) doPlay(drag.hi, null);
}

$app.addEventListener('mousedown', ev => {
  if (ev.button !== 0) return;
  const card = ev.target.closest('[data-act="hand"]');
  if (!card) return;
  const hi = +card.dataset.i;
  if (!canDragHand(hi)) return;
  ev.preventDefault();
  cardDrag = { hi: hi, card: card, x: ev.clientX, y: ev.clientY, moved: false, ghost: null, over: null };
});

document.addEventListener('mousemove', ev => {
  if (!cardDrag) return;
  const dx = ev.clientX - cardDrag.x, dy = ev.clientY - cardDrag.y;
  if (!cardDrag.moved && dx * dx + dy * dy < 36) return;
  if (!cardDrag.moved) beginCardDrag(cardDrag.hi, cardDrag.card, ev.clientX, ev.clientY);
  moveDragCard(ev.clientX, ev.clientY);
});

document.addEventListener('mouseup', ev => {
  if (!cardDrag) return;
  finishCardDrag(ev.clientX, ev.clientY);
});

/* ---------------- Input ---------------- */
$app.addEventListener('click', ev => {
  if (suppressClick) { suppressClick = false; ev.preventDefault(); ev.stopPropagation(); return; }
  if (ev.target.closest('.soundbox') && !ev.target.closest('.soundbox [data-act]')) return;
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  switch (act) {
    case 'start':
      if (hasRunSave() && !confirm('Start a new run? Your saved run will be replaced once the new run begins.')) break;
      showPick(false);
      break;
    case 'continue': continueRun(); break;
    case 'tutorial': showPick(true); break;
    case 'glossary': showGlossary(); break;
    case 'menu': leaveToMenu(); break;
    case 'actcontinue':
      if (!G || !G.actVictory) break;
      if (G.actVictory.final) {
        G.actVictory = null;
        G.screen = 'victory';
      } else {
        G.actVictory = null;
        G.screen = 'draft';
      }
      render();
      break;
    case 'mute': SOUND_OPEN = true; sfx('click'); render(); break;
    case 'closesound': SOUND_OPEN = false; render(); break;
    case 'togglemute':
      if (typeof SFX !== 'undefined') {
        if (SFX.muted() || (SFX.sfxVolume() <= 0 && SFX.musicVolume() <= 0)) {
          if (SFX.sfxVolume() <= 0) SFX.setSfxVolume(1);
          if (SFX.musicVolume() <= 0) SFX.setMusicVolume(1);
          SFX.setMuted(false);
        } else SFX.toggle();
      }
      if (typeof MUSIC !== 'undefined') MUSIC.syncMute();
      sfx('click');
      render();
      break;
    case 'challenge': META.challenge = !META.challenge; saveMeta(); render(); break;
    case 'tutochoose': showCommanderPick(el.dataset.line); break;
    case 'choosecmdr':
      if (TUTORIAL) startTutorial(PENDING_LINE, el.dataset.cmdr);
      else newRun(PENDING_LINE, el.dataset.cmdr);
      break;
    case 'backchamp': showPick(TUTORIAL); break;
    case 'glosstab': GLOSSARY.tab = el.dataset.tab; MENU_INSPECT = null; render(); break;
    case 'coachnext': coachNext(); render(); break;
    case 'coachskip': if (G) G.coach = null; render(); break;
    case 'choose': showCommanderPick(el.dataset.line); break;
    case 'abil':
      if (el.dataset.abil === 'void') openVoidAffectionChoice();
      break;
    case 'voidactivate':
      if (!G.ui || !voidAffectionReady(G.g, 0)) { G.modal = null; render(); break; }
      G.modal = null;
      G.ui.voidPick = true;
      render();
      break;
    case 'voidview': G.modal = 'void0'; render(); break;
    case 'voidpick': activateVoidAffection(+el.dataset.i); break;
    case 'voidskip':
      if (G.ui) G.ui.voidPick = null;
      G.modal = voidAffectionReady(G.g, 0) ? 'voidchoice' : null;
      render();
      break;
    case 'sacrifice': {
      const p = G.ui.prompt; G.ui.prompt = null; render(); p.resolve(el.dataset.yes === '1'); break;
    }
    case 'restart':
      if (!confirm(G.tutorial ? 'Leave the tutorial?' : 'Abandon this run?')) break;
      if (!G.tutorial) clearRunSave();
      showTitle();
      break;
    case 'node': enterNode(+el.dataset.f, +el.dataset.i); break;
    case 'hand': clickHand(+el.dataset.i); break;
    case 'slot': clickSlot(+el.dataset.s, +el.dataset.i); break;
    case 'cmdr': clickCommander(+el.dataset.s); break;
    case 'foespeed':
      if (coachOn() && coachStep().wait === 'foespeed') { FOE_FAST = true; coachAdvance('foespeed'); render(); break; }
      FOE_FAST = !FOE_FAST; render(); break;
    case 'pass': passTurn(); break;
    case 'void':
      if (+el.dataset.s === 0 && G.commander === 'void' && voidAffectionReady(G.g, 0)) openVoidAffectionChoice();
      else { G.modal = 'void' + el.dataset.s; render(); }
      break;
    case 'viewdeck': G.modal = 'deck'; render(); break;
    case 'inventory': G.modal = 'inventory'; render(); break;
    case 'closeinventory': G.modal = null; render(); break;
    case 'closemodal': G.modal = null; render(); break;
    case 'noop': break;
    case 'closeinspect': if (G) G.inspect = null; MENU_INSPECT = null; render(); break;
    case 'beginattack': beginAttack(+el.dataset.i); break;
    case 'block': {
      const p = G.ui.prompt; G.ui.prompt = null; render(); p.resolve(+el.dataset.i < 0 ? null : +el.dataset.i); break;
    }
    case 'react': {
      const r = G.ui.react; G.ui.react = null; render(); r.resolve(el.dataset.kind || null); break;
    }
    case 'take': G.deck.push(mkInst(el.dataset.id)); G.reward = null; G.screen = 'map'; render(); break;
    case 'skip': G.reward = null; G.screen = 'map'; render(); break;
    case 'rest': G.p.life = Math.min(G.p.maxLife, G.p.life + restHealAmount()); G.screen = 'map'; render(); break;
    case 'eventpick': resolveEvent(+el.dataset.i); break;
    case 'eventcard': resolveEventCard(+el.dataset.uid); break;
    case 'eventcancelpick': G.event.pick = null; G.event.pending = null; render(); break;
    case 'eventleave': G.event = null; G.screen = 'map'; render(); break;
    case 'shopleave': G.shop = null; G.screen = 'map'; render(); break;
    case 'drink': usePotion(+el.dataset.i); break;
    case 'buycard': {
      const item = G.shop.cards[+el.dataset.i];
      if (!item || item.sold) break;
      if (G.essence < item.price) { showToast('Not enough Temporal Essence'); break; }
      G.essence -= item.price; item.sold = true; G.deck.push(mkInst(item.id)); render(); break;
    }
    case 'buytrinket': {
      const item = G.shop.trinkets[+el.dataset.i];
      if (!item || item.sold || hasTrinket(item.id) || TRINKETS[item.id].kind !== 'good') break;
      if (G.trinkets.length >= RUN.TRINKET_MAX) { showToast('You can carry only ' + RUN.TRINKET_MAX + ' trinkets'); break; }
      if (G.essence < item.price) { showToast('Not enough Temporal Essence'); break; }
      G.essence -= item.price; item.sold = true; grantTrinket(item.id); render(); break;
    }
    case 'buypotion': {
      const item = G.shop.potions[+el.dataset.i];
      if (!item || item.sold) break;
      if (G.potions.length >= RUN.POTION_MAX) { showToast('You can carry only ' + RUN.POTION_MAX + ' potions'); break; }
      if (G.essence < item.price) { showToast('Not enough Temporal Essence'); break; }
      G.essence -= item.price; item.sold = true; G.potions.push(item.id); render(); break;
    }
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
    case 'smithopen': G.screen = 'smith'; render(); break;
    case 'smithback': G.screen = 'rest'; render(); break;
    case 'smith': {
      const card = G.deck.find(c => c.uid === +el.dataset.uid);
      if (!card) break;
      if (card.up) { showToast('That card is already upgraded'); break; }
      card.up = true;
      sfx('upgrade');
      G.screen = 'map';
      render();
      break;
    }
  }
});

// Right-click cancels a selected card or a declared attack. Otherwise it inspects the card.
$app.addEventListener('contextmenu', ev => {
  if (G && G.screen === 'combat' && G.ui && !G.inspect && !G.modal && (G.ui.sel !== null || G.ui.atk !== null)) {
    ev.preventDefault();
    const hadSel = G.ui.sel !== null;
    clearSel();
    hideReplacePop();
    if (hadSel && coachOn() && coachStep().wait === 'cancel') coachAdvance('cancel');
    render();
    return;
  }
  const el = ev.target.closest('[data-pv]');
  if (!el) return;
  ev.preventDefault();
  const cell = el.closest('.cell[data-s]');
  const pv = (el.dataset.pv || '').split('|');
  const ins = (cell && el === cell && G) ? { side: +cell.dataset.s, idx: +cell.dataset.i } : { id: pv[0], up: pv[1] === '1' };
  if (G) { G.inspect = ins; coachAdvance('inspect'); } else MENU_INSPECT = ins;
  render();
});

document.addEventListener('input', ev => {
  if (ev.target.id !== 'gloss-search' || !GLOSSARY) return;
  GLOSSARY.q = ev.target.value;
  const box = document.getElementById('gloss-results');
  if (box) { box.innerHTML = glossaryGridHTML(); fitCardNames(box); }
  const line = document.querySelector('.glosscountline');
  const n = glossaryEntries(GLOSSARY.tab).length;
  if (line) line.textContent = n + ' card' + (n === 1 ? '' : 's') + '. Hover a card to enlarge it, right-click to inspect.';
});

document.addEventListener('input', ev => {
  if (!ev.target || typeof SFX === 'undefined') return;
  const value = (+ev.target.value || 0) / 100;
  if (ev.target.id === 'sfxvol') SFX.setSfxVolume(value);
  else if (ev.target.id === 'musicvol') SFX.setMusicVolume(value);
  else return;
  if (typeof MUSIC !== 'undefined') MUSIC.syncMute();
  syncSoundUI();
});

document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && SOUND_OPEN) { SOUND_OPEN = false; render(); return; }
  if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) {
    if (ev.key === 'Escape' && GLOSSARY) { showTitle(); }
    return;
  }
  if (!G) {
    if (ev.key === 'Escape' && MENU_INSPECT) { MENU_INSPECT = null; render(); }
    return;
  }
  if (ev.key === 'Escape' && G.inspect) { G.inspect = null; render(); return; }
  if (G.screen !== 'combat') return;
  if (G.inspect) return;
  if (ev.key === 'e' || ev.key === 'E') passTurn();
  if (ev.key === 'Escape') { if (G.modal) G.modal = null; else clearSel(); render(); }
  const n = parseInt(ev.key, 10);
  if (n >= 1 && n <= 9 && G.g.sides[0].hand[n - 1] && !G.modal) clickHand(n - 1);
});

let resizeFrame;
window.addEventListener('resize', function () {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(function () {
    const board = $app.querySelector('.board');
    if (board) fitCardNames(board);
    placeSide(); placeBattleInspect(); placeCoach(); placeInventory(); fitMap();
  });
});

window.addEventListener('pagehide', saveRun);
render();
