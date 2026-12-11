// Seeded generation of the nine-region mountain pass.
// Regions snake upward:  7 8 9 / 6 5 4 / 1 2 3  (1 = trailhead, 9 = summit).
export const RW = 13, RH = 9, W = RW * 3, H = RH * 3;
export const REGION_NAMES = ["", "Trailhead", "Pine Shelf", "Frozen Tarn", "Goat Steps",
  "Echo Hollow", "Wind Gate", "Ember Shrine", "Beast Den", "The Summit"];
// region number -> grid cell [col,row]
export const CELL = { 1: [0, 2], 2: [1, 2], 3: [2, 2], 4: [2, 1], 5: [1, 1], 6: [0, 1], 7: [0, 0], 8: [1, 0], 9: [2, 0] };

export function rngFrom(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const QUESTS = [
  { id: "relic", title: "Recover the Sun Relic", target: "*", verb: "take the Sun Relic (*) from the Summit",
    clue: "The signpost is carved deep: 'The Relic sleeps at the Summit. Ice, chasm and wind guard the snake path — crampons, rope, cloak. Carry all three, or turn back.'" },
  { id: "curse", title: "Break the Ember Curse", target: "&", verb: "pour moon-salt on the cursed shrine (&) at the Summit",
    clue: "The signpost is carved deep: 'Moon-salt rests in the Beast Den (region 8). Salt breaks the Ember Curse at the Summit shrine. Ice, chasm and wind want crampons, rope, cloak.'" },
  { id: "beast", title: "Drive Out the Pass Beast", target: "B", verb: "sound the war-horn beside the Beast (B) at the Summit",
    clue: "The signpost is carved deep: 'The war-horn hangs in the Beast Den (region 8). One blast at the Summit drives the Beast off. Ice, chasm and wind want crampons, rope, cloak.'" },
];

export const GEAR = {
  crampons: { ch: "c", name: "crampons", desc: "cross ice (~)" },
  rope: { ch: "r", name: "climbing rope", desc: "cross chasms (=)" },
  cloak: { ch: "k", name: "wind cloak", desc: "pass wind walls (%)" },
  axe: { ch: "a", name: "ice axe", desc: "+2 bump damage" },
  shield: { ch: "s", name: "pine shield", desc: "-1 damage taken" },
  lantern: { ch: "l", name: "storm lantern", desc: "see far in Echo Hollow" },
  salt: { ch: "m", name: "moon-salt", desc: "breaks the curse" },
  horn: { ch: "h", name: "war-horn", desc: "drives out the Beast" },
};

// Doors on the snake path that demand gear, keyed "from-to".
const GATES = { "2-3": "~", "4-5": "=", "6-7": "%" };
export const GATE_GEAR = { "~": "crampons", "=": "rope", "%": "cloak" };

function regionAt(x, y) {
  const col = Math.floor(x / RW), row = Math.floor(y / RH);
  for (const n in CELL) if (CELL[n][0] === col && CELL[n][1] === row) return +n;
  return 0;
}
export { regionAt };

export function generate(seed) {
  const rnd = rngFrom(seed);
  const quest = QUESTS[Math.abs(seed) % 3];
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const lx = x % RW, ly = y % RH;
      const edge = lx === 0 || ly === 0 || lx === RW - 1 || ly === RH - 1;
      row.push(edge ? "#" : ".");
    }
    tiles.push(row);
  }
  // Carve doors between every pair of neighbouring regions; gate three of them.
  const doors = [];
  for (let n = 1; n <= 9; n++) {
    const [c, r] = CELL[n];
    for (const m of [n + 1]) {
      if (m > 9) continue;
      const [c2, r2] = CELL[m];
      if (Math.abs(c - c2) + Math.abs(r - r2) !== 1) continue;
      let x, y;
      if (r === r2) { x = Math.max(c, c2) * RW; y = r * RH + 4; tiles[y][x - 1] = "."; tiles[y][x] = "."; }
      else { y = Math.max(r, r2) * RH; x = c * RW + 6; tiles[y - 1][x] = "."; tiles[y][x] = "."; }
      const gate = GATES[n + "-" + m];
      if (gate) { if (r === r2) tiles[y][x] = gate; else tiles[y][x] = gate; }
      doors.push({ x, y, from: n, to: m, gate: gate || null });
    }
  }
  // Shortcut doors (vertical neighbours not on the snake) stay shut rock:
  // the snake is the one true path, which keeps gear gating honest.
  const free = (n) => {
    const [c, r] = CELL[n]; const out = [];
    for (let y = r * RH + 1; y < r * RH + RH - 1; y++)
      for (let x = c * RW + 1; x < c * RW + RW - 1; x++)
        if (tiles[y][x] === ".") out.push([x, y]);
    return out;
  };
  const pick = (n, avoid = []) => {
    const cells = free(n).filter(([x, y]) => !avoid.some(([ax, ay]) => Math.abs(ax - x) + Math.abs(ay - y) < 3));
    return cells[Math.floor(rnd() * cells.length)] || free(n)[0];
  };
  // Scenery per region, seeded but never on door rows/columns near the middle.
  const scenery = { 1: "TT", 2: "TTTT", 3: "~~^^", 4: "^^^^", 5: "##TT", 6: "^^%%", 7: "TT^^", 8: "####", 9: "^^^^" };
  for (let n = 1; n <= 9; n++) {
    for (const ch of scenery[n]) {
      const [x, y] = pick(n);
      if (Math.abs((x % RW) - 6) > 1 && Math.abs((y % RH) - 4) > 1) tiles[y][x] = ch;
    }
  }
  const items = [];
  const place = (kind, region) => { const [x, y] = pick(region); items.push({ kind, x, y }); tiles[y][x] = GEAR[kind].ch; };
  place("crampons", 2); place("rope", 4); place("cloak", 6);
  place("axe", 3); place("shield", 5); place("lantern", 5);
  if (quest.id === "curse") place("salt", 8);
  if (quest.id === "beast") place("horn", 8);
  // Supplies and the true-clue signpost.
  const supplies = [];
  for (const [kind, region] of [["stone", 1], ["stone", 4], ["stone", 7], ["ration", 2], ["ration", 6], ["ration", 8]]) {
    const [x, y] = pick(region); supplies.push({ kind, x, y }); tiles[y][x] = kind === "stone" ? "o" : "!";
  }
  const [sx, sy] = pick(2); tiles[sy][sx] = "?";
  const signpost = { x: sx, y: sy };
  // Quest target at the Summit, exit at the Trailhead.
  const [tx, ty] = pick(9); tiles[ty][tx] = quest.target;
  const target = { x: tx, y: ty };
  const exit = { x: 2, y: 2 * RH + 4 }; tiles[exit.y][exit.x] = "<";
  const start = { x: 3, y: 2 * RH + 4 }; tiles[start.y][start.x] = ".";
  // Enemies: wolves lunge (telegraphed), wraiths drift and chill.
  const enemies = [];
  const kinds = { 2: ["w"], 3: ["w"], 4: ["w", "w"], 5: ["x", "w"], 6: ["w", "x"], 7: ["x", "w"], 8: ["w", "w", "x"], 9: ["x"] };
  for (let n = 2; n <= 9; n++) for (const kind of kinds[n]) {
    const [x, y] = pick(n);
    enemies.push({ kind, x, y, hp: kind === "w" ? 4 : 6, cool: 0, tele: null, stun: 0, home: n });
    tiles[y][x] = ".";
  }
  return { seed, quest, tiles, doors, items, supplies, signpost, target, exit, start, enemies };
}
