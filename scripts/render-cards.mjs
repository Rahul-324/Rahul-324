#!/usr/bin/env node
/**
 * Draws the profile README's cards as animated SVGs into cards/.
 *
 * Every card is a standalone SVG shown through <img>, so it may only use what
 * GitHub allows there: inline CSS animations, SMIL, and fonts embedded as data
 * URIs (no JavaScript, no external requests). Fonts are subset WOFFs in fonts/
 * (Instrument Serif, Geist, Geist Mono; SIL Open Font License 1.1).
 *
 * Numbers come from data/profile.json (fetch-data.mjs); the portrait comes from
 * data/portrait.txt (make_portrait.py). Text you may want to edit is in CONTENT.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "cards");
const data = JSON.parse(readFileSync(join(ROOT, "data", "profile.json"), "utf8"));
const portraitPath = join(ROOT, "data", "portrait.txt");
const portrait = existsSync(portraitPath) ? readFileSync(portraitPath, "utf8").replace(/\s+$/, "").split("\n") : [];

// ---- content (edit me) -------------------------------------------------------
const CONTENT = {
  first: "Rahul",
  last: "Kumar Saha",
  kicker: "BACKEND ENGINEER · JAVA & SPRING BOOT",
  tagline: ["I build backend systems in Java and Spring Boot,", "and AI developer tools on top of them (RAG, MCP)."],
  link: "github.com/Rahul-324",
  repos: [
    ["devpilot", "Chat with your own GitHub repos. Indexes the code into pgvector and streams cited answers.", "BLUE"],
    ["postgres-mcp-server", "A read-only MCP server that lets Claude explore a PostgreSQL database safely.", "RED"],
    ["MultiThreaded_Webserver", "Java socket servers, from single-threaded to thread-per-client to a thread pool.", "YELLOW"],
  ],
};

// ---- tokens -------------------------------------------------------------------
const PAPER = "#f3f3f1", PAPER_DEEP = "#e2e2de", INK = "#111111", INK_SOFT = "#3a3a3c", MUTED = "#6e6e73", RULE = "#d9d9d4";
const BLUE = "#2f55ff", RED = "#ee3a2c", YELLOW = "#ffcb2e";
const COLORS = { BLUE, RED, YELLOW };
const W = 880, GAP = 12, R = 14;
const SERIF = "'Instrument Serif', Georgia, serif";
const SANS = "Geist, system-ui, -apple-system, 'Segoe UI', sans-serif";
const MONO = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

// ---- helpers ------------------------------------------------------------------
const FONT_FILES = {
  serif: ["Instrument Serif", "normal", 400, "serif-400.woff"],
  serifi: ["Instrument Serif", "italic", 400, "serif-italic.woff"],
  sans: ["Geist", "normal", 400, "geist-400.woff"],
  sansb: ["Geist", "normal", 600, "geist-600.woff"],
  mono: ["Geist Mono", "normal", 400, "geistmono-400.woff"],
};
const fontCache = {};
function fontFace(keys) {
  return keys
    .map((k) => {
      const [family, style, weight, file] = FONT_FILES[k];
      fontCache[k] ??= readFileSync(join(ROOT, "fonts", file)).toString("base64");
      return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};src:url(data:font/woff;base64,${fontCache[k]}) format('woff')}`;
    })
    .join("\n");
}

const CSS = `
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes pop{0%{opacity:0;transform:scale(.3)}70%{opacity:1;transform:scale(1.15)}100%{opacity:1;transform:none}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes nudge{0%,100%{transform:none}50%{transform:translateX(4px)}}
@keyframes nudgeup{0%,100%{transform:none}50%{transform:translate(3px,-3px)}}
@keyframes tilein{0%{opacity:0;transform:translateY(80px) scale(.6) rotate(-8deg)}55%{opacity:1;transform:translateY(-8px) scale(1.04) rotate(2deg)}80%{transform:translateY(2px) scale(.99) rotate(-.6deg)}100%{opacity:1;transform:none}}
@keyframes slidein{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
@keyframes type{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.r{opacity:0;animation:rise .8s cubic-bezier(.2,.7,.2,1) both;transform-box:fill-box}
.f{opacity:0;animation:fade .9s ease-out both}
.g{transform-box:fill-box;transform-origin:bottom;transform:scaleY(0);animation:grow .8s cubic-bezier(.2,.7,.2,1) both}
.p{opacity:0;transform-box:fill-box;transform-origin:center;animation:pop .4s ease-out both}
.live{animation:pulse 1.6s ease-in-out infinite}
.n{transform-box:fill-box;animation:nudge 1.8s ease-in-out infinite}
.nu{transform-box:fill-box;animation:nudgeup 1.8s ease-in-out infinite}
.ti{opacity:0;transform-box:fill-box;transform-origin:50% 60%;animation:tilein 1.1s cubic-bezier(.2,.8,.2,1) both}
.sl{opacity:0;transform-box:fill-box;animation:slidein .6s cubic-bezier(.2,.7,.2,1) both}
.ty{clip-path:inset(0 100% 0 0);animation:type .45s steps(24,end) both}
@media (prefers-reduced-motion: reduce){.r,.f,.g,.p,.live,.n,.nu,.ti,.sl,.ty{animation:none!important;opacity:1!important;transform:none!important;clip-path:none!important}}`;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const d = (s) => `style="animation-delay:${s.toFixed(2)}s"`;
const fmt = (n) => Number(n).toLocaleString("en-US");

function svg(w, h, body, fonts, label, { left = 0, right = 0, bottom = GAP, bg = PAPER } = {}) {
  const rect = bg ? `<rect x="${left}" width="${(w - left - right).toFixed(3)}" height="${h - bottom}" rx="${R}" fill="${bg}"/>\n` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w.toFixed(3)}" height="${h}" viewBox="0 0 ${w.toFixed(3)} ${h}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>
<style>
${fontFace(fonts)}
${CSS}
</style>
${rect}${body}
</svg>
`;
}

function write(name, content) {
  writeFileSync(join(OUT, name), content);
  console.log(`  cards/${name}  ${(content.length / 1024).toFixed(0)} KB`);
}

function wrap(text, n) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > n) { lines.push(line); line = word; }
    else line = line ? line + " " + word : word;
  }
  if (line) lines.push(line);
  return lines;
}
const textLines = (x, y, lines, lh, attrs) => lines.map((l, i) => `<text x="${x}" y="${y + i * lh}" ${attrs}>${esc(l)}</text>`).join("");

/**
 * Number that counts up from 0, then holds, followed by `tail` markup.
 * The final number and the tail share one <text>, so the tail always sits right
 * after the real number; the final number stays invisible (but keeps its width)
 * until the count reaches it. The in-between frames are separate left-aligned
 * <text> elements stepped with SMIL visibility.
 */
function countUp(num, x, y, attrs, begin, tail = "", frames = 16, dur = 1.0) {
  const target = Number(num);
  let out = "";
  for (let k = 0; k < frames; k++) {
    const v = Math.round(target * (1 - Math.pow(1 - k / frames, 3)));
    const on = begin + (dur * k) / frames, off = begin + (dur * (k + 1)) / frames;
    out += `<text x="${x}" y="${y}" ${attrs} visibility="hidden">${fmt(v)}<set attributeName="visibility" to="visible" begin="${on.toFixed(3)}s"/><set attributeName="visibility" to="hidden" begin="${off.toFixed(3)}s"/></text>`;
  }
  const end = begin + dur;
  return out + `<text x="${x}" y="${y}" ${attrs}><tspan visibility="hidden">${fmt(target)}<set attributeName="visibility" to="visible" begin="${end.toFixed(3)}s"/></tspan>${tail}</text>`;
}

// ---- hero ---------------------------------------------------------------------
function hero() {
  const H = 432;
  const shine = `<defs><linearGradient id="shine" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="600" y2="0">
<stop offset="0" stop-color="${INK}"/><stop offset=".42" stop-color="${INK}"/><stop offset=".5" stop-color="${BLUE}"/><stop offset=".58" stop-color="${INK}"/><stop offset="1" stop-color="${INK}"/>
<animateTransform attributeName="gradientTransform" type="translate" values="-600 0;600 0;600 0" keyTimes="0;.45;1" dur="7s" begin="1.6s" repeatCount="indefinite"/>
</linearGradient></defs>`;
  let body = shine + `
<g class="f" ${d(0)}><rect class="live" x="48" y="49" width="8" height="8" rx="2" fill="${BLUE}"/>
<text x="66" y="57" font-family="${MONO}" font-size="12" letter-spacing="1" fill="${MUTED}">${esc(CONTENT.kicker)}</text></g>
<text class="r" ${d(0.15)} x="44" y="186" font-family="${SERIF}" font-size="112" letter-spacing="-2.5" fill="${INK}">${esc(CONTENT.first)}</text>
<text class="r" ${d(0.3)} x="44" y="286" font-family="${SERIF}" font-style="italic" font-size="112" letter-spacing="-2.5" fill="url(#shine)">${esc(CONTENT.last)}</text>
<g class="r" ${d(0.55)}>${textLines(48, 336, CONTENT.tagline, 27, `font-family="${SANS}" font-size="18" fill="${INK_SOFT}"`)}</g>
<g class="f" ${d(0.8)}><text x="48" y="394" font-family="${MONO}" font-size="13" fill="${INK}">${esc(CONTENT.link)}</text>
<text class="nu" x="${48 + CONTENT.link.length * 7.8 + 8}" y="394" font-family="${MONO}" font-size="13" fill="${BLUE}">&#8599;</text></g>`;

  if (portrait.length) {
    // fit the ASCII block into the right-hand area, typing each row in top to bottom
    const cols = Math.max(...portrait.map((l) => l.length));
    const boxX = 586, boxY = 34, boxW = 270, boxH = 356;
    const cellW = Math.min(boxW / cols, (boxH / portrait.length) / 1.875);
    const cellH = cellW * 1.875, fs = cellH * 0.9;
    const artW = cols * cellW, x0 = boxX + (boxW - artW) / 2, y0 = boxY + (boxH - portrait.length * cellH) / 2;
    body += `\n<g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${fs.toFixed(2)}" fill="${INK}">`;
    portrait.forEach((line, i) => {
      if (!line.trim()) return;
      const padded = line.padEnd(cols, " ");
      body += `\n<text class="ty" ${d(0.25 + i * 0.03)} xml:space="preserve" x="${x0.toFixed(2)}" y="${(y0 + (i + 0.8) * cellH).toFixed(2)}" textLength="${artW.toFixed(2)}" lengthAdjust="spacing">${esc(padded)}</text>`;
    });
    body += "\n</g>";
  }
  const label = `${CONTENT.first} ${CONTENT.last}. ${CONTENT.kicker.replace(" · ", ", ")}. ${CONTENT.tagline.join(" ")}`;
  return svg(W, H, body, ["serif", "serifi", "sans", "mono"], label);
}

// ---- heatmap ------------------------------------------------------------------
const LEVELS = [PAPER_DEEP, "#c8d2ff", "#90a4ff", "#5b7aff", BLUE];
function heatmap() {
  const H = 257, cell = 12, step = 14.6;
  const days = data.days;
  const first = new Date(days[0].date + "T00:00:00Z");
  const offset = first.getUTCDay(); // calendar columns start on Sunday
  const weeks = Math.ceil((days.length + offset) / 7);
  const gridW = (weeks - 1) * step + cell;
  const x0 = (W - gridW) / 2, y0 = 92;
  const lx = W - 40 - 5 * 14 - 34; // legend start; month labels stop before it
  let cells = "", lastMonth = -1;
  const labels = [];
  days.forEach((day, i) => {
    const idx = i + offset, col = Math.floor(idx / 7), row = idx % 7;
    const x = x0 + col * step, y = y0 + row * step;
    const delay = 0.3 + col * 0.018 + row * 0.01;
    cells += `<rect class="p" ${d(delay)} x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="2.5" fill="${LEVELS[day.level] ?? LEVELS[0]}"><title>${day.count} on ${day.date}</title></rect>`;
    const m = new Date(day.date + "T00:00:00Z").getUTCMonth();
    // label a month at the first column whose top cell falls in it
    if (m !== lastMonth && (row === 0 || i === 0)) {
      labels.push({ x, name: new Date(day.date + "T00:00:00Z").toLocaleString("en-US", { month: "short", timeZone: "UTC" }) });
      lastMonth = m;
    }
  });
  // drop labels that would collide with the next one or with the legend
  const months = labels
    .filter((l, i) => (i + 1 >= labels.length || labels[i + 1].x - l.x >= 32) && l.x < lx - 66)
    .map((l) => `<text x="${l.x.toFixed(1)}" y="${y0 + 7 * step + 14}" font-family="${MONO}" font-size="10" fill="${MUTED}">${l.name}</text>`)
    .join("");
  const legend = `<text x="${lx - 32}" y="${y0 + 7 * step + 14}" font-family="${MONO}" font-size="10" fill="${MUTED}">less</text>` +
    LEVELS.map((c, i) => `<rect x="${lx + i * 14}" y="${y0 + 7 * step + 5}" width="10" height="10" rx="2" fill="${c}"/>`).join("") +
    `<text x="${lx + 5 * 14 + 4}" y="${y0 + 7 * step + 14}" font-family="${MONO}" font-size="10" fill="${MUTED}">more</text>`;
  const body = `
<text class="r" ${d(0)} x="40" y="58" font-family="${SERIF}" font-size="34" fill="${INK}">Every commit, <tspan font-style="italic" fill="${BLUE}">in blue</tspan></text>
<text class="f" ${d(0.2)} x="${W - 40}" y="54" text-anchor="end" font-family="${MONO}" font-size="11" letter-spacing="1" fill="${MUTED}">REFRESHED DAILY</text>
${cells}
<g class="f" ${d(1.2)}>${months}${legend}</g>`;
  return svg(W, H, body, ["serif", "serifi", "mono"], `${data.user}'s contribution graph, in blue, refreshed daily`);
}

// ---- shared: right-hand stat column -----------------------------------------
const plural = (n, w) => `${w}${n === 1 ? "" : "s"}`;
function stat(i, num, rest, sub, x = 628) {
  const big = 44, y = 112 + i * 82, begin = 0.6 + i * 0.15;
  return `<g class="sl" ${d(begin)}>${countUp(num, x, y, `font-family="${SERIF}" font-size="${big}" fill="${INK}"`, begin,
    rest ? `<tspan font-style="italic" font-size="${big - 8}">${esc(rest)}</tspan>` : "")}
<text x="${x}" y="${y + 22}" font-family="${SANS}" font-size="12" fill="${MUTED}">${esc(sub)}</text>
${i < 2 ? `<line x1="${x}" x2="${W - 40}" y1="${y + 44}" y2="${y + 44}" stroke="${RULE}"/>` : ""}</g>`;
}

// ---- activity -----------------------------------------------------------------
function activity() {
  const H = 352;
  const { total, months, current_streak: cur, longest_streak: lng, active_days, n_days, best_day } = data;
  const max = Math.max(1, ...months.map((m) => m.count));
  const peak = months.findIndex((m) => m.count === max);
  const chartX = 40, chartY = 150, chartH = 128, barW = 30, barStep = 42;
  let bars = "";
  months.forEach((m, i) => {
    const x = chartX + i * barStep;
    const h = m.count ? Math.max(6, (m.count / max) * chartH) : 4;
    const fill = m.count === 0 ? PAPER_DEEP : i === peak ? BLUE : INK;
    bars += `<rect class="g" ${d(0.4 + i * 0.06)} x="${x}" y="${chartY + chartH - h}" width="${barW}" height="${h}" rx="2" fill="${fill}"/>`;
    if (i === peak) bars += `<text class="f" ${d(1.2)} x="${x + barW / 2}" y="${chartY + chartH - h - 8}" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${BLUE}">${fmt(m.count)}</text>`;
    const label = new Date(m.month + "-01T00:00:00Z").toLocaleString("en-US", { month: "short", timeZone: "UTC" });
    bars += `<text x="${x + barW / 2}" y="${chartY + chartH + 20}" text-anchor="middle" font-family="${MONO}" font-size="10" fill="${MUTED}">${label}</text>`;
  });

  const bestDate = new Date(best_day.date + "T00:00:00Z").toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const body = `
<text class="f" ${d(0)} x="40" y="52" font-family="${MONO}" font-size="11" letter-spacing="1" fill="${MUTED}">THE LAST 12 MONTHS ON GITHUB</text>
<g class="r" ${d(0.1)}>${countUp(total, 40, 106, `font-family="${SERIF}" font-size="54" fill="${INK}"`, 0.1,
  `<tspan font-style="italic"> contribution${total === 1 ? "" : "s"}</tspan>`, 18, 1.1)}</g>
${bars}
${stat(0, cur.length, plural(cur.length, " day"), cur.length >= lng.length ? "current streak, and the longest" : `current streak, longest is ${lng.length}`)}
${stat(1, active_days, ` / ${n_days}`, "days with a commit")}
${stat(2, best_day.count, "", `on the busiest day, ${bestDate}`)}`;
  return svg(W, H, body, ["serif", "serifi", "sans", "mono"],
    `${fmt(total)} contributions in the last 12 months. Current streak ${cur.length}, longest ${lng.length}. Busiest day ${best_day.count}.`);
}

// ---- leetcode -----------------------------------------------------------------
const LC_LEVELS = [PAPER_DEEP, "#ffe7a3", "#ffd65c", YELLOW, "#e0a100"];
const lcLevel = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4);
function leetcode() {
  const lc = data.leetcode;
  const H = 352;
  const { solved, days, current_streak: cur, best_streak: best, active_days } = lc;

  // year of submissions as a compact calendar (weeks left to right)
  const cell = 8, step = 10;
  const offset = new Date(days[0].date + "T00:00:00Z").getUTCDay();
  const x0 = 40, y0 = 132;
  let cells = "";
  // highlight the live streak: the run of active days ending today or yesterday
  const streakDates = new Set();
  let i = days.length - 1;
  if (days[i].count === 0) i--;
  for (; i >= 0 && days[i].count > 0; i--) streakDates.add(days[i].date);
  days.forEach((day, k) => {
    const idx = k + offset, col = Math.floor(idx / 7), row = idx % 7;
    const x = x0 + col * step, y = y0 + row * step;
    const ring = streakDates.has(day.date) ? ` stroke="${INK}" stroke-width="1.2"` : "";
    cells += `<rect class="p" ${d(0.3 + col * 0.016 + row * 0.008)} x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="2" fill="${LC_LEVELS[lcLevel(day.count)]}"${ring}><title>${day.count} on ${day.date}</title></rect>`;
  });

  // easy / medium / hard as one stacked bar under the calendar
  const barX = x0, barY = 226, barW = 530, barH = 10;
  const parts = [["easy", solved.easy, BLUE], ["medium", solved.medium, YELLOW], ["hard", solved.hard, RED]];
  const sum = Math.max(1, solved.easy + solved.medium + solved.hard);
  let bx = barX, bar = "", legend = "", lx = barX;
  parts.forEach(([name, n, color], k) => {
    const w = (n / sum) * barW;
    bar += `<rect class="sl" ${d(1.0 + k * 0.12)} x="${bx.toFixed(1)}" y="${barY}" width="${Math.max(0, w - 2).toFixed(1)}" height="${barH}" rx="2" fill="${color}"/>`;
    bx += w;
    legend += `<rect x="${lx}" y="${barY + 27}" width="9" height="9" rx="2" fill="${color}"/><text x="${lx + 15}" y="${barY + 36}" font-family="${MONO}" font-size="11" fill="${INK_SOFT}">${n} ${name}</text>`;
    lx += 15 + (String(n).length + name.length + 1) * 6.7 + 22;
  });

  const body = `
<g class="f" ${d(0)}><rect class="live" x="40" y="43" width="8" height="8" rx="2" fill="${YELLOW}"/>
<text x="56" y="52" font-family="${MONO}" font-size="11" letter-spacing="1" fill="${MUTED}">LEETCODE · @${esc(lc.user.toUpperCase())}</text></g>
<g class="r" ${d(0.1)}>${countUp(solved.all, 40, 106, `font-family="${SERIF}" font-size="54" fill="${INK}"`, 0.1,
  `<tspan font-style="italic"> problems solved</tspan>`, 18, 1.1)}</g>
${cells}
<text class="f" ${d(1.0)} x="${x0 + 53 * step + 6}" y="${y0 + 6 * step + cell}" font-family="${MONO}" font-size="10" fill="${MUTED}">today</text>
${bar}<g class="f" ${d(1.3)}>${legend}</g>
${stat(0, cur, plural(cur, " day"), "current streak")}
${stat(1, best, plural(best, " day"), "best streak")}
${stat(2, active_days, " / 365", "days with a submission")}`;
  return svg(W, H, body, ["serif", "serifi", "sans", "mono"],
    `LeetCode: ${solved.all} problems solved (${solved.easy} easy, ${solved.medium} medium, ${solved.hard} hard). Current streak ${cur} days, best ${best}.`);
}

// ---- tiles --------------------------------------------------------------------
const TILE_W = W / 3, TILE_H = 222;
function tile(pos, label, color, num, word, blurb, delay) {
  const left = [0, 4, 8][pos], right = [8, 4, 0][pos];
  const fg = color === YELLOW ? INK : "#ffffff";
  const x = left + 24;
  const n = num == null ? "" : num;
  const body = `<g class="ti" ${d(delay)}>
<rect x="${left}" width="${TILE_W - left - right}" height="${TILE_H - GAP}" rx="${R}" fill="${color}"/>
<text x="${x}" y="40" font-family="${MONO}" font-size="11" letter-spacing="1" fill="${fg}">${esc(label)}</text>
<text class="n" x="${TILE_W - right - 30}" y="40" font-family="${MONO}" font-size="13" fill="${fg}">&#8594;</text>
${n !== ""
  ? countUp(n, x, 112, `font-family="${SERIF}" font-style="italic" font-size="46" fill="${fg}"`, delay + 0.4, ` ${esc(word)}`)
  : `<text x="${x}" y="112" font-family="${SERIF}" font-style="italic" font-size="46" fill="${fg}">${esc(word)}</text>`}
${textLines(x, 146, wrap(blurb, 36), 19, `font-family="${SANS}" font-size="13" fill="${fg}"`)}
</g>`;
  return svg(TILE_W, TILE_H, body, ["serif", "serifi", "sans", "mono"], `${label}: ${n} ${word}`.replace("  ", " "), { bg: null });
}

// ---- section title ------------------------------------------------------------
function title(theme) {
  const fg = theme === "dark" ? "#f0f0ee" : INK;
  const body = `<text class="r" ${d(0)} x="2" y="44" font-family="${SERIF}" font-size="34" fill="${fg}">What I&#8217;m <tspan font-style="italic">building</tspan></text>`;
  return svg(W, 64, body, ["serif", "serifi"], "What I'm building", { bg: null, bottom: 0 });
}

// ---- repo cards ---------------------------------------------------------------
function repoCard(i, name, desc, colorKey) {
  const left = [0, 4, 8][i], right = [8, 4, 0][i], H = 188, x = left + 22;
  const lang = data.repos.languages[name] || "Code";
  const stars = data.repos.stars[name] ?? 0;
  const body = `<g class="r" ${d(0.1 + i * 0.15)}>
<rect x="${left}" width="${TILE_W - left - right}" height="${H - GAP}" rx="${R}" fill="${PAPER}"/>
<rect class="live" x="${x}" y="31" width="9" height="9" rx="2" fill="${COLORS[colorKey]}"/>
<text x="${x + 18}" y="40" font-family="${SANS}" font-weight="600" font-size="15" fill="${INK}">${esc(name)}</text>
${textLines(x, 72, wrap(desc, 38), 19, `font-family="${SANS}" font-size="13" fill="${INK_SOFT}"`)}
<text x="${x}" y="${H - GAP - 24}" font-family="${MONO}" font-size="11" fill="${MUTED}">${esc(lang)} · &#9733; ${stars}</text>
</g>`;
  return svg(TILE_W, H, body, ["sans", "sansb", "mono"], `${name}: ${desc}`, { bg: null });
}

// ---- go -------------------------------------------------------------------------
mkdirSync(OUT, { recursive: true });
console.log("rendering cards:");
write("hero.svg", hero());
write("heatmap.svg", heatmap());
write("activity.svg", activity());
write("build.svg", tile(0, "BUILD", BLUE, data.repos.count, "projects",
  "Spring Boot services, socket servers and full-stack apps, all public on GitHub.", 0.0));
write("ai.svg", tile(1, "AI TOOLS", RED, null, "RAG + MCP",
  "DevPilot answers questions about any repo; my MCP server lets Claude read Postgres.", 0.15));
if (data.leetcode) {
  write("leetcode.svg", leetcode());
  write("learn.svg", tile(2, "LEARN", YELLOW, data.leetcode.solved.all, "problems",
    `Solved in Java on LeetCode, with a ${data.leetcode.best_streak}-day best streak and counting.`, 0.3));
} else {
  // LeetCode unreachable today: keep yesterday's leetcode.svg, fall back to NeetCode for the tile
  write("learn.svg", tile(2, "LEARN", YELLOW, data.neetcode_solved ?? 0, data.neetcode_solved === 1 ? "problem" : "problems",
    "Data structures and algorithms in Java, every NeetCode solution pushed to GitHub.", 0.3));
}
write("title-building-light.svg", title("light"));
write("title-building-dark.svg", title("dark"));
CONTENT.repos.forEach(([name, desc, color], i) => write(`repo-${name}.svg`, repoCard(i, name, desc, color)));
