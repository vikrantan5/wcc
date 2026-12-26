// TV-style match HUD: glass scoreboard ribbon, batters + bowler strip, last six
// balls, partnership and the commentary ticker.

import type { BowlerStat, BatterStat, CommentaryLine, Team } from "@/game/types";
import { oversText } from "@/game/engine";
import { cn } from "@/lib/utils";

export function ScoreboardRibbon({ battingTeam, bowlingTeam, runs, wkts, balls, totalOvers, crr, rrr, target, freeHit }: {
  battingTeam: Team;
  bowlingTeam: Team;
  runs: number;
  wkts: number;
  balls: number;
  totalOvers: number;
  crr: string;
  rrr: string | null;
  target: number | null;
  freeHit: boolean;
}) {
  return (
    <div
      data-testid="scoreboard-ribbon"
      className="pointer-events-none flex items-center justify-between gap-2 rounded-xl border border-[#F59E0B]/30 bg-[#0B132B]/85 px-3 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:gap-4 sm:px-4"
    >
      <div className="flex items-center gap-2 sm:gap-3">
        <span className="h-7 w-7 rounded-md sm:h-8 sm:w-8" style={{ background: `linear-gradient(135deg, ${battingTeam.primary_color}, ${battingTeam.secondary_color})` }} />
        <div className="leading-tight">
          <div className="flex items-baseline gap-2">
            <span data-testid="score-runs" className="font-mono text-xl font-bold text-white sm:text-2xl">
              {runs}/{wkts}
            </span>
            <span className="text-xs text-slate-300 sm:text-sm">
              ({oversText(balls)}/{totalOvers})
            </span>
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400 sm:text-xs">{battingTeam.short_name} batting</div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-right sm:gap-4">
        <div className="leading-tight">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">CRR</div>
          <div data-testid="score-crr" className="font-mono text-sm font-semibold text-emerald-400 sm:text-base">{crr}</div>
        </div>
        {rrr !== null && (
          <div className="leading-tight">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">RRR</div>
            <div data-testid="score-rrr" className="font-mono text-sm font-semibold text-amber-300 sm:text-base">{rrr}</div>
          </div>
        )}
        {target !== null && (
          <div className="leading-tight">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Target</div>
            <div data-testid="score-target" className="font-mono text-sm font-semibold text-white sm:text-base">{target}</div>
          </div>
        )}
        {freeHit && (
          <span data-testid="free-hit-badge" className="animate-pulse rounded-md bg-amber-400 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#070D1E]">
            Free Hit
          </span>
        )}
      </div>
    </div>
  );
}

function batterLine(b: BatterStat, striker: boolean): string {
  return `${b.p.name}${striker ? "*" : ""}  ${b.runs} (${b.balls})`;
}

export function PlayersStrip({ striker, nonStriker, bowler, partnership, bowlingTeam }: {
  striker: BatterStat;
  nonStriker: BatterStat;
  bowler: BowlerStat | null;
  partnership: { runs: number; balls: number };
  bowlingTeam: Team;
}) {
  const sr = (b: BatterStat) => (b.balls ? Math.round((b.runs / b.balls) * 100) : 0);
  return (
    <div data-testid="players-strip" className="pointer-events-none flex items-start justify-between gap-3 text-xs text-slate-200">
      <div className="space-y-0.5 rounded-lg border border-white/10 bg-[#0B132B]/80 px-3 py-1.5 backdrop-blur-lg">
        <div data-testid="striker-row" className="font-medium text-white">
          {batterLine(striker, true)} <span className="ml-2 text-[10px] text-slate-400">SR {sr(striker)}</span>
        </div>
        <div data-testid="nonstriker-row" className="text-slate-300">
          {batterLine(nonStriker, false)} <span className="ml-2 text-[10px] text-slate-400">SR {sr(nonStriker)}</span>
        </div>
        <div data-testid="partnership-row" className="text-[10px] uppercase tracking-wider text-emerald-400">
          P'SHIP {partnership.runs} ({partnership.balls})
        </div>
      </div>
      {bowler && (
        <div className="space-y-0.5 rounded-lg border border-white/10 bg-[#0B132B]/80 px-3 py-1.5 text-right backdrop-blur-lg">
          <div data-testid="bowler-row" className="font-medium text-white">
            {bowler.p.name}
            <span className="ml-2 text-[10px] uppercase text-slate-400">{bowler.p.bowling_style}</span>
          </div>
          <div data-testid="bowler-figures" className="font-mono text-amber-300">
            {oversText(bowler.balls)}-{bowler.wides ? "" : ""}-{bowler.runs}-{bowler.wickets}
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">{bowlingTeam.short_name} bowling</div>
        </div>
      )}
    </div>
  );
}

export function LastBalls({ balls }: { balls: string[] }) {
  return (
    <div data-testid="last-balls" className="pointer-events-none flex items-center gap-1.5">
      {balls.slice(-6).map((b, i) => {
        const isW = b === "W";
        const isBoundary = b === "4";
        const isSix = b === "6";
        return (
          <span
            key={i}
            className={cn(
              "flex h-6 w-6 items-center justify-center rounded-full border font-mono text-[11px] font-bold",
              isW && "border-red-400 bg-red-500/90 text-white",
              isSix && "border-amber-300 bg-amber-400 text-[#070D1E]",
              isBoundary && "border-emerald-300 bg-emerald-500 text-white",
              !isW && !isBoundary && !isSix && "border-white/20 bg-[#0B132B]/80 text-slate-200",
            )}
          >
            {b}
          </span>
        );
      })}
    </div>
  );
}

export function CommentaryTicker({ lines }: { lines: CommentaryLine[] }) {
  const latest = lines.slice(-2).reverse();
  return (
    <div data-testid="commentary-ticker" className="pointer-events-none max-w-xl space-y-1">
      {latest.map((c, i) => (
        <div
          key={`${c.over}-${i}`}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-xs backdrop-blur-lg transition-opacity",
            i === 0 ? "border-[#F59E0B]/40 bg-[#0B132B]/85 text-white" : "border-white/10 bg-[#0B132B]/60 text-slate-400 opacity-70",
          )}
        >
          <span className="mr-2 font-mono text-amber-300">{c.over}</span>
          {c.text}
        </div>
      ))}
    </div>
  );
}
