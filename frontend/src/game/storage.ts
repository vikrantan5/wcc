// Profile persistence: XP, coins, unlocks, achievements, match history, settings,
// tournament + career saves. localStorage is the source of truth (fully offline play);
// match records are mirrored to the backend best-effort for future cloud sync.

import type { MatchRecord, Team } from "./types";

const KEY = "cl3d_profile_v1";
const HISTORY_CAP = 40;

export interface CareerState {
  name: string;
  nationality: string;
  hand: "RHB" | "LHB";
  style: string;
  skin: number;
  club: "street" | "district" | "state" | "national";
  attrs: { power: number; timing: number; control: number; speed: number };
  points: number;
  matches: number;
  runs: number;
  wickets: number;
  fifties: number;
  hundreds: number;
  season: number;
}

export interface TournamentTeamRow {
  id: string;
  p: number;
  w: number;
  l: number;
  pts: number;
  runsFor: number;
  ballsFor: number;
  runsAgainst: number;
  ballsAgainst: number;
}

export interface TournamentFixture {
  id: string;
  stage: "league" | "semi1" | "semi2" | "final";
  home: string;
  away: string;
  round: number; // league round 0..6
  played: boolean;
  userFixture: boolean;
  summary?: { result: string; score: string };
}

export interface TournamentState {
  v: 1;
  userTeamId: string;
  teamIds: string[];
  stage: "league" | "semis" | "final" | "done";
  round: number;
  fixtures: TournamentFixture[];
  table: Record<string, TournamentTeamRow>;
  champion: string | null;
  semis: { a: string; b: string; winner: string | null }[];
  final: { a: string; b: string; winner: string | null } | null;
}

export interface Profile {
  version: number;
  profileId: string;
  xp: number;
  coins: number;
  unlocks: { bats: string[]; jerseys: string[]; stadiums: string[] };
  equipped: { bat: string; jersey: string };
  favoriteTeamId: string | null;
  achievements: { id: string; date: string }[];
  stats: {
    matches: number;
    wins: number;
    runs: number;
    wickets: number;
    fours: number;
    sixes: number;
    fifties: number;
    hundreds: number;
    bestRuns: number;
    perfectShots: number;
  };
  matchHistory: MatchRecord[];
  settings: { graphics: "low" | "medium" | "high"; sfx: number; crowd: number; music: number };
  career: CareerState | null;
  tournament: TournamentState | null;
  customTeams: Team[];
  dailyDone: { date: string; challengeId: string } | null;
}

export interface Achievement {
  id: string;
  title: string;
  desc: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-six", title: "Into the Crowd", desc: "Hit your first six" },
  { id: "first-fifty", title: "Half Century", desc: "Score a fifty with any batter" },
  { id: "first-hundred", title: "Centurion", desc: "Score a hundred with any batter" },
  { id: "five-for", title: "Five-Star Spell", desc: "Take 5 wickets in a match" },
  { id: "first-win", title: "Open the Account", desc: "Win your first match" },
  { id: "champion", title: "Champion", desc: "Win a tournament" },
  { id: "ten-sixes", title: "Tower Clearer", desc: "Hit 10 sixes in a match" },
  { id: "veteran", title: "Veteran", desc: "Play 10 matches" },
  { id: "perfect-ten", title: "Timer's Touch", desc: "10 perfectly timed shots in one match" },
];

export interface MatchPerformance {
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  fifties: number;
  hundreds: number;
  perfectShots: number;
  won: boolean;
}

export function defaultProfile(): Profile {
  return {
    version: 1,
    profileId: `p-${Math.random().toString(36).slice(2, 10)}`,
    xp: 0,
    coins: 500,
    unlocks: { bats: ["willow-basic"], jerseys: ["home"], stadiums: [] },
    equipped: { bat: "willow-basic", jersey: "home" },
    favoriteTeamId: null,
    achievements: [],
    stats: {
      matches: 0,
      wins: 0,
      runs: 0,
      wickets: 0,
      fours: 0,
      sixes: 0,
      fifties: 0,
      hundreds: 0,
      bestRuns: 0,
      perfectShots: 0,
    },
    matchHistory: [],
    settings: { graphics: "high", sfx: 0.8, crowd: 0.7, music: 0.35 },
    career: null,
    tournament: null,
    customTeams: [],
    dailyDone: null,
  };
}

function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultProfile();
    const parsed = JSON.parse(raw) as Profile;
    const base = defaultProfile();
    return { ...base, ...parsed, settings: { ...base.settings, ...parsed.settings } };
  } catch {
    return defaultProfile();
  }
}

let current: Profile = load();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export const profileStore = {
  get(): Profile {
    return current;
  },
  set(patch: Partial<Profile>): void {
    current = { ...current, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      // storage full/blocked — keep playing in-memory
    }
    emit();
  },
  subscribe(l: () => void): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function levelFor(xp: number): { level: number; into: number; span: number } {
  const level = Math.max(1, Math.floor(Math.sqrt(xp / 250)) + 1);
  const floorXp = (level - 1) ** 2 * 250;
  const nextXp = level ** 2 * 250;
  return { level, into: xp - floorXp, span: nextXp - floorXp };
}

export interface RewardSummary {
  xp: number;
  coins: number;
  newAchievements: Achievement[];
}

export function recordMatch(record: MatchRecord, perf: MatchPerformance): RewardSummary {
  const p = profileStore.get();
  const xp = 60 + perf.runs + perf.wickets * 22 + perf.fours * 4 + perf.sixes * 9 + (perf.won ? 120 : 0);
  const coins = 45 + Math.round(perf.runs * 1.2) + perf.wickets * 15 + (perf.won ? 80 : 0);
  const s = p.stats;
  const newAch: Achievement[] = [];
  const has = (id: string) => p.achievements.some((a) => a.id === id) || newAch.some((a) => a.id === id);
  const award = (id: string) => {
    const found = ACHIEVEMENTS.find((a) => a.id === id);
    if (found && !has(id)) newAch.push(found);
  };
  if (perf.sixes > 0) award("first-six");
  if (perf.fifties > 0) award("first-fifty");
  if (perf.hundreds > 0) award("first-hundred");
  if (perf.wickets >= 5) award("five-for");
  if (perf.won) award("first-win");
  if (perf.sixes >= 10) award("ten-sixes");
  if (perf.perfectShots >= 10) award("perfect-ten");
  if (s.matches + 1 >= 10) award("veteran");

  profileStore.set({
    xp: p.xp + xp,
    coins: p.coins + coins,
    achievements: [...p.achievements, ...newAch.map((a) => ({ id: a.id, date: new Date().toISOString().slice(0, 10) }))],
    stats: {
      matches: s.matches + 1,
      wins: s.wins + (perf.won ? 1 : 0),
      runs: s.runs + perf.runs,
      wickets: s.wickets + perf.wickets,
      fours: s.fours + perf.fours,
      sixes: s.sixes + perf.sixes,
      fifties: s.fifties + perf.fifties,
      hundreds: s.hundreds + perf.hundreds,
      bestRuns: Math.max(s.bestRuns, perf.runs),
      perfectShots: s.perfectShots + perf.perfectShots,
    },
    matchHistory: [record, ...p.matchHistory].slice(0, HISTORY_CAP),
  });
  return { xp, coins, newAchievements };
}

export function markChampion(): void {
  const p = profileStore.get();
  if (p.achievements.some((a) => a.id === "champion")) return;
  profileStore.set({
    achievements: [...p.achievements, { id: "champion", date: new Date().toISOString().slice(0, 10) }],
  });
}

// Career mode: fold a finished match into the career save and promote the
// player along the club ladder as points accumulate.
export function applyCareerMatch(perf: { runs: number; wickets: number; fifties: number; hundreds: number }, won: boolean): { points: number; promoted: string | null } {
  const p = profileStore.get();
  if (!p.career) return { points: 0, promoted: null };
  const c = p.career;
  const points = Math.round(10 + perf.runs / 10 + perf.wickets * 6 + (perf.fifties + perf.hundreds) * 8 + (won ? 15 : 0));
  const ladder: CareerState["club"][] = ["street", "district", "state", "national"];
  const thresholds = [120, 320, 640];
  let promoted: string | null = null;
  let club = c.club;
  const idx = ladder.indexOf(club);
  if (idx < 3) {
    const earned = c.points + points;
    if (earned >= thresholds[idx]) {
      club = ladder[idx + 1];
      promoted = club;
    }
  }
  profileStore.set({
    career: {
      ...c,
      club,
      points: c.points + points,
      matches: c.matches + 1,
      runs: c.runs + perf.runs,
      wickets: c.wickets + perf.wickets,
      fifties: c.fifties + perf.fifties,
      hundreds: c.hundreds + perf.hundreds,
    },
  });
  return { points, promoted };
}
const PENDING_KEY = "cl3d_pending_match";

export function setPendingMatch(m: unknown): void {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(m));
  } catch {
    // ignore
  }
}

// eslint-disable-next-line
export function readPendingMatch<T>(): T | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function clearPendingMatch(): void {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
}

// Best-effort cloud mirror of a finished match (ignored when offline).
export function syncMatchToBackend(record: MatchRecord): void {
  fetch("/api/matches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(record),
  }).catch(() => undefined);
}
