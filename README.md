# Moonmarket Duels

![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/Mumet69/best-card-game-20261218-0000-r2/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/Mumet69/best-card-game-20261218-0000-r2/reward.svg)

A card game of bargains and bravado, built for the make.fun
[Make the best card game](https://make.fun/c/best-card-game-20261218-0000) bounty.

Under the lanterns of the Moonmarket, three rival card-sharps guard the last
lantern. Each turn the banner shows **exactly what the rival will do next** —
strike, shield, heal, curse or burn — and your job is to counter it with the
cards in your hand: block the strike, pierce the shield, punish the heal.

- **Four suits, told apart by shape and colour**: orange Flame, blue Tide,
  green Thorn, violet Star. Every card shows its energy cost, a big power
  number and one clear effect.
- **Combos two ways**: two cards of one suit trigger *Resonance* (+2 power);
  three different suits in a turn trigger the *Tricolor Chain* (draw 1, heal 2).
- **A ladder of three rivals** — Pip the Pickpocket, Madame Vex and the
  Gilded Warden — each stronger and trickier than the last.
- **Draft between duels**: win, then choose one of three treasure cards to
  add to your deck (or skip it and heal).
- Animated deals, floating damage, shield badges, a combo meter, generated
  WebAudio sound, confetti, and full keyboard + mouse play (keys 1–7, Enter).

## Play

Serve `game/` with any static HTTP server and open `index.html` in desktop
Chrome. No network requests, no build step, no dependencies.

## Hand in

`node main.ts` copies `game/` and `screenshots/` to `MAKEFUN_OUTPUT_DIR`
(or `/output`) and writes `dossier.json` with the kit's `buildDossier`.

Source layout: `game/cards.js` (suits + card catalogue), `game/rivals.js`
(rival ladder + intents), `game/game-state.js` (duel rules and combos),
`game/rival-ai.js` (intent choice and execution), `game/table-render.js`
(table and card rendering), `game/sound.js` (synthesised audio),
`game/game-boot.js` (screens, flow, input), `game/style.css`, `game/index.html`.
