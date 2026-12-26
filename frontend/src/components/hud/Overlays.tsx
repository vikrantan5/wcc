// Big-moment overlays: FOUR/SIX/WICKET banners, over summary, innings break,
// and the match result panel with POTM + XP rewards.

import confetti from "canvas-confetti";
import { useEffect } from "react";
import type { InningsSummary, MatchRecord } from "@/game/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface Banner {
  text: string;
  sub?: string;
  kind: "four" | "six" | "wicket" | "info" | "milestone";
}

const KIND_STYLES: Record<Banner["kind"], string> = {
  four: "text-emerald-400 border-emerald-400/50",
  six: "text-amber-300 border-amber-300/50",
  wicket: "text-red-400 border-red-500/60",
  info: "text-white border-white/30",
  milestone: "text-amber-300 border-amber-300/60",
};

export function CenterBanner({ banner }: { banner: Banner | null }) {
  useEffect(() => {
    if (banner && (banner.kind === "six" || banner.kind === "milestone")) {
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.55 },
        colors: ["#F59E0B", "#FDE68A", "#10B981", "#FFFFFF"],
        disableForReducedMotion: true,
      });
    }
  }, [banner]);
  if (!banner) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center" data-testid="center-banner">
      <div className={cn("animate-[bannerPop_0.45s_cubic-bezier(0.2,1.6,0.4,1)] rounded-2xl border-2 bg-[#070D1E]/80 px-8 py-5 text-center backdrop-blur-xl", KIND_STYLES[banner.kind])}>
        <div className="text-4xl font-black uppercase tracking-wider sm:text-6xl" style={{ fontFamily: "var(--font-heading)" }}>
          {banner.text}
        </div>
        {banner.sub && <div className="mt-1 text-sm text-slate-300">{banner.sub}</div>}
      </div>
    </div>
  );
}

export function OverEndStrip({ over, runs, wickets }: { over: number; runs: number; wickets: number }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-1/2 z-30 flex -translate-y-1/2 justify-center" data-testid="over-end-strip">
      <div className="rounded-xl border border-white/20 bg-[#070D1E]/85 px-6 py-3 text-center backdrop-blur-xl">
        <div className="text-[10px] uppercase tracking-[0.3em] text-slate-400">End of over {over}</div>
        <div className="font-mono text-lg font-bold text-white">
          {runs} run{runs === 1 ? "" : "s"}
          {wickets > 0 ? ` · ${wickets} wicket${wickets === 1 ? "" : "s"}` : ""}
        </div>
      </div>
    </div>
  );
}

export function InningsBreakPanel({ summary, bowlingTeamName, target, onContinue }: {
  summary: InningsSummary;
  bowlingTeamName: string;
  target: number | null;
  onContinue: () => void;
}) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#070D1E]/70 p-4 backdrop-blur-sm" data-testid="innings-break">
      <div className="w-full max-w-md rounded-2xl border border-[#F59E0B]/30 bg-[#0B132B]/95 p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="text-[10px] font-bold uppercase tracking-[0.35em] text-amber-300">Innings Break</div>
        <div className="mt-4 font-mono text-4xl font-black text-white">
          {summary.runs}/{summary.wickets}
        </div>
        <div className="mt-1 text-sm text-slate-300">
          {oversText2(summary.overs)} overs — {bowlingTeamName} need
        </div>
        {target !== null && <div className="mt-3 text-lg font-bold text-emerald-400">Target: {target} runs</div>}
        <Button data-testid="innings-break-continue" onClick={onContinue} className="mt-6 w-full bg-amber-400 font-bold text-[#070D1E] hover:bg-amber-300">
          Start the Chase
        </Button>
      </div>
    </div>
  );
}

function oversText2(overs: number): string {
  const whole = Math.floor(overs);
  const part = Math.round((overs - whole) * 10);
  return part ? `${whole}.${part}` : `${whole}.0`;
}

export function ResultPanel({ record, rewards, userTeamName, onHome, onRematch, onContinue, continueLabel }: {
  record: MatchRecord;
  rewards: { xp: number; coins: number; newAchievements: { id: string; title: string }[] } | null;
  userTeamName: string;
  onHome: () => void;
  onRematch: () => void;
  onContinue?: () => void;
  continueLabel?: string;
}) {
  useEffect(() => {
    confetti({
      particleCount: 160,
      spread: 100,
      origin: { y: 0.4 },
      colors: ["#F59E0B", "#FDE68A", "#10B981", "#FFFFFF"],
      disableForReducedMotion: true,
    });
  }, []);
  const won = record.result.winner_id !== null;
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#070D1E]/75 p-4 backdrop-blur-sm" data-testid="match-result-panel">
      <div className="w-full max-w-lg rounded-2xl border border-[#F59E0B]/30 bg-[#0B132B]/95 p-6 text-center shadow-[0_20px_60px_rgba(0,0,0,0.6)]">
        <div className="text-[10px] font-bold uppercase tracking-[0.35em] text-amber-300">{won ? "Match Complete" : "Match Tied"}</div>
        <div className="mt-2 text-2xl font-black text-white" style={{ fontFamily: "var(--font-heading)" }}>
          {record.result.result_text}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-left text-xs">
          {record.innings.map((inn, i) => (
            <div key={i} className="rounded-lg border border-white/10 bg-[#111D4A]/70 px-3 py-2">
              <div className="font-semibold text-white">{(i === 0 ? record.team_a : record.team_b).short_name}</div>
              <div className="font-mono text-amber-300">
                {inn.runs}/{inn.wickets} <span className="text-slate-400">({inn.overs} ov)</span>
              </div>
            </div>
          ))}
        </div>
        {record.potm && (
          <div className="mt-4 rounded-lg border border-amber-300/30 bg-amber-400/10 px-4 py-3" data-testid="potm-card">
            <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-amber-300">Player of the Match</div>
            <div className="mt-1 text-lg font-bold text-white">{record.potm.name}</div>
            <div className="font-mono text-sm text-amber-200">{record.potm.line}</div>
          </div>
        )}
        {rewards && (
          <div className="mt-4 text-sm text-slate-300" data-testid="rewards-row">
            <span className="text-emerald-400">+{rewards.xp} XP</span> · <span className="text-amber-300">+{rewards.coins} coins</span>
            {rewards.newAchievements.map((a) => (
              <div key={a.id} className="mt-1 text-xs font-semibold text-amber-300">
                Achievement unlocked: {a.title}
              </div>
            ))}
          </div>
        )}
        <div className="mt-6 flex gap-2">
          <Button data-testid="result-home-button" variant="outline" className="flex-1 border-white/20 text-white hover:bg-white/10" onClick={onHome}>
            Home
          </Button>
          <Button data-testid="result-rematch-button" className="flex-1 bg-emerald-500 font-bold text-white hover:bg-emerald-400" onClick={onRematch}>
            Rematch
          </Button>
          {onContinue && (
            <Button data-testid="result-continue-button" className="flex-1 bg-amber-400 font-bold text-[#070D1E] hover:bg-amber-300" onClick={onContinue}>
              {continueLabel ?? "Continue"}
            </Button>
          )}
        </div>
        <div className="mt-2 text-[10px] uppercase tracking-widest text-slate-500">{userTeamName}</div>
      </div>
    </div>
  );
}
