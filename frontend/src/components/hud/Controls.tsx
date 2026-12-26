// On-field controls: WCC2-style batting (direction wheel + timing tap) and
// bowling (line/length grid + delivery type + charge accuracy meter).

import { useEffect, useRef } from "react";
import { ZONES } from "@/game/engine";
import type { Director } from "@/game/director";
import type { DeliveryType, Difficulty, Length, Line } from "@/game/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// ---------------------------------------------------------------- timing ----

export function TimingMeter({ director, active }: { director: Director; active: boolean }) {
  const cursor = useRef<HTMLDivElement>(null);
  const total = director.contactAt * 1.95;
  const perfectPct = Math.min(96, (director.contactAt / total) * 100);

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const loop = () => {
      const el = cursor.current;
      if (el) {
        const now = director.phase === "delivery" ? director.t : 0;
        const p = Math.min(100, (now / total) * 100);
        el.style.left = `${p}%`;
        const offset = Math.abs(now - director.contactAt);
        el.style.background = offset < 0.045 ? "#10B981" : offset < 0.11 ? "#F59E0B" : "#EF4444";
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, director, total]);

  return (
    <div className="pointer-events-none w-full max-w-xs">
      <div className="mb-1 flex justify-between text-[10px] uppercase tracking-widest text-slate-400">
        <span>Early</span>
        <span className="text-emerald-400">Perfect</span>
        <span>Late</span>
      </div>
      <div className="relative h-3 overflow-hidden rounded-full border border-white/15 bg-[#070D1E]">
        <div className="absolute inset-y-0 bg-emerald-500/25" style={{ left: `${perfectPct - 5}%`, width: "10%" }} />
        <div className="absolute inset-y-0 bg-amber-400/20" style={{ left: `${perfectPct - 14}%`, width: "28%" }} />
        {active && <div ref={cursor} data-testid="timing-cursor" className="absolute top-0 h-full w-1.5 -translate-x-1/2 rounded-full bg-white" style={{ left: "0%" }} />}
      </div>
    </div>
  );
}

// --------------------------------------------------------------- batting ----

export function BattingWheel({ zone, setZone, lofted, setLofted, disabled }: {
  zone: number;
  setZone: (z: number) => void;
  lofted: boolean;
  setLofted: (b: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative h-44 w-44 sm:h-52 sm:w-52" data-testid="batting-wheel">
      {ZONES.map((z, i) => {
        const rad = (z.angle * Math.PI) / 180;
        const left = 50 - Math.sin(rad) * 40;
        const top = 50 - Math.cos(rad) * 40;
        return (
          <button
            key={z.id}
            data-testid={`shot-zone-${z.id}`}
            disabled={disabled}
            onClick={() => setZone(i)}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-1.5 py-1 text-[9px] font-bold uppercase tracking-wide backdrop-blur-md transition-all sm:px-2 sm:text-[10px]",
              zone === i
                ? "scale-110 border-amber-300 bg-amber-400 text-[#070D1E] shadow-[0_0_18px_rgba(245,158,11,0.55)]"
                : "border-white/20 bg-[#0B132B]/80 text-slate-200 hover:border-amber-300/60",
              disabled && "opacity-60",
            )}
            style={{ left: `${left}%`, top: `${top}%` }}
          >
            {z.label}
          </button>
        );
      })}
      <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#070D1E]/90 text-[9px] font-bold uppercase text-slate-300">
        Aim
      </div>
      <button
        data-testid="loft-toggle"
        onClick={() => setLofted(!lofted)}
        className={cn(
          "absolute -right-1 top-1/2 -translate-y-1/2 translate-x-full rounded-lg border px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all",
          lofted ? "border-amber-300 bg-amber-400 text-[#070D1E]" : "border-white/20 bg-[#0B132B]/80 text-slate-200",
        )}
      >
        Loft
      </button>
    </div>
  );
}

export function TimingButton({ onPress, label, testId }: { onPress: () => void; label: string; testId: string }) {
  return (
    <button
      data-testid={testId}
      onPointerDown={(e) => {
        e.preventDefault();
        onPress();
      }}
      className="h-20 w-20 select-none rounded-full border-2 border-emerald-300/70 bg-emerald-500/90 text-xs font-black uppercase tracking-widest text-[#070D1E] shadow-[0_0_28px_rgba(16,185,129,0.5)] transition-transform active:scale-90 sm:h-24 sm:w-24"
    >
      {label}
    </button>
  );
}

// --------------------------------------------------------------- bowling ----

const LENGTHS: { id: Length; label: string }[] = [
  { id: "yorker", label: "Yorker" },
  { id: "full", label: "Full" },
  { id: "good", label: "Good" },
  { id: "hittable", label: "Hit-Me" },
  { id: "short", label: "Short" },
  { id: "bouncer", label: "Bouncer" },
];

const LINES: { id: Line; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "middle", label: "Middle" },
  { id: "leg", label: "Leg" },
];

export function BowlButton({ onRelease, disabled }: { onRelease: (quality: number) => void; disabled?: boolean }) {
  const charge = useRef(0);
  const charging = useRef(false);
  const dir = useRef(1);
  const bar = useRef<HTMLDivElement>(null);
  const raf = useRef(0);

  const stop = () => {
    cancelAnimationFrame(raf.current);
    charging.current = false;
  };

  const loop = () => {
    charge.current += dir.current * 0.016;
    if (charge.current >= 1) {
      charge.current = 1;
      dir.current = -1;
    } else if (charge.current <= 0) {
      charge.current = 0;
      dir.current = 1;
    }
    if (bar.current) bar.current.style.width = `${charge.current * 100}%`;
    raf.current = requestAnimationFrame(loop);
  };

  const start = () => {
    if (disabled || charging.current) return;
    charging.current = true;
    charge.current = 0;
    dir.current = 1;
    raf.current = requestAnimationFrame(loop);
  };

  const release = () => {
    if (!charging.current) return;
    stop();
    const c = charge.current;
    if (c > 0.965) onRelease(-1); // overstepped — no ball
    else onRelease(Math.max(0, Math.min(1, 1 - Math.abs(0.85 - c) * 1.75)));
  };

  useEffect(() => () => stop(), []);

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="h-2 w-28 overflow-hidden rounded-full border border-white/15 bg-[#070D1E]">
        <div ref={bar} data-testid="bowl-charge-bar" className="h-full w-0 bg-gradient-to-r from-emerald-400 to-amber-300" />
      </div>
      <button
        data-testid="bowl-button"
        onPointerDown={(e) => {
          e.preventDefault();
          start();
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          release();
        }}
        onPointerLeave={() => charging.current && release()}
        disabled={disabled}
        className={cn(
          "h-20 w-20 select-none rounded-full border-2 border-amber-300/70 bg-amber-400/90 text-xs font-black uppercase tracking-widest text-[#070D1E] shadow-[0_0_28px_rgba(245,158,11,0.5)] transition-transform active:scale-90 sm:h-24 sm:w-24",
          disabled && "opacity-40",
        )}
      >
        Hold
        <br />
        Bowl
      </button>
    </div>
  );
}

export function BowlingPad({ line, setLine, length, setLength, type, setType, types, onRelease, disabled, freeHit }: {
  line: Line;
  setLine: (l: Line) => void;
  length: Length;
  setLength: (l: Length) => void;
  type: DeliveryType;
  setType: (t: DeliveryType) => void;
  types: DeliveryType[];
  onRelease: (quality: number) => void;
  disabled?: boolean;
  freeHit: boolean;
}) {
  const typeLabels: Record<DeliveryType, string> = {
    pace: "Fast",
    inswing: "In-Swing",
    outswing: "Out-Swing",
    slower: "Slower",
    offbreak: "Off-Break",
    legbreak: "Leg-Break",
    googly: "Googly",
  };
  return (
    <div className="flex items-end gap-3 rounded-2xl border border-[#F59E0B]/25 bg-[#0B132B]/85 p-3 backdrop-blur-xl">
      <div className="space-y-1.5">
        <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Length</div>
        <div className="flex flex-wrap gap-1">
          {LENGTHS.map((l) => (
            <button
              key={l.id}
              data-testid={`bowl-length-${l.id}`}
              onClick={() => setLength(l.id)}
              className={cn(
                "rounded-md border px-2 py-1 text-[10px] font-semibold transition-all",
                length === l.id ? "border-amber-300 bg-amber-400 text-[#070D1E]" : "border-white/20 bg-[#111D4A]/80 text-slate-200",
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
        <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Line</div>
        <div className="flex gap-1">
          {LINES.map((l) => (
            <button
              key={l.id}
              data-testid={`bowl-line-${l.id}`}
              onClick={() => setLine(l.id)}
              className={cn(
                "rounded-md border px-2.5 py-1 text-[10px] font-semibold transition-all",
                line === l.id ? "border-emerald-300 bg-emerald-500 text-white" : "border-white/20 bg-[#111D4A]/80 text-slate-200",
              )}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Delivery</div>
        <div className="flex max-w-[210px] flex-wrap gap-1">
          {types.map((t) => (
            <button
              key={t}
              data-testid={`bowl-type-${t}`}
              onClick={() => setType(t)}
              className={cn(
                "rounded-md border px-2 py-1 text-[10px] font-semibold transition-all",
                type === t ? "border-sky-300 bg-sky-500 text-white" : "border-white/20 bg-[#111D4A]/80 text-slate-200",
              )}
            >
              {typeLabels[t]}
            </button>
          ))}
        </div>
        {freeHit && <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Free hit — no dismissal except run out</div>}
      </div>
      <div className="ml-auto">
        <BowlButton onRelease={onRelease} disabled={disabled} />
      </div>
    </div>
  );
}

export function DifficultyTag({ difficulty }: { difficulty: Difficulty }) {
  const map = { rookie: "ROOKIE", pro: "PRO", legend: "LEGEND" } as const;
  return <span className="rounded-md border border-white/20 bg-[#0B132B]/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-300">{map[difficulty]}</span>;
}

export { Button };
