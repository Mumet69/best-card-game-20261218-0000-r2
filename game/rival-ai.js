// rival-ai.js — how rivals choose and execute their telegraphed intent.
// The intent is picked BEFORE the player's turn and shown in the banner,
// so the player can always read and counter it. The AI reacts a little:
// hurt rivals heal more, shielded players invite heavier blows.

import { rand, hurtPlayer } from "./game-state.js";

export function chooseIntent(state) {
  const r = state.rival;
  const options = r.def.intents.map((it) => {
    let w = it.w;
    if (it.kind === "heal" && r.hp > r.maxHp * 0.65) w *= 0.25;
    if (it.kind === "heal" && r.hp < r.maxHp * 0.35) w *= 2.4;
    if (it.kind === "shield" && r.shield >= 8) w *= 0.3;
    if ((it.kind === "strike" || it.kind === "heavy") && state.player.shield >= 9) w *= 0.55;
    if (it.kind === "curse" && state.turn <= 1) w = 0;
    return { ...it, w };
  }).filter((it) => it.w > 0);
  let total = options.reduce((s, it) => s + it.w, 0);
  let roll = rand() * total;
  for (const it of options) {
    roll -= it.w;
    if (roll <= 0) return { kind: it.kind, n: it.n };
  }
  const last = options[options.length - 1];
  return { kind: last.kind, n: last.n };
}

// Execute the shown intent. Returns events for the renderer.
export function executeIntent(state) {
  const events = [];
  const r = state.rival;
  const intent = state.intent;
  if (!intent) return events;

  // Burn ticks before the rival acts.
  if (r.burn > 0) {
    r.hp = Math.max(0, r.hp - r.burn);
    events.push({ type: "floater", side: "rival", cls: "hurt", text: `🔥 burn −${r.burn}` });
    r.burn = Math.max(0, r.burn - 1);
    if (r.hp <= 0) return events;
  }
  if (state.player.burn > 0) {
    state.player.hp = Math.max(0, state.player.hp - state.player.burn);
    events.push({ type: "floater", side: "player", cls: "hurt", text: `🔥 burn −${state.player.burn}` });
    state.player.burn = Math.max(0, state.player.burn - 1);
    if (state.player.hp <= 0) return events;
  }

  switch (intent.kind) {
    case "strike":
    case "heavy": {
      const dmg = Math.max(0, intent.n - r.weak);
      r.weak = 0;
      events.push({ type: "sfx", name: "hurt" });
      hurtPlayer(state, dmg, events);
      break;
    }
    case "shield":
      r.shield += intent.n;
      events.push({ type: "floater", side: "rival", cls: "shield", text: `🛡 +${intent.n}` });
      events.push({ type: "sfx", name: "shield" });
      break;
    case "heal": {
      const healed = Math.min(intent.n, r.maxHp - r.hp);
      r.hp += healed;
      events.push({ type: "floater", side: "rival", cls: "heal", text: `✚ +${healed} HP` });
      events.push({ type: "sfx", name: "heal" });
      break;
    }
    case "curse":
      state.energyPenalty += intent.n;
      events.push({ type: "floater", side: "player", cls: "combo", text: `☾ −${intent.n} energy next turn` });
      break;
    case "burn":
      state.player.burn += intent.n;
      events.push({ type: "floater", side: "player", cls: "hurt", text: `🔥 Burn ${state.player.burn}` });
      events.push({ type: "sfx", name: "hit" });
      break;
  }
  return events;
}
