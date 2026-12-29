# Deck Crawler

A roguelike deck-builder: Slay the Spire style map progression with a Digimon-style card battler.
You are a commander with a life total; your champions fight for you.

## Play

Open `index.html` in a modern browser (Chrome, Edge or Firefox). No install or build step.

## How to play

- Pick a starter line (Paladin, Mage or Shinobi). It adds a Rookie, Elite and Hero champion plus themed cards to your deck.
- Then pick a commander. Commander of the Void has **Void Affection** and **Void Manipulation**, Commander of Heroics has **Heroic Sacrifice** and **Heroic Valor**, and Commander of Echoes has **Echo Retention** and **Leftover Echoes**. Hover the ability box on your commander to reread it. When Void Affection is ready, click your Void to activate it or view the Void. Void Manipulation grants 1 Echo the first time each player turn a card enters the opponent's Void. Heroic Valor grants 1 Echo the first time each player turn one of your champions or allies attacks. If Commander of Echoes passes with 2 or more leftover Echoes, choose to draw 1 card or heal 2 health.
- Every card costs **Echoes**. Spend past 0 and the turn passes to your opponent.
- Click a card to select it, click it again to play it. Equipment and targeted spells need a target.
- **Evolve:** play an Elite onto your Rookie (or a Hero onto your Elite) for a discounted cost.
- Click one of your champions, then "Attack", then pick a target. New champions have summoning sickness.
- Press **E** to pass the turn. Hover a card to read it, right-click to inspect it.
- Campfires let you Rest, Recruit (pick 2 of 5 cards) or Purge. Act 1 is a longer map, with extra fights plus an extra shop, event, and campfire. Each act ends with a boss. Bosses have a unique ability shown under their portrait; a banner announces it when it activates.
- Each act has its own opponents. Act 1 is mountain packs, Act 2 is the whispering wood, Act 3 is the crypt, and Act 4 is the dragon peak. The same opponent does not appear twice in a row on a path.

## Files

- `index.html`, `style.css`, `ui.js`: interface
- `engine.js`, `cards.js`, `ai.js`, `run.js`: rules, card data, enemy AI, run structure
- `serve.js` (optional local server, `node serve.js`) and `sim.js` (balance simulations, `node sim.js`)
