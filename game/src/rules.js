// Turn rules: movement, gear gates, telegraphed wolf lunges, the changed return.
import { generate, regionAt, GEAR, GATE_GEAR, W, H } from "./world.js";

export function newGame(seed) {
  const world = generate(seed);
  return {
    world, seed, quest: world.quest,
    px: world.start.x, py: world.start.y,
    hp: 16, maxHp: 16, stones: 2, rations: 1,
    gear: [], clue: false, objective: false, changed: false,
    over: null, turn: 0, kills: 0, visited: new Set([1]),
    log: ["The mountain calls. Climb the snake path: regions 1 to 9.",
          "Read the signpost (?) in region 2 for a true clue."],
  };
}

const SOLID = new Set(["#", "^", "T", "&", "B", "?"]);
export function tileAt(g, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return "#";
  return g.world.tiles[y][x];
}
export function enemyAt(g, x, y) { return g.world.enemies.find(e => e.hp > 0 && e.x === x && e.y === y); }
function say(g, msg) { g.log.push(msg); if (g.log.length > 5) g.log.shift(); }

function hurt(g, dmg, why) {
  if (g.gear.includes("shield")) dmg = Math.max(1, dmg - 1);
  g.hp -= dmg; say(g, why + " (-" + dmg + " HP)");
  if (g.hp <= 0) { g.hp = 0; g.over = "death"; say(g, "You fall on the pass. The mountain keeps its secret."); }
}

function completeObjective(g) {
  g.objective = true; g.changed = true;
  // The pass changes for the way back: avalanche, storm wolves, snowdrifts.
  const t = g.world.tiles;
  // Avalanche rubble chokes the high regions (never the doors: the way home stays open).
  let rubble = 0;
  for (let y = 0; y < H && rubble < 14; y++) for (let x = 0; x < W && rubble < 14; x++)
    if (t[y][x] === "." && y < 18 && (x * 5 + y * 17 + g.seed) % 13 === 0) { t[y][x] = "A"; rubble++; }
  let drift = 0;
  for (let y = 0; y < H && drift < 26; y++) for (let x = 0; x < W && drift < 26; x++)
    if (t[y][x] === "." && (x * 7 + y * 13 + g.seed) % 11 === 0) { t[y][x] = "s"; drift++; }
  for (const home of [3, 6]) {
    const e = g.world.enemies.find(e => e.home === home);
    if (e) { e.hp = Math.max(e.hp, 4); }
  }
  g.world.enemies.push({ kind: "w", x: 20, y: 22, hp: 4, cool: 0, tele: null, stun: 0, home: 3 });
  g.world.enemies.push({ kind: "w", x: 6, y: 13, hp: 4, cool: 0, tele: null, stun: 0, home: 6 });
  say(g, "DONE: " + g.quest.title + ". Now get back to the Trailhead exit (<).");
  say(g, "The pass CHANGES: avalanche rubble (A) chokes the high regions, snowdrifts (s) slow you, storm wolves hunt the way down!");
}

function interact(g, x, y) {
  const t = tileAt(g, x, y), w = g.world;
  if (t === "?" && !g.clue) { g.clue = true; say(g, "TRUE CLUE: " + g.quest.clue); }
  const item = w.items.find(i => i.x === x && i.y === y);
  if (item) {
    if (g.gear.length >= 4) { say(g, "Pack full (4 gear). Press g to drop your oldest gear, then step on it again."); return; }
    g.gear.push(item.kind); w.items = w.items.filter(i => i !== item); w.tiles[y][x] = ".";
    say(g, "Took " + GEAR[item.kind].name + " — " + GEAR[item.kind].desc + ". Gear " + g.gear.length + "/4.");
  }
  const sup = w.supplies.find(s => s.x === x && s.y === y);
  if (sup) {
    w.supplies = w.supplies.filter(s => s !== sup); w.tiles[y][x] = ".";
    if (sup.kind === "stone") { g.stones++; say(g, "Picked up a throwing stone (f). Stones: " + g.stones); }
    else { g.rations++; say(g, "Picked up a ration (r heals 6). Rations: " + g.rations); }
  }
  if (!g.objective && x === w.target.x && y === w.target.y) {
    if (g.quest.id === "relic") { w.tiles[y][x] = "."; completeObjective(g); }
  }
  if (t === "<" && g.objective) {
    g.over = "victory";
    say(g, "You descend alive. Quest complete in " + g.turn + " turns.");
  } else if (t === "<") say(g, "The way home. Finish the quest first: " + g.quest.verb + ".");
}

// Bump into the quest target / signpost from an adjacent tile.
function bump(g, x, y) {
  const t = tileAt(g, x, y);
  if (t === "?") { interact(g, x, y); return true; }
  if ((t === "&" || t === "B") && !g.objective) {
    const need = g.quest.id === "curse" ? "salt" : "horn";
    if (g.gear.includes(need)) {
      g.gear = g.gear.filter(k => k !== need);
      g.world.tiles[y][x] = ".";
      completeObjective(g);
    } else say(g, "You need the " + GEAR[need].name + " from region 8 first. The clue told true.");
    return true;
  }
  return false;
}

export function act(g, action) {
  if (g.over) return g;
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  let acted = false, slow = false;
  if (dirs[action]) {
    const [dx, dy] = dirs[action], nx = g.px + dx, ny = g.py + dy;
    const foe = enemyAt(g, nx, ny);
    if (foe) {
      const dmg = g.gear.includes("axe") ? 4 : 2;
      foe.hp -= dmg; acted = true;
      say(g, "You strike the " + (foe.kind === "w" ? "wolf" : "wraith") + " for " + dmg + (foe.hp <= 0 ? " — it falls." : " (HP " + foe.hp + ")."));
      if (foe.hp <= 0) { g.kills++; foe.tele = null; }
    } else if (bump(g, nx, ny)) acted = true;
    else {
      const t = tileAt(g, nx, ny);
      if (SOLID.has(t) || t === "A") say(g, t === "A" ? "Avalanche rubble (A). Go around it." : "Solid rock. The pass says no.");
      else if (GATE_GEAR[t] && !g.gear.includes(GATE_GEAR[t]))
        say(g, "Blocked: this " + (t === "~" ? "ice" : t === "=" ? "chasm" : "wind wall") + " needs " + GEAR[GATE_GEAR[t]].name + ". Gear gates danger here.");
      else {
        g.px = nx; g.py = ny; acted = true; slow = t === "s";
        if (t === "~") say(g, "Crampons bite the ice. Safe crossing.");
        if (t === "=") say(g, "Rope taut over the chasm. Safe crossing.");
        if (t === "%") say(g, "The wind cloak turns the gale aside.");
        if (slow) say(g, "Snowdrift: wading costs you — enemies move twice.");
        interact(g, nx, ny);
      }
    }
  } else if (action === "wait") { acted = true; say(g, "You wait, watching the telegraphs (!)."); }
  else if (action === "throw") {
    const foes = g.world.enemies.filter(e => e.hp > 0 && Math.abs(e.x - g.px) + Math.abs(e.y - g.py) <= 5)
      .sort((a, b) => Math.abs(a.x - g.px) + Math.abs(a.y - g.py) - (Math.abs(b.x - g.px) + Math.abs(b.y - g.py)));
    if (!g.stones) say(g, "No stones left.");
    else if (!foes.length) say(g, "No enemy within stone range (5).");
    else {
      g.stones--; const foe = foes[0]; foe.hp -= 2; foe.stun = 2; foe.tele = null; acted = true;
      say(g, "Stone hits the " + (foe.kind === "w" ? "wolf" : "wraith") + ": -2 HP and STUNNED 2 turns. That cancels its lunge.");
      if (foe.hp <= 0) g.kills++;
    }
  } else if (action === "eat") {
    if (!g.rations) say(g, "No rations left.");
    else if (g.hp >= g.maxHp) say(g, "Already at full HP.");
    else { g.rations--; g.hp = Math.min(g.maxHp, g.hp + 6); acted = true; say(g, "Ration eaten. HP " + g.hp + "/" + g.maxHp + "."); }
  } else if (action === "drop") {
    if (!g.gear.length) say(g, "No gear to drop.");
    else {
      const kind = g.gear.shift();
      g.world.items.push({ kind, x: g.px, y: g.py });
      say(g, "Dropped " + GEAR[kind].name + " here. Step on gear to take it (max 4).");
      acted = true;
    }
  }
  if (!acted || g.over) return g;
  g.turn++;
  g.visited.add(regionAt(g.px, g.py));
  enemyTurn(g);
  if (slow && !g.over) enemyTurn(g);
  return g;
}

function enemyTurn(g) {
  for (const e of g.world.enemies) {
    if (e.hp <= 0 || g.over) continue;
    if (e.stun > 0) { e.stun--; continue; }
    const dx = g.px - e.x, dy = g.py - e.y, dist = Math.abs(dx) + Math.abs(dy);
    if (dist > 9) { e.tele = null; continue; }
    // A telegraphed lunge resolves: sidestepping makes it crash and stun itself.
    if (e.tele) {
      const [tx, ty] = e.tele; e.tele = null; e.cool = 3;
      if (g.px === tx && g.py === ty) hurt(g, 4, "The wolf's lunge lands");
      else { e.x = tx; e.y = ty; e.stun = 1; say(g, "The wolf lunges past you and crashes — STUNNED. Sidestepping works."); }
      continue;
    }
    if (dist === 1) { hurt(g, e.kind === "w" ? 2 : 3, e.kind === "w" ? "The wolf bites" : "The wraith chills you"); continue; }
    // Telegraph: a wolf in a straight line within 3 marks your tile with !.
    if (e.kind === "w" && e.cool <= 0 && (dx === 0 || dy === 0) && dist <= 3 && dist > 1) {
      e.tele = [g.px, g.py];
      say(g, "TELEGRAPH: the wolf will lunge to the ! tile next turn. Sidestep, stone it (f), or take 4.");
      continue;
    }
    if (e.cool > 0) e.cool--;
    // Step toward the player if it shortens the distance and the tile is open.
    const steps = Math.abs(dx) > Math.abs(dy) ? [[Math.sign(dx), 0], [0, Math.sign(dy)]] : [[0, Math.sign(dy)], [Math.sign(dx), 0]];
    for (const [sx, sy] of steps) {
      if (!sx && !sy) continue;
      const nx = e.x + sx, ny = e.y + sy, t = tileAt(g, nx, ny);
      if (!SOLID.has(t) && t !== "A" && !GATE_GEAR[t] && !enemyAt(g, nx, ny) && !(nx === g.px && ny === g.py)) { e.x = nx; e.y = ny; break; }
    }
  }
}

export function regionOf(g) { return regionAt(g.px, g.py); }
