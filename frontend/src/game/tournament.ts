// Tournament mode: 8-team single round-robin league -> semi-finals (1v4, 2v3) -> final.
// The user's fixtures are played live; every other fixture is simulated from team ratings.

import type { Team } from "./types";
import { markChampion, profileStore, type TournamentFixture, type TournamentState, type TournamentTeamRow } from "./storage";

function roundRobin(ids: string[]): [string, string][][] {
  const list = [...ids];
  const rounds: [string, string][][] = [];
  const n = list.length;
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) pairs.push(r % 2 ? [list[n - 1 - i], list[i]] : [list[i], list[n - 1 - i]]);
    rounds.push(pairs);
    list.splice(1, 0, list.pop()!); // rotate all but the first
  }
  return rounds;
}

export function createTournament(userTeamId: string, teamIds: string[], overs: number): TournamentState {
  const fixtures: TournamentFixture[] = [];
  roundRobin(teamIds).forEach((pairs, round) =>
    pairs.forEach(([home, away], i) =>
      fixtures.push({ id: `L${round}-${i}`, stage: "league", home, away, round, played: false, userFixture: home === userTeamId || away === userTeamId }),
    ),
  );
  const table: Record<string, TournamentTeamRow> = {};
  teamIds.forEach((id) => (table[id] = { id, p: 0, w: 0, l: 0, pts: 0, runsFor: 0, ballsFor: 0, runsAgainst: 0, ballsAgainst: 0 }));
  return { v: 1, userTeamId, teamIds, stage: "league", round: 0, fixtures, table, champion: null, semis: [], final: null, overs };
}

export function nrr(r: TournamentTeamRow): number {
  if (!r.ballsFor || !r.ballsAgainst) return 0;
  return r.runsFor / (r.ballsFor / 6) - r.runsAgainst / (r.ballsAgainst / 6);
}

export function standings(t: TournamentState): TournamentTeamRow[] {
  return Object.values(t.table).sort((a, b) => b.pts - a.pts || nrr(b) - nrr(a));
}

interface Score {
  homeRuns: number;
  homeWkts: number;
  homeBalls: number;
  awayRuns: number;
  awayWkts: number;
  awayBalls: number;
  winner: string;
}

function strength(team: Team) {
  const bat = [...team.players].map((p) => p.batting).sort((a, b) => b - a).slice(0, 7);
  const bowl = [...team.players].map((p) => p.bowling).sort((a, b) => b - a).slice(0, 5);
  const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  return { bat: avg(bat), bowl: avg(bowl) };
}

function simulate(home: Team, away: Team, overs: number): Score {
  const balls = overs * 6;
  const h = strength(home);
  const a = strength(away);
  const inn = (bat: number, bowl: number) => {
    const rpb = Math.max(0.75, 1.22 + (bat - bowl) / 90 + (Math.random() - 0.5) * 0.5);
    const wkts = Math.min(10, Math.max(1, Math.round(overs * 0.42 + (bowl - bat) / 12 + (Math.random() - 0.5) * 4)));
    return { runs: Math.round(rpb * balls), wkts };
  };
  const first = inn(h.bat, a.bowl);
  const second = inn(a.bat, h.bowl);
  if (second.runs > first.runs) {
    const target = first.runs + 1;
    const used = Math.min(balls, Math.max(6, Math.round((target / second.runs) * balls)));
    return { homeRuns: first.runs, homeWkts: first.wkts, homeBalls: balls, awayRuns: target + Math.floor(Math.random() * 4), awayWkts: Math.min(9, second.wkts), awayBalls: used, winner: away.id };
  }
  if (second.runs === first.runs) second.runs -= 1; // no ties in sim
  return { homeRuns: first.runs, homeWkts: first.wkts, homeBalls: balls, awayRuns: second.runs, awayWkts: second.wkts, awayBalls: balls, winner: home.id };
}

function applyScore(t: TournamentState, f: TournamentFixture, s: Score, teams: Record<string, Team>): void {
  f.played = true;
  const hn = teams[f.home]?.short_name ?? f.home;
  const an = teams[f.away]?.short_name ?? f.away;
  f.summary = {
    result: `${teams[s.winner]?.name ?? s.winner} won`,
    score: `${hn} ${s.homeRuns}/${s.homeWkts} · ${an} ${s.awayRuns}/${s.awayWkts}`,
  };
  if (f.stage === "league") {
    const H = t.table[f.home];
    const A = t.table[f.away];
    H.p += 1;
    A.p += 1;
    H.runsFor += s.homeRuns;
    H.ballsFor += s.homeBalls;
    H.runsAgainst += s.awayRuns;
    H.ballsAgainst += s.awayBalls;
    A.runsFor += s.awayRuns;
    A.ballsFor += s.awayBalls;
    A.runsAgainst += s.homeRuns;
    A.ballsAgainst += s.homeBalls;
    const W = s.winner === f.home ? H : A;
    const L = s.winner === f.home ? A : H;
    W.w += 1;
    W.pts += 2;
    L.l += 1;
  } else if (f.stage === "semi1" || f.stage === "semi2") {
    const semi = t.semis[f.stage === "semi1" ? 0 : 1];
    if (semi) semi.winner = s.winner;
  } else if (f.stage === "final" && t.final) {
    t.final.winner = s.winner;
  }
}

/** Simulate everything up to the user's next live fixture (or the end). */
function progress(t: TournamentState, teams: Record<string, Team>): void {
  const overs = t.overs ?? 5;
  for (let guard = 0; guard < 40; guard++) {
    const pending = t.fixtures.filter((f) => !f.played);
    const stagePending = pending.filter((f) => (t.stage === "league" ? f.stage === "league" && f.round === t.round : f.stage !== "league"));
    // simulate non-user fixtures of the current round / knockout stage
    stagePending.filter((f) => !f.userFixture).forEach((f) => applyScore(t, f, simulate(teams[f.home], teams[f.away], overs), teams));
    if (stagePending.some((f) => f.userFixture && !f.played)) return; // wait for the user

    if (t.stage === "league") {
      if (t.round < 6) {
        t.round += 1;
        continue;
      }
      const top = standings(t).slice(0, 4).map((r) => r.id);
      t.stage = "semis";
      t.semis = [
        { a: top[0], b: top[3], winner: null },
        { a: top[1], b: top[2], winner: null },
      ];
      t.semis.forEach((s, i) =>
        t.fixtures.push({ id: `semi${i + 1}`, stage: i === 0 ? "semi1" : "semi2", home: s.a, away: s.b, round: 7, played: false, userFixture: s.a === t.userTeamId || s.b === t.userTeamId }),
      );
      continue;
    }
    if (t.stage === "semis") {
      const [s1, s2] = t.semis;
      t.stage = "final";
      t.final = { a: s1.winner!, b: s2.winner!, winner: null };
      t.fixtures.push({ id: "final", stage: "final", home: t.final.a, away: t.final.b, round: 8, played: false, userFixture: t.final.a === t.userTeamId || t.final.b === t.userTeamId });
      continue;
    }
    if (t.stage === "final" && t.final?.winner) {
      t.stage = "done";
      t.champion = t.final.winner;
      if (t.champion === t.userTeamId) markChampion();
      return;
    }
    return;
  }
}

export function startTournament(userTeamId: string, teams: Team[], overs: number): void {
  const t = createTournament(userTeamId, teams.map((x) => x.id), overs);
  progress(t, Object.fromEntries(teams.map((x) => [x.id, x])));
  profileStore.set({ tournament: t });
}

export function nextUserFixture(t: TournamentState): TournamentFixture | null {
  return t.fixtures.find((f) => f.userFixture && !f.played) ?? null;
}

/** Fold the user's live result into the save, then simulate onward. Ignores replays of played fixtures. */
export function applyUserFixture(fixtureId: string, teams: Team[], s: { aId: string; aRuns: number; aWkts: number; aBalls: number; bRuns: number; bWkts: number; bBalls: number; winnerId: string | null }): void {
  const cur = profileStore.get().tournament;
  if (!cur) return;
  const t: TournamentState = JSON.parse(JSON.stringify(cur));
  const f = t.fixtures.find((x) => x.id === fixtureId);
  if (!f || f.played) return;
  const homeIsA = f.home === s.aId;
  // a tie in the live match goes to the team that batted... keep it simple: home side wins a tie
  const winner = s.winnerId ?? f.home;
  const score: Score = homeIsA
    ? { homeRuns: s.aRuns, homeWkts: s.aWkts, homeBalls: s.aBalls, awayRuns: s.bRuns, awayWkts: s.bWkts, awayBalls: s.bBalls, winner }
    : { homeRuns: s.bRuns, homeWkts: s.bWkts, homeBalls: s.bBalls, awayRuns: s.aRuns, awayWkts: s.aWkts, awayBalls: s.aBalls, winner };
  const map = Object.fromEntries(teams.map((x) => [x.id, x]));
  applyScore(t, f, score, map);
  progress(t, map);
  profileStore.set({ tournament: t });
}
