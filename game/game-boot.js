// game-boot.js — screens and flow: title → duel → draft → next rival →
// win/loss, plus keyboard/mouse input and the confetti flourish.
// A ?shot=title|table|win|loss parameter stages a deterministic scene so
// the entry screenshots are real renders of this exact code.

import { CARDS } from "./cards.js";
import { RIVALS } from "./rivals.js";
import {
  newRun, startDuel, playCard, beginPlayerTurn, checkDuelEnd,
  draftOffers, applyDraftPick, seedRng,
} from "./game-state.js";
import { chooseIntent, executeIntent } from "./rival-ai.js";
import {
  renderTable, buildCardElement, showFloater, shakePanel,
  showToast, showTurnBanner, decorateStage,
} from "./table-render.js";
import { sfx, toggleMute, soundMuted } from "./sound.js";

const $ = (id) => document.getElementById(id);
let state = newRun();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function render() { renderTable(state, onPlayCard); }

function runEvents(events) {
  let delay = 0;
  for (const ev of events || []) {
    const at = delay;
    delay += 130;
    setTimeout(() => {
      if (ev.type === "floater") showFloater(ev.side, ev.cls, ev.text);
      else if (ev.type === "shake") shakePanel(ev.side);
      else if (ev.type === "toast") showToast(ev.text);
      else if (ev.type === "sfx" && sfx[ev.name]) sfx[ev.name]();
    }, at);
  }
  return delay;
}

async function onPlayCard(index) {
  if (state.phase !== "duel" || state.busy) return;
  const card = CARDS[state.hand[index]];
  if (!card) return;
  if (card.cost > state.energy) {
    showToast(`Not enough energy — ${card.name} costs ${card.cost} ⚡`);
    return;
  }
  sfx.play();
  const events = playCard(state, index);
  render();
  runEvents(events);
  await afterAction();
}

async function afterAction() {
  const end = checkDuelEnd(state);
  if (end === "rival-down") { await rivalDefeated(); return; }
  if (end === "player-down") { await gameLost(); }
}

async function onEndTurn() {
  if (state.phase !== "duel" || state.busy) return;
  state.busy = true;
  state.stats.turns++;
  // Played cards and the rest of the hand go to discard; fresh hand next turn.
  state.discard.push(...state.played.filter((p) => p.by === "player").map((p) => p.id));
  state.discard.push(...state.hand);
  state.hand = [];
  render();
  showTurnBanner(`${state.rival.def.name.split(" ").pop().toUpperCase()} ACTS!`);
  sfx.turn();
  await wait(780);
  const events = executeIntent(state);
  render();
  runEvents(events);
  await wait(950);
  state.busy = false;
  const end = checkDuelEnd(state);
  if (end === "rival-down") { await rivalDefeated(); return; }
  if (end === "player-down") { await gameLost(); return; }
  state.turn++;
  state.played = [];
  beginPlayerTurn(state, false);
  state.intent = chooseIntent(state);
  render();
  sfx.deal();
  showToast(`Turn ${state.turn} — ${intentAdvice()}`);
}

function intentAdvice() {
  if (!state.intent) return "your move";
  const advice = {
    strike: "shield up or weaken the strike",
    heavy: "big hit coming — block it!",
    shield: "pierce the shield or build a combo",
    heal: "free turn — strike hard!",
    curse: "spend energy before the curse lands",
    burn: "you are about to smoulder",
  };
  return advice[state.intent.kind] || "your move";
}

async function rivalDefeated() {
  state.busy = true;
  state.score += Math.max(0, state.player.hp) * 5;
  render();
  sfx.draft();
  confettiBurst(90);
  showTurnBanner("RIVAL DEFEATED! ★");
  await wait(1400);
  state.busy = false;
  if (state.rivalIndex >= RIVALS.length - 1) { gameWon(); return; }
  openDraft();
}

function openDraft() {
  state.phase = "draft";
  $("draft-title").textContent = `${state.rival.def.name} defeated! ★`;
  $("draft-sub").textContent =
    `Score ${state.score.toLocaleString("en-US")} · the market offers one card for your deck. ` +
    `Next: ${RIVALS[state.rivalIndex + 1].name} (❤ ${RIVALS[state.rivalIndex + 1].hp}).`;
  const box = $("draft-choices");
  box.innerHTML = "";
  for (const id of draftOffers(state)) {
    const el = buildCardElement(id, { button: true, draft: true });
    el.addEventListener("click", () => pickDraft(id));
    box.appendChild(el);
  }
  $("draft-screen").classList.remove("hidden");
  render();
}

function pickDraft(cardId) {
  applyDraftPick(state, cardId);
  $("draft-screen").classList.add("hidden");
  sfx.draft();
  startDuel(state, state.rivalIndex + 1);
  state.intent = chooseIntent(state);
  render();
  showTurnBanner(`DUEL ${state.rivalIndex + 1} — ${state.rival.def.name.toUpperCase()}`);
  showToast(cardId
    ? `${CARDS[cardId].name} added to your deck · healed 5`
    : "Healed 11 HP instead");
}

function endStatsHtml() {
  const s = state.stats;
  const cells = [
    [state.score.toLocaleString("en-US"), "FINAL SCORE"],
    [s.damage, "DAMAGE DEALT"],
    [s.combos, "COMBOS LANDED"],
    [s.blocked, "DAMAGE BLOCKED"],
    [s.cardsPlayed, "CARDS PLAYED"],
  ];
  return cells.map(([v, label]) =>
    `<div class="end-stat"><b>${v}</b><span>${label}</span></div>`).join("");
}

function gameWon() {
  state.phase = "won";
  state.score += state.rival.def.reward;
  $("end-screen").classList.remove("hidden", "lost");
  $("end-emblem").textContent = "★";
  $("end-title").textContent = "CHAMPION OF THE MOONMARKET";
  $("end-sub").textContent =
    "All three rivals bow to the Night Broker. The last lantern is yours. 🏮";
  $("end-stats").innerHTML = endStatsHtml();
  render();
  sfx.win();
  confettiBurst(240);
}

async function gameLost() {
  state.phase = "lost";
  render();
  showTurnBanner("YOU FALL…");
  sfx.lose();
  await wait(1200);
  $("end-screen").classList.remove("hidden");
  $("end-screen").classList.add("lost");
  $("end-emblem").textContent = "☾";
  $("end-title").textContent = "THE LANTERNS DIM";
  $("end-sub").textContent =
    `${state.rival.def.name} takes the pot this time. Read the intent, counter it, and the market is yours.`;
  $("end-stats").innerHTML = endStatsHtml();
  render();
}

function startRun() {
  state = newRun();
  $("title-screen").classList.add("hidden");
  $("end-screen").classList.add("hidden");
  $("draft-screen").classList.add("hidden");
  startDuel(state, 0);
  state.intent = chooseIntent(state);
  render();
  sfx.deal();
  showTurnBanner("DUEL 1 — PIP THE PICKPOCKET");
  showToast("Read the intent banner, then play cards to counter it!");
}

// Confetti flourish on a full-stage canvas (win screen + rival defeats).
function confettiBurst(count) {
  const canvas = $("confetti");
  canvas.width = 1280; canvas.height = 720;
  const g = canvas.getContext("2d");
  const colors = ["#ffd97a", "#ff7d9c", "#7ce0ff", "#6ff2b0", "#b06ae8", "#ffb52e"];
  const parts = Array.from({ length: count }, () => ({
    x: 640 + (Math.random() - 0.5) * 700, y: 300 + (Math.random() - 0.5) * 120,
    vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 11 - 3,
    w: 6 + Math.random() * 7, h: 9 + Math.random() * 9,
    rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  (function frame(now) {
    const t = (now - t0) / 1000;
    g.clearRect(0, 0, 1280, 720);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.32; p.rot += p.vr;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.globalAlpha = Math.max(0, 1 - t / 2.6);
      g.fillStyle = p.color;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }
    if (t < 2.7) requestAnimationFrame(frame);
    else g.clearRect(0, 0, 1280, 720);
  })(t0);
}

// Deterministic staged scenes for the entry screenshots (?shot=...).
function stageShot(kind) {
  document.body.classList.add("shot-mode");
  seedRng(20261218);
  state = newRun();
  if (kind === "title") { render(); return; }
  $("title-screen").classList.add("hidden");
  startDuel(state, 1); // Madame Vex, mid-ladder
  state.turn = 4;
  state.score = 1450;
  state.stats = { damage: 41, combos: 3, cardsPlayed: 11, turns: 3, blocked: 14 };
  state.player.hp = 22; state.player.shield = 7; state.player.thorns = 3;
  state.rival.hp = 19; state.rival.shield = 0; state.rival.burn = 2;
  state.intent = { kind: "strike", n: 9 };
  state.hand = ["flameArc", "tideGuard", "thornLash", "starfall", "luckyComet"];
  state.deck = state.deck.slice(0, 8);
  state.discard = ["emberJab", "moonwell", "briarTrap"];
  state.energy = 3; state.energyCap = 3;
  state.played = [{ id: "emberJab", by: "player" }, { id: "cinderSpark", by: "player" }];
  state.suitsThisTurn = ["flame", "flame"];
  state.resonanceUsed = true;
  if (kind === "table") { render(); return; }
  if (kind === "win") {
    state.rivalIndex = 2;
    state.rival = { def: RIVALS[2], hp: 0, maxHp: RIVALS[2].hp, shield: 0, burn: 0, weak: 0 };
    state.player.hp = 17; state.player.shield = 5;
    state.score = 4860;
    state.stats = { damage: 118, combos: 9, cardsPlayed: 34, turns: 16, blocked: 47 };
    state.phase = "won";
    $("end-screen").classList.remove("hidden", "lost");
    $("end-emblem").textContent = "★";
    $("end-title").textContent = "CHAMPION OF THE MOONMARKET";
    $("end-sub").textContent =
      "All three rivals bow to the Night Broker. The last lantern is yours. 🏮";
    $("end-stats").innerHTML = endStatsHtml();
    render();
    confettiBurst(200);
    return;
  }
  if (kind === "loss") {
    state.player.hp = 0; state.player.shield = 0;
    state.rival.hp = 8;
    state.score = 1720;
    state.stats = { damage: 52, combos: 4, cardsPlayed: 19, turns: 9, blocked: 21 };
    state.phase = "lost";
    $("end-screen").classList.remove("hidden");
    $("end-screen").classList.add("lost");
    $("end-emblem").textContent = "☾";
    $("end-title").textContent = "THE LANTERNS DIM";
    $("end-sub").textContent =
      "Madame Vex takes the pot this time. Read the intent, counter it, and the market is yours.";
    $("end-stats").innerHTML = endStatsHtml();
    render();
  }
}

function fitStage() {
  const stage = $("stage");
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
  stage.style.transformOrigin = "top center";
}

function boot() {
  decorateStage();
  $("start-btn").addEventListener("click", startRun);
  $("again-btn").addEventListener("click", startRun);
  $("end-turn-btn").addEventListener("click", onEndTurn);
  $("draft-skip-btn").addEventListener("click", () => pickDraft(null));
  $("mute-btn").addEventListener("click", () => {
    $("mute-btn").textContent = toggleMute() ? "♪ Sound off" : "♪ Sound on";
  });
  document.addEventListener("keydown", (e) => {
    if (e.key >= "1" && e.key <= "7") onPlayCard(Number(e.key) - 1);
    else if (e.key === "Enter" || e.key === " ") {
      if (state.phase === "title") startRun();
      else if (state.phase === "won" || state.phase === "lost") startRun();
      else onEndTurn();
      e.preventDefault();
    } else if (e.key.toLowerCase() === "m") $("mute-btn").click();
    else if (e.key === "Escape" && state.phase === "duel") {
      showToast("Counter the intent: shield strikes, pierce shields, punish heals.");
    }
  });
  window.addEventListener("resize", fitStage);
  fitStage();
  const shot = new URLSearchParams(location.search).get("shot");
  if (shot) stageShot(shot);
  else { state = newRun(); startDuel(state, 0); state.phase = "title";
    state.intent = { kind: "strike", n: 6 }; render(); }
  void soundMuted;
}

boot();
