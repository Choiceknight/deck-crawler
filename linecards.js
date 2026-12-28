'use strict';

/* =========================================================
   Extra cards for the champion chosen at the start of a run.
   These are not in the starting deck. They can appear in shops
   and in act-boss rewards, mixed with the generic obtainable pool.
   Art lives in linecards/<id>.jpg. Newer beta cards use betaartwork/<id>.jpg.
   ========================================================= */

function lineRewardCard(id, line, type, o) {
  o.lineReward = line;
  o.type = type;
  if (!o.rarity) o.rarity = o.cost >= 5 ? 'rare' : 'uncommon';
  card(id, o);
}

function lineRewardPool(lineKey) {
  return Object.keys(CARDS).filter(function (id) { return CARDS[id].lineReward === lineKey; });
}

/* ===== Paladin: Jaden. Guards, healing, and immunity. ===== */
lineRewardCard('pal_acolyte', 'paladin', 'champion', { name: 'Shrine Acolyte', cost: 1, power: 2, icon: '🕯️', keywords: ['guard'],
  text: 'On play: heal your commander 2.', onPlay: function (g, s) { heal(g, s, 2); } });
lineRewardCard('pal_oath', 'paladin', 'champion', { name: 'Oathbound Guard', cost: 2, power: 3, icon: '🛡️', keywords: ['guard'],
  text: 'On play: heal your commander 2.', onPlay: function (g, s) { heal(g, s, 2); } });
lineRewardCard('pal_sanctum', 'paladin', 'champion', { name: 'Sanctum Keeper', cost: 3, power: 4, icon: '⛪', keywords: ['guard'],
  text: 'When destroyed: heal your commander 5.', onDestroy: function (g, s) { heal(g, s, 5); } });
lineRewardCard('pal_dawnward', 'paladin', 'champion', { name: 'Dawn Warden', cost: 4, power: 6, icon: '🌅', keywords: ['guard'],
  text: 'On attack: heal your commander 2.', onAttack: function (g, s) { heal(g, s, 2); } });
lineRewardCard('pal_vicar', 'paladin', 'champion', { name: 'High Vicar', cost: 5, power: 6, icon: '📿', keywords: ['guard'],
  text: 'On play: heal your commander 4. Draw 1 card.', onPlay: function (g, s) { heal(g, s, 4); draw(g, s, 1); } });
lineRewardCard('pal_crusader', 'paladin', 'champion', { name: 'Radiant Crusader', cost: 6, power: 8, icon: '⚔️', keywords: ['guard'],
  text: 'On play: heal your commander 5.', onPlay: function (g, s) { heal(g, s, 5); } });
lineRewardCard('pal_exarch', 'paladin', 'champion', { name: 'Solar Exarch', cost: 7, power: 10, icon: '☀️', keywords: ['guard'],
  text: 'On play: your commander is immune to damage until your next turn.',
  onPlay: function (g, s) { setWard(g, s); } });
lineRewardCard('pal_seraph', 'paladin', 'champion', { name: 'Auric Seraph', cost: 10, power: 14, icon: '👼', keywords: ['guard'],
  text: 'On play: heal your commander 10 and become immune until your next turn.',
  onPlay: function (g, s) { heal(g, s, 10); setWard(g, s); } });
lineRewardCard('pal_mending', 'paladin', 'spell', { name: 'Mending Light', cost: 2, icon: '✨',
  text: 'Heal your commander 7.', play: function (g, s) { heal(g, s, 7); } });
lineRewardCard('pal_sanctuary', 'paladin', 'spell', { name: 'Sanctuary Bell', cost: 3, icon: '🔔',
  text: 'Your commander is immune to damage until your next turn. Heal your commander 4.',
  play: function (g, s) { setWard(g, s); heal(g, s, 4); } });
lineRewardCard('pal_verdict', 'paladin', 'spell', { name: 'Final Verdict', cost: 4, icon: '⚖️', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return power(c) <= 7; }, text: 'Destroy an enemy champion or ally with Power 7 or less.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); } });
lineRewardCard('pal_litany', 'paladin', 'spell', { name: 'Litany of Dawn', cost: 5, icon: '📜',
  text: 'Heal your commander 8. Draw 2 cards.', play: function (g, s) { heal(g, s, 8); draw(g, s, 2); } });
lineRewardCard('pal_halo', 'paladin', 'equipment', { name: 'Halo Circlet', cost: 2, power: 1, icon: '😇', target: 'ownChamp', keywords: ['guard'],
  text: '+1 Power. Guard. On attack: heal your commander 2.', onAttack: function (g, s) { heal(g, s, 2); } });
lineRewardCard('pal_sunmail', 'paladin', 'equipment', { name: 'Sunmail Plate', cost: 3, power: 2, icon: '🛡️', target: 'ownChamp', keywords: ['guard'],
  text: '+2 Power. Guard.' });
lineRewardCard('pal_reliquary', 'paladin', 'equipment', { name: 'Saint\'s Reliquary', cost: 4, power: 2, icon: '🏺', target: 'ownChamp',
  text: '+2 Power. When the champion or ally is destroyed: heal your commander 6.',
  onDestroy: function (g, s) { heal(g, s, 6); } });
lineRewardCard('pal_zealot', 'paladin', 'champion', { name: 'Zealous Blade', cost: 3, power: 4, icon: '🗡️',
  text: 'On attack: deal 3 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 3); } });
lineRewardCard('pal_smitewave', 'paladin', 'spell', { name: 'Searing Verdict', cost: 2, icon: '🔥',
  text: 'Deal 5 damage to the enemy commander. Heal your commander 2.',
  play: function (g, s) { dealCommander(g, opp(s), 5); heal(g, s, 2); } });
lineRewardCard('pal_brand', 'paladin', 'equipment', { name: 'Brand of Dawn', cost: 2, power: 2, icon: '🌅', target: 'ownChamp',
  text: '+2 Power. On attack: deal 2 damage to the enemy commander.',
  onAttack: function (g, s) { dealCommander(g, opp(s), 2); } });
lineRewardCard('pal_martyr', 'paladin', 'champion', { name: 'Martyr Guard', cost: 2, power: 3, icon: '🕯️', keywords: ['guard'],
  text: 'When destroyed: deal 4 damage to the enemy commander.',
  onDestroy: function (g, s) { dealCommander(g, opp(s), 4); } });

/* ===== Mage: Sonya. Burn, cards, and memory. ===== */
lineRewardCard('mag_spark', 'mage', 'spell', { name: 'Spark Bolt', cost: 1, icon: '✨',
  text: 'Deal 4 damage to the enemy commander.', play: function (g, s) { dealCommander(g, opp(s), 4); } });
lineRewardCard('mag_scribe', 'mage', 'champion', { name: 'Rune Scribe', cost: 2, power: 3, icon: '🖋️',
  text: 'On play: draw 1 card.', onPlay: function (g, s) { draw(g, s, 1); } });
lineRewardCard('mag_crystal', 'mage', 'champion', { name: 'Mana Crystal', cost: 2, power: 2, icon: '💎',
  text: 'On play: gain 2 Echoes.', onPlay: function (g, s) { gainMemory(g, s, 2); } });
lineRewardCard('mag_hexer', 'mage', 'champion', { name: 'Hex Weaver', cost: 3, power: 3, icon: '🧙',
  text: 'On play: deal 3 damage to the enemy commander.', onPlay: function (g, s) { dealCommander(g, opp(s), 3); } });
lineRewardCard('mag_warden', 'mage', 'champion', { name: 'Glyph Warden', cost: 4, power: 5, icon: '📘', keywords: ['guard'],
  text: 'On play: draw 1 card.', onPlay: function (g, s) { draw(g, s, 1); } });
lineRewardCard('mag_rift', 'mage', 'champion', { name: 'Rift Adept', cost: 5, power: 5, icon: '🌀', keywords: ['evasive'],
  text: 'On play: gain 2 Echoes. Draw 1 card.', onPlay: function (g, s) { gainMemory(g, s, 2); draw(g, s, 1); } });
lineRewardCard('mag_sage', 'mage', 'champion', { name: 'Star Sage', cost: 6, power: 6, icon: '🌟',
  text: 'On play: draw 2 cards. Gain 2 Echoes.', onPlay: function (g, s) { draw(g, s, 2); gainMemory(g, s, 2); } });
lineRewardCard('mag_archon', 'mage', 'champion', { name: 'Void Archon', cost: 7, power: 8, icon: '🌌',
  text: 'On play: deal 6 damage to the enemy commander. Draw 2 cards.',
  onPlay: function (g, s) { dealCommander(g, opp(s), 6); draw(g, s, 2); } });
lineRewardCard('mag_cataclysm', 'mage', 'spell', { name: 'Astral Cataclysm', cost: 10, icon: '☄️',
  text: 'Deal 16 damage to the enemy commander. Draw 2 cards.',
  play: function (g, s) { dealCommander(g, opp(s), 16); draw(g, s, 2); } });
lineRewardCard('mag_channel', 'mage', 'spell', { name: 'Channel Leyline', cost: 2, icon: '🔷',
  text: 'Gain 3 Echoes. Draw 1 card.', play: function (g, s) { gainMemory(g, s, 3); draw(g, s, 1); } });
lineRewardCard('mag_bind', 'mage', 'spell', { name: 'Binding Sigil', cost: 3, icon: '🔯', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return power(c) <= 6; }, text: 'Destroy an enemy champion or ally with Power 6 or less.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); } });
lineRewardCard('mag_storm', 'mage', 'spell', { name: 'Starfire Storm', cost: 5, icon: '🌠',
  text: 'Deal 9 damage to the enemy commander.', play: function (g, s) { dealCommander(g, opp(s), 9); } });
lineRewardCard('mag_tome', 'mage', 'equipment', { name: 'Whispering Tome', cost: 1, power: 1, icon: '📖', target: 'ownChamp',
  text: '+1 Power. On attack: draw 1 card.', onAttack: function (g, s) { draw(g, s, 1); } });
lineRewardCard('mag_prism', 'mage', 'equipment', { name: 'Ember Prism', cost: 3, power: 2, icon: '🔺', target: 'ownChamp',
  text: '+2 Power. On attack: deal 3 damage to the enemy commander.',
  onAttack: function (g, s) { dealCommander(g, opp(s), 3); } });
lineRewardCard('mag_nova', 'mage', 'spell', { name: 'Frostfire Nova', cost: 4, icon: '❄️',
  text: 'Suspend all enemy champions and allies. Deal 3 damage to the enemy commander.',
  play: function (g, s) { champs(g, opp(s)).forEach(function (x) { suspendChamp(g, opp(s), x.i); }); dealCommander(g, opp(s), 3); } });
lineRewardCard('mag_lock', 'mage', 'spell', { name: 'Ice Lock', cost: 1, icon: '🔒', target: 'enemyChamp',
  valid: function (g, s, c) { return !c.suspended; },
  text: 'Suspend an enemy champion or ally. Draw 1 card.',
  play: function (g, s, x) { suspendChamp(g, x.target.s, x.target.i); draw(g, s, 1); } });
lineRewardCard('mag_glacier', 'mage', 'champion', { name: 'Glacier Warden', cost: 3, power: 4, icon: '🧊', keywords: ['guard'],
  text: 'On play: suspend the weakest enemy champion or ally.',
  onPlay: function (g, s) { var w = weakestChamp(g, opp(s)); if (w) suspendChamp(g, opp(s), w.i); } });
lineRewardCard('mag_still', 'mage', 'spell', { name: 'Stillness', cost: 3, icon: '🌫️',
  text: 'Suspend all enemy champions and allies. Draw 1 card.',
  play: function (g, s) { champs(g, opp(s)).forEach(function (x) { suspendChamp(g, opp(s), x.i); }); draw(g, s, 1); } });
lineRewardCard('mag_mirror', 'mage', 'champion', { name: 'Mirror Adept', cost: 2, power: 2, icon: '🪞',
  text: 'On play: gain 1 Echo. Draw 1 card.',
  onPlay: function (g, s) { gainMemory(g, s, 1); draw(g, s, 1); } });

/* ===== Shinobi: Reno. Evasive strikers and burst damage. ===== */
lineRewardCard('shi_initiate', 'shinobi', 'champion', { name: 'Night Initiate', cost: 1, power: 2, icon: '🌑', keywords: ['evasive'],
  text: 'On play: deal 2 damage to the enemy commander.', onPlay: function (g, s) { dealCommander(g, opp(s), 2); } });
lineRewardCard('shi_night', 'shinobi', 'champion', { name: 'Nightblade', cost: 2, power: 3, icon: '🗡️', keywords: ['evasive'],
  text: 'When it damages the commander: draw 1 card.', onHitCommander: function (g, s) { draw(g, s, 1); } });
lineRewardCard('shi_needle', 'shinobi', 'champion', { name: 'Needle Adept', cost: 3, power: 3, icon: '🪡', keywords: ['evasive'],
  text: 'On play: deal 3 damage to the enemy commander.', onPlay: function (g, s) { dealCommander(g, opp(s), 3); } });
lineRewardCard('shi_shade', 'shinobi', 'champion', { name: 'Shade Dancer', cost: 3, power: 4, icon: '👤', keywords: ['evasive'],
  text: 'On play: suspend the strongest enemy champion or ally.',
  onPlay: function (g, s) { var t = strongestChamp(g, opp(s)); if (t) suspendChamp(g, opp(s), t.i); } });
lineRewardCard('shi_widow', 'shinobi', 'champion', { name: 'Widow Fang', cost: 4, power: 5, icon: '🕷️', keywords: ['evasive'],
  text: 'When it damages the commander: deal 3 more damage.',
  onHitCommander: function (g, s) { dealCommander(g, opp(s), 3); } });
lineRewardCard('shi_blade', 'shinobi', 'champion', { name: 'Moon Blade', cost: 5, power: 7, icon: '🌙',
  text: 'On attack: deal 4 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 4); } });
lineRewardCard('shi_phantom', 'shinobi', 'champion', { name: 'Phantom Walker', cost: 6, power: 7, icon: '🌫️', keywords: ['evasive'],
  text: 'When it damages the commander: draw 1 card and deal 3 more damage.',
  onHitCommander: function (g, s) { draw(g, s, 1); dealCommander(g, opp(s), 3); } });
lineRewardCard('shi_reaper', 'shinobi', 'champion', { name: 'Eclipse Reaper', cost: 7, power: 8, icon: '🌘', keywords: ['evasive'],
  text: 'On attack: deal 6 damage to the enemy commander.', onAttack: function (g, s) { dealCommander(g, opp(s), 6); } });
lineRewardCard('shi_voidfang', 'shinobi', 'champion', { name: 'Voidfang Shinobi', cost: 10, power: 12, icon: '🥷', keywords: ['evasive'],
  text: 'When it damages the commander: deal 8 more damage. Draw 2 cards.',
  onHitCommander: function (g, s) { dealCommander(g, opp(s), 8); draw(g, s, 2); } });
lineRewardCard('shi_garrote', 'shinobi', 'spell', { name: 'Garrote', cost: 2, icon: '🪢', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return c.suspended || power(c) <= 4; },
  text: 'Destroy a suspended enemy champion or ally, or an enemy champion or ally with Power 4 or less.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); } });
lineRewardCard('shi_fan', 'shinobi', 'spell', { name: 'Fan of Knives', cost: 3, icon: '🔪',
  text: 'Deal 6 damage to the enemy commander.', play: function (g, s) { dealCommander(g, opp(s), 6); } });
lineRewardCard('shi_mist', 'shinobi', 'spell', { name: 'Mist Veil', cost: 4, icon: '🌁',
  text: 'Your commander is immune to damage until your next turn. Your Evasive champions and allies get +2 Power this turn.',
  play: function (g, s) {
    setWard(g, s);
    champs(g, s).forEach(function (x) { if (hasKw(x.c, 'evasive')) { x.c.buff += 2; ev(g, 'buff', s, x.i, 2); } });
  } });
lineRewardCard('shi_eclipse', 'shinobi', 'spell', { name: 'Eclipse Strike', cost: 5, icon: '🌚',
  text: 'Deal 10 damage to the enemy commander.', play: function (g, s) { dealCommander(g, opp(s), 10); } });
lineRewardCard('shi_lotus', 'shinobi', 'equipment', { name: 'Lotus Wraps', cost: 1, power: 1, icon: '🪷', target: 'ownChamp', keywords: ['evasive'],
  text: '+1 Power. Evasive.' });
lineRewardCard('shi_chain', 'shinobi', 'equipment', { name: 'Chain Sickle', cost: 2, power: 2, icon: '⛓️', target: 'ownChamp',
  text: '+2 Power. When it damages the commander: deal 2 more damage.',
  onHitCommander: function (g, s) { dealCommander(g, opp(s), 2); } });
lineRewardCard('shi_execute', 'shinobi', 'spell', { name: 'Execute', cost: 2, icon: '🗡️', target: 'enemyChamp', aiKind: 'removal',
  valid: function (g, s, c) { return !!c.suspended; },
  text: 'Destroy a suspended enemy champion or ally.',
  play: function (g, s, x) { destroyChamp(g, x.target.s, x.target.i); } });
lineRewardCard('shi_hunter', 'shinobi', 'champion', { name: 'Night Hunter', cost: 3, power: 4, icon: '🏹', keywords: ['evasive'],
  text: 'On play: destroy a suspended enemy champion or ally with Power 4 or less.',
  onPlay: function (g, s) {
    var best = null;
    champs(g, opp(s)).forEach(function (x) {
      if (x.c.suspended && power(x.c) <= 4 && (!best || power(x.c) > power(best.c))) best = x;
    });
    if (best) destroyChamp(g, opp(s), best.i);
  } });
lineRewardCard('shi_mark', 'shinobi', 'spell', { name: 'Death Mark', cost: 1, icon: '🎯', target: 'enemyChamp',
  text: 'Suspend an enemy champion or ally. If it was already suspended, destroy it instead.',
  play: function (g, s, x) {
    var c = g.sides[x.target.s].field[x.target.i];
    if (c && c.suspended) destroyChamp(g, x.target.s, x.target.i);
    else suspendChamp(g, x.target.s, x.target.i);
  } });
lineRewardCard('shi_wire', 'shinobi', 'equipment', { name: 'Tripwire', cost: 2, power: 1, icon: '🪢', target: 'ownChamp',
  text: '+1 Power. On attack: suspend the strongest enemy champion or ally.',
  onAttack: function (g, s) { var t = strongestChamp(g, opp(s)); if (t) suspendChamp(g, opp(s), t.i); } });
