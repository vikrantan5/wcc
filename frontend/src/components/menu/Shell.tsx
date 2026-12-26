// Shared chrome for every menu sub-screen: navy stadium backdrop, back link, title.

import { Link } from "react-router-dom";
import { ArrowLeft, Coins } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProfile } from "@/lib/useProfile";
import { levelFor } from "@/game/storage";
import { audio } from "@/game/audio";

export function Shell({ title, subtitle, children, testId }: { title: string; subtitle?: string; children: React.ReactNode; testId: string }) {
  const profile = useProfile();
  const lvl = levelFor(profile.xp);
  return (
    <div data-testid={testId} className="min-h-svh bg-[radial-gradient(ellipse_at_top,#12245a_0%,#0B132B_45%,#070D1E_100%)] text-slate-100">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-[#070D1E]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            data-testid="back-to-menu-link"
            onClick={() => audio.ui()}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-200 transition-colors hover:border-amber-300/60 hover:text-amber-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Menu
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-black uppercase tracking-wide text-white sm:text-2xl" style={{ fontFamily: "var(--font-heading)" }}>
              {title}
            </h1>
            {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span data-testid="header-level" className="rounded-md border border-emerald-400/40 bg-emerald-500/10 px-2 py-1 font-bold text-emerald-300">
              LV {lvl.level}
            </span>
            <span data-testid="header-coins" className="flex items-center gap-1 rounded-md border border-amber-300/40 bg-amber-400/10 px-2 py-1 font-bold text-amber-200">
              <Coins className="h-3 w-3" /> {profile.coins}
            </span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}

export function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-white/10 bg-[#0B132B]/80 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:p-5", className)}>
      <h2 className="mb-3 text-[11px] font-bold uppercase tracking-[0.3em] text-amber-300">{title}</h2>
      {children}
    </section>
  );
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  sub?: string;
  disabled?: boolean;
  swatch?: [string, string];
}

export function Choice<T extends string>({ options, value, onChange, testId, cols = 3 }: {
  options: ChoiceOption<T>[];
  value: T;
  onChange: (v: T) => void;
  testId: string;
  cols?: 2 | 3 | 4;
}) {
  const grid = cols === 2 ? "grid-cols-2" : cols === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3";
  return (
    <div className={cn("grid gap-2", grid)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={o.disabled}
          data-testid={`${testId}-${o.value}`}
          onClick={() => {
            audio.ui();
            onChange(o.value);
          }}
          className={cn(
            "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-[border-color,background-color,transform] duration-200 active:scale-[0.97]",
            value === o.value
              ? "border-amber-300 bg-amber-400/15 shadow-[0_0_18px_rgba(245,158,11,0.25)]"
              : "border-white/10 bg-[#111D4A]/60 hover:border-white/30",
            o.disabled && "cursor-not-allowed opacity-40",
          )}
        >
          {o.swatch && <span className="h-7 w-7 shrink-0 rounded-md" style={{ background: `linear-gradient(135deg, ${o.swatch[0]}, ${o.swatch[1]})` }} />}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-white">{o.label}</span>
            {o.sub && <span className="block truncate text-[11px] text-slate-400">{o.sub}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

export function teamRating(players: { batting: number; bowling: number }[]): { bat: number; bowl: number } {
  const bats = [...players].map((p) => p.batting).sort((a, b) => b - a).slice(0, 7);
  const bowls = [...players].map((p) => p.bowling).sort((a, b) => b - a).slice(0, 5);
  const avg = (a: number[]) => Math.round(a.reduce((s, x) => s + x, 0) / Math.max(1, a.length));
  return { bat: avg(bats), bowl: avg(bowls) };
}
