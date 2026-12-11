// Boot, keyboard turns, and deterministic staged scenes for screenshots (?shot=...).
import { newGame, act } from "./rules.js";
import { render } from "./render.js";

const els = {
  map: document.getElementById("map"),
  panel: document.getElementById("panel"),
  overlay: document.getElementById("overlay"),
};
const params = new URLSearchParams(location.search);
let seed = parseInt(params.get("seed") || "8854", 10) || 8854;
let game = newGame(seed);

function stage(name) {
  const g = game;
  if (name === "encounter") {
    // An ordinary fight with a real choice: wolf telegraphing, gear carried, clue read.
    g.clue = true; g.gear = ["crampons", "rope", "lantern", "axe"]; g.hp = 12; g.stones = 2; g.turn = 87;
    g.px = 19; g.py = 13; g.visited = new Set([1, 2, 3, 4, 5]);
    const wolf = g.world.enemies.find(e => e.home === 5 && e.kind === "w") || g.world.enemies[0];
    wolf.x = 19; wolf.y = 10; wolf.hp = 4; wolf.tele = [g.px, g.py]; wolf.stun = 0;
    g.log = ["TELEGRAPH: the wolf will lunge to the ! tile next turn.",
             "Choice: sidestep (it crashes, stunned), stone it (f, -2 + stun),",
             "or hold ground and strike back after taking 4. Your axe ends it in one hit."];
  } else if (name === "return") {
    g.clue = true; g.objective = true; g.changed = true;
    g.gear = ["crampons", "rope", "cloak", "shield"]; g.hp = 9; g.turn = 164;
    g.px = 6; g.py = 13; g.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const t = g.world.tiles;
    let rubble = 0;
    for (let y = 0; y < t.length && rubble < 14; y++) for (let x = 0; x < t[0].length && rubble < 14; x++)
      if (t[y][x] === "." && y < 18 && (x * 5 + y * 17 + g.seed) % 13 === 0) { t[y][x] = "A"; rubble++; }
    let drift = 0;
    for (let y = 0; y < t.length && drift < 26; y++) for (let x = 0; x < t[0].length && drift < 26; x++)
      if (t[y][x] === "." && (x * 7 + y * 13 + g.seed) % 11 === 0) { t[y][x] = "s"; drift++; }
    g.world.enemies.push({ kind: "w", x: 9, y: 13, hp: 4, cool: 0, tele: null, stun: 0, home: 6 });
    g.log = ["Objective DONE. The pass has CHANGED for the way back:",
             "avalanche rubble (A) chokes the high regions, snowdrifts (s) slow you,",
             "storm wolves hunt regions 3 and 6. Reach the exit (<) in region 1."];
  } else if (name === "end") {
    g.clue = true; g.objective = true; g.changed = true; g.over = "victory";
    g.gear = ["crampons", "rope", "cloak"]; g.hp = 7; g.turn = 231; g.kills = 5;
    g.px = g.world.exit.x; g.py = g.world.exit.y;
    g.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    g.log = ["You descend alive. Quest complete in 231 turns."];
  }
}

const shot = params.get("shot");
if (shot) stage(shot);
render(game, els);

const KEYS = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", s: "down", a: "left", d: "right",
  k: "up", j: "down", h: "left", l: "right",
  ".": "wait", f: "throw", r: "eat", g: "drop",
};
// Mouse: click a tile and the adventurer steps one tile toward it (same turn rules).
els.map.addEventListener("click", (ev) => {
  const rect = els.map.getBoundingClientRect();
  const tx = Math.floor((ev.clientX - rect.left - 14) / 14.6);
  const ty = Math.floor((ev.clientY - rect.top - 12) / 22.7);
  const dx = tx - game.px, dy = ty - game.py;
  if (!dx && !dy) return;
  const action = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
  act(game, action);
  render(game, els);
});

addEventListener("keydown", (ev) => {
  if (ev.key === "n") { seed = (seed * 1103515245 + 12345) % 100000; game = newGame(seed); render(game, els); return; }
  const action = KEYS[ev.key];
  if (!action) return;
  ev.preventDefault();
  act(game, action);
  render(game, els);
});
