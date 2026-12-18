// cards.js — the four Moonmarket suits and every card in the game.
// Suits are told apart by shape AND colour, never by text alone:
//   Flame = orange flame, Tide = blue droplet, Thorn = green diamond-leaf,
//   Star  = violet star. Each card has a cost (gold gem), a big power
//   number (white badge) and one clear effect.

export const SUITS = {
  flame: { name: "Flame", color: "#e8541e", dark: "#a81f12" },
  tide:  { name: "Tide",  color: "#1b8fd6", dark: "#0d4d8f" },
  thorn: { name: "Thorn", color: "#2f9e4f", dark: "#145c2e" },
  star:  { name: "Star",  color: "#9b4de0", dark: "#5b2a9e" },
};

// Inline SVG suit glyphs, drawn by hand for this game.
export function suitGlyph(suit, fill) {
  const c = fill || "#ffffff";
  const paths = {
    flame: "M32 3 C38 16 52 24 52 40 a20 20 0 1 1 -40 0 C12 26 24 18 27 8 c3 7 6 9 9 11 C34 13 32 8 32 3 Z",
    tide:  "M32 3 C40 18 53 30 53 43 a21 21 0 1 1 -42 0 C11 30 24 18 32 3 Z",
    thorn: "M32 2 L56 32 L32 62 L8 32 Z M32 14 L46 32 L32 50 L18 32 Z",
    star:  "M32 2 L40 24 L63 25 L45 39 L51 62 L32 48 L13 62 L19 39 L1 25 L24 24 Z",
  };
  const inner = suit === "thorn"
    ? `<path d="${paths[suit]}" fill="${c}" fill-rule="evenodd"/><circle cx="32" cy="32" r="6" fill="${c}"/>`
    : `<path d="${paths[suit]}" fill="${c}"/>`;
  return `<svg class="suit-big" viewBox="0 0 64 64" aria-hidden="true">${inner}</svg>`;
}

// Card fields: id, name, suit, cost, power (the big badge number),
// kind (shown under the art), text, fx = effect steps the engine applies.
// Effect verbs: damage, pierce (ignores shield), shield, heal, draw,
// energy, burn (damage at rival turn start), weak (rival hits softer),
// thorns (reflect), selfHarm, weakenIntent, mirrorShield, score.
export const CARDS = {
  emberJab:    { name: "Ember Jab",    suit: "flame", cost: 1, power: 5,  kind: "Flame · Strike",
                 text: "Deal 5 damage.", fx: [["damage", 5]] },
  flameArc:    { name: "Flame Arc",    suit: "flame", cost: 2, power: 8,  kind: "Flame · Strike",
                 text: "Deal 8 damage. Burn 2.", fx: [["damage", 8], ["burn", 2]] },
  cinderSpark: { name: "Cinder Spark", suit: "flame", cost: 0, power: 2,  kind: "Flame · Trick",
                 text: "Deal 2 damage. Draw 1.", fx: [["damage", 2], ["draw", 1]] },
  pyrePact:    { name: "Pyre Pact",    suit: "flame", cost: 3, power: 13, kind: "Flame · Pact",
                 text: "Deal 13 damage. Lose 3 HP.", fx: [["damage", 13], ["selfHarm", 3]] },
  tideGuard:   { name: "Tide Guard",   suit: "tide",  cost: 1, power: 7,  kind: "Tide · Guard",
                 text: "Gain 7 shield.", fx: [["shield", 7]] },
  moonwell:    { name: "Moonwell",     suit: "tide",  cost: 1, power: 4,  kind: "Tide · Renew",
                 text: "Heal 4 HP. Draw 1.", fx: [["heal", 4], ["draw", 1]] },
  riptide:     { name: "Riptide",      suit: "tide",  cost: 2, power: 6,  kind: "Tide · Strike",
                 text: "Deal 6 damage. Gain 5 shield.", fx: [["damage", 6], ["shield", 5]] },
  deepCurrent: { name: "Deep Current", suit: "tide",  cost: 1, power: 2,  kind: "Tide · Trick",
                 text: "Draw 2 cards.", fx: [["draw", 2]] },
  thornLash:   { name: "Thorn Lash",   suit: "thorn", cost: 1, power: 4,  kind: "Thorn · Strike",
                 text: "Deal 4 damage. +4 if you have shield.", fx: [["damageIfShield", 4, 4]] },
  brambleWall: { name: "Bramble Wall", suit: "thorn", cost: 2, power: 10, kind: "Thorn · Guard",
                 text: "Gain 10 shield and Thorns 3.", fx: [["shield", 10], ["thorns", 3]] },
  sapFeast:    { name: "Sap Feast",    suit: "thorn", cost: 2, power: 7,  kind: "Thorn · Renew",
                 text: "Heal 7 HP.", fx: [["heal", 7]] },
  briarTrap:   { name: "Briar Trap",   suit: "thorn", cost: 1, power: 4,  kind: "Thorn · Trick",
                 text: "Rival's next strike is 4 weaker.", fx: [["weakenIntent", 4]] },
  luckyComet:  { name: "Lucky Comet",  suit: "star",  cost: 0, power: 1,  kind: "Star · Trick",
                 text: "Draw 1. Gain 25 score.", fx: [["draw", 1], ["score", 25]] },
  starfall:    { name: "Starfall",     suit: "star",  cost: 3, power: 10, kind: "Star · Strike",
                 text: "Deal 10 damage. Draw 1.", fx: [["damage", 10], ["draw", 1]] },
  gildedMirror:{ name: "Gilded Mirror",suit: "star",  cost: 2, power: 9,  kind: "Star · Guard",
                 text: "Gain shield equal to the rival's intent.", fx: [["mirrorShield", 0]] },
  fateNeedle:  { name: "Fate Needle",  suit: "star",  cost: 1, power: 6,  kind: "Star · Pierce",
                 text: "Pierce: deal 6 damage through shield.", fx: [["pierce", 6]] },
  // --- draft-only treasures, offered between rivals ---
  phoenixCoin: { name: "Phoenix Coin", suit: "flame", cost: 2, power: 9,  kind: "Flame · Treasure",
                 text: "Deal 9 damage. Heal 4 HP.", fx: [["damage", 9], ["heal", 4]] },
  krakenPact:  { name: "Kraken Pact",  suit: "tide",  cost: 3, power: 12, kind: "Tide · Treasure",
                 text: "Gain 12 shield. Draw 1.", fx: [["shield", 12], ["draw", 1]] },
  elderBriar:  { name: "Elder Briar",  suit: "thorn", cost: 2, power: 8,  kind: "Thorn · Treasure",
                 text: "Deal 8 damage. Thorns 4.", fx: [["damage", 8], ["thorns", 4]] },
  cometCrown:  { name: "Comet Crown",  suit: "star",  cost: 1, power: 3,  kind: "Star · Treasure",
                 text: "Gain 1 energy. Draw 2.", fx: [["energy", 1], ["draw", 2]] },
  sunLedger:   { name: "Sun Ledger",   suit: "star",  cost: 2, power: 11, kind: "Star · Treasure",
                 text: "Pierce 11 damage through shield.", fx: [["pierce", 11]] },
  dragonTithed:{ name: "Dragon's Tithe", suit: "flame", cost: 3, power: 16, kind: "Flame · Treasure",
                 text: "Deal 16 damage. Burn 3.", fx: [["damage", 16], ["burn", 3]] },
};

export const DRAFT_POOL = ["phoenixCoin", "krakenPact", "elderBriar",
  "cometCrown", "sunLedger", "dragonTithed", "pyrePact", "starfall"];

// The 18-card starting deck: every suit present, combos always possible.
export const STARTING_DECK = [
  "emberJab", "emberJab", "flameArc", "cinderSpark",
  "tideGuard", "tideGuard", "moonwell", "riptide", "deepCurrent",
  "thornLash", "thornLash", "brambleWall", "sapFeast", "briarTrap",
  "luckyComet", "starfall", "gildedMirror", "fateNeedle",
];
