import { Link } from "react-router-dom";
import { Suspense } from "react";
import { Award, Gamepad2, History, Settings, Shirt, Swords, Target, Trophy, UserRound, Users, Warehouse, Wifi, Zap } from "lucide-react";
import { GameCanvas } from "@/components/three/GameCanvas";
import { MenuScene } from "@/components/three/MenuScene";
import { useCatalog } from "@/lib/queries";
import { useProfile } from "@/lib/useProfile";
import { levelFor, todayKey } from "@/game/storage";
import { audio } from "@/game/audio";
import { cn } from "@/lib/utils";

const PRIMARY = [
  { to: "/setup", label: "Play Match", sub: "Full match vs CPU", icon: Gamepad2, id: "play-match" },
  { to: "/setup?quick=1", label: "Quick Match", sub: "5 overs, instant start", icon: Zap, id: "quick-match" },
  { to: "/tournament", label: "Tournament", sub: "League + knockouts", icon: Trophy, id: "tournament" },
  { to: "/career", label: "Career Mode", sub: "Club to international", icon: UserRound, id: "career" },
  { to: "/practice", label: "Practice", sub: "Nets & challenges", icon: Target, id: "practice" },
];

const SECONDARY = [
  { to: "/multiplayer", label: "Multiplayer", icon: Wifi, id: "multiplayer" },
  { to: "/team", label: "My Team", icon: Users, id: "my-team" },
  { to: "/locker", label: "Customize", icon: Shirt, id: "customize" },
  { to: "/stadiums", label: "Stadiums", icon: Warehouse, id: "stadiums" },
  { to: "/settings", label: "Settings", icon: Settings, id: "settings" },
  { to: "/history", label: "History", icon: History, id: "history" },
];

export default function Home() {
  const { data: catalog } = useCatalog();
  const profile = useProfile();
  const lvl = levelFor(profile.xp);
  const stadium = catalog?.stadiums[0];
  const daily = catalog?.daily.length ? catalog.daily[new Date().getDate() % catalog.daily.length] : null;
  const dailyDone = profile.dailyDone[todayKey()] === daily?.id;

  return (
    <div data-testid="main-menu" className="relative h-svh w-full overflow-hidden bg-[#04081A] text-white">
      {/* live 3D warm-up scene */}
      <div className="absolute inset-0">
        {stadium && (
          <Suspense fallback={null}>
            <GameCanvas quality={profile.settings.graphics}>
              <MenuScene stadium={stadium} quality={profile.settings.graphics} />
            </GameCanvas>
          </Suspense>
        )}
      </div>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(4,8,26,0.94)_0%,rgba(4,8,26,0.7)_38%,rgba(4,8,26,0.05)_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#04081A] to-transparent" />

      <div className="relative z-10 flex h-full flex-col overflow-y-auto px-5 py-6 sm:px-10 sm:py-8">
        <div className="flex items-start justify-between gap-4">
          <div className="animate-[menuRise_0.6s_ease-out]">
            <p className="text-[10px] font-bold uppercase tracking-[0.5em] text-emerald-300">Experience Cricket. Create History.</p>
            <h1 data-testid="game-title" className="mt-1 text-4xl font-black uppercase leading-[0.9] tracking-tight sm:text-6xl" style={{ fontFamily: "var(--font-heading)" }}>
              Cricket <span className="bg-gradient-to-r from-amber-200 via-amber-400 to-amber-600 bg-clip-text text-transparent">Legends</span>
              <span className="ml-2 align-top text-xl text-emerald-300 sm:text-3xl">3D</span>
            </h1>
          </div>
          <div data-testid="profile-badge" className="hidden rounded-xl border border-white/10 bg-[#0B132B]/70 px-4 py-2 text-right backdrop-blur-xl sm:block">
            <div className="text-[10px] uppercase tracking-[0.3em] text-slate-400">Level {lvl.level}</div>
            <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-gradient-to-r from-emerald-400 to-amber-300" style={{ width: `${(lvl.into / lvl.need) * 100}%` }} />
            </div>
            <div className="mt-1 text-xs font-bold text-amber-200" data-testid="profile-coins">
              {profile.coins} coins
            </div>
          </div>
        </div>

        <nav className="mt-8 flex max-w-md flex-col gap-2.5">
          {PRIMARY.map((m, i) => (
            <Link
              key={m.id}
              to={m.to}
              data-testid={`menu-${m.id}-button`}
              onClick={() => audio.ui()}
              style={{ animationDelay: `${i * 60}ms` }}
              className={cn(
                "group flex animate-[menuRise_0.5s_ease-out_both] items-center gap-4 rounded-2xl border px-4 py-3 backdrop-blur-xl transition-[transform,border-color,background-color] duration-200 hover:translate-x-1.5 active:scale-[0.98]",
                i === 0
                  ? "border-amber-300/70 bg-gradient-to-r from-amber-500/30 to-amber-500/5 hover:border-amber-200"
                  : "border-white/10 bg-[#0B132B]/70 hover:border-emerald-300/60 hover:bg-[#111D4A]/80",
              )}
            >
              <span className={cn("grid h-10 w-10 place-items-center rounded-xl", i === 0 ? "bg-amber-400 text-[#0B132B]" : "bg-white/5 text-emerald-300")}>
                <m.icon className="h-5 w-5" />
              </span>
              <span className="flex-1">
                <span className="block text-base font-black uppercase tracking-wide">{m.label}</span>
                <span className="block text-xs text-slate-400">{m.sub}</span>
              </span>
              <Swords className="h-4 w-4 text-slate-500 transition-colors group-hover:text-amber-300" />
            </Link>
          ))}
        </nav>

        <div className="mt-4 grid max-w-md grid-cols-3 gap-2">
          {SECONDARY.map((m) => (
            <Link
              key={m.id}
              to={m.to}
              data-testid={`menu-${m.id}-button`}
              onClick={() => audio.ui()}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-[#0B132B]/70 px-2 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-200 backdrop-blur-xl transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-amber-300/60"
            >
              <m.icon className="h-4 w-4 text-amber-300" />
              {m.label}
            </Link>
          ))}
        </div>

        {daily && (
          <div data-testid="daily-challenge-card" className="mt-5 max-w-md rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 backdrop-blur-xl">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-300">
              <Award className="h-3.5 w-3.5" /> Daily challenge {dailyDone && <span className="text-amber-300">· Completed</span>}
            </div>
            <div className="mt-1 text-sm font-bold">{daily.title}</div>
            <div className="text-xs text-slate-300">{daily.description}</div>
            <div className="mt-1 text-[11px] text-amber-200">
              +{daily.xp} XP · +{daily.coins} coins
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
