// game-state.js — duel rules: deck, energy, combos, damage and score.
// Pure logic, no DOM. Every action returns a list of events the renderer
// turns into floating numbers, shakes and sounds.

import { CARDS, STARTING_DECK, DRAFT_POOL } from "./cards.js";
import { RIVALS } from "./rivals.js";

export const PLAYER_MAX_HP = 30;
export const BASE_ENERGY = 3;
export const HAND_LIMIT = 7;

let rngState = (Date.now() % 2147483647) || 12345;
export function seedRng(n) { rngState = n % 2147483647 || 12345; }
export function rand() { // deterministic LCG, reseeded for screenshot states
  rngState = (rngState * 48271) % 2147483647;
  return (rngState - 1) / 2147483646;
}
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function newRun() {
  return {
    phase: "title",            // title | duel | draft | won | lost
    rivalIndex: 0,
    player: { hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP, shield: 0, burn: 0, thorns: 0 },
    rival: null,               // { def, hp, maxHp, shield, burn, weak }
    deck: shuffle(STARTING_DECK),
    hand: [], discard: [], played: [],
    energy: BASE_ENERGY, energyCap: BASE_ENERGY, energyPenalty: 0,
    turn: 1, suitsThisTurn: [], resonanceUsed: false, tricolorUsed: false,
    intent: null, busy: false,
    score: 0, stats: { damage: 0, combos: 0, cardsPlayed: 0, turns: 0, blocked: 0 },
  };
}

export function startDuel(state, rivalIndex) {
  const def = RIVALS[rivalIndex];
  state.rivalIndex = rivalIndex;
  state.rival = { def, hp: def.hp, maxHp: def.hp, shield: 0, burn: 0, weak: 0 };
  state.player.shield = 0; state.player.burn = 0; state.player.thorns = 0;
  const playedIds = state.played.map((p) => (typeof p === "string" ? p : p.id));
  state.deck = shuffle(state.deck.concat(state.hand, state.discard, playedIds));
  state.hand = []; state.discard = []; state.played = [];
  state.turn = 1; state.phase = "duel"; state.busy = false;
  drawCards(state, 5);
  beginPlayerTurn(state, true);
}

export function drawCards(state, n) {
  const events = [];
  for (let i = 0; i < n; i++) {
    if (state.hand.length >= HAND_LIMIT) break;
    if (state.deck.length === 0) {
      if (state.discard.length === 0) break;
      state.deck = shuffle(state.discard);
      state.discard = [];
      events.push({ type: "toast", text: "Discard shuffled back into the deck" });
    }
    state.hand.push(state.deck.pop());
  }
  return events;
}

export function beginPlayerTurn(state, firstTurn) {
  state.energyCap = BASE_ENERGY + (state.turn >= 5 ? 1 : 0); // late duels open up
  state.energy = Math.max(0, state.energyCap - state.energyPenalty);
  state.energyPenalty = 0;
  state.suitsThisTurn = [];
  state.resonanceUsed = false;
  state.tricolorUsed = false;
  state.played = state.played.filter((p) => p.by === "rival" && state.turn === 1);
  if (!firstTurn) drawCards(state, 2);
}

// How much bonus power a card gets from combos right now (shown on the card).
export function comboBonusFor(state, card) {
  const suits = state.suitsThisTurn;
  if (suits.length === 0) return 0;
  return suits.includes(card.suit) ? 2 : 0; // Resonance preview
}

function hurtRival(state, amount, pierce, events) {
  const r = state.rival;
  let left = amount;
  if (!pierce && r.shield > 0) {
    const soaked = Math.min(r.shield, left);
    r.shield -= soaked; left -= soaked;
    if (soaked > 0) events.push({ type: "floater", side: "rival", cls: "shield", text: `🛡 −${soaked}` });
  }
  if (left > 0) {
    r.hp = Math.max(0, r.hp - left);
    state.stats.damage += left;
    state.score += left * 10;
    events.push({ type: "floater", side: "rival", cls: "hurt", text: `−${left} HP` });
    events.push({ type: "shake", side: "rival" });
  }
  return left;
}

export function hurtPlayer(state, amount, events) {
  const p = state.player;
  let left = amount;
  if (p.shield > 0) {
    const soaked = Math.min(p.shield, left);
    p.shield -= soaked; left -= soaked;
    state.stats.blocked += soaked;
    if (soaked > 0) events.push({ type: "floater", side: "player", cls: "shield", text: `🛡 blocked ${soaked}` });
  }
  if (left > 0) {
    p.hp = Math.max(0, p.hp - left);
    events.push({ type: "floater", side: "player", cls: "hurt", text: `−${left} HP` });
    events.push({ type: "shake", side: "player" });
  }
  if (p.thorns > 0 && amount > 0) {
    events.push({ type: "floater", side: "rival", cls: "hurt", text: `🌿 thorns −${p.thorns}` });
    hurtRival(state, p.thorns, true, events);
  }
  return left;
}

// Play hand[index]. Returns events, or null if the card cannot be played.
export function playCard(state, index) {
  if (state.phase !== "duel" || state.busy) return null;
  const id = state.hand[index];
  if (!id) return null;
  const card = CARDS[id];
  if (card.cost > state.energy) return null;
  const events = [];
  state.energy -= card.cost;
  state.hand.splice(index, 1);
  state.played.push({ id, by: "player" });
  state.stats.cardsPlayed++;

  // Combo bookkeeping: Resonance (same suit again) and Tricolor Chain.
  const resonance = state.suitsThisTurn.includes(card.suit);
  state.suitsThisTurn.push(card.suit);
  const distinct = new Set(state.suitsThisTurn).size;
  const bonus = resonance ? 2 : 0;
  if (resonance && !state.resonanceUsed) {
    state.resonanceUsed = true;
    state.stats.combos++;
    state.score += 60;
    events.push({ type: "floater", side: "centre", cls: "combo", text: "RESONANCE +2 ⚡" });
    events.push({ type: "sfx", name: "combo" });
  }

  for (const [verb, n, extra] of card.fx) {
    const boosted = (verb === "damage" || verb === "pierce" || verb === "shield" || verb === "heal")
      ? n + bonus : n;
    switch (verb) {
      case "damage": hurtRival(state, boosted, false, events); events.push({ type: "sfx", name: "hit" }); break;
      case "pierce": hurtRival(state, boosted, true, events); events.push({ type: "sfx", name: "hit" }); break;
      case "damageIfShield": {
        const total = n + bonus + (state.player.shield > 0 ? extra : 0);
        hurtRival(state, total, false, events); events.push({ type: "sfx", name: "hit" });
        break;
      }
      case "shield":
        state.player.shield += boosted;
        events.push({ type: "floater", side: "player", cls: "shield", text: `🛡 +${boosted}` });
        events.push({ type: "sfx", name: "shield" });
        break;
      case "heal": {
        const healed = Math.min(boosted, state.player.maxHp - state.player.hp);
        state.player.hp += healed;
        if (healed > 0) events.push({ type: "floater", side: "player", cls: "heal", text: `✚ +${healed} HP` });
        events.push({ type: "sfx", name: "heal" });
        break;
      }
      case "draw": events.push(...drawCards(state, n)); events.push({ type: "sfx", name: "deal" }); break;
      case "energy": state.energy += n; events.push({ type: "floater", side: "player", cls: "combo", text: `⚡ +${n} energy` }); break;
      case "burn":
        state.rival.burn += n;
        events.push({ type: "floater", side: "rival", cls: "hurt", text: `🔥 Burn ${state.rival.burn}` });
        break;
      case "thorns":
        state.player.thorns += n;
        events.push({ type: "floater", side: "player", cls: "heal", text: `🌿 Thorns ${state.player.thorns}` });
        break;
      case "weakenIntent": {
        if (state.intent && (state.intent.kind === "strike" || state.intent.kind === "heavy")) {
          state.intent = { ...state.intent, n: Math.max(0, state.intent.n - n) };
          events.push({ type: "floater", side: "rival", cls: "combo", text: `☾ intent −${n}` });
        } else {
          state.rival.weak += n;
          events.push({ type: "floater", side: "rival", cls: "combo", text: `☾ weakened` });
        }
        break;
      }
      case "mirrorShield": {
        const gain = state.intent ? Math.max(4, state.intent.n) : 6;
        state.player.shield += gain;
        events.push({ type: "floater", side: "player", cls: "shield", text: `🪞 🛡 +${gain}` });
        events.push({ type: "sfx", name: "shield" });
        break;
      }
      case "selfHarm":
        state.player.hp = Math.max(1, state.player.hp - n);
        events.push({ type: "floater", side: "player", cls: "hurt", text: `pact −${n} HP` });
        break;
      case "score": state.score += n; events.push({ type: "floater", side: "centre", cls: "combo", text: `★ +${n} score` }); break;
    }
  }

  if (distinct >= 3 && !state.tricolorUsed) {
    state.tricolorUsed = true;
    state.stats.combos++;
    state.score += 100;
    const healed = Math.min(2, state.player.maxHp - state.player.hp);
    state.player.hp += healed;
    events.push(...drawCards(state, 1));
    events.push({ type: "floater", side: "centre", cls: "combo", text: "TRICOLOR CHAIN! draw 1 · heal 2" });
    events.push({ type: "sfx", name: "combo" });
  }
  return events;
}

export function checkDuelEnd(state) {
  if (state.rival && state.rival.hp <= 0) return "rival-down";
  if (state.player.hp <= 0) return "player-down";
  return null;
}

// Three distinct draft offers, weighted to suits the player already runs.
export function draftOffers(state) {
  const pool = shuffle(DRAFT_POOL.slice());
  return pool.slice(0, 3);
}

export function applyDraftPick(state, cardId) {
  if (cardId) state.deck.push(cardId);
  else state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 5); // breather
  state.score += state.rival ? state.rival.def.reward : 0;
}
