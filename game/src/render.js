// ASCII rendering: the whole 9-region pass on the left, a legible panel on the right.
import { W, H, REGION_NAMES, GEAR, CELL } from "./world.js";
import { tileAt, enemyAt, regionOf } from "./rules.js";

const COLORS = {
  "#": "#5b6b82", "^": "#9fb4d8", "T": "#3f9e5f", ".": "#2c3646", "~": "#7fd4ff",
  "=": "#c98a4b", "%": "#e8e3a1", "?": "#ffd75e", "<": "#7dff9a", "*": "#ffe45e",
  "&": "#ff7a59", "B": "#ff4d6d", "A": "#d8dee9", "s": "#aebfd6", "o": "#c9c9c9", "!": "#ffb35e",
};
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function mapHtml(g) {
  const tele = new Set();
  for (const e of g.world.enemies) if (e.hp > 0 && e.tele) tele.add(e.tele[0] + "," + e.tele[1]);
  const region = regionOf(g);
  const dark = region === 5 && !g.gear.includes("lantern");
  let html = "";
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ch = tileAt(g, x, y), color = COLORS[ch] || "#d7e0ee", bold = false;
      const foe = enemyAt(g, x, y);
      if (foe) { ch = foe.kind; color = foe.kind === "w" ? "#ff9d5c" : "#c792ff"; bold = true; }
      if (tele.has(x + "," + y) && !(x === g.px && y === g.py)) { ch = "!"; color = "#ff3355"; bold = true; }
      if (x === g.px && y === g.py) { ch = "@"; color = "#ffffff"; bold = true; }
      if (dark && Math.abs(x - g.px) + Math.abs(y - g.py) > 3 && ch !== "@") { ch = " "; }
      const danger = tele.has(x + "," + y) && x === g.px && y === g.py;
      if (danger) color = "#ffffff";
      html += `<span style="color:${color}${bold ? ";font-weight:700" : ""}${danger ? ";background:#ff3355;border-radius:3px" : ""}">${esc(ch)}</span>`;
    }
    html += "\n";
  }
  return html;
}

function minimap(g) {
  const cur = regionOf(g); let out = "";
  for (let r = 0; r < 3; r++) {
    const cells = [];
    for (let c = 0; c < 3; c++) {
      const n = Object.keys(CELL).find(k => CELL[k][0] === c && CELL[k][1] === r);
      cells.push(+n === cur ? "[" + n + "]" : " " + n + " ");
    }
    out += cells.join("-") + (r < 2 ? "\n |   |   |\n" : "");
  }
  return out;
}

export function render(g, els) {
  els.map.innerHTML = mapHtml(g);
  const region = regionOf(g);
  const gear = g.gear.length
    ? g.gear.map(k => GEAR[k].ch + " " + GEAR[k].name + " (" + GEAR[k].desc + ")").join("<br>")
    : "(none yet — gear gates ice, chasm, wind)";
  const hpBar = "#".repeat(Math.max(0, g.hp)) + "-".repeat(Math.max(0, g.maxHp - g.hp));
  els.panel.innerHTML =
    `<h1>WHEN THE MOUNTAIN CALLS</h1>` +
    `<div class="sub">an ASCII roguelike of the nine-region pass</div>` +
    `<p><b>Seed</b> ${g.seed} &nbsp; <b>Turn</b> ${g.turn} &nbsp; <b>Region</b> ${region}/9 ${REGION_NAMES[region]}</p>` +
    `<pre class="mini">${minimap(g)}</pre>` +
    `<p><b>Quest:</b> ${g.quest.title}<br>${g.objective ? "Objective DONE — return to the exit (&lt;) in region 1." : "Goal: " + g.quest.verb + ", then return to region 1."}</p>` +
    `<p><b>True clue:</b> ${g.clue ? esc(g.quest.clue) : "Unread. Find the signpost (?) in region 2, Pine Shelf."}</p>` +
    `<p><b>HP</b> ${g.hp}/${g.maxHp} <span class="hp">[${hpBar}]</span><br>` +
    `<b>Stones</b> ${g.stones} (f = throw, stuns) &nbsp; <b>Rations</b> ${g.rations} (r = heal 6)</p>` +
    `<p><b>Gear ${g.gear.length}/4</b> (g drops oldest)<br>${gear}</p>` +
    `<p class="keys">Move: arrows / WASD / hjkl &nbsp; Wait: . &nbsp; Stone: f &nbsp; Ration: r &nbsp; Drop: g &nbsp; New seed: n</p>` +
    `<p class="warn">Wolf telegraph (!): it lunges there next turn — sidestep, stone it, or eat 4 damage. Ordinary fights are choices, not dice.</p>` +
    `<div class="log">${g.log.map(esc).join("<br>")}</div>` +
    `<p class="credit">Original ASCII art and code; no external assets. Legend: @ you, w wolf, x wraith, # rock, ^ peak, T pine, ~ ice, = chasm, % wind, A avalanche, s snowdrift.</p>`;
  if (g.over) {
    els.overlay.style.display = "flex";
    els.overlay.innerHTML = `<div class="card"><h2>${g.over === "victory" ? "YOU DESCEND ALIVE" : "THE MOUNTAIN KEEPS YOU"}</h2>` +
      `<p>Outcome: <b>${g.over === "victory" ? "Quest complete — " + g.quest.title : "Death on the pass — " + g.quest.title + " unfinished"}</b></p>` +
      `<p>Seed ${g.seed} · Turns ${g.turn} · Regions visited ${g.visited.size}/9 · Foes felled ${g.kills} · HP left ${g.hp}/${g.maxHp}</p>` +
      `<p>Gear carried home: ${g.gear.map(k => GEAR[k].name).join(", ") || "none"}</p>` +
      `<p>Press <b>n</b> for a new seeded pass.</p>` +
      `<p class="credit">Original ASCII art and code; no external assets.</p></div>`;
  } else els.overlay.style.display = "none";
}
