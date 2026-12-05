#!/usr/bin/env node
/**
 * Collects everything the cards show and writes data/profile.json.
 *
 *  - daily contributions: scraped from github.com/users/<user>/contributions,
 *    the public HTML fragment the profile page itself loads (no token needed)
 *  - repo count + stars:  GitHub REST API (public; uses GITHUB_TOKEN if set)
 *  - NeetCode problems:   folders in the neetcode-submissions repo
 *  - LeetCode:            solved counts + daily submissions (public GraphQL API)
 *
 * Node 18+ (built-in fetch), no dependencies. Run daily by
 * .github/workflows/update-cards.yml, then render-cards.mjs draws the SVGs.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const USER = process.env.GH_PROFILE_USER || "Rahul-324";
const NEETCODE_REPO = "neetcode-submissions";
const LEETCODE_USER = process.env.LEETCODE_USER || "rahulsaha01";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data", "profile.json");

const api = async (path) => {
  const headers = { "User-Agent": "profile-cards-bot", Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
};

async function contributions() {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, {
    headers: { "User-Agent": "profile-cards-bot" },
  });
  if (!res.ok) throw new Error(`contributions: HTTP ${res.status}`);
  const html = await res.text();

  // tooltip text per cell id: "3 contributions on May 2nd." / "No contributions on ..."
  const tips = new Map();
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)/g)) {
    const n = m[2].trim().match(/^(\d+|No) contribution/);
    if (n) tips.set(m[1], n[1] === "No" ? 0 : Number(n[1]));
  }
  const days = [];
  for (const m of html.matchAll(/<td\b[^>]*class="ContributionCalendar-day"[^>]*>/g)) {
    const tag = m[0];
    const date = tag.match(/data-date="([^"]+)"/)?.[1];
    const id = tag.match(/\bid="([^"]+)"/)?.[1];
    const level = Number(tag.match(/data-level="(\d)"/)?.[1] ?? 0);
    if (date) days.push({ date, count: tips.get(id) ?? 0, level });
  }
  if (days.length < 300) throw new Error(`only parsed ${days.length} days; GitHub markup may have changed`);
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days;
}

function stats(days) {
  const total = days.reduce((s, d) => s + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;

  let longest = { length: 0, start: null, end: null };
  let run = { length: 0, start: null, end: null };
  for (const d of days) {
    if (d.count > 0) {
      run = run.length ? { ...run, length: run.length + 1, end: d.date } : { length: 1, start: d.date, end: d.date };
      if (run.length > longest.length) longest = { ...run };
    } else run = { length: 0, start: null, end: null };
  }
  // current streak: today may still be empty, so count back from yesterday in that case
  let i = days.length - 1;
  if (days[i].count === 0) i--;
  let current = { length: 0, start: null, end: null };
  for (; i >= 0 && days[i].count > 0; i--)
    current = { length: current.length + 1, start: days[i].date, end: current.end ?? days[i].date };

  const best = days.reduce((b, d) => (d.count > b.count ? d : b), days[0]);

  // last 12 calendar months, oldest first, ending with the current month
  const last = new Date(days.at(-1).date + "T00:00:00Z");
  const months = [];
  for (let k = 11; k >= 0; k--) {
    const dt = new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth() - k, 1));
    const key = dt.toISOString().slice(0, 7);
    months.push({ month: key, count: days.filter((d) => d.date.startsWith(key)).reduce((s, d) => s + d.count, 0) });
  }
  return { total, active_days: active, n_days: days.length, current_streak: current, longest_streak: longest, best_day: best, months };
}

async function repos() {
  const list = await api(`/users/${USER}/repos?per_page=100&type=owner`);
  const own = list.filter((r) => !r.fork && r.name.toLowerCase() !== USER.toLowerCase());
  return {
    count: own.length,
    stars: Object.fromEntries(list.map((r) => [r.name, r.stargazers_count])),
    languages: Object.fromEntries(list.map((r) => [r.name, r.language])),
  };
}

async function neetcodeSolved() {
  try {
    const { tree } = await api(`/repos/${USER}/${NEETCODE_REPO}/git/trees/HEAD?recursive=1`);
    // layout: "<Category>/<problem-slug>/submission-N.java" -> count problem folders
    return new Set(tree.filter((t) => t.type === "blob" && t.path.split("/").length === 3).map((t) => t.path.split("/").slice(0, 2).join("/"))).size;
  } catch (e) {
    console.warn(`neetcode: ${e.message}`);
    return null;
  }
}

async function leetcode() {
  const query = `query($u:String!){matchedUser(username:$u){
    submitStatsGlobal{acSubmissionNum{difficulty count}}
    userCalendar{streak totalActiveDays submissionCalendar}}}`;
  try {
    const res = await fetch("https://leetcode.com/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json", Referer: "https://leetcode.com", "User-Agent": "Mozilla/5.0 profile-cards-bot" },
      body: JSON.stringify({ query, variables: { u: LEETCODE_USER } }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const user = (await res.json())?.data?.matchedUser;
    if (!user) throw new Error("user not found");
    const solved = Object.fromEntries(user.submitStatsGlobal.acSubmissionNum.map((s) => [s.difficulty.toLowerCase(), s.count]));

    // submissionCalendar: {"<unix seconds at UTC midnight>": submissions}. Build the last 365 days.
    const cal = JSON.parse(user.userCalendar.submissionCalendar || "{}");
    const byDate = new Map(Object.entries(cal).map(([ts, n]) => [new Date(Number(ts) * 1000).toISOString().slice(0, 10), n]));
    const today = new Date();
    const days = [];
    for (let k = 364; k >= 0; k--) {
      const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - k)).toISOString().slice(0, 10);
      days.push({ date, count: byDate.get(date) ?? 0 });
    }
    const s = stats(days.map((d) => ({ ...d, level: 0 })));
    return {
      user: LEETCODE_USER,
      solved,
      current_streak: s.current_streak.length,
      best_streak: Math.max(s.longest_streak.length, user.userCalendar.streak ?? 0),
      active_days: s.active_days,
      submissions: s.total,
      days,
    };
  } catch (e) {
    console.warn(`leetcode: ${e.message}`);
    return null;
  }
}

const days = await contributions();
const data = {
  user: USER,
  generated_at: new Date().toISOString(),
  ...stats(days),
  repos: await repos(),
  neetcode_solved: await neetcodeSolved(),
  leetcode: await leetcode(),
  days,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(
  `wrote data/profile.json: ${data.total} contributions, ${data.active_days} active days, ` +
    `streak ${data.current_streak.length}/${data.longest_streak.length}, ${data.repos.count} repos, ` +
    `${data.neetcode_solved} NeetCode problems, LeetCode ${data.leetcode?.solved.all} solved / streak ${data.leetcode?.current_streak} (best ${data.leetcode?.best_streak})`
);
