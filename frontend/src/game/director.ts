// Animation director — the imperative bridge between the rules engine and the
// 3D scene. The engine resolves a ball to a BallResult first; the director turns
// that into parametric ball/player animation the scene reads every frame.
//
// World axes: pitch runs along z (bowler crease z=-10.06, striker crease z=+10.06),
// x is across the pitch. Shot angles follow the batter's view (0 = straight down
// the ground, + = leg side); hand mirrors x for left-handers.

import * as THREE from "three";
import type { BallResult, Delivery, Length, Line, PitchCondition, ShotAnim } from "./types";

export const BAT_CREASE = 10.06;
export const BOWL_CREASE = -10.06;
const G = 9.8;
const BALL_R = 0.11; // slightly oversized for readability

const BOUNCE_Z: Record<Length, number> = {
  yorker: 9.5,
  full: 8.0,
  good: 5.0,
  hittable: 3.0,
  short: 1.0,
  bouncer: -1.2,
};

const LINE_X: Record<Line, number> = { off: -0.32, middle: 0, leg: 0.32 };

const SWING_DRIFT: Record<string, number> = {
  inswing: 0.5,
  outswing: -0.5,
  pace: 0,
  slower: -0.25,
  offbreak: 0,
  legbreak: 0,
  googly: 0,
};

const SPIN_DRIFT: Record<string, number> = {
  offbreak: 0.85,
  legbreak: -0.85,
  googly: 0.75,
  inswing: 0.15,
  outswing: -0.15,
  pace: 0,
  slower: 0,
};

const RESTITUTION: Record<PitchCondition, number> = { hard: 0.62, dusty: 0.52, green: 0.7, dead: 0.42 };

export type DirectorPhase = "idle" | "runup" | "delivery" | "shot" | "replay" | "return";

export interface FielderTask {
  target: THREE.Vector3 | null;
  catch: boolean;
  progress: number;
  start: THREE.Vector3;
}

const RUNUP_DUR = 1.35;

function angleToWorld(angle: number, hand: number, dist: number, origin: THREE.Vector3): THREE.Vector3 {
  const rad = (angle * Math.PI) / 180;
  return new THREE.Vector3(origin.x + hand * Math.sin(rad) * dist, 0, origin.z - Math.cos(rad) * dist);
}

export class Director {
  phase: DirectorPhase = "idle";
  t = 0;
  timeScale = 1;
  finished = true;

  ballPos = new THREE.Vector3(0, BALL_R, -12);
  ballVisible = false;
  ballRoll = 0; // cumulative rotation

  delivery: Delivery | null = null;
  result: BallResult | null = null;
  lefty = false;
  pitch: PitchCondition = "hard";
  boundaryM = 62;

  // delivery flight params (set by buildDelivery)
  relPoint = new THREE.Vector3();
  bouncePoint = new THREE.Vector3();
  contactPoint = new THREE.Vector3();
  tA = 0.5; // release -> bounce
  tB = 0.5; // bounce -> bat plane
  vyA = 0;
  vyB = 0;
  swingDrift = 0;
  spinDrift = 0;
  contactAt = 0.6;

  // shot flight params (set by buildShot)
  shotDur = 1;
  shotTarget = new THREE.Vector3();
  shotKind: BallResult["traj"]["kind"] = "ground";
  shotPeak = 10;

  replayDone = false;
  stumpsShake = 0;
  bowlerRun = 0; // 0..1 run-up progress
  bowlerRelease = false;
  batterAnim: ShotAnim | "celebrate" | "bowledOut" = "stance";
  batterAnimT = 0;
  battersRunning = false;
  runProgress = 0; // 0..runCount
  runCount = 0;
  keeperUp = false;
  // one active fielder task (the fielder assigned to this ball's landing zone)
  fielderIndex = -1;
  fielderTarget: THREE.Vector3 | null = null;
  fielderCatch = false;
  fielderProgress = 0;
  celebrate = false;
  camFollow = false; // camera chases the ball after contact

  buildDelivery(d: Delivery, lefty: boolean, pitch: PitchCondition, boundaryM: number): void {
    this.delivery = d;
    this.lefty = lefty;
    this.pitch = pitch;
    this.boundaryM = boundaryM;
    const hand = lefty ? -1 : 1;

    const v = d.speed / 3.6;
    const playScale = 2.05; // stretch flight time so the timing meter is playable
    this.relPoint.set(hand * 0.62, 2.15, BOWL_CREASE - 0.4);

    const bz = BOUNCE_Z[d.length];
    this.bouncePoint.set(hand * (LINE_X[d.line] - this.swingSign(d) * 0.5), BALL_R, bz);
    this.swingDrift = SWING_DRIFT[d.type] * hand * 0.6;
    this.spinDrift = SPIN_DRIFT[d.type] * hand * (this.pitch === "dusty" ? 1.35 : this.pitch === "green" ? 0.7 : 1);

    const distA = this.relPoint.distanceTo(this.bouncePoint);
    this.tA = distA / (v * playScale);
    // choose vy so the ball is exactly at pitch height after tA
    this.vyA = (BALL_R - this.relPoint.y + 0.5 * G * this.tA * this.tA) / this.tA;

    // contact plane just in front of the crease
    const rest = RESTITUTION[pitch];
    const contactZ = BAT_CREASE - 0.5;
    const vx = (this.bouncePoint.x - this.relPoint.x) / this.tA;
    const xAtContact = this.bouncePoint.x + vx * ((contactZ - bz) / ((BAT_CREASE - 0.4 - bz) / this.tA + 0.0001)) || this.bouncePoint.x;
    this.contactPoint.set(xAtContact + this.spinDrift * 0.5, 0, contactZ);
    const distB = (contactZ - bz) / Math.max(0.05, Math.cos(Math.atan2(this.bouncePoint.x - this.relPoint.x, bz - this.relPoint.z)));
    this.tB = distB / (v * playScale);
    const vyImpact = this.vyA - G * this.tA; // negative
    this.vyB = -vyImpact * rest;
    // y at contact with vyB
    const yEnd = BALL_R + this.vyB * this.tB - 0.5 * G * this.tB * this.tB;
    this.contactPoint.y = Math.max(0.12, yEnd);
    this.contactAt = this.tA + this.tB;

    this.phase = "runup";
    this.t = 0;
    this.finished = false;
    this.celebrate = false;
    this.bowlerRun = 0;
    this.bowlerRelease = false;
    this.camFollow = false;
    this.batterAnim = "stance";
    this.batterAnimT = 0;
    this.battersRunning = false;
    this.runProgress = 0;
    this.runCount = 0;
    this.replayDone = false;
    this.stumpsShake = 0;
    this.ballVisible = true;
    this.ballPos.copy(this.relPoint);
    this.keeperUp = false;
  }

  private swingSign(d: Delivery): number {
    // inswing drifts toward the batter's leg side pre-bounce
    return d.type === "inswing" ? -1 : d.type === "outswing" ? 1 : 0;
  }

  buildShot(r: BallResult, strikerName: string): void {
    void strikerName;
    this.result = r;
    this.shotKind = r.traj.kind;
    const hand = this.lefty ? -1 : 1;
    const origin = new THREE.Vector3(0, 0, BAT_CREASE - 0.5);

    if (r.traj.kind === "bowled") {
      this.shotTarget.set(this.contactPoint.x * 0.6, 0.35, BAT_CREASE + 0.1);
      this.shotDur = 0.22;
    } else if (r.traj.kind === "keeper" || r.traj.kind === "edge") {
      const ang = r.traj.angle;
      this.shotTarget.copy(angleToWorld(ang, hand, r.traj.dist, origin));
      this.shotTarget.y = 0.7;
      this.shotDur = r.traj.hang || 0.8;
      this.shotPeak = 4;
    } else if (r.traj.kind === "lofted") {
      this.shotTarget.copy(angleToWorld(r.traj.angle, hand, r.traj.dist, origin));
      this.shotTarget.y = BALL_R;
      this.shotDur = r.traj.hang;
      this.shotPeak = Math.min(42, 9 + r.traj.dist * 0.42);
    } else if (r.traj.kind === "ground") {
      this.shotTarget.copy(angleToWorld(r.traj.angle, hand, r.traj.dist, origin));
      this.shotTarget.y = BALL_R;
      this.shotDur = Math.max(1.1, r.traj.dist / 26);
      this.shotPeak = 2.2;
    } else {
      // defend
      this.shotTarget.copy(angleToWorld(r.traj.angle, hand, r.traj.dist, origin));
      this.shotTarget.y = BALL_R;
      this.shotDur = 0.6;
      this.shotPeak = 2.5;
    }

    // clamp deep targets inside the rope for tidiness
    if (this.shotTarget.length() > this.boundaryM + 12) this.shotTarget.setLength(this.boundaryM + 12);

    this.phase = "shot";
    this.t = 0;
    this.finished = false;
    this.camFollow = r.traj.kind === "lofted" || r.boundary === 6;
    this.batterAnim = r.anim;
    this.batterAnimT = 0;
    this.battersRunning = r.batRuns >= 1 && !r.wicket;
    this.runCount = r.batRuns;
    this.runProgress = 0;
    if (r.wicket) {
      this.battersRunning = false;
      this.runCount = 0;
      if (r.wicket.type === "bowled") this.batterAnim = "bowledOut";
      if (r.wicket.type === "caught" || r.wicket.type === "caught behind" || r.wicket.type === "stumped") this.batterAnim = "stance";
    }

    // assign the nearest fielder a task to reach the landing point
    this.fielderIndex = -1;
    this.fielderTarget = null;
    this.fielderCatch = false;
    this.fielderProgress = 0;
    if (r.traj.zone !== undefined && (r.traj.kind === "ground" || r.traj.kind === "lofted")) {
      this.fielderIndex = r.traj.zone;
      this.fielderTarget = this.shotTarget.clone().setY(0);
      this.fielderCatch = r.wicket?.type === "caught";
    }
  }

  startReplay(): void {
    this.phase = "replay";
    this.t = 0;
    this.timeScale = 0.38;
    this.finished = false;
  }

  finishReplay(): void {
    this.timeScale = 1;
    if (this.result && (this.result.batRuns >= 1 || this.result.extra === "legbye" || this.result.extra === "bye") && !this.result.wicket) {
      this.phase = "return";
      this.t = 0;
    } else {
      this.phase = "idle";
      this.finished = true;
      this.ballVisible = false;
    }
  }

  /** Seconds the page should wait after building the shot before resolving UI. */
  shotWaitMs(): number {
    const replay = this.result && (this.result.wicket || this.result.boundary === 6);
    const base = this.shotDur * 1000 + 500;
    return replay ? base + Math.min(3200, this.shotDur * 2600) : base;
  }

  update(dt: number): void {
    if (this.finished) return;
    this.t += dt * this.timeScale;
    const hand = this.lefty ? -1 : 1;

    if (this.phase === "runup") {
      this.bowlerRun = Math.min(1, this.t / RUNUP_DUR);
      const start = new THREE.Vector3(hand * 0.9, 0, BOWL_CREASE - 7.5);
      const end = new THREE.Vector3(hand * 0.55, 0, BOWL_CREASE - 0.4);
      this.ballPos.copy(start).lerp(end, this.bowlerRun).setY(1.35);
      if (this.t >= RUNUP_DUR) {
        this.phase = "delivery";
        this.t = 0;
        this.bowlerRelease = true;
      }
      return;
    }

    if (this.phase === "delivery") {
      const t = this.t;
      if (t < this.tA) {
        // release -> bounce
        const f = t / this.tA;
        this.ballPos.lerpVectors(this.relPoint, this.bouncePoint, f);
        this.ballPos.x += this.swingDrift * f * f;
        this.ballPos.y = this.relPoint.y + this.vyA * t - 0.5 * G * t * t;
      } else if (t < this.contactAt) {
        const t2 = t - this.tA;
        const f = t2 / this.tB;
        this.ballPos.lerpVectors(this.bouncePoint, this.contactPoint, f);
        this.ballPos.x += this.spinDrift * f;
        this.ballPos.y = BALL_R + this.vyB * t2 - 0.5 * G * t2 * t2;
        if (this.ballPos.y < BALL_R) this.ballPos.y = BALL_R;
      } else {
        // past the bat plane without contact — carry through to the keeper
        const over = t - this.contactAt;
        this.ballPos.z += dt * 14;
        this.ballPos.y = Math.max(BALL_R, this.ballPos.y - over * 1.2);
        if (over > 0.5) {
          this.phase = "return";
          this.t = 0;
        }
      }
      this.ballRoll += dt * 30;
      return;
    }

    if (this.phase === "shot" || this.phase === "replay") {
      const f = Math.min(1, this.t / this.shotDur);
      const from = this.contactPoint;
      if (this.shotKind === "lofted") {
        const vy = (this.shotPeak - from.y + 0.5 * G * this.shotDur * this.shotDur) / this.shotDur;
        this.ballPos.lerpVectors(from, this.shotTarget, f);
        this.ballPos.y = from.y + vy * (f * this.shotDur) - 0.5 * G * (f * this.shotDur) ** 2;
      } else if (this.shotKind === "ground") {
        this.ballPos.lerpVectors(from, this.shotTarget, f);
        const bounceWave = Math.abs(Math.sin(f * Math.PI * 3)) * Math.max(0, 0.55 - f * 0.5);
        this.ballPos.y = BALL_R + bounceWave;
      } else if (this.shotKind === "bowled") {
        this.ballPos.lerpVectors(from, this.shotTarget, Math.min(1, f * 1.4));
        if (f > 0.55) this.stumpsShake = Math.min(1, (f - 0.55) * 4);
      } else {
        // keeper / edge / defend
        this.ballPos.lerpVectors(from, this.shotTarget, Math.min(1, f * 1.2));
        this.ballPos.y = Math.max(BALL_R, this.ballPos.y * (1 - f) + this.shotTarget.y * f);
      }
      this.ballRoll += dt * 40;
      if (this.battersRunning && this.runCount > 0) this.runProgress = Math.min(this.runCount, f * this.runCount * 1.35);
      this.batterAnimT = Math.min(1, this.t / 0.45);

      if (f >= 1) {
        if (this.phase === "shot") {
          if (this.result && (this.result.wicket || this.result.boundary === 6) && !this.replayDone) {
            this.replayDone = true;
            this.startReplay();
          } else {
            this.finishReplay();
          }
        } else {
          this.finishReplay();
        }
      }
      return;
    }

    if (this.phase === "return") {
      const f = Math.min(1, this.t / 0.9);
      const to = new THREE.Vector3(0, 0.8, BAT_CREASE + 2.4);
      this.ballPos.lerpVectors(this.shotTarget, to, f);
      this.ballPos.y = 0.8 + Math.sin(f * Math.PI) * 2.2;
      this.runProgress = this.runCount;
      if (f >= 1) {
        this.phase = "idle";
        this.finished = true;
        this.ballVisible = false;
      }
      return;
    }
  }

  /** Called by the page after everything for this ball is done. */
  reset(): void {
    this.phase = "idle";
    this.finished = true;
    this.timeScale = 1;
    this.ballVisible = false;
    this.stumpsShake = 0;
    this.bowlerRun = 0;
    this.bowlerRelease = false;
    this.batterAnim = "stance";
    this.batterAnimT = 0;
    this.battersRunning = false;
    this.runProgress = 0;
    this.fielderIndex = -1;
    this.fielderTarget = null;
    this.fielderCatch = false;
    this.fielderProgress = 0;
    this.camFollow = false;
    this.celebrate = false;
    this.keeperUp = false;
  }

  // ---- timing meter helpers ----
  /** timing quality 0..1 for a tap at the current moment (only valid mid-delivery). */
  timingQuality(now: number, windowScale: number): number {
    const offset = Math.abs(now - this.contactAt);
    const window = 0.22 * windowScale;
    return Math.max(0, 1 - offset / window);
  }
}
