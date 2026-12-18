// table-render.js — draws the whole table from game state: fighter panels,
// the intent banner, rival card-backs, played cards, combo pips, the hand.
// Cards are big DOM elements so values, suits and costs stay readable.

import { CARDS, SUITS, suitGlyph } from "./cards.js";
import { RIVALS, INTENT_KINDS, portraitSvg } from "./rivals.js";
import { comboBonusFor } from "./game-state.js";

const $ = (id) => document.getElementById(id);

export function buildCardElement(cardId, opts) {
  const card = CARDS[cardId];
  const o = opts || {};
  const el = document.createElement(o.button ? "button" : "div");
  el.className = `card suit-${card.suit}` + (o.mini ? " mini" : "")
    + (o.draft ? " draft-pick" : "") + (o.rivalPlayed ? " rival-played" : "");
  if (o.rotate) el.style.transform = `rotate(${o.rotate}deg)`;
  if (o.delay) el.style.animationDelay = `${o.delay}s`;
  const bonus = o.bonus || 0;
  el.innerHTML = `
    <div class="cost-gem" title="Energy cost"><span>${card.cost}</span></div>
    <div class="card-head">${card.name}</div>
    <div class="card-art">${suitGlyph(card.suit)}
      <div class="power-badge" title="Power">${card.power}${bonus ? `+${bonus}` : ""}</div>
    </div>
    <div class="card-kind">${card.kind}</div>
    <div class="card-text">${card.text}</div>
    ${o.keyLabel ? `<div class="card-key">${o.keyLabel}</div>` : ""}`;
  el.title = `${card.name} — cost ${card.cost}. ${card.text}`;
  return el;
}

function statusChips(fighter, isRival) {
  const chips = [];
  if (fighter.burn > 0) chips.push(`<span class="status-chip burn">🔥 Burn ${fighter.burn}</span>`);
  if (!isRival && fighter.thorns > 0)
    chips.push(`<span class="status-chip thorns">🌿 Thorns ${fighter.thorns}</span>`);
  if (isRival && fighter.weak > 0)
    chips.push(`<span class="status-chip weak">☾ Weak −${fighter.weak}</span>`);
  return chips.join("");
}

function renderFighter(prefix, fighter, name, portraitWho) {
  $(`${prefix}-name`) && ($(`${prefix}-name`).textContent = name);
  $(`${prefix}-portrait`).innerHTML = portraitSvg(portraitWho);
  const pct = Math.max(0, (fighter.hp / fighter.maxHp) * 100);
  $(`${prefix}-hp-fill`).style.width = `${pct}%`;
  $(`${prefix}-hp-text`).textContent = `❤ ${fighter.hp} / ${fighter.maxHp}`;
  $(`${prefix}-status`).innerHTML = statusChips(fighter, prefix === "rival");
  const badge = $(`${prefix}-shield`);
  badge.classList.toggle("hidden", fighter.shield <= 0);
  badge.textContent = `🛡 ${fighter.shield}`;
}

export function renderTable(state, onPlayCard) {
  const rival = state.rival || { def: RIVALS[state.rivalIndex], hp: RIVALS[state.rivalIndex].hp,
    maxHp: RIVALS[state.rivalIndex].hp, shield: 0, burn: 0, weak: 0 };
  renderFighter("rival", rival, rival.def.name, rival.def.id);
  renderFighter("player", state.player, null, "player");

  // Intent banner: the readable, counterable heart of the game.
  const banner = $("intent-banner");
  if (state.intent && state.phase === "duel") {
    const kind = INTENT_KINDS[state.intent.kind];
    banner.classList.toggle("safe", !kind.danger);
    $("intent-icon").textContent = kind.icon;
    $("intent-text").textContent = kind.label(state.intent.n);
    $("intent-hint").textContent = kind.hint;
  } else {
    banner.classList.add("safe");
    $("intent-icon").textContent = "☾";
    $("intent-text").textContent = state.phase === "duel" ? "Rival is thinking…" : "The market watches";
    $("intent-hint").textContent = "Beat all three rivals to take the lantern.";
  }

  // Ladder pips + score.
  const shortNames = ["Pip", "Vex", "Warden"];
  $("ladder-pips").innerHTML = RIVALS.map((r, i) => {
    const cls = i < state.rivalIndex ? "beaten" : i === state.rivalIndex ? "current" : "";
    const mark = i < state.rivalIndex ? "✓ " : "";
    return `<div class="ladder-pip ${cls}">${mark}${shortNames[i]}</div>`;
  }).join("");
  $("score-value").textContent = state.score.toLocaleString("en-US");

  // Rival hand: fanned card-backs.
  const backs = $("rival-hand");
  backs.innerHTML = "";
  const nBacks = rival.def.handSize;
  for (let i = 0; i < nBacks; i++) {
    const b = document.createElement("div");
    b.className = "card-back";
    b.style.transform = `rotate(${(i - (nBacks - 1) / 2) * 7}deg) translateY(${Math.abs(i - (nBacks - 1) / 2) * 5}px)`;
    backs.appendChild(b);
  }

  // Played cards in the centre.
  const played = $("played-cards");
  played.innerHTML = "";
  if (state.played.length === 0) {
    played.innerHTML = `<div class="played-empty">Play cards from your hand —<br>counter the intent above!</div>`;
  } else {
    state.played.slice(-5).forEach((p, i) => {
      played.appendChild(buildCardElement(p.id, {
        mini: true, rivalPlayed: p.by === "rival", delay: i * 0.05,
        rotate: (i - 2) * 2.5,
      }));
    });
  }
  $("played-label").textContent = state.phase === "duel"
    ? `TURN ${state.turn} · PLAYED THIS TURN` : "PLAYED THIS TURN";

  // Combo meter: suit pips filled as cards land.
  const pips = $("combo-pips");
  pips.innerHTML = "";
  for (let i = 0; i < 3; i++) {
    const suit = state.suitsThisTurn[i];
    const pip = document.createElement("div");
    pip.className = "combo-pip" + (suit ? " filled" : "");
    if (suit) {
      pip.style.background = SUITS[suit].color;
      pip.innerHTML = suitGlyph(suit);
    }
    pips.appendChild(pip);
  }
  const distinct = new Set(state.suitsThisTurn).size;
  $("combo-text").innerHTML = state.tricolorUsed
    ? "<b>TRICOLOR CHAIN!</b> Drawn 1, healed 2."
    : state.resonanceUsed
      ? "<b>RESONANCE!</b> Same-suit cards hit +2 harder."
      : distinct === 2
        ? "One more <b>different suit</b> = Tricolor Chain!<br>Or repeat a suit for <b>Resonance +2</b>."
        : "Play 2 cards of one suit: <b>Resonance +2</b> power.<br>Play 3 different suits: <b>Tricolor Chain</b> — draw 1, heal 2.";

  // Energy orbs.
  const orbs = $("energy-orbs");
  orbs.innerHTML = "";
  for (let i = 0; i < state.energyCap; i++) {
    const orb = document.createElement("div");
    orb.className = "energy-orb" + (i < state.energy ? "" : " spent");
    orbs.appendChild(orb);
  }

  // Player hand: fanned, playable cards glow, key numbers shown.
  const hand = $("hand");
  hand.innerHTML = "";
  state.hand.forEach((id, i) => {
    const card = CARDS[id];
    const el = buildCardElement(id, {
      button: true, keyLabel: String(i + 1), delay: i * 0.06,
      rotate: (i - (state.hand.length - 1) / 2) * 3.2,
      bonus: comboBonusFor(state, card),
    });
    el.classList.toggle("playable", card.cost <= state.energy && !state.busy);
    el.classList.toggle("unaffordable", card.cost > state.energy);
    el.addEventListener("click", () => onPlayCard(i));
    hand.appendChild(el);
  });

  $("deck-count").textContent = state.deck.length;
  $("discard-count").textContent = state.discard.length;
  $("end-turn-btn").disabled = state.phase !== "duel" || state.busy;
}

export function showFloater(side, cls, text) {
  const box = $("floaters");
  const el = document.createElement("div");
  el.className = `floater ${cls}`;
  el.textContent = text;
  const spots = {
    rival: [27, 4], player: [22, 88], centre: [50, 30],
  };
  const [x, y] = spots[side] || spots.centre;
  el.style.left = `calc(${x}% + ${(Math.random() * 70 - 35).toFixed(0)}px)`;
  el.style.top = `${y}%`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

export function shakePanel(side) {
  const el = $(side === "rival" ? "rival-panel" : "player-panel");
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

let toastTimer = null;
export function showToast(text) {
  const el = $("toast");
  el.textContent = text;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2400);
}

export function showTurnBanner(text) {
  const el = $("turn-banner");
  el.textContent = text;
  el.classList.remove("hidden");
  el.style.animation = "none";
  void el.offsetWidth;
  el.style.animation = "";
  setTimeout(() => el.classList.add("hidden"), 1150);
}

export function decorateStage() {
  const box = $("lanterns");
  const spots = [
    [36, 58, "#ff9a3d"], [150, 30, "#ff5d73"], [1130, 44, "#ffb52e"],
    [1224, 96, "#7ce0ff"], [60, 300, "#b06ae8"], [1206, 330, "#ff9a3d"],
    [420, 16, "#ffd97a"], [820, 12, "#ff8fb0"],
  ];
  spots.forEach(([x, y, color], i) => {
    const l = document.createElement("div");
    l.className = "lantern";
    l.style.left = `${x}px`;
    l.style.top = `${y}px`;
    l.style.background = `radial-gradient(circle at 50% 42%, #fff6d8, ${color} 62%, rgba(0,0,0,.35))`;
    l.style.animationDelay = `${i * 0.55}s`;
    box.appendChild(l);
  });
  $("title-suits").innerHTML = ["flame", "tide", "thorn", "star"]
    .map((s) => suitGlyph(s, SUITS[s].color)).join("");
  $("title-ladder").innerHTML = RIVALS.map((r, i) => `
    <div class="title-rival">
      <div class="portrait">${portraitSvg(r.id)}</div>
      <div><b>${i + 1}. ${r.name}</b><span>❤ ${r.hp} · ${r.title}</span></div>
    </div>`).join("");
}
