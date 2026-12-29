'use strict';

/* =========================================================
   Card data. Everything balance-related lives here.

   champion : cost, power, keywords ['guard','evasive','return'], triggers
              onPlay / onAttack / onHitCommander / onDestroy / onTurnStart
   spell    : cost, play(g, s, {target, champ}); optional target + valid()
   equipment: cost, power (bonus), keywords, triggers; goes under a champion
   Triggers are (g, s, ctx) where ctx.champ is the champion carrying the card.
   ========================================================= */

function card(id, o) { o.id = id; CARDS[id] = o; }

/* ---------------- Champions ---------------- */
card('rat',     { name: 'Scrap Rat',    type: 'champion', cost: 1, power: 2, icon: '🐀', rarity: 'common', text: '' });
card('torch',   { name: 'Torchbearer',  type: 'champion', cost: 1, power: 1, icon: '🕯️', rarity: 'common', text: 'On play: draw 1 card.',
                  onPlay: (g, s) => draw(g, s, 1) });
card('squire',  { name: 'Squire',       type: 'champion', cost: 2, power: 3, icon: '🧑‍🌾', rarity: 'common', text: '' });
card('shield',  { name: 'Shieldbearer', type: 'champion', cost: 2, power: 3, icon: '🛡️', rarity: 'common', keywords: ['guard'], text: '' });
card('medic',   { name: 'Field Medic',  type: 'champion', cost: 2, power: 2, icon: '🩹', rarity: 'common', text: 'On play: heal your commander 4.',
                  onPlay: (g, s) => heal(g, s, 4) });
card('scout',   { name: 'Scout',        type: 'champion', cost: 2, power: 3, icon: '🏹', rarity: 'common', text: 'On attack: draw 1 card.',
                  onAttack: (g, s) => draw(g, s, 1) });
card('duelist', { name: 'Duelist',      type: 'champion', cost: 3, power: 3, icon: '🤺', rarity: 'common', keywords: ['evasive'], text: '' });
card('knight',  { name: 'Knight',       type: 'champion', cost: 3, power: 5, icon: '🐴', rarity: 'common', text: '' });
card('warden',  { name: 'Warden',       type: 'champion', cost: 3, power: 4, icon: '🏰', rarity: 'uncommon', keywords: ['guard'], text: 'When destroyed: draw 1 card.',
                  onDestroy: (g, s) => draw(g, s, 1) });
card('pyro',    { name: 'Pyromancer',   type: 'champion', cost: 3, power: 3, icon: '🔥', rarity: 'uncommon', text: 'On play: deal 3 damage to the enemy commander.',
                  onPlay: (g, s) => dealCommander(g, opp(s), 3) });
card('mystic',  { name: 'Mystic',       type: 'champion', cost: 3, power: 3, icon: '🔮', rarity: 'uncommon', text: 'On play: gain 2 Echoes.',
                  onPlay: (g, s) => gainMemory(g, s, 2) });
card('captain', { name: 'Captain',      type: 'champion', cost: 4, power: 6, icon: '⚔️', rarity: 'common', text: '' });
card('stoneguard',{ name: 'Stoneguard', type: 'champion', cost: 4, power: 5, icon: '🗿', rarity: 'uncommon', keywords: ['guard'], text: '' });
card('assassin',{ name: 'Assassin',     type: 'champion', cost: 4, power: 4, icon: '🗡️', rarity: 'uncommon', keywords: ['evasive'], text: 'When it damages the commander: draw 1 card.',
                  onHitCommander: (g, s) => draw(g, s, 1) });
card('wyrmrider',{ name: 'Wyrm Rider',  type: 'champion', cost: 4, power: 5, icon: '🐲', rarity: 'uncommon', text: 'On play: destroy the weakest enemy champion or ally if its Power is 3 or less.',
                  onPlay: (g, s) => { const w = weakestChamp(g, opp(s)); if (w && power(w.c) <= 3) destroyChamp(g, opp(s), w.i); } });
card('dragonk', { name: 'Dragon Knight',type: 'champion', cost: 5, power: 8, icon: '🐉', rarity: 'uncommon', text: '' });
card('archmage',{ name: 'Archmage',     type: 'champion', cost: 5, power: 5, icon: '🧙', rarity: 'rare', text: 'On play: draw 2 cards.',
                  onPlay: (g, s) => draw(g, s, 2) });
card('phoenix', { name: 'Phoenix',      type: 'champion', cost: 5, power: 6, icon: '🦅', rarity: 'rare', keywords: ['return'], text: 'When destroyed: return to your hand.' });
card('colossus',{ name: 'Colossus',     type: 'champion', cost: 6, power: 10, icon: '🗽', rarity: 'rare', keywords: ['guard'], text: '' });

/* ---------------- Spells ---------------- */
card('heal',    { name: 'Healing Draught', type: 'spell', cost: 1, icon: '🧪', rarity: 'common', text: 'Heal your commander 5.',
                  play: (g, s) => heal(g, s, 5) });
card('study',   { name: 'Quick Study', type: 'spell', cost: 1, icon: '📖', rarity: 'common', text: 'Draw 2 cards.',
                  play: (g, s) => draw(g, s, 2) });
card('barrier', { name: 'Barrier', type: 'spell', cost: 2, icon: '✨', rarity: 'common', text: 'Your commander is immune to damage until your next turn.',
                  play: (g, s) => setWard(g, s) });
card('bolt',    { name: 'Lightning Bolt', type: 'spell', cost: 2, icon: '⚡', rarity: 'common', target: 'enemyChamp',
                  valid: (g, s, c) => power(c) <= 4, text: 'Destroy an enemy champion or ally with Power 4 or less.',
                  play: (g, s, x) => destroyChamp(g, x.target.s, x.target.i) });
card('shackle', { name: 'Shackle', type: 'spell', cost: 1, icon: '⛓️', rarity: 'uncommon', target: 'enemyChamp',
                  valid: (g, s, c) => !c.suspended, text: 'Suspend an enemy champion or ally (so it can be attacked).',
                  play: (g, s, x) => suspendChamp(g, x.target.s, x.target.i) });
card('cry',     { name: 'Battle Cry', type: 'spell', cost: 1, icon: '📯', rarity: 'common', text: 'Your champions and allies get +2 Power this turn.',
                  play: (g, s) => { champs(g, s).forEach(x => { x.c.buff += 2; ev(g, 'buff', s, x.i, 2); }); } });
card('rewind',  { name: 'Time Slip', type: 'spell', cost: 1, icon: '⏳', rarity: 'uncommon', text: 'Gain 3 Echoes.',
                  play: (g, s) => gainMemory(g, s, 3) });
card('recall',  { name: 'Recall', type: 'spell', cost: 2, icon: '↩️', rarity: 'uncommon', text: 'Return the strongest champion or ally in your Void to your hand.',
                  play: (g, s) => recallBest(g, s) });
card('bigheal', { name: 'Greater Heal', type: 'spell', cost: 3, icon: '💖', rarity: 'uncommon', text: 'Heal your commander 12.',
                  play: (g, s) => heal(g, s, 12) });
card('reinforce',{ name: 'Reinforcements', type: 'spell', cost: 3, icon: '📜', rarity: 'uncommon', text: 'Draw 3 cards.',
                  play: (g, s) => draw(g, s, 3) });
card('smite',   { name: 'Smite', type: 'spell', cost: 4, icon: '☄️', rarity: 'rare', target: 'enemyChamp', text: 'Destroy an enemy champion or ally.',
                  play: (g, s, x) => destroyChamp(g, x.target.s, x.target.i) });

/* ---------------- Equipment ---------------- */
card('sword',   { name: 'Iron Sword', type: 'equipment', cost: 1, power: 2, icon: '🗡️', rarity: 'common', target: 'ownChamp', text: '+2 Power.' });
card('tshield', { name: 'Tower Shield', type: 'equipment', cost: 2, power: 1, icon: '🛡️', rarity: 'uncommon', target: 'ownChamp', keywords: ['guard'], text: '+1 Power. Guard.' });
card('cloak',   { name: 'Shadow Cloak', type: 'equipment', cost: 2, power: 1, icon: '🧥', rarity: 'uncommon', target: 'ownChamp', keywords: ['evasive'], text: '+1 Power. Evasive.' });
card('flame',   { name: 'Flame Blade', type: 'equipment', cost: 3, power: 3, icon: '🔥', rarity: 'rare', target: 'ownChamp', text: '+3 Power. On attack: deal 2 damage to the enemy commander.',
                  onAttack: (g, s) => dealCommander(g, opp(s), 2) });
card('amulet',  { name: 'Vampiric Amulet', type: 'equipment', cost: 2, power: 1, icon: '📿', rarity: 'uncommon', target: 'ownChamp', text: '+1 Power. When it damages the commander: heal yours 3.',
                  onHitCommander: (g, s) => heal(g, s, 3) });
card('charm',   { name: 'Lucky Charm', type: 'equipment', cost: 1, power: 1, icon: '🍀', rarity: 'common', target: 'ownChamp', text: '+1 Power. On attack: draw 1 card.',
                  onAttack: (g, s) => draw(g, s, 1) });

/* ---------------- Reward-pool cards ----------------
   Not in any starting deck, so every line can find them in fight rewards,
   elite rewards, campfire recruits and boss drafts. */
card('griffin', { name: 'Griffin Scout', type: 'champion', cost: 3, power: 3, icon: '🦅', rarity: 'uncommon', keywords: ['evasive'],
  text: 'On attack: deal 2 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 2); } });
card('banner',  { name: 'Banner Knight', type: 'champion', cost: 4, power: 5, icon: '🚩', rarity: 'uncommon', keywords: ['guard'],
  text: 'On play: heal your commander 3.', onPlay: function (g, s) { heal(g, s, 3); } });
card('chaplain',{ name: 'War Chaplain', type: 'champion', cost: 3, power: 2, icon: '✝️', rarity: 'uncommon',
  text: 'On play: heal your commander 4.', onPlay: function (g, s) { heal(g, s, 4); } });
card('lancer',  { name: 'Sky Lancer', type: 'champion', cost: 5, power: 6, icon: '🏇', rarity: 'uncommon', keywords: ['evasive'],
  text: 'On attack: deal 4 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 4); } });
card('marshal', { name: 'Siege Captain', type: 'champion', cost: 5, power: 8, icon: '🎖️', rarity: 'uncommon',
  text: 'On play: draw 1 card.', onPlay: function (g, s) { draw(g, s, 1); } });
card('rations', { name: 'Field Rations', type: 'spell', cost: 2, icon: '🍖', rarity: 'uncommon',
  text: 'Heal your commander 6. Draw 1 card.', play: function (g, s) { heal(g, s, 6); draw(g, s, 1); } });
card('volley',  { name: 'Volley Fire', type: 'spell', cost: 3, icon: '🏹', rarity: 'uncommon',
  text: 'Deal 8 damage to the enemy commander.', play: function (g, s) { dealCommander(g, opp(s), 8); } });
card('meteor',  { name: 'Meteor Strike', type: 'spell', cost: 4, icon: '☄️', rarity: 'uncommon', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return power(c) <= 10; },
  text: 'Destroy an enemy champion or ally with Power 10 or less. Deal 3 damage to the enemy commander.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); dealCommander(g, opp(s), 3); } });
card('mail',    { name: 'Guardian Mail', type: 'equipment', cost: 2, power: 1, icon: '🛡️', rarity: 'uncommon', target: 'ownChamp', keywords: ['guard'],
  text: '+1 Power. Guard. When the champion or ally is destroyed: heal your commander 3.', onDestroy: function (g, s) { heal(g, s, 3); } });
card('sunspear',{ name: 'Sunspear', type: 'equipment', cost: 3, power: 2, icon: '🔱', rarity: 'uncommon', target: 'ownChamp', keywords: ['evasive'],
  text: '+2 Power. Evasive. On attack: deal 2 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 2); } });

/* ---------------- Curse ---------------- */
card('wound', { name: 'Wound', type: 'curse', cost: 0, icon: '🩸', rarity: 'curse', curse: true,
  text: 'Unplayable. This curse clogs your hand.' });

/* ---------------- Enemy-only champions ---------------- */
function enemyCard(id, o) { o.enemyOnly = true; o.type = 'champion'; o.rarity = 'enemy'; card(id, o); }
enemyCard('x_grunt',   { name: 'Goblin Grunt',  cost: 1, power: 2, icon: '👺', text: '' });
enemyCard('x_slinger', { name: 'Goblin Slinger',cost: 2, power: 2, icon: '🏹', text: 'On play: deal 2 damage to the enemy commander.',
                         onPlay: (g, s) => dealCommander(g, opp(s), 2) });
enemyCard('x_chief',   { name: 'Goblin Chief',  cost: 3, power: 4, icon: '👑', text: 'On play: draw 1 card.', onPlay: (g, s) => draw(g, s, 1) });
enemyCard('x_skel',    { name: 'Skeleton',      cost: 1, power: 2, icon: '💀', text: '' });
enemyCard('x_archer',  { name: 'Bone Archer',   cost: 2, power: 2, icon: '🏹', keywords: ['evasive'], text: '' });
enemyCard('x_necro',   { name: 'Necromancer',   cost: 4, power: 4, icon: '🧟', text: 'On play: return the strongest champion or ally in your Void to your hand.',
                         onPlay: (g, s) => recallBest(g, s) });
enemyCard('x_slime',   { name: 'Slime',         cost: 2, power: 3, icon: '🟢', text: 'When destroyed: draw 1 card.', onDestroy: (g, s) => draw(g, s, 1) });
enemyCard('x_cultist', { name: 'Ember Cultist', cost: 2, power: 2, icon: '🧎', text: 'On play: your commander is immune to damage until your next turn.',
                         onPlay: (g, s) => setWard(g, s) });
enemyCard('x_ogre',    { name: 'Ogre',          cost: 5, power: 8, icon: '👹', text: '' });
enemyCard('x_warlord', { name: 'Ogre Warlord',  cost: 6, power: 9, icon: '😈', text: 'On attack: deal 3 damage to the enemy commander.',
                         onAttack: (g, s) => dealCommander(g, opp(s), 3) });
enemyCard('x_lich',    { name: 'Lich',          cost: 5, power: 5, icon: '☠️', text: 'On play: destroy the weakest enemy champion or ally.',
                         onPlay: (g, s) => { const w = weakestChamp(g, opp(s)); if (w) destroyChamp(g, opp(s), w.i); } });
enemyCard('x_whelp',   { name: 'Dragon Whelp',  cost: 3, power: 4, icon: '🦎', keywords: ['evasive'], text: '' });
enemyCard('x_wolfpup', { name: 'Wolf Pup', cost: 1, power: 2, icon: '🐺', keywords: ['evasive'], text: '' });
enemyCard('x_direwolf',{ name: 'Dire Wolf', cost: 3, power: 4, icon: '🐺', text: 'On attack: draw 1 card.',
                         onAttack: (g, s) => draw(g, s, 1) });
enemyCard('x_kobold',  { name: 'Kobold', cost: 1, power: 2, icon: '⛏️', text: '' });
enemyCard('x_miner',   { name: 'Kobold Miner', cost: 2, power: 3, icon: '⛏️', text: 'On play: draw 1 card.',
                         onPlay: (g, s) => draw(g, s, 1) });
enemyCard('x_spiderling', { name: 'Spiderling', cost: 1, power: 2, icon: '🕷️', text: '' });
enemyCard('x_spider',  { name: 'Giant Spider', cost: 2, power: 3, icon: '🕷️', keywords: ['evasive'], text: '' });
enemyCard('x_weaver',  { name: 'Web Weaver', cost: 3, power: 3, icon: '🕸️',
                         text: 'On play: suspend the weakest enemy champion or ally.',
                         onPlay: (g, s) => { const w = weakestChamp(g, opp(s)); if (w) suspendChamp(g, opp(s), w.i); } });
enemyCard('x_thornling', { name: 'Thornling', cost: 1, power: 2, icon: '🌿', text: '' });
enemyCard('x_thornbeast', { name: 'Thornbeast', cost: 3, power: 4, icon: '🌳', keywords: ['guard'],
                         text: 'When destroyed: heal your commander 3.', onDestroy: (g, s) => heal(g, s, 3) });
enemyCard('x_owlcub',  { name: 'Owlbear Cub', cost: 2, power: 3, icon: '🐻', text: '' });
enemyCard('x_owlbear', { name: 'Owlbear', cost: 4, power: 6, icon: '🐻',
                         text: 'On attack: deal 2 damage to the enemy commander.',
                         onAttack: (g, s) => dealCommander(g, opp(s), 2) });
enemyCard('x_wight',   { name: 'Crypt Wight', cost: 2, power: 3, icon: '👻', keywords: ['return'],
                         text: 'When destroyed: return to your hand.' });
enemyCard('x_cryptwraith', { name: 'Crypt Wraith', cost: 3, power: 3, icon: '👻', keywords: ['evasive'], text: '' });
enemyCard('x_ghoul',   { name: 'Ghoul', cost: 2, power: 3, icon: '🧟', text: 'When destroyed: draw 1 card.',
                         onDestroy: (g, s) => draw(g, s, 1) });
enemyCard('x_ghoulking', { name: 'Ghoul King', cost: 4, power: 5, icon: '🧟',
                         text: 'On play: deal 2 damage to the enemy commander.',
                         onPlay: (g, s) => dealCommander(g, opp(s), 2) });
enemyCard('x_firedrake', { name: 'Fire Drake', cost: 3, power: 4, icon: '🐲', keywords: ['evasive'],
                         text: 'On play: deal 2 damage to the enemy commander.',
                         onPlay: (g, s) => dealCommander(g, opp(s), 2) });
enemyCard('x_scaleacolyte', { name: 'Scale Acolyte', cost: 2, power: 2, icon: '🔱',
                         text: 'On play: your commander is immune to damage until your next turn.',
                         onPlay: (g, s) => setWard(g, s) });
enemyCard('x_scaleknight', { name: 'Scale Knight', cost: 4, power: 6, icon: '🐲', keywords: ['guard'], text: '' });
enemyCard('x_harpy',   { name: 'Harpy', cost: 2, power: 3, icon: '🦅', keywords: ['evasive'], text: '' });
enemyCard('x_harpyqueen', { name: 'Harpy Queen', cost: 4, power: 4, icon: '🦅', keywords: ['evasive'],
                         text: 'On attack: deal 2 damage to the enemy commander.',
                         onAttack: (g, s) => dealCommander(g, opp(s), 2) });
enemyCard('x_broodmother', { name: 'Broodmother', cost: 5, power: 6, icon: '🕷️',
                         text: 'On play: suspend the weakest enemy champion or ally.',
                         onPlay: (g, s) => { const w = weakestChamp(g, opp(s)); if (w) suspendChamp(g, opp(s), w.i); } });
enemyCard('x_graveknight', { name: 'Grave Knight', cost: 5, power: 7, icon: '⚰️', keywords: ['guard', 'return'],
                         text: 'When destroyed: return to your hand.' });
enemyCard('x_wyvern',  { name: 'Peak Wyvern', cost: 5, power: 7, icon: '🐉', keywords: ['evasive'],
                         text: 'On attack: deal 3 damage to the enemy commander.',
                         onAttack: (g, s) => dealCommander(g, opp(s), 3) });
enemyCard('x_elderdrake', { name: 'Elder Drake', cost: 6, power: 8, icon: '🐉',
                         text: 'On play: deal 3 damage to the enemy commander.',
                         onPlay: (g, s) => dealCommander(g, opp(s), 3) });

/* ---------------- Evolution lines (starter champions) ----------------
   At the start of a run you pick one line; its Rookie, Elite and Hero ALL go into your deck.
   In battle, play the Elite from your hand ONTO your Rookie on the field (and the Hero onto the Elite)
   for the cheaper evolveCost. The old card stays underneath, and you draw 1 card.
   An Elite/Hero can also be played normally for its full cost if you have nothing to evolve.
   Stats and text are placeholders: swap freely. Structure:
     LINES[key].stages = [rookieId, eliteId, heroId]   (each card has lineCard: true)
     LINES[key].deck   = the rest of the starting deck (shared + THEMED cards, see themeCard)
   "On play or evolve" effects: define onPlay and the same effect runs when evolving (onEvolve). */
var STAGES = ['rookie', 'elite', 'hero'];
var EVOLVE_COST = [0, 2, 3];   // evolve cost by stage index (Rookie has none)
function lineCard(id, line, stage, o) {
  o.type = 'champion'; o.rarity = 'line'; o.lineCard = true; o.line = line; o.stage = stage;
  if (o.onPlay && !o.onEvolve) o.onEvolve = o.onPlay;
  card(id, o);
}
// Themed cards: unique to one line's starting deck. They never show up in the generic reward/draft pool.
function themeCard(id, line, type, o) { o.theme = line; o.type = type; o.rarity = 'theme'; card(id, o); }
function strongestChamp(g, s) {
  var best = null;
  champs(g, s).forEach(function (x) { if (!best || power(x.c) > power(best.c)) best = x; });
  return best;
}

/* ===== Paladin: Jaden. Guard, healing and immunity. Outlast the enemy and punish with holy steel. ===== */
lineCard('pal1', 'paladin', 'rookie', { name: 'Jaden - The Adventurer', cost: 2, power: 3, icon: '🎒', keywords: ['guard'],
  text: 'On play: heal your commander 2.', onPlay: function (g, s) { heal(g, s, 2); } });
lineCard('pal2', 'paladin', 'elite',  { name: 'Jaden - The Holy Knight', cost: 4, power: 6, icon: '🛡️', keywords: ['guard'],
  text: 'On play or evolve: heal your commander 3.', onPlay: function (g, s) { heal(g, s, 3); } });
lineCard('pal3', 'paladin', 'hero',   { name: 'Jaden - The Exalted Paladin', cost: 6, power: 8, icon: '☀️', keywords: ['guard'],
  text: 'On play or evolve: immune until your next turn. Heal your commander 5.',
  onPlay: function (g, s) { setWard(g, s); heal(g, s, 5); } });
themeCard('pal_squire', 'paladin', 'champion', { name: 'Temple Squire', cost: 2, power: 3, icon: '🕊️', keywords: ['guard'],
  text: 'On play: heal your commander 1.', onPlay: function (g, s) { heal(g, s, 1); } });
themeCard('pal_cleric', 'paladin', 'champion', { name: 'Lightbringer Cleric', cost: 3, power: 4, icon: '🧑‍⚕️', keywords: ['guard'],
  text: 'When destroyed: heal your commander 4.', onDestroy: function (g, s) { heal(g, s, 4); } });
themeCard('pal_templar', 'paladin', 'champion', { name: 'Sunlit Templar', cost: 4, power: 6, icon: '⚜️', keywords: ['guard'],
  text: 'On attack: heal your commander 2.', onAttack: function (g, s) { heal(g, s, 2); } });
themeCard('pal_bless', 'paladin', 'spell', { name: 'Blessing of Light', cost: 2, icon: '🌟',
  text: 'Heal your commander 5. Draw 1 card.', play: function (g, s) { heal(g, s, 5); draw(g, s, 1); } });
themeCard('pal_ward', 'paladin', 'spell', { name: 'Divine Protection', cost: 2, icon: '🔱',
  text: 'Your commander is immune to damage until your next turn. Draw 1 card.', play: function (g, s) { setWard(g, s); draw(g, s, 1); } });
themeCard('pal_judge', 'paladin', 'spell', { name: 'Righteous Judgment', cost: 3, icon: '⚖️', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return power(c) <= 8; }, text: 'Destroy an enemy champion or ally with Power 8 or less.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); } });
themeCard('pal_rally', 'paladin', 'spell', { name: 'Rally the Faithful', cost: 2, icon: '📣',
  text: 'Your champions and allies get +2 Power this turn. Heal your commander 3.',
  play: function (g, s) { champs(g, s).forEach(function (x) { x.c.buff += 2; ev(g, 'buff', s, x.i, 2); }); heal(g, s, 3); } });
themeCard('pal_blade', 'paladin', 'equipment', { name: 'Holy Longsword', cost: 2, power: 2, icon: '⚔️', target: 'ownChamp',
  text: '+2 Power. On attack: heal your commander 1.', onAttack: function (g, s) { heal(g, s, 1); } });
themeCard('pal_aegis', 'paladin', 'equipment', { name: 'Aegis of Dawn', cost: 2, power: 1, icon: '🔰', target: 'ownChamp', keywords: ['guard'],
  text: '+1 Power. Guard. When the champion or ally is destroyed: heal your commander 3.', onDestroy: function (g, s) { heal(g, s, 3); } });

/* ===== Mage: Sonya. Burn, cards and memory. Spells win the game; champions buy time. ===== */
lineCard('mag1', 'mage', 'rookie', { name: 'Sonya - The Mage in Training', cost: 2, power: 3, icon: '📘',
  text: 'On play: draw 1 card.', onPlay: function (g, s) { draw(g, s, 1); } });
lineCard('mag2', 'mage', 'elite',  { name: 'Sonya - The Wandering Mage', cost: 4, power: 5, icon: '🧙‍♀️',
  text: 'On play or evolve: draw 1 card. On attack: draw 1 card.',
  onPlay: function (g, s) { draw(g, s, 1); }, onAttack: function (g, s) { draw(g, s, 1); } });
lineCard('mag3', 'mage', 'hero',   { name: 'Sonya - The All Knowing Archon', cost: 6, power: 7, icon: '🌌',
  text: 'On play or evolve: draw 2, gain 2 Echoes, deal 6 to the enemy commander.',
  onPlay: function (g, s) { draw(g, s, 2); gainMemory(g, s, 2); dealCommander(g, opp(s), 6); } });
themeCard('mag_imp', 'mage', 'champion', { name: 'Spark Imp', cost: 2, power: 3, icon: '👿',
  text: 'On play: deal 4 damage to the enemy commander.', onPlay: function (g, s) { dealCommander(g, opp(s), 4); } });
themeCard('mag_familiar', 'mage', 'champion', { name: 'Arcane Familiar', cost: 1, power: 2, icon: '🐈‍⬛', keywords: ['evasive'],
  text: 'On play: draw 1 card.', onPlay: function (g, s) { draw(g, s, 1); } });
themeCard('mag_golem', 'mage', 'champion', { name: 'Rune Golem', cost: 4, power: 6, icon: '🪨', keywords: ['guard'],
  text: 'On play: draw 1 card.', onPlay: function (g, s) { draw(g, s, 1); } });
themeCard('mag_arcane', 'mage', 'spell', { name: 'Arcane Missile', cost: 1, icon: '💫',
  text: 'Deal 6 damage to the enemy commander.', play: function (g, s) { dealCommander(g, opp(s), 6); } });
themeCard('mag_fire', 'mage', 'spell', { name: 'Fireball', cost: 3, icon: '☄️', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return power(c) <= 8; }, text: 'Destroy an enemy champion or ally with Power 8 or less. Deal 4 damage to the enemy commander.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); dealCommander(g, opp(s), 4); } });
themeCard('mag_frost', 'mage', 'spell', { name: 'Frost Nova', cost: 2, icon: '❄️',
  text: 'Suspend all enemy champions and allies (they can be attacked and cannot block).',
  play: function (g, s) { champs(g, opp(s)).forEach(function (x) { suspendChamp(g, opp(s), x.i); }); } });
themeCard('mag_insight', 'mage', 'spell', { name: 'Arcane Insight', cost: 2, icon: '📚',
  text: 'Draw 2 cards. Gain 1 Echo.', play: function (g, s) { draw(g, s, 2); gainMemory(g, s, 1); } });
themeCard('mag_time', 'mage', 'spell', { name: 'Temporal Surge', cost: 2, icon: '⌛',
  text: 'Gain 4 Echoes.', play: function (g, s) { gainMemory(g, s, 4); } });
themeCard('mag_staff', 'mage', 'equipment', { name: 'Apprentice Staff', cost: 1, power: 1, icon: '🪄', target: 'ownChamp',
  text: '+1 Power. On attack: draw 1 card.', onAttack: function (g, s) { draw(g, s, 1); } });
themeCard('mag_orb', 'mage', 'equipment', { name: 'Orb of Embers', cost: 2, power: 2, icon: '🔮', target: 'ownChamp',
  text: '+2 Power. On attack: deal 3 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 3); } });

/* ===== Shinobi: Reno. Evasive strikers, assassinations and burst damage. ===== */
lineCard('shi1', 'shinobi', 'rookie', { name: 'Reno - The Ninja', cost: 2, power: 3, icon: '🥷', keywords: ['evasive'],
  text: 'On play: deal 2 damage to the enemy commander.', onPlay: function (g, s) { dealCommander(g, opp(s), 2); } });
lineCard('shi2', 'shinobi', 'elite',  { name: 'Reno - The Shadow', cost: 4, power: 5, icon: '🌑', keywords: ['evasive'],
  text: 'When it damages the commander: draw 1 card. Heal your commander 2.',
  onHitCommander: function (g, s) { draw(g, s, 1); heal(g, s, 2); } });
lineCard('shi3', 'shinobi', 'hero',   { name: 'Reno - The Unseen Shinobi', cost: 6, power: 8, icon: '🌫️', keywords: ['evasive'],
  text: 'When it damages the commander: draw 1 card. Deal 4 more damage.',
  onHitCommander: function (g, s) { draw(g, s, 1); dealCommander(g, opp(s), 4); } });
themeCard('shi_scout', 'shinobi', 'champion', { name: 'Shadow Scout', cost: 1, power: 2, icon: '👤', keywords: ['evasive'],
  text: 'On play: draw 1 card.', onPlay: function (g, s) { draw(g, s, 1); } });
themeCard('shi_kunoichi', 'shinobi', 'champion', { name: 'Kunoichi', cost: 3, power: 4, icon: '🧝‍♀️', keywords: ['evasive'],
  text: 'When it damages the commander: gain 1 Echo.', onHitCommander: function (g, s) { gainMemory(g, s, 1); } });
themeCard('shi_smoke', 'shinobi', 'champion', { name: 'Smoke Bomber', cost: 3, power: 4, icon: '💨', keywords: ['evasive'],
  text: 'On play: suspend the strongest enemy champion or ally.',
  onPlay: function (g, s) { var t = strongestChamp(g, opp(s)); if (t) suspendChamp(g, opp(s), t.i); } });
themeCard('shi_master', 'shinobi', 'champion', { name: 'Blade Master', cost: 4, power: 7, icon: '🗡️',
  text: 'On attack: deal 5 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 5); } });
themeCard('shi_silent', 'shinobi', 'spell', { name: 'Silent Strike', cost: 1, icon: '🔪', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return c.suspended || power(c) <= 4; }, text: 'Destroy a suspended enemy champion or ally, or an enemy champion or ally with Power 4 or less.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); } });
themeCard('shi_flurry', 'shinobi', 'spell', { name: 'Shuriken Flurry', cost: 2, icon: '⭐',
  text: 'Deal 7 damage to the enemy commander.', play: function (g, s) { dealCommander(g, opp(s), 7); } });
themeCard('shi_vanish', 'shinobi', 'spell', { name: 'Vanish', cost: 1, icon: '🌫️',
  text: 'Your commander is immune to damage until your next turn. Heal your commander 5.',
  play: function (g, s) { setWard(g, s); heal(g, s, 5); } });
themeCard('shi_ambush', 'shinobi', 'spell', { name: 'Ambush', cost: 1, icon: '🌙',
  text: 'Your Evasive champions and allies get +3 Power this turn.',
  play: function (g, s) { champs(g, s).forEach(function (x) { if (hasKw(x.c, 'evasive')) { x.c.buff += 3; ev(g, 'buff', s, x.i, 3); } }); } });
themeCard('shi_katana', 'shinobi', 'equipment', { name: 'Shadow Katana', cost: 2, power: 2, icon: '🗡️', target: 'ownChamp', keywords: ['evasive'],
  text: '+2 Power. Evasive.' });
themeCard('shi_kunai', 'shinobi', 'equipment', { name: 'Poison Kunai', cost: 1, power: 1, icon: '🪡', target: 'ownChamp',
  text: '+1 Power. When it damages the commander: deal 2 more damage.', onHitCommander: function (g, s) { dealCommander(g, opp(s), 2); } });

/* ---------------- Decks ---------------- */
function deckOf(map) {
  var out = [];
  Object.keys(map).forEach(function (id) { for (var i = 0; i < map[id]; i++) out.push(id); });
  return out;
}

// Each line's starting deck is 20 cards: its 3 evolution cards + a themed package + a few shared basics.
var LINES = {
  paladin: { name: 'Paladin', icon: '🛡️', stages: ['pal1', 'pal2', 'pal3'],
    blurb: 'Guards, healing, and immunity. Outlast the enemy, then strike.',
    deck: { pal_squire: 2, pal_cleric: 1, pal_templar: 1, pal_bless: 1, pal_ward: 1, pal_judge: 1, pal_rally: 1, pal_blade: 1, pal_aegis: 1,
            knight: 1, captain: 1, shield: 1, torch: 1, study: 1, heal: 1, barrier: 1 } },
  mage: { name: 'Mage', icon: '🔮', stages: ['mag1', 'mag2', 'mag3'],
    blurb: 'Spells that burn, draw cards, and freeze their champions.',
    deck: { mag_imp: 2, mag_familiar: 1, mag_golem: 1, mag_arcane: 2, mag_fire: 1, mag_frost: 1, mag_insight: 1, mag_time: 1, mag_staff: 1, mag_orb: 1,
            shield: 1, knight: 1, medic: 1, bolt: 1, torch: 1 } },
  shinobi: { name: 'Shinobi', icon: '🥷', stages: ['shi1', 'shi2', 'shi3'],
    blurb: 'Evasive attacks that slip past Guards and burst the commander down.',
    deck: { shi_scout: 2, shi_kunoichi: 1, shi_smoke: 1, shi_master: 1, shi_silent: 1, shi_vanish: 1, shi_flurry: 1, shi_ambush: 1, shi_katana: 1, shi_kunai: 1,
            knight: 1, shield: 1, heal: 1, study: 1, shackle: 1, torch: 1 } },
};

// Wire up evolution: each Elite/Hero evolves from the previous stage of its line.
Object.keys(LINES).forEach(function (key) {
  LINES[key].stages.forEach(function (id, i) {
    if (i === 0) return;
    CARDS[id].evolveFrom = LINES[key].stages[i - 1];
    CARDS[id].evolveCost = EVOLVE_COST[i];
  });
});
function startDeckFor(lineKey) { return deckOf(LINES[lineKey].deck).concat(LINES[lineKey].stages); }

/* ---------------- Enemy-only cards: regular encounters ---------------- */
var ENEMIES = {
  goblins:  { name: 'Goblin Warband', icon: '👺', life: 26, aggr: 1.3, tier: 'easy',
              deck: deckOf({ x_grunt: 5, x_slinger: 3, x_chief: 2, sword: 2, cry: 2, squire: 2, bolt: 1, torch: 1, heal: 1, duelist: 1 }) },
  skeletons:{ name: 'Skeleton Patrol', icon: '💀', life: 30, aggr: 1.0, tier: 'easy',
              deck: deckOf({ x_skel: 5, x_archer: 3, shield: 3, x_necro: 2, tshield: 2, recall: 1, heal: 1, knight: 2, shackle: 1 }) },
  slimes:   { name: 'Slime Brood', icon: '🟢', life: 32, aggr: 0.8, tier: 'easy',
              deck: deckOf({ x_slime: 5, shield: 2, warden: 2, mystic: 2, study: 2, heal: 2, knight: 2, barrier: 1, reinforce: 1, rat: 1 }) },
  cult:     { name: 'Cult of Embers', icon: '🕯️', life: 34, aggr: 1.0, tier: 'hard',
              deck: deckOf({ x_cultist: 4, pyro: 3, mystic: 2, barrier: 2, bolt: 2, heal: 2, flame: 1, smite: 1, study: 2, duelist: 1 }) },
  bandits:  { name: 'Bandit Pack', icon: '🥷', life: 34, aggr: 1.3, tier: 'hard',
              deck: deckOf({ scout: 3, duelist: 3, assassin: 2, cloak: 2, sword: 2, amulet: 2, flame: 1, knight: 2, captain: 1, cry: 1, shackle: 1 }) },
  golems:   { name: 'Stone Golems', icon: '🗿', life: 36, aggr: 0.9, tier: 'hard',
              deck: deckOf({ stoneguard: 3, shield: 3, warden: 2, colossus: 1, tshield: 2, knight: 3, captain: 2, heal: 2, bigheal: 1, barrier: 1 }) },
  ogre:     { name: 'Ogre Warlord', icon: '😈', life: 40, aggr: 1.5, tier: 'elite',
              deck: deckOf({ x_ogre: 4, x_warlord: 1, captain: 3, knight: 3, dragonk: 1, sword: 2, cry: 2, flame: 1, heal: 1, shield: 2 }) },
  lich:     { name: 'The Lich', icon: '☠️', life: 54, aggr: 1.6, tier: 'elite',
              deck: deckOf({ x_lich: 3, x_necro: 2, x_skel: 3, x_archer: 2, assassin: 2, bolt: 2, smite: 2, recall: 1, barrier: 1, archmage: 1, study: 1 }) },
  wolves:   { name: 'Mountain Wolves', icon: '🐺', life: 28, aggr: 1.4, tier: 'easy',
              deck: deckOf({ x_wolfpup: 4, x_direwolf: 3, scout: 2, duelist: 2, cry: 2, torch: 2, heal: 1, study: 1, rat: 2, sword: 1 }) },
  kobolds:  { name: 'Kobold Miners', icon: '⛏️', life: 27, aggr: 1.2, tier: 'easy',
              deck: deckOf({ x_kobold: 5, x_miner: 3, rat: 2, torch: 2, squire: 2, sword: 2, cry: 1, heal: 1, study: 1, bolt: 1 }) },
  spiders:  { name: 'Giant Spiders', icon: '🕷️', life: 34, aggr: 1.2, tier: 'hard',
              deck: deckOf({ x_spiderling: 4, x_spider: 3, x_weaver: 2, assassin: 2, shackle: 2, cloak: 1, bolt: 1, heal: 1, study: 2, duelist: 2 }) },
  thornkin: { name: 'Thornkin Grove', icon: '🌳', life: 35, aggr: 0.9, tier: 'hard',
              deck: deckOf({ x_thornling: 4, x_thornbeast: 3, shield: 2, warden: 2, heal: 2, barrier: 1, mystic: 2, study: 1, knight: 2, bigheal: 1 }) },
  owlbears: { name: 'Owlbear Pack', icon: '🐻', life: 36, aggr: 1.4, tier: 'hard',
              deck: deckOf({ x_owlcub: 3, x_owlbear: 3, knight: 2, captain: 2, cry: 2, sword: 2, heal: 1, shield: 2, torch: 1, duelist: 2 }) },
  wights:   { name: 'Crypt Wights', icon: '👻', life: 35, aggr: 1.1, tier: 'hard',
              deck: deckOf({ x_wight: 4, x_cryptwraith: 3, x_skel: 2, recall: 2, barrier: 1, bolt: 1, heal: 1, assassin: 2, study: 2, shackle: 2 }) },
  ghouls:   { name: 'Ghoul Pack', icon: '🧟', life: 36, aggr: 1.3, tier: 'hard',
              deck: deckOf({ x_ghoul: 5, x_ghoulking: 2, rat: 2, assassin: 2, cry: 2, heal: 1, bolt: 1, study: 2, knight: 2, sword: 1 }) },
  drakes:   { name: 'Fire Drakes', icon: '🐲', life: 36, aggr: 1.4, tier: 'hard',
              deck: deckOf({ x_whelp: 3, x_firedrake: 3, pyro: 2, flame: 2, bolt: 2, cry: 1, heal: 1, study: 2, knight: 2, duelist: 2 }) },
  scaleborn:{ name: 'Scaleborn', icon: '🔱', life: 35, aggr: 1.1, tier: 'hard',
              deck: deckOf({ x_scaleacolyte: 4, x_scaleknight: 3, barrier: 2, heal: 2, tshield: 2, knight: 2, smite: 1, study: 2, shield: 2 }) },
  harpies:  { name: 'Peak Harpies', icon: '🦅', life: 34, aggr: 1.5, tier: 'hard',
              deck: deckOf({ x_harpy: 4, x_harpyqueen: 2, scout: 2, duelist: 2, cloak: 2, cry: 1, study: 2, bolt: 1, heal: 1, assassin: 2, torch: 1 }) },
  broodmother: { name: 'The Broodmother', icon: '🕷️', life: 46, aggr: 1.4, tier: 'elite',
              deck: deckOf({ x_spiderling: 3, x_spider: 3, x_weaver: 2, x_broodmother: 2, assassin: 2, shackle: 2, bolt: 2, smite: 1, heal: 1, study: 2 }) },
  graveknight: { name: 'Grave Knight', icon: '⚰️', life: 48, aggr: 1.3, tier: 'elite',
              deck: deckOf({ x_wight: 3, x_graveknight: 2, x_cryptwraith: 2, knight: 2, captain: 2, recall: 2, smite: 1, heal: 1, tshield: 2, barrier: 1, study: 2 }) },
  wyvern:   { name: 'Peak Wyvern', icon: '🐉', life: 44, aggr: 1.6, tier: 'elite',
              deck: deckOf({ x_harpy: 2, x_wyvern: 2, x_firedrake: 2, duelist: 2, flame: 2, bolt: 2, cry: 2, heal: 1, study: 2, assassin: 2, captain: 1 }) },
  elderdrake: { name: 'Elder Drake', icon: '🐲', life: 50, aggr: 1.4, tier: 'elite',
              deck: deckOf({ x_whelp: 3, x_firedrake: 2, x_elderdrake: 2, x_scaleknight: 2, pyro: 2, flame: 1, smite: 1, barrier: 1, heal: 2, study: 3, dragonk: 1 }) },
};

/* ---------------- Bosses ----------------
   One boss at the end of each of the 4 acts (see run.js). Every boss has its OWN champions and spells
   (enemy-only, rarity 'boss'). Act 4's boss fields five unique champions. Placeholders: edit freely. */
function bossCard(id, type, o) { o.enemyOnly = true; o.type = type; o.rarity = 'boss'; card(id, o); }

// Act 1: Gorbash, the Troll King (brutes that heal, come back and hit hard)
bossCard('b1_cub', 'champion', { name: 'Troll Cub', cost: 2, power: 3, icon: '🧌', text: 'When destroyed: draw 1 card.',
  onDestroy: function (g, s) { draw(g, s, 1); } });
bossCard('b1_brute', 'champion', { name: 'Troll Brute', cost: 4, power: 6, icon: '👹', text: 'On play: heal your commander 3.',
  onPlay: function (g, s) { heal(g, s, 3); } });
bossCard('b1_shaman', 'champion', { name: 'Troll Shaman', cost: 3, power: 3, icon: '🪬', text: 'On play: heal your commander 5 and draw 1 card.',
  onPlay: function (g, s) { heal(g, s, 5); draw(g, s, 1); } });
bossCard('b1_king', 'champion', { name: 'Gorbash, the Troll King', cost: 6, power: 9, icon: '🧌', keywords: ['return'],
  text: 'On play: heal your commander 6. When destroyed: return to your hand.', onPlay: function (g, s) { heal(g, s, 6); } });
bossCard('b1_boulder', 'spell', { name: 'Boulder Toss', cost: 2, icon: '🪨', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return power(c) <= 3; }, text: 'Destroy an enemy champion or ally with Power 3 or less. Deal 2 damage to the enemy commander.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); dealCommander(g, opp(s), 3); } });

// Act 2: Sylvara, the Forest Witch (control: roots, evasive sprites, regrowth)
bossCard('b2_sprite', 'champion', { name: 'Wild Sprite', cost: 1, power: 1, icon: '🧚', keywords: ['evasive'], text: 'On play: draw 1 card.',
  onPlay: function (g, s) { draw(g, s, 1); } });
bossCard('b2_wolf', 'champion', { name: 'Dire Wolf', cost: 3, power: 4, icon: '🐺', text: 'On attack: draw 1 card.',
  onAttack: function (g, s) { draw(g, s, 1); } });
bossCard('b2_treant', 'champion', { name: 'Ancient Treant', cost: 5, power: 7, icon: '🌳', keywords: ['guard'],
  text: 'When destroyed: heal your commander 6.', onDestroy: function (g, s) { heal(g, s, 6); } });
bossCard('b2_witch', 'champion', { name: 'Sylvara, the Forest Witch', cost: 5, power: 6, icon: '🧙‍♀️', keywords: ['evasive'],
  text: 'On play: suspend all enemy champions and allies. When it damages the commander: heal 3.',
  onPlay: function (g, s) { champs(g, opp(s)).forEach(function (x) { suspendChamp(g, opp(s), x.i); }); },
  onHitCommander: function (g, s) { heal(g, s, 3); } });
bossCard('b2_entangle', 'spell', { name: 'Entangling Roots', cost: 2, icon: '🌿', text: 'Suspend all enemy champions and allies.',
  play: function (g, s) { champs(g, opp(s)).forEach(function (x) { suspendChamp(g, opp(s), x.i); }); } });
bossCard('b2_bloom', 'spell', { name: 'Wild Bloom', cost: 2, icon: '🌸', text: 'Heal your commander 6. Draw 1 card.',
  play: function (g, s) { heal(g, s, 6); draw(g, s, 1); } });

// Act 3: Mordrath, the Lich King (undead recursion and removal)
bossCard('b3_wraith', 'champion', { name: 'Restless Wraith', cost: 2, power: 3, icon: '👻', keywords: ['evasive'], text: '' });
bossCard('b3_dknight', 'champion', { name: 'Death Knight', cost: 4, power: 5, icon: '⚰️', keywords: ['return'], text: 'When destroyed: return to your hand.' });
bossCard('b3_bonedragon', 'champion', { name: 'Bone Dragon', cost: 6, power: 8, icon: '🦴', text: 'On play: destroy the weakest enemy champion or ally.',
  onPlay: function (g, s) { var w = weakestChamp(g, opp(s)); if (w) destroyChamp(g, opp(s), w.i); } });
bossCard('b3_lich', 'champion', { name: 'Mordrath, the Lich King', cost: 7, power: 9, icon: '🪦',
  text: 'On play: destroy the weakest enemy champion or ally. Return your strongest Void champion or ally.',
  onPlay: function (g, s) { var w = weakestChamp(g, opp(s)); if (w) destroyChamp(g, opp(s), w.i); recallBest(g, s); } });
bossCard('b3_raise', 'spell', { name: 'Raise Dead', cost: 2, icon: '⚰️', text: 'Return the strongest champion or ally in your Void to your hand. Draw 1 card.',
  play: function (g, s) { recallBest(g, s); draw(g, s, 1); } });
bossCard('b3_drain', 'spell', { name: 'Soul Drain', cost: 3, icon: '🩸', text: 'Deal 4 damage to the enemy commander. Heal your commander 4.',
  play: function (g, s) { dealCommander(g, opp(s), 4); heal(g, s, 4); } });

// Act 4 (final): Azhkar, the Dragon Emperor and his court: FIVE unique champions
bossCard('b4_whelp', 'champion', { name: 'Ember Whelp', cost: 2, power: 3, icon: '🦎', keywords: ['evasive'],
  text: 'On play: deal 2 damage to the enemy commander.', onPlay: function (g, s) { dealCommander(g, opp(s), 2); } });
bossCard('b4_drakeknight', 'champion', { name: 'Drake Knight', cost: 4, power: 6, icon: '🐲', keywords: ['guard'], text: '' });
bossCard('b4_priest', 'champion', { name: 'Dragon Priest', cost: 3, power: 3, icon: '🔱', text: 'On play: heal your commander 5 and draw 1 card.',
  onPlay: function (g, s) { heal(g, s, 5); draw(g, s, 1); } });
bossCard('b4_elder', 'champion', { name: 'Elder Wyrm', cost: 6, power: 9, icon: '🐉', text: 'On attack: deal 3 damage to the enemy commander.',
  onAttack: function (g, s) { dealCommander(g, opp(s), 3); } });
bossCard('b4_azhkar', 'champion', { name: 'Azhkar, the Dragon Emperor', cost: 7, power: 12, icon: '👑', keywords: ['guard'],
  text: 'On play: heal your commander 8 and deal 4 damage to the enemy commander.',
  onPlay: function (g, s) { heal(g, s, 8); dealCommander(g, opp(s), 4); } });
bossCard('b4_breath', 'spell', { name: 'Dragon Breath', cost: 3, icon: '🔥', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return power(c) <= 6; }, text: 'Destroy an enemy champion or ally with Power 6 or less. Deal 3 damage to the enemy commander.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); dealCommander(g, opp(s), 3); } });
bossCard('b4_hoard', 'spell', { name: "Dragon's Hoard", cost: 2, icon: '💰', text: 'Draw 2 cards. Gain 2 Echoes.',
  play: function (g, s) { draw(g, s, 2); gainMemory(g, s, 2); } });
bossCard('b4_scale', 'equipment', { name: 'Dragonscale Armor', cost: 2, power: 2, icon: '🐲', target: 'ownChamp', keywords: ['guard'], text: '+2 Power. Guard.' });

ENEMIES.troll = { name: 'Gorbash, the Troll King', icon: '🧌', life: 40, aggr: 1.0, tier: 'boss', boss: 1,
  deck: deckOf({ b1_cub: 4, b1_brute: 3, b1_shaman: 1, b1_king: 1, b1_boulder: 3, knight: 2, sword: 2, heal: 1, cry: 1, shield: 2, torch: 1 }) };
ENEMIES.witch = { name: 'Sylvara, the Forest Witch', icon: '🧙‍♀️', life: 70, aggr: 1.3, tier: 'boss', boss: 2,
  deck: deckOf({ b2_sprite: 2, b2_wolf: 4, b2_treant: 4, b2_witch: 2, b2_entangle: 3, b2_bloom: 3, stoneguard: 2, bolt: 2, flame: 1, cloak: 1 }) };
ENEMIES.lichking = { name: 'Mordrath, the Lich King', icon: '🪦', life: 78, aggr: 1.3, tier: 'boss', boss: 3,
  deck: deckOf({ b3_wraith: 4, b3_dknight: 3, b3_bonedragon: 2, b3_lich: 1, b3_raise: 3, b3_drain: 2, x_skel: 3, x_necro: 1, bolt: 2, smite: 1, amulet: 1 }) };
ENEMIES.dragon = { name: 'Azhkar, the Dragon Emperor', icon: '🐉', life: 62, aggr: 1.1, tier: 'boss', boss: 4,
  deck: deckOf({ b4_azhkar: 1, b4_elder: 2, b4_drakeknight: 3, b4_priest: 2, b4_whelp: 3, b4_breath: 3, b4_hoard: 2, b4_scale: 2,
                 barrier: 2, bigheal: 1, phoenix: 1 }) };
// Each act has its own fight and elite roster so the map feels like a new place.
var ACT_ENCOUNTERS = [
  { fight: ['goblins', 'skeletons', 'slimes', 'wolves', 'kobolds'], elite: ['ogre'] },
  { fight: ['bandits', 'spiders', 'thornkin', 'owlbears'], elite: ['ogre', 'broodmother'] },
  { fight: ['cult', 'golems', 'wights', 'ghouls'], elite: ['lich', 'graveknight'] },
  { fight: ['drakes', 'scaleborn', 'harpies', 'golems'], elite: ['wyvern', 'elderdrake'] },
];
var ENCOUNTERS = {
  easy: ACT_ENCOUNTERS[0].fight,
  hard: ACT_ENCOUNTERS[2].fight,
  elite: ['ogre', 'lich', 'broodmother', 'graveknight', 'wyvern', 'elderdrake'],
};
var BOSS_ORDER = ['troll', 'witch', 'lichking', 'dragon'];   // one per act

var BOSS_ABILITIES = {
  troll: {
    id: 'feast',
    ability: "King's Feast",
    banner: 'Gorbash heals 2',
    text: "Whenever one of Gorbash's champions or allies is destroyed, he heals 2.",
  },
  witch: {
    id: 'rootbound',
    ability: 'Rootbound',
    banner: 'Suspended until the end of your next turn',
    text: 'Once on your turn, when you play a champion or ally, Sylvara suspends it until the end of your next turn.',
  },
  lichking: {
    id: 'phylactery',
    ability: 'Phylactery',
    banner: 'Mordrath returns with 40 life',
    text: 'The first time Mordrath would fall, he returns at 40 life and shuffles his Void into his deck.',
  },
  dragon: {
    id: 'decree',
    ability: 'Imperial Decree',
    banner: 'Azhkar deals 3 damage',
    text: 'Once on his turn, Azhkar may spend 2 Echoes to deal 3 damage to you.',
  },
};