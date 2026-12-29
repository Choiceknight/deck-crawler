// Headless balance simulation (AI pilots both sides).
//   node sim.js [games = 100]              every enemy/boss vs each line's STARTING deck
//   node sim.js run [runs = 100]           whole runs: map, rewards, campfire drafts, bosses (random-ish drafting)
//   node sim.js bossdeck [games = 100]     bosses vs each line with a typical mid-run deck (starting deck + N drafted cards)
const fs = require('fs');
const vm = require('vm');
['engine.js', 'cards.js', 'linecards.js', 'ai.js', 'run.js'].forEach(f => vm.runInThisContext(fs.readFileSync(__dirname + '/' + f, 'utf8'), { filename: f }));

function runGame(playerCfg, enemyCfg) {
  const g = newGame(playerCfg, enemyCfg);
  let guard = 0;
  while (!g.over && guard++ < 4000) {
    const s = g.turn;
    const a = AI.next(g, s);
    if (a.type === 'pass') pass(g, s);
    else if (a.type === 'play') { if (!playCard(g, s, a.hi, a.target).ok) pass(g, s); }
    else if (a.type === 'evolve') { if (!evolveCard(g, s, a.hi, a.slot).ok) pass(g, s); }
    else if (a.type === 'attack') {
      let blk = null;
      if (a.target.kind === 'commander') blk = AI.chooseBlock(g, 1 - s, g.sides[s].field[a.ci]);
      attack(g, s, a.ci, a.target, blk);
    }
    else if (a.type === 'decree') { if (!useImperialDecree(g, s)) pass(g, s); }
    g.events = [];
  }
  return g;
}

function enemyCfg(key, scale) {
  const e = ENEMIES[key], life = Math.round(e.life * (scale || 1));
  const ab = typeof BOSS_ABILITIES !== 'undefined' ? BOSS_ABILITIES[key] : null;
  return { name: e.name, icon: e.icon, life, maxLife: life, aggr: e.aggr, deck: e.deck.map(mkInst), bossAbility: ab ? ab.id : null };
}
function playerCfg(deckIds, life, maxLife) {
  const start = RUN.START_LIFE;
  return { name: 'You', icon: '🧙', life: life || start, maxLife: maxLife || start, aggr: 1.0, deck: deckIds.map(mkInst) };
}

const RV = { rare: 3, uncommon: 2, common: 1 };
// 'smart' policy: take the rarest cards, and skip reward cards that would only dilute a lean deck
function bestPicks(ids, n, minRarity) { return ids.slice().sort((a, b) => RV[CARDS[b].rarity] - RV[CARDS[a].rarity] + (Math.random() - 0.5) * 0.9).filter(id => RV[CARDS[id].rarity] >= (minRarity || 0)).slice(0, n); }
const SMART = process.argv.includes('smart');
const mode = process.argv[2];
const lines = Object.keys(LINES);
const pct = (w, n) => (100 * w / n).toFixed(0) + '%';

if (mode === 'run') {
  // ---- whole-run simulation. Policy: random node choice, take a random reward card, campfire = rest if hurt else recruit.
  const N = +process.argv[3] || 100;
  console.log('Whole runs, ' + N + ' per line. Player draft policy: ' + (SMART ? 'smart-ish (rarest cards, skips weak rewards)' : 'random picks (a human should do better)') + '.');
  lines.forEach(line => {
    const bossWins = [0, 0, 0, 0], bossSeen = [0, 0, 0, 0];
    let clears = 0, deckSum = 0, floorSum = 0;
    for (let r = 0; r < N; r++) {
      const map = genMap();
      let deck = startDeckFor(line).slice(), life = RUN.START_LIFE, maxLife = RUN.START_LIFE, last = null, lastEnemy = null, dead = false, f;
      for (f = 0; f < RUN.FLOORS && !dead; f++) {
        // choose a node: prefer reachable, random
        let opts = map[f].map((n, i) => i).filter(i => map[f].length === 1 || f === 0 || map[f - 1].length === 1 || last === null || Math.abs(i - last) <= 1);
        const i = rpick(opts); last = i;
        const node = map[f][i];
        if (node.type === 'rest') {
          if (life < maxLife * 0.6) life = Math.min(maxLife, life + Math.floor(maxLife * RUN.REST_PCT));
          else { const d = rollDraft(line, 'camp'); const picks = SMART ? bestPicks(d, RUN.DRAFT_PICKS, 2) : d.slice().sort(() => Math.random() - 0.5).slice(0, RUN.DRAFT_PICKS); deck = deck.concat(picks); }
          continue;
        }
        if (node.type === 'event' || node.type === 'shop') continue;
        const enc = encounterFor(node.type, f, node, lastEnemy);
        lastEnemy = enc.key;
        const g = runGame(playerCfg(deck, life, maxLife), enemyCfg(enc.key, enc.scale));
        const act = actOf(f);
        if (node.type === 'boss') bossSeen[act]++;
        if (g.winner !== 0) { dead = true; break; }
        life = Math.max(1, g.sides[0].life);
        if (node.type === 'boss') {
          bossWins[act]++;
          maxLife += RUN.BOSS_MAXLIFE; life = Math.min(maxLife, life + Math.floor(maxLife * RUN.BOSS_HEAL_PCT));
          const bd = rollDraft(line, 'boss'); deck = deck.concat(SMART ? bestPicks(bd, RUN.DRAFT_PICKS, 2) : bd.sort(() => Math.random() - 0.5).slice(0, RUN.DRAFT_PICKS));
        } else {
          if (node.type === 'elite') { maxLife += RUN.ELITE_MAXLIFE; life += RUN.ELITE_MAXLIFE; } else life = Math.min(maxLife, life + RUN.FIGHT_HEAL);
          const rw = rollReward(line, node.type === 'elite');
          if (rw.length) { if (SMART) { const bp = bestPicks(rw, 1, 2); if (bp.length && deck.length < 28) deck.push(bp[0]); } else deck.push(rpick(rw)); }
        }
      }
      if (!dead) clears++;
      deckSum += deck.length; floorSum += Math.min(f + 1, RUN.FLOORS);
    }
    console.log(line.padEnd(10) + ' clear ' + pct(clears, N).padEnd(5) + ' | boss1 ' + pct(bossWins[0], bossSeen[0] || 1).padEnd(5) + ' boss2 ' + pct(bossWins[1], bossSeen[1] || 1).padEnd(5) +
      ' boss3 ' + pct(bossWins[2], bossSeen[2] || 1).padEnd(5) + ' boss4 ' + pct(bossWins[3], bossSeen[3] || 1).padEnd(5) +
      ' | reached boss: ' + bossSeen.join('/') + ' | avg deck ' + (deckSum / N).toFixed(0) + ', avg floors ' + (floorSum / N).toFixed(1));
  });
} else if (mode === 'bossdeck') {
  const N = +process.argv[3] || 100;
  console.log('Bosses vs a mid-run deck (starting deck + extra generic cards by act), ' + N + ' games each. 60/68/76/84 life.');
  const extra = [4, 10, 16, 22], lifeByAct = [60, 68, 76, 84];
  BOSS_ORDER.forEach((key, act) => {
    const row = lines.map(line => {
      let w = 0;
      for (let i = 0; i < N; i++) {
        let deck = startDeckFor(line).slice();
        const pool = genericPool(line);
        for (let k = 0; k < extra[act]; k++) deck.push(rollOne(pool, RARITY_WEIGHTS.camp, []));
        const g = runGame(playerCfg(deck, lifeByAct[act], lifeByAct[act]), enemyCfg(key, 1));
        if (g.winner === 0) w++;
      }
      return pct(w, N).padEnd(7);
    });
    console.log(('act ' + (act + 1) + ' ' + ENEMIES[key].name).padEnd(34) + lines.map((l, i) => l + ' ' + row[i]).join(' '));
  });
} else {
  const N = +mode || 100;
  console.log('Starting decks (AI pilot), ' + N + ' games per line, ' + RUN.START_LIFE + ' life. Enemy life scaling not applied.');
  console.log('tier   enemy                         ' + lines.map(l => l.padEnd(9)).join('') + ' avg   turns');
  Object.keys(ENEMIES).forEach(key => {
    const rates = [];
    let turns = 0, total = 0;
    lines.forEach(line => {
      let wins = 0;
      for (let i = 0; i < N; i++) {
        const g = runGame(playerCfg(startDeckFor(line), RUN.START_LIFE, RUN.START_LIFE), enemyCfg(key));
        if (g.winner === 0) wins++;
        turns += g.turnNo; total++;
      }
      rates.push(100 * wins / N);
    });
    const e = ENEMIES[key], avg = rates.reduce((a, b) => a + b, 0) / rates.length;
    console.log((e.tier + '      ').slice(0, 6) + ' ' + (e.name + '                              ').slice(0, 29) + ' ' +
      rates.map(r => (r.toFixed(0) + '%').padEnd(9)).join('') + (avg.toFixed(0) + '%').padEnd(6) + (turns / total).toFixed(1));
  });
}
