// rivals.js — the three card-sharps of the Moonmarket ladder and the
// telegraphed intents they cycle through. The player always sees the exact
// next move, so every turn is a readable counter-play decision.

export const INTENT_KINDS = {
  strike: { icon: "⚔", label: (n) => `Strike for ${n}`,
            hint: "Raise a shield, or weaken it with Briar Trap!",
            danger: true },
  heavy:  { icon: "🪓", label: (n) => `Heavy blow for ${n}`,
            hint: "A huge hit — shield up or finish them first!",
            danger: true },
  shield: { icon: "🛡", label: (n) => `Shield +${n}`,
            hint: "Pierce it with Fate Needle, or set up a combo.",
            danger: false },
  heal:   { icon: "✚", label: (n) => `Heal ${n} HP`,
            hint: "No attack coming — strike hard this turn!",
            danger: false },
  curse:  { icon: "☾", label: (n) => `Moon curse: lose ${n} energy`,
            hint: "Spend your energy now — next turn runs short.",
            danger: true },
  burn:   { icon: "🔥", label: (n) => `Kindle: Burn ${n} on you`,
            hint: "You will smoulder — heal or end it quickly.",
            danger: true },
};

// Portrait art: simple hand-drawn SVG faces, one per rival (and the player).
export function portraitSvg(who) {
  const art = {
    player: `<rect width="100" height="100" fill="#1d3a6e"/>
      <circle cx="50" cy="38" r="17" fill="#f2c79b"/>
      <path d="M22 100 C26 68 38 58 50 58 C62 58 74 68 78 100 Z" fill="#14635c"/>
      <path d="M28 34 C32 14 68 14 72 34 L64 30 C58 22 42 22 36 30 Z" fill="#0e2c52"/>
      <path d="M66 8 a11 11 0 1 0 8 18 a13 13 0 1 1 -8 -18Z" fill="#ffd97a"/>
      <circle cx="43" cy="38" r="2.6" fill="#26221c"/><circle cx="57" cy="38" r="2.6" fill="#26221c"/>
      <path d="M43 48 Q50 53 57 48" stroke="#8a5a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="44" y="66" width="12" height="17" rx="2" fill="#fff3d6" transform="rotate(-8 50 74)"/>
      <path d="M50 69 l2.4 5 5.4.6 -4 3.7 1.1 5.3 -4.9-2.8 -4.9 2.8 1.1-5.3 -4-3.7 5.4-.6Z" fill="#9b4de0"/>`,
    pip: `<rect width="100" height="100" fill="#3a5e2a"/>
      <circle cx="50" cy="40" r="17" fill="#e8a878"/>
      <path d="M22 100 C26 70 38 60 50 60 C62 60 74 70 78 100 Z" fill="#7a4a1e"/>
      <path d="M30 30 L70 30 L62 16 L38 16 Z" fill="#2f7a3a"/>
      <circle cx="50" cy="14" r="5" fill="#ffd97a"/>
      <circle cx="43" cy="40" r="2.6" fill="#26221c"/><circle cx="57" cy="40" r="2.6" fill="#26221c"/>
      <path d="M42 51 Q50 57 59 50" stroke="#7a3a22" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="66" cy="70" r="8" fill="#ffd97a" stroke="#b8860b" stroke-width="2.5"/>
      <text x="66" y="75" font-size="11" font-weight="900" text-anchor="middle" fill="#7a5200">P</text>`,
    vex: `<rect width="100" height="100" fill="#4a1e5e"/>
      <circle cx="50" cy="40" r="16" fill="#f0d0c0"/>
      <path d="M20 100 C25 68 38 58 50 58 C62 58 75 68 80 100 Z" fill="#6e1e4a"/>
      <path d="M30 44 C24 14 40 6 50 6 C60 6 76 14 70 44 L63 44 C66 24 58 16 50 16 C42 16 34 24 37 44Z" fill="#2a1038"/>
      <circle cx="50" cy="10" r="4.5" fill="#ff7d9c"/>
      <path d="M37 38 l6 2 M63 38 l-6 2" stroke="#2a1038" stroke-width="3" stroke-linecap="round"/>
      <circle cx="43" cy="42" r="2.4" fill="#26221c"/><circle cx="57" cy="42" r="2.4" fill="#26221c"/>
      <path d="M44 52 Q50 49 57 53" stroke="#c22a5e" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M50 66 l4 8 -4 8 -4 -8Z" fill="#7ce0ff"/>`,
    warden: `<rect width="100" height="100" fill="#5e3a10"/>
      <circle cx="50" cy="40" r="16" fill="#c98d5e"/>
      <path d="M18 100 C24 66 38 56 50 56 C62 56 76 66 82 100 Z" fill="#8a6a1e"/>
      <path d="M32 26 L36 8 L46 20 L50 5 L54 20 L64 8 L68 26 Q50 18 32 26Z" fill="#ffd97a" stroke="#b8860b" stroke-width="2"/>
      <path d="M36 40 l7 1 M64 40 l-7 1" stroke="#3a2410" stroke-width="3.4" stroke-linecap="round"/>
      <circle cx="44" cy="44" r="2.4" fill="#26221c"/><circle cx="56" cy="44" r="2.4" fill="#26221c"/>
      <path d="M38 54 Q50 68 62 54 L60 66 Q50 74 40 66Z" fill="#e8e2d4"/>
      <rect x="42" y="78" width="16" height="12" rx="2" fill="#ffd97a" stroke="#b8860b" stroke-width="2"/>`,
  };
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${art[who] || art.player}</svg>`;
}

// Each rival: hp, hand size (card backs shown), a weighted intent cycle the
// AI draws from, and how much score beating them pays.
export const RIVALS = [
  {
    id: "pip", name: "Pip the Pickpocket", title: "Fast hands, soft heart",
    hp: 26, handSize: 4, reward: 300,
    intents: [
      { kind: "strike", n: 6, w: 4 }, { kind: "strike", n: 8, w: 2 },
      { kind: "shield", n: 6, w: 2 }, { kind: "heal", n: 4, w: 1 },
      { kind: "curse", n: 1, w: 1 },
    ],
  },
  {
    id: "vex", name: "Madame Vex", title: "She reads you like a ledger",
    hp: 36, handSize: 5, reward: 600,
    intents: [
      { kind: "strike", n: 9, w: 4 }, { kind: "heavy", n: 13, w: 1 },
      { kind: "shield", n: 9, w: 2 }, { kind: "burn", n: 3, w: 2 },
      { kind: "heal", n: 6, w: 1 }, { kind: "curse", n: 1, w: 1 },
    ],
  },
  {
    id: "warden", name: "The Gilded Warden", title: "Keeper of the last lantern",
    hp: 48, handSize: 6, reward: 1200,
    intents: [
      { kind: "strike", n: 11, w: 4 }, { kind: "heavy", n: 16, w: 2 },
      { kind: "shield", n: 12, w: 2 }, { kind: "burn", n: 4, w: 2 },
      { kind: "heal", n: 8, w: 1 }, { kind: "curse", n: 1, w: 1 },
    ],
  },
];
