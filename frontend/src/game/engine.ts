// The cricket rules engine — pure TypeScript, no rendering.
// Handles formats (T10/T20), all dismissal types, extras, free hits, strike
// rotation, over changes, innings break, target calculation and match result.
// Every ball is resolved to a BallResult BEFORE animation so the 3D scene can
// animate exactly what the rules decided.

import type {
  BallResult,
  BatterStat,
  BowlerStat,
  Delivery,
  DeliveryType,
  Difficulty,
  InningsSummary,
  Length,
  MatchRecord,
  MatchResultData,
  MatchTeamRef,
  PendingMatch,
  PitchCondition,
  Player,
  PlayerOfMatch,
  ShotAnim,
  ShotInput,
  Side,
  Team,
  TrajSpec,
  WicketType,
} from "./types";

// ---------------------------------------------------------------------------
// Field geometry tables (batter's view: angle 0 = straight down the ground,
// + = leg side, - = off side for a right-hander; mirrored for lefties)
// ---------------------------------------------------------------------------

export interface Zone {
  id: string;
  label: string;
  angle: number;
  ideal: Length[];
  ok: Length[];
}

export const ZONES: Zone[] = [
  { id: "straight", label: "Straight", angle: 0, ideal: ["full", "hittable", "yorker"], ok: ["good"] },
  { id: "longon", label: "Long On", angle: 24, ideal: ["full", "hittable"], ok: ["good", "yorker"] },
  { id: "midwicket", label: "Mid-wicket", angle: 52, ideal: ["hittable", "good"], ok: ["full", "short"] },
  { id: "squareleg", label: "Square Leg", angle: 86, ideal: ["short", "bouncer"], ok: ["hittable"] },
  { id: "fineleg", label: "Fine Leg", angle: 132, ideal: ["hittable", "short"], ok: ["bouncer", "full"] },
  { id: "thirdman", label: "Third Man", angle: -132, ideal: ["short", "hittable"], ok: ["bouncer"] },
  { id: "point", label: "Point", angle: -88, ideal: ["short", "bouncer"], ok: ["hittable"] },
  { id: "cover", label: "Cover", angle: -48, ideal: ["hittable", "good"], ok: ["full", "short"] },
];

export interface FieldPos {
  name: string;
  angle: number;
  dist: number;
  deep: boolean;
}

// Keeper is always present; a formation picks 9 of the remaining slots.
export const FIELD_POSITIONS: FieldPos[] = [
  { name: "Slip", angle: 158, dist: 12, deep: false },
  { name: "Gully", angle: 120, dist: 14, deep: false },
  { name: "Point", angle: -88, dist: 21, deep: false },
  { name: "Cover", angle: -48, dist: 23, deep: false },
  { name: "Mid-off", angle: -16, dist: 24, deep: false },
  { name: "Mid-on", angle: 16, dist: 24, deep: false },
  { name: "Mid-wicket", angle: 54, dist: 23, deep: false },
  { name: "Square leg", angle: 88, dist: 21, deep: false },
  { name: "Third man", angle: -138, dist: 56, deep: true },
  { name: "Fine leg", angle: 138, dist: 56, deep: true },
  { name: "Deep cover", angle: -52, dist: 60, deep: true },
  { name: "Long-off", angle: -10, dist: 64, deep: true },
  { name: "Long-on", angle: 10, dist: 64, deep: true },
  { name: "Deep mid-wicket", angle: 56, dist: 60, deep: true },
  { name: "Deep square", angle: 90, dist: 58, deep: true },
];

export const FORMATIONS: Record<"attacking" | "balanced" | "defensive", string[]> = {
  attacking: ["Slip", "Gully", "Point", "Cover", "Mid-off", "Mid-on", "Mid-wicket", "Third man", "Fine leg"],
  balanced: ["Point", "Cover", "Mid-off", "Mid-on", "Mid-wicket", "Square leg", "Third man", "Fine leg", "Deep mid-wicket"],
  defensive: ["Point", "Cover", "Mid-off", "Mid-on", "Mid-wicket", "Deep square", "Third man", "Fine leg", "Long-on"],
};

export function regionName(angle: number): string {
  const a = Math.abs(angle);
  const leg = angle > 0;
  if (a < 14) return "straight down the ground";
  if (a < 38) return leg ? "past mid-on" : "past mid-off";
  if (a < 70) return leg ? "through mid-wicket" : "through the covers";
  if (a < 108) return leg ? "square on the leg side" : "square of the wicket";
  if (a < 150) return leg ? "fine on the leg side" : "down to third man";
  return leg ? "down to fine leg" : "down to third man";
}

function shotLabel(zone: Zone, lofted: boolean, length: Length): { anim: ShotAnim; label: string } {
  if (lofted) {
    if (zone.id === "point" || zone.id === "thirdman") return { anim: "cut", label: "lofted cut" };
    if (zone.id === "squareleg" || zone.id === "midwicket") return { anim: "pull", label: "slog pull" };
    return { anim: "loft", label: "lofted drive" };
  }
  if (zone.id === "point") return { anim: length === "short" || length === "bouncer" ? "cut" : "drive", label: length === "short" ? "square cut" : "cut drive" };
  if (zone.id === "thirdman") return { anim: "glance", label: "late cut" };
  if (zone.id === "fineleg") return { anim: "glance", label: "fine glance" };
  if (zone.id === "squareleg") return { anim: length === "short" || length === "bouncer" ? "pull" : "sweep", label: length === "short" ? "pull shot" : "sweep" };
  if (zone.id === "midwicket") return { anim: "pull", label: "whip through mid-wicket" };
  if (zone.id === "longon") return { anim: "drive", label: "on drive" };
  if (zone.id === "cover") return { anim: "drive", label: "cover drive" };
  return { anim: "drive", label: "straight drive" };
}

export function oversText(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

// ---------------------------------------------------------------------------
// Innings state
// ---------------------------------------------------------------------------

export interface Innings {
  batSide: Side;
  bowlSide: Side;
  runs: number;
  wkts: number;
  balls: number;
  batters: BatterStat[];
  bowlers: BowlerStat[];
  striker: number;
  nonStriker: number;
  next: number;
  bowlerIdx: number;
  lastBowlerPlayerId: string | null;
  freeHit: boolean;
  last6: string[];
  overRuns: number;
  overWkts: number;
  partnership: { runs: number; balls: number };
  target: number | null;
  commentary: { over: string; text: string; kind: "wicket" | "boundary" | "six" | "run" | "extra" | "info" }[];
  closed: boolean;
  perfectShots: number;
}

export interface ApplyInfo {
  overEnd: boolean;
  inningsEnd: boolean;
  matchEnd: boolean;
}

const DIFF = { rookie: 1.16, pro: 1.0, legend: 0.86 } as const;
const DIFF_AI = { rookie: 0.88, pro: 1.0, legend: 1.1 } as const;

function orderBatters(players: Player[]): Player[] {
  const rank = (p: Player) => (p.role === "Batter" || p.role === "Wicketkeeper" ? 0 : p.role === "All-rounder" ? 1 : 2);
  return [...players].sort((a, b) => rank(a) - rank(b) || b.batting - a.batting);
}

export class MatchEngine {
  cfg: PendingMatch;
  teams: { A: Team; B: Team };
  overs: number;
  difficulty: Difficulty;
  pitch: PitchCondition;
  boundaryM: number;
  innings: Innings[] = [];
  idx = 0;
  battingFirst: Side = "A";
  result: MatchResultData | null = null;
  potm: PlayerOfMatch | null = null;
  formation: string[] = FORMATIONS.balanced;
  boost: { power: number; timing: number; control: number; speed: number } | null = null;

  constructor(cfg: PendingMatch, teamA: Team, teamB: Team) {
    this.cfg = cfg;
    this.teams = { A: teamA, B: teamB };
    this.overs = cfg.overs;
    this.difficulty = cfg.difficulty;
    this.pitch = cfg.pitch;
    this.boundaryM = 62; // overridden by the match page from the stadium entry
    if (cfg.careerBoost) this.boost = cfg.careerBoost;
  }

  team(side: Side): Team {
    return side === "A" ? this.teams.A : this.teams.B;
  }

  startMatch(battingFirst: Side): void {
    this.battingFirst = battingFirst;
    this.innings = [];
    this.idx = 0;
    this.result = null;
    this.potm = null;
    this.pushInnings(battingFirst, null);
  }

  private pushInnings(batSide: Side, target: number | null): void {
    const batTeam = this.team(batSide);
    const ordered = orderBatters(batTeam.players);
    this.innings.push({
      batSide,
      bowlSide: batSide === "A" ? "B" : "A",
      runs: 0,
      wkts: 0,
      balls: 0,
      batters: ordered.map((p) => ({ p, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, how: "not out" })),
      bowlers: this.team(batSide === "A" ? "B" : "A").players.map((p) => ({ p, balls: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 })),
      striker: 0,
      nonStriker: 1,
      next: 2,
      bowlerIdx: -1,
      lastBowlerPlayerId: null,
      freeHit: false,
      last6: [],
      overRuns: 0,
      overWkts: 0,
      partnership: { runs: 0, balls: 0 },
      target,
      commentary: [],
      closed: false,
      perfectShots: 0,
    });
  }

  get inn(): Innings {
    return this.innings[this.idx];
  }

  isPractice(): boolean {
    return this.cfg.mode === "practice";
  }

  striker(): BatterStat {
    return this.inn.batters[this.inn.striker];
  }

  nonStriker(): BatterStat {
    return this.inn.batters[this.inn.nonStriker];
  }

  curBowler(): BowlerStat | null {
    return this.inn.bowlerIdx >= 0 ? this.inn.bowlers[this.inn.bowlerIdx] : null;
  }

  battingTeam(): Team {
    return this.team(this.inn.batSide);
  }

  bowlingTeam(): Team {
    return this.team(this.inn.bowlSide);
  }

  userBatting(): boolean {
    return this.inn.batSide === this.cfg.userSide;
  }

  eligibleBowlers(): BowlerStat[] {
    const done = this.inn.balls;
    const totalBalls = this.overs * 6;
    return this.inn.bowlers.filter((b) => {
      const isPrev = b.p.id === this.inn.lastBowlerPlayerId;
      const quota = Math.ceil(totalBalls / 5 / 6) * 6; // up to 40% of overs
      return !isPrev && b.balls < quota && (done > 0 || b.p.bowling > 45);
    });
  }

  autoPickBowler(): void {
    const pool = this.eligibleBowlers();
    if (!pool.length) {
      // quota exhausted (short formats rarely) — allow anyone except last
      const any = this.inn.bowlers.filter((b) => b.p.id !== this.inn.lastBowlerPlayerId);
      const fallback = any.length ? any : this.inn.bowlers;
      this.inn.bowlerIdx = this.inn.bowlers.indexOf(fallback[0]);
      return;
    }
    // Favour the best bowlers early, rotate through the attack
    const sorted = [...pool].sort((a, b) => b.p.bowling - a.p.bowling);
    const pick = sorted[Math.floor(Math.random() * Math.min(4, sorted.length))];
    this.inn.bowlerIdx = this.inn.bowlers.indexOf(pick);
  }

  setBowler(playerId: string): void {
    const i = this.inn.bowlers.findIndex((b) => b.p.id === playerId);
    if (i >= 0) this.inn.bowlerIdx = i;
  }

  setFormation(names: string[]): void {
    this.formation = names;
  }

  fielders(): FieldPos[] {
    return this.formation.map((n) => FIELD_POSITIONS.find((f) => f.name === n)!).filter(Boolean);
  }

  /** Distance from the striker's crease to the boundary rope along a shot angle. */
  ropeDist(angle: number): number {
    const z = 9.6; // striker position along the pitch
    const R = this.boundaryM;
    const rad = (angle * Math.PI) / 180;
    const c = Math.cos(rad);
    const disc = R * R - z * z * (1 - c * c);
    return -z * c + Math.sqrt(Math.max(1, disc));
  }

  nearestFielder(angle: number): { pos: FieldPos; index: number } {
    const list = this.fielders();
    let best = 0;
    let bestD = 999;
    list.forEach((f, i) => {
      const d = Math.min(Math.abs(f.angle - angle), 360 - Math.abs(f.angle - angle));
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return { pos: list[best], index: best };
  }

  // ------------------------------------------------------------------ AI ----

  aiDelivery(): Delivery {
    const bw = this.curBowler();
    const style = bw ? bw.p.bowling_style : "Fast";
    const skill = bw ? bw.p.bowling : 70;
    let types: DeliveryType[];
    if (style.includes("off-spin")) types = ["offbreak"];
    else if (style.includes("Leg-spin") || style.includes("leg-spin")) types = ["legbreak", "googly"];
    else if (style.includes("Left-arm")) types = ["pace", "inswing", "slower"];
    else if (style.includes("Medium")) types = ["pace", "slower", "outswing"];
    else types = ["pace", "outswing", "inswing", "slower"];
    const type = types[Math.floor(Math.random() * types.length)];
    const spin = type === "offbreak" || type === "legbreak" || type === "googly";
    const lengths: [Length, number][] = spin
      ? [["good", 0.42], ["hittable", 0.28], ["full", 0.22], ["short", 0.08]]
      : [["good", 0.34], ["hittable", 0.2], ["yorker", 0.14], ["full", 0.14], ["short", 0.12], ["bouncer", 0.06]];
    const length = weightedPick(lengths);
    const lines: [Line, number][] = [["off", 0.4], ["middle", 0.36], ["leg", 0.24]];
    const line = weightedPick(lines);
    const speed = spin ? 82 + Math.random() * 14 : style.includes("Medium") ? 122 + Math.random() * 12 : 133 + Math.random() * 17;
    const diffAdj = this.userBatting() ? DIFF[this.difficulty] : 1;
    const quality = Math.min(1, Math.max(0.16, 0.52 + (skill / 100) * 0.34 + (Math.random() - 0.4) * 0.22 + (diffAdj - 1) * 0.4));
    return { line, length, speed: Math.round(speed), type, quality, freeHit: this.inn.freeHit };
  }

  aiShot(d: Delivery): ShotInput {
    const striker = this.striker();
    const skill = striker.p.batting / 100;
    const need = this.inn.target ? (this.inn.target - this.inn.runs) / Math.max(1, (this.overs * 6 - this.inn.balls) / 6) : null;
    const aggr = need ? Math.min(0.95, Math.max(0.25, 0.32 + (need - 7.5) * 0.11)) : Math.min(0.85, 0.3 + striker.balls * 0.006 + (this.inn.balls / (this.overs * 6)) * 0.34);
    const lofted = Math.random() < aggr * 0.6;
    const zonePool = lofted ? [0, 1, 2, 3, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
    const zone = zonePool[Math.floor(Math.random() * zonePool.length)];
    const aiAdj = this.userBatting() ? 1 : DIFF_AI[this.difficulty];
    const timingQ = Math.min(1, Math.max(0.02, (0.34 + skill * 0.4 - (1 - d.quality) * 0.42 + (Math.random() - 0.5) * 0.22) * aiAdj));
    return { zone, lofted, timingQ };
  }

  // ------------------------------------------------------------- resolver ----

  resolve(d: Delivery, shot: ShotInput | null): BallResult {
    const inn = this.inn;
    const striker = inn.batters[inn.striker];
    const bowler = inn.bowlers[inn.bowlerIdx];
    const hand = striker.p.batting_hand === "LHB" ? -1 : 1;

    // --- extras off the overstep / down the side ---
    if (!d.freeHit && d.quality < 0.2 && d.line !== "middle") {
      return this.extraResult("wide", d, `${bowler.p.name} strays down the side — called wide.`);
    }
    if (!d.freeHit && d.quality < 0.12) {
      return this.extraResult("noball", d, `Overstep! No ball from ${bowler.p.name} — free hit coming up.`);
    }

    const shot2 = shot ?? { zone: 0, lofted: false, timingQ: 0.12 };
    const zone = ZONES[shot2.zone];
    const { anim, label } = shotLabel(zone, shot2.lofted, d.length);
    const skill = this.effectiveBatting(striker.p) / 100;
    const matchup = zone.ideal.includes(d.length) ? 1 : zone.ok.includes(d.length) ? 0.62 : 0.34;
    const diffAdj = this.userBatting() ? DIFF[this.difficulty] : 1;
    const eff = shot2.timingQ * (0.55 + 0.45 * matchup) * (0.7 + 0.42 * skill) * diffAdj;

    const missT = 0.2;
    const freeHit = d.freeHit;

    // --- misses & dismissals ---
    if (shot2.timingQ < missT) {
      if (!freeHit) {
        const yorkerish = d.length === "yorker" || d.length === "good";
        if (d.line === "middle" && yorkerish && Math.random() < 0.72) {
          return this.wicketResult("bowled", d, anim, `Timber! ${bowler.p.name} smashes the stumps — ${striker.p.name} bowled for ${striker.runs}.`);
        }
        if (d.length === "yorker" && Math.random() < 0.45) {
          return this.wicketResult("bowled", d, anim, `Sensational yorker! ${striker.p.name} is bowled by ${bowler.p.name}.`);
        }
        if ((d.length === "full" || d.length === "hittable") && (d.type === "offbreak" || d.type === "legbreak" || d.type === "googly") && Math.random() < 0.34) {
          return this.wicketResult("lbw", d, anim, `Huge shout... GIVEN! ${striker.p.name} trapped plumb in front by ${bowler.p.name}.`);
        }
        if (spinType(d.type) && Math.random() < 0.22) {
          return this.wicketResult("stumped", d, anim, `Beaten in the air, stranded down the pitch — stumped!`);
        }
        if ((d.length === "short" || d.length === "bouncer") && Math.random() < 0.3) {
          return this.edgeResult(d, anim, true, `Top edge! Flying up over the keeper — and he settles under it!`);
        }
      }
      if ((d.length === "full" || d.length === "good") && d.line === "leg" && Math.random() < 0.16) {
        return this.extraResult("legbye", d, `Off the pads and away — leg bye taken.`);
      }
      return this.dotResult(d, anim, `Left alone... ${bowler.p.name} beats ${striker.p.name} outside off.`);
    }

    // --- edge (weak contact) ---
    if (eff < 0.34) {
      if (!freeHit && Math.random() < 0.42) {
        return this.edgeResult(d, anim, true, `Feathered edge — the keeper dives forward and holds on!`);
      }
      return this.edgeResult(d, anim, false, `Thick edge past the keeper — lucky runs for ${striker.p.name}.`);
    }

    // --- clean contact ---
    const deepFielder = this.nearestFielder(zone.angle);
    const p6 = shot2.lofted ? Math.max(0, eff - 0.76) * 2.1 : Math.max(0, eff - 0.92) * 0.7;
    const p4 = Math.max(0, eff - 0.5) * (shot2.lofted ? 0.5 : 0.9) * (deepFielder.pos.deep ? 0.7 : 1);
    const r = Math.random();

    if (r < p6) {
      return this.runsResult(6, d, shot2, anim, label, `MAXIMUM! ${striker.p.name} launches it ${regionName(zone.angle)} — that is HUGE!`, 6);
    }
    if (r < p6 + p4) {
      return this.runsResult(4, d, shot2, anim, label, `FOUR! ${striker.p.name} finds the gap ${regionName(zone.angle)} — beautifully struck.`, 4);
    }

    // lofted but not enough power → catch chance
    if (shot2.lofted && !freeHit) {
      const fieldSkill = (this.bowlingTeam().players.find((p) => p.name === deepFielder.pos.name)?.fielding ?? 70) / 100;
      const catchP = (0.3 + 0.6 * (1 - eff)) * fieldSkill * (deepFielder.pos.deep ? 0.85 : 1.2);
      if (Math.random() < catchP) {
        return this.wicketResult("caught", d, anim, `Straight up... CAUGHT! ${deepFielder.pos.name} makes no mistake. ${striker.p.name} departs.`, deepFielder.pos.name);
      }
    }

    // grounded runs
    let runs = 0;
    if (eff > 0.6) runs = Math.random() < 0.45 ? 2 : 1;
    else if (eff > 0.4) runs = 1;
    if (deepFielder.pos.deep && runs > 1) runs = 1;
    if (runs >= 2 && Math.random() < 0.045 * (1 - striker.p.speed / 110)) {
      const res = this.runsResult(Math.max(1, runs - 1), d, shot2, anim, label, `Sent ${regionName(zone.angle)}, they come back for more — DIRECT HIT! Run out!`, 0);
      res.wicket = { type: "runout", batter: striker.p.name, fielder: deepFielder.pos.name };
      res.display = "W";
      res.runs = Math.max(0, runs - 1);
      return res;
    }
    const done = runs === 0 ? `Solid defence from ${striker.p.name} — no run.` : `Worked ${regionName(zone.angle)} — ${runs === 1 ? "they scamper through for one" : "comfortable two"}.`;
    return this.runsResult(runs, d, shot2, anim, label, done, 0);
  }

  private effectiveBatting(p: Player): number {
    // Career mode attribute boosts apply to the created player only
    if (this.boost && this.cfg.careerPlayerName && p.name === this.cfg.careerPlayerName) {
      return Math.min(99, p.batting + Math.round((this.boost.timing + this.boost.power) / 2.4));
    }
    return p.batting;
  }

  // --------------------------------------------------- result constructors ----

  private extraResult(kind: "wide" | "noball" | "legbye" | "bye", d: Delivery, text: string): BallResult {
    const inn = this.inn;
    return {
      display: kind === "wide" ? "wd" : kind === "noball" ? "nb" : kind === "legbye" ? "lb" : "b",
      runs: 1,
      batRuns: 0,
      legal: false,
      wicket: null,
      boundary: 0,
      extra: kind,
      commentary: text,
      strikeSwap: kind === "legbye" || kind === "bye",
      traj: kind === "noball" ? { kind: "keeper", angle: 175, dist: 13, air: false, hang: 1 } : { kind: "keeper", angle: kind === "wide" ? 150 : 178, dist: 14, air: false, hang: 1 },
      anim: "defend",
      perfectShot: false,
    };
  }

  private dotResult(d: Delivery, anim: ShotAnim, text: string): BallResult {
    return {
      display: "•",
      runs: 0,
      batRuns: 0,
      legal: true,
      wicket: null,
      boundary: 0,
      extra: null,
      commentary: text,
      strikeSwap: false,
      traj: { kind: "defend", angle: (Math.random() - 0.5) * 60, dist: 5, air: false, hang: 0.7 },
      anim,
      perfectShot: false,
    };
  }

  private edgeResult(d: Delivery, anim: ShotAnim, caught: boolean, text: string): BallResult {
    const base: BallResult = {
      display: caught ? "W" : "1",
      runs: caught ? 0 : 1,
      batRuns: caught ? 0 : 1,
      legal: true,
      wicket: caught ? { type: "caught behind", batter: this.striker().p.name, fielder: "Keeper" } : null,
      boundary: 0,
      extra: null,
      commentary: text,
      strikeSwap: !caught,
      traj: caught
        ? { kind: "keeper", angle: 168, dist: 13, air: true, hang: 0.85 }
        : { kind: "edge", angle: 150, dist: 14, air: true, hang: 0.8 },
      anim,
      perfectShot: false,
    };
    return base;
  }

  private runsResult(runs: number, d: Delivery, shot: ShotInput, anim: ShotAnim, label: string, text: string, boundary: 0 | 4 | 6): BallResult {
    const inn = this.inn;
    const zone = ZONES[shot.zone];
    const fielder = this.nearestFielder(zone.angle);
    let traj: TrajSpec;
    if (boundary === 6) {
      traj = { kind: "lofted", angle: zone.angle, dist: this.ropeDist(zone.angle) + 5 + Math.random() * 9, air: true, hang: 2.1 + Math.random() * 0.7 };
    } else if (boundary === 4) {
      traj = { kind: "ground", angle: zone.angle, dist: this.ropeDist(zone.angle), air: false, hang: 0, zone: fielder.index };
    } else if (runs === 0) {
      traj = { kind: "defend", angle: zone.angle * 0.4, dist: 6, air: false, hang: 0.5 };
    } else {
      const dist = runs === 1 ? 20 + Math.random() * 12 : runs === 2 ? 38 + Math.random() * 10 : 52 + Math.random() * 10;
      traj = { kind: shot.lofted ? "lofted" : "ground", angle: zone.angle, dist, air: shot.lofted, hang: shot.lofted ? 1.4 + dist * 0.012 : 0, zone: fielder.index };
    }
    return {
      display: String(runs),
      runs,
      batRuns: runs,
      legal: true,
      wicket: null,
      boundary,
      extra: null,
      commentary: text,
      strikeSwap: runs % 2 === 1,
      traj,
      anim,
      perfectShot: shot.timingQ >= 0.92,
    };
  }

  private wicketResult(type: WicketType, d: Delivery, anim: ShotAnim, text: string, fielder?: string): BallResult {
    const striker = this.striker();
    let traj: TrajSpec;
    if (type === "bowled") traj = { kind: "bowled", angle: 0, dist: 0.6, air: false, hang: 0.3 };
    else if (type === "lbw") traj = { kind: "defend", angle: 60, dist: 4, air: false, hang: 0.5 };
    else if (type === "caught") {
      const f = fielder ? FIELD_POSITIONS.find((fp) => fp.name === fielder) : null;
      traj = { kind: "lofted", angle: f ? f.angle : 20, dist: f ? f.dist : 30, air: true, hang: 1.5 + Math.random() * 0.5, zone: fielder ? this.fielders().findIndex((fp) => fp.name === fielder) : undefined };
    } else if (type === "caught behind" || type === "stumped") traj = { kind: "keeper", angle: 172, dist: 13, air: type === "caught behind", hang: 0.8 };
    else traj = { kind: "ground", angle: 40, dist: 25, air: false, hang: 0, zone: 7 };
    return {
      display: "W",
      runs: type === "runout" ? 1 : 0,
      batRuns: type === "runout" ? 1 : 0,
      legal: true,
      wicket: { type, batter: striker.p.name, fielder },
      boundary: 0,
      extra: null,
      commentary: text,
      strikeSwap: false,
      traj,
      anim,
      perfectShot: false,
    };
  }

  // -------------------------------------------------------------- apply() ----

  apply(r: BallResult): ApplyInfo {
    const inn = this.inn;
    const striker = inn.batters[inn.striker];
    const bowler = inn.bowlers[inn.bowlerIdx];
    const over = oversText(inn.balls);
    const info: ApplyInfo = { overEnd: false, inningsEnd: false, matchEnd: false };

    const kind = r.wicket ? "wicket" : r.boundary === 6 ? "six" : r.boundary === 4 ? "boundary" : r.extra ? "extra" : "run";
    inn.commentary.push({ over, text: r.commentary, kind });

    inn.runs += r.runs;
    inn.overRuns += r.runs;
    inn.partnership.runs += r.runs;

    if (r.extra === "wide") bowler.wides += 1;
    if (r.extra === "noball") bowler.noBalls += 1;

    if (r.legal) {
      inn.balls += 1;
      bowler.balls += 1;
      bowler.runs += r.runs;
      striker.balls += 1;
      inn.partnership.balls += 1;
      if (r.batRuns > 0 && r.extra !== "legbye" && r.extra !== "bye") {
        striker.runs += r.batRuns;
        if (r.boundary === 4) striker.fours += 1;
        if (r.boundary === 6) striker.sixes += 1;
      }
      if (r.perfectShot && this.userBatting()) inn.perfectShots += 1;

      if (r.wicket) {
        const wasStriker = inn.batters[inn.striker];
        wasStriker.out = true;
        wasStriker.how = dismissalText(r.wicket.type, bowler.p.name, r.wicket.fielder);
        inn.wkts += 1;
        inn.overWkts += 1;
        if (r.wicket.type !== "runout") bowler.wickets += 1;
        inn.last6.push(r.display);
        this.rotateStrikeAfterWicket();
        this.maybeCloseInnings(info);
        return info;
      }

      inn.freeHit = false;
      inn.last6.push(r.display);
      if (r.strikeSwap) this.swapStrike();
      this.maybeCloseInnings(info);
      return info;
    }

    // extras
    inn.last6.push(r.display);
    if (r.extra === "noball") inn.freeHit = true;
    if (r.extra === "legbye" || r.extra === "bye") this.swapStrike();
    if (r.extra === "wide" || r.extra === "noball") bowler.runs += 1;
    this.maybeCloseInnings(info); // target chase can finish off a wide too
    return info;
  }

  private swapStrike(): void {
    const inn = this.inn;
    const t = inn.striker;
    inn.striker = inn.nonStriker;
    inn.nonStriker = t;
  }

  private rotateStrikeAfterWicket(): void {
    const inn = this.inn;
    inn.striker = inn.next;
    inn.next += 1;
    inn.partnership = { runs: 0, balls: 0 };
  }

  private maybeCloseInnings(info: ApplyInfo): void {
    const inn = this.inn;
    if (this.isPractice()) {
      // practice never closes on wickets; close only when every batter used
      if (inn.wkts >= 10) {
        inn.closed = true;
        info.inningsEnd = true;
      }
      if (this.cfg.practice === "bowling") inn.closed = false;
      return;
    }
    const oversDone = inn.balls >= this.overs * 6;
    const allOut = inn.wkts >= 10;
    const chased = inn.target !== null && inn.runs >= inn.target;
    const overEnd = inn.balls > 0 && inn.balls % 6 === 0;

    if (overEnd) {
      info.overEnd = true;
      inn.last6 = [];
      inn.overRuns = 0;
      inn.overWkts = 0;
      this.swapStrike();
      inn.lastBowlerPlayerId = this.inn.bowlers[this.inn.bowlerIdx].p.id;
      this.autoPickBowler();
    }

    if (chased || allOut || oversDone) {
      inn.closed = true;
      info.inningsEnd = true;
      if (this.idx === 0) {
        this.pushInnings(this.inn.bowlSide, this.inn.runs + 1);
        this.idx = 1;
      } else {
        this.finish();
        info.matchEnd = true;
      }
    }
  }

  private finish(): void {
    const i1 = this.innings[0];
    const i2 = this.innings[1];
    const t1 = this.team(i1.batSide);
    const t2 = this.team(i2.batSide);
    let winner: Team | null = null;
    let margin = "";
    if (i2.runs > i1.runs) {
      winner = t2;
      margin = `${t2.name} won by ${10 - i2.wkts} wicket${10 - i2.wkts === 1 ? "" : "s"}`;
    } else if (i1.runs > i2.runs) {
      winner = t1;
      margin = `${t1.name} won by ${i1.runs - i2.runs} run${i1.runs - i2.runs === 1 ? "" : "s"}`;
    } else {
      margin = "Match tied";
    }
    this.result = {
      winner_id: winner ? winner.id : null,
      margin_text: margin,
      result_text: margin,
    };

    // Player of the match: best impact across both innings
    let best: { name: string; teamId: string; line: string; score: number } | null = null;
    for (const inn of this.innings) {
      for (const b of inn.batters) {
        const score = b.runs + b.fours * 1 + b.sixes * 2;
        if (!best || score > best.score) best = { name: b.p.name, teamId: b.p.team_id, line: `${b.runs} (${b.balls})`, score };
      }
      for (const w of inn.bowlers) {
        if (w.balls === 0) continue;
        const score = w.wickets * 24 - w.runs * 0.35;
        if (!best || score > best.score) best = { name: w.p.name, teamId: w.p.team_id, line: `${w.wickets}/${w.runs}`, score };
      }
    }
    if (best) this.potm = { name: best.name, team_id: best.teamId, line: best.line };
  }

  // ------------------------------------------------------------- outputs ----

  summary(teamId: string): InningsSummary | null {
    const inn = this.innings.find((i) => this.team(i.batSide).id === teamId);
    if (!inn) return null;
    return { team_id: teamId, runs: inn.runs, wickets: inn.wkts, overs: Number(oversText(inn.balls)) };
  }

  buildRecord(profileId: string): MatchRecord {
    const a = this.teams.A;
    const b = this.teams.B;
    const ref = (t: Team): MatchTeamRef => ({ id: t.id, name: t.name, short_name: t.short_name });
    const i1 = this.summary(a.id) ?? { team_id: a.id, runs: 0, wickets: 0, overs: 0 };
    const i2 = this.summary(b.id) ?? { team_id: b.id, runs: 0, wickets: 0, overs: 0 };
    return {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      profile_id: profileId,
      mode: this.cfg.mode,
      format: this.overs === 10 ? "t10" : "t20",
      team_a: ref(a),
      team_b: ref(b),
      batting_first: this.team(this.battingFirst).id,
      innings: [i1, i2],
      result: this.result ?? { winner_id: null, margin_text: "In progress", result_text: "In progress" },
      potm: this.potm,
      created_at: new Date().toISOString(),
    };
  }

  userPerformance(): { runs: number; wickets: number; fours: number; sixes: number; fifties: number; hundreds: number; perfectShots: number } {
    const mine = this.innings.find((i) => i.batSide === this.cfg.userSide);
    const bowl = this.innings.find((i) => i.bowlSide === this.cfg.userSide);
    const runs = mine ? mine.runs : 0;
    const fours = mine ? mine.batters.reduce((s, b) => s + b.fours, 0) : 0;
    const sixes = mine ? mine.batters.reduce((s, b) => s + b.sixes, 0) : 0;
    const wickets = bowl ? bowl.bowlers.reduce((s, b) => s + b.wickets, 0) : 0;
    let fifties = 0;
    let hundreds = 0;
    if (mine) for (const b of mine.batters) {
      if (b.runs >= 100) hundreds += 1;
      else if (b.runs >= 50) fifties += 1;
    }
    const perfect = this.innings.reduce((s, i) => s + i.perfectShots, 0);
    return { runs, wickets, fours, sixes, fifties, hundreds, perfectShots: perfect };
  }
}

function spinType(t: DeliveryType): boolean {
  return t === "offbreak" || t === "legbreak" || t === "googly";
}

function weightedPick<T>(pairs: [T, number][]): T {
  const total = pairs.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [v, w] of pairs) {
    r -= w;
    if (r <= 0) return v;
  }
  return pairs[0][0];
}

function dismissalText(type: WicketType, bowler: string, fielder?: string): string {
  switch (type) {
    case "bowled":
      return `b ${bowler}`;
    case "caught":
      return `c ${fielder ?? "fielder"} b ${bowler}`;
    case "caught behind":
      return `c †${fielder ?? "keeper"} b ${bowler}`;
    case "lbw":
      return `lbw b ${bowler}`;
    case "stumped":
      return `st †keeper b ${bowler}`;
    case "runout":
      return `run out${fielder ? ` (${fielder})` : ""}`;
  }
}

export type { Length, Line };
