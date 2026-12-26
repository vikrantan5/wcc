// Hand-written mirrors of the backend Pydantic models (backend/models/game.py) plus
// shared gameplay types. Nothing infers across the Python boundary — keep both in sync.

export type Side = "A" | "B";
export type Format = "t10" | "t20";
export type Difficulty = "rookie" | "pro" | "legend";
export type PitchCondition = "hard" | "dusty" | "green" | "dead";
export type Weather = "day" | "night" | "cloudy";
export type GameMode = "quick" | "tournament" | "career" | "practice";

export interface Player {
  id: string;
  team_id: string;
  name: string;
  role: string;
  batting_hand: "RHB" | "LHB";
  bowling_style: string;
  batting: number;
  bowling: number;
  fielding: number;
  speed: number;
  stamina: number;
  experience: number;
}

export interface Team {
  id: string;
  name: string;
  short_name: string;
  city: string;
  primary_color: string;
  secondary_color: string;
  players: Player[];
}

export interface Stadium {
  id: string;
  name: string;
  city: string;
  capacity: number;
  pitch: string;
  boundary_m: number;
  night: boolean;
  atmosphere: number;
  unlock_cost: number;
  desc: string;
}

export interface MatchTeamRef {
  id: string;
  name: string;
  short_name: string;
}

export interface InningsSummary {
  team_id: string;
  runs: number;
  wickets: number;
  overs: number;
}

export interface MatchResultData {
  winner_id: string | null;
  margin_text: string;
  result_text: string;
}

export interface PlayerOfMatch {
  name: string;
  team_id: string;
  line: string;
}

export interface MatchRecord {
  id: string;
  profile_id: string;
  mode: string;
  format: string;
  team_a: MatchTeamRef;
  team_b: MatchTeamRef;
  batting_first: string;
  innings: InningsSummary[];
  result: MatchResultData;
  potm: PlayerOfMatch | null;
  created_at: string;
}

export interface DailyChallenge {
  date: string;
  id: string;
  title: string;
  description: string;
  metric: string;
  target: number;
  xp: number;
  coins: number;
}

// ---- Gameplay engine types ----

export type Length = "yorker" | "full" | "good" | "hittable" | "short" | "bouncer";
export type Line = "off" | "middle" | "leg";
export type DeliveryType = "pace" | "inswing" | "outswing" | "slower" | "offbreak" | "legbreak" | "googly";

export interface Delivery {
  line: Line;
  length: Length;
  speed: number; // kph
  type: DeliveryType;
  quality: number; // 0..1 execution (accuracy meter / AI roll)
  freeHit: boolean;
}

export type ShotAnim = "defend" | "drive" | "cut" | "pull" | "sweep" | "loft" | "glance";

export interface ShotInput {
  zone: number; // index into ZONES
  lofted: boolean;
  timingQ: number; // 0..1 (1 = perfect)
}

export interface TrajSpec {
  kind: "defend" | "edge" | "ground" | "lofted" | "bowled" | "keeper";
  angle: number; // degrees from straight, + = leg side (batter's view)
  dist: number; // meters
  air: boolean;
  hang: number; // seconds
  zone?: number; // fielder zone index that fields it
}

export type WicketType = "bowled" | "caught" | "lbw" | "stumped" | "runout" | "caught behind";

export interface BallResult {
  display: string;
  runs: number; // total added to team (extras included)
  batRuns: number;
  legal: boolean; // counts as one of the 6 balls
  wicket: null | { type: WicketType; batter: string; fielder?: string };
  boundary: 0 | 4 | 6;
  extra: null | "wide" | "noball" | "bye" | "legbye";
  commentary: string;
  strikeSwap: boolean;
  traj: TrajSpec;
  anim: ShotAnim;
  perfectShot: boolean;
}

export interface CommentaryLine {
  over: string;
  text: string;
  kind: "wicket" | "boundary" | "six" | "run" | "extra" | "info";
}

export interface BatterStat {
  p: Player;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  how: string;
}

export interface BowlerStat {
  p: Player;
  balls: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

// Serializable config handed from setup pages to /match via sessionStorage.
export interface PendingMatch {
  overs: number;
  teamAId: string;
  teamBId: string;
  userSide: Side;
  stadiumId: string;
  pitch: PitchCondition;
  difficulty: Difficulty;
  mode: GameMode;
  weather: Weather;
  battingFirst: Side;
  // optional context
  tournamentFixtureId?: string;
  careerBoost?: { power: number; timing: number; control: number; speed: number };
  careerPlayerName?: string;
  practice?: "batting" | "bowling" | "free" | null;
  maxOvers?: number; // practice/challenge overrides
  // full team objects for composed sides (career XI / custom teams)
  teamAOverride?: import("./types").Team;
  teamBOverride?: import("./types").Team;
}
