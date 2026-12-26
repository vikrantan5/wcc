// Match setup: teams, format, venue, pitch, weather, difficulty, then the coin toss.

import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Shell, Section, Choice, teamRating } from "@/components/menu/Shell";
import { Button } from "@/components/ui/button";
import { useCatalog } from "@/lib/queries";
import { useProfile } from "@/lib/useProfile";
import { setPendingMatch } from "@/game/storage";
import { audio } from "@/game/audio";
import type { Difficulty, MatchConfig, PendingMatch, PitchType, Weather } from "@/game/types";

type FormatKey = "t5" | "t10" | "t20";
const FORMATS: { value: FormatKey; label: string; sub: string; overs: number }[] = [
  { value: "t5", label: "T5 Blitz", sub: "5 overs a side", overs: 5 },
  { value: "t10", label: "T10", sub: "10 overs a side", overs: 10 },
  { value: "t20", label: "T20", sub: "20 overs a side", overs: 20 },
];

export default function Setup() {
  const [params] = useSearchParams();
  const quick = params.get("quick") === "1";
  const nav = useNavigate();
  const { data: catalog } = useCatalog();
  const profile = useProfile();

  const teams = useMemo(() => [...(catalog?.teams ?? []), ...profile.customTeams], [catalog, profile.customTeams]);
  const [teamA, setTeamA] = useState<string>(profile.favouriteTeam ?? "");
  const [teamB, setTeamB] = useState<string>("");
  const [format, setFormat] = useState<FormatKey>(quick ? "t5" : "t10");
  const [stadiumId, setStadiumId] = useState<string>("");
  const [pitch, setPitch] = useState<PitchType | "auto">("auto");
  const [weather, setWeather] = useState<Weather>("night");
  const [difficulty, setDifficulty] = useState<Difficulty>("pro");
  const [step, setStep] = useState<"setup" | "toss">("setup");
  const [call, setCall] = useState<"heads" | "tails" | null>(null);
  const [toss, setToss] = useState<{ coin: "heads" | "tails"; userWon: boolean; aiChoice?: "bat" | "bowl" } | null>(null);
  const [flipping, setFlipping] = useState(false);

  const a = teamA || teams[0]?.id || "";
  const b = teamB || teams.find((t) => t.id !== a)?.id || "";
  const stadiums = catalog?.stadiums ?? [];
  const st = stadiumId || stadiums[0]?.id || "";
  const stadium = stadiums.find((s) => s.id === st);

  const begin = (userBatsFirst: boolean) => {
    if (!stadium) return;
    const overs = FORMATS.find((f) => f.value === format)!.overs;
    const cfg: MatchConfig = {
      mode: quick ? "quick" : "quick",
      format: overs >= 20 ? "t20" : "t10",
      overs,
      teamAId: a,
      teamBId: b,
      stadiumId: st,
      pitch: pitch === "auto" ? stadium.pitch : pitch,
      weather,
      difficulty,
      userSide: "A",
    };
    const pending: PendingMatch = { ...cfg, battingFirst: userBatsFirst ? "A" : "B" };
    setPendingMatch(pending);
    audio.ui();
    nav("/match");
  };

  const flip = () => {
    if (!call) return;
    setFlipping(true);
    audio.whoosh();
    window.setTimeout(() => {
      const coin = Math.random() < 0.5 ? "heads" : "tails";
      const userWon = coin === call;
      setToss({ coin, userWon, aiChoice: userWon ? undefined : Math.random() < 0.55 ? "bowl" : "bat" });
      setFlipping(false);
    }, 1300);
  };

  const teamOpts = teams.map((t) => {
    const r = teamRating(t.players);
    return { value: t.id, label: t.name, sub: `BAT ${r.bat} · BOWL ${r.bowl}`, swatch: [t.primary_color, t.secondary_color] as [string, string] };
  });

  if (step === "toss") {
    const ta = teams.find((t) => t.id === a);
    const tb = teams.find((t) => t.id === b);
    return (
      <Shell testId="toss-screen" title="The Toss" subtitle={`${ta?.name} vs ${tb?.name} · ${stadium?.name}`}>
        <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-6 text-center">
          <div
            data-testid="toss-coin"
            className="grid h-32 w-32 place-items-center rounded-full border-4 border-amber-200 bg-gradient-to-br from-amber-300 to-amber-600 text-2xl font-black text-[#0B132B] shadow-[0_0_40px_rgba(245,158,11,0.5)]"
            style={{ animation: flipping ? "coinFlip 1.3s ease-out" : undefined }}
          >
            {flipping ? "?" : toss ? toss.coin.toUpperCase() : "CL3D"}
          </div>
          {!toss && (
            <>
              <p className="text-sm text-slate-300">Call it, captain.</p>
              <div className="grid w-full grid-cols-2 gap-2">
                <Choice testId="toss-call" cols={2} value={call ?? ("" as "heads")} onChange={setCall} options={[{ value: "heads", label: "Heads" }, { value: "tails", label: "Tails" }]} />
              </div>
              <Button data-testid="toss-flip-button" disabled={!call || flipping} onClick={flip} className="h-12 w-full bg-amber-400 text-base font-black uppercase text-[#0B132B] hover:bg-amber-300">
                Flip coin
              </Button>
            </>
          )}
          {toss && toss.userWon && (
            <>
              <p data-testid="toss-result" className="text-lg font-bold text-emerald-300">
                You won the toss! What will you do?
              </p>
              <div className="grid w-full grid-cols-2 gap-3">
                <Button data-testid="toss-choose-bat-button" onClick={() => begin(true)} className="h-12 bg-amber-400 font-black uppercase text-[#0B132B] hover:bg-amber-300">
                  Bat first
                </Button>
                <Button data-testid="toss-choose-bowl-button" onClick={() => begin(false)} className="h-12 bg-emerald-500 font-black uppercase text-[#0B132B] hover:bg-emerald-400">
                  Bowl first
                </Button>
              </div>
            </>
          )}
          {toss && !toss.userWon && (
            <>
              <p data-testid="toss-result" className="text-lg font-bold text-rose-300">
                {tb?.name} won the toss and chose to {toss.aiChoice} first.
              </p>
              <Button data-testid="toss-start-match-button" onClick={() => begin(toss.aiChoice === "bowl")} className="h-12 w-full bg-amber-400 font-black uppercase text-[#0B132B] hover:bg-amber-300">
                Start match
              </Button>
            </>
          )}
        </div>
      </Shell>
    );
  }

  return (
    <Shell testId="setup-screen" title={quick ? "Quick Match" : "Play Match"} subtitle="Pick your sides, venue and conditions">
      {!catalog ? (
        <p data-testid="setup-loading" className="text-slate-400">
          Loading teams…
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="Your team">
            <Choice testId="team-a" value={a} onChange={setTeamA} options={teamOpts} cols={2} />
          </Section>
          <Section title="Opponent">
            <Choice testId="team-b" value={b} onChange={setTeamB} options={teamOpts.map((o) => ({ ...o, disabled: o.value === a }))} cols={2} />
          </Section>
          <Section title="Format">
            <Choice testId="format" value={format} onChange={setFormat} options={FORMATS} />
          </Section>
          <Section title="Stadium">
            <Choice
              testId="stadium"
              value={st}
              onChange={setStadiumId}
              cols={2}
              options={stadiums.map((s) => ({
                value: s.id,
                label: s.name,
                sub: s.unlock_cost > 0 && !profile.unlocks.includes(s.id) ? `Locked · ${s.unlock_cost} coins` : `${s.city} · ${s.boundary_m}m`,
                disabled: s.unlock_cost > 0 && !profile.unlocks.includes(s.id),
              }))}
            />
          </Section>
          <Section title="Pitch">
            <Choice
              testId="pitch"
              value={pitch}
              onChange={setPitch}
              cols={4}
              options={[
                { value: "auto", label: "Venue", sub: stadium?.pitch ?? "" },
                { value: "green", label: "Green", sub: "Seam & bounce" },
                { value: "dusty", label: "Dusty", sub: "Spin friendly" },
                { value: "hard", label: "Hard", sub: "Batting deck" },
              ]}
            />
          </Section>
          <Section title="Conditions">
            <Choice testId="weather" value={weather} onChange={setWeather} options={[{ value: "sunny", label: "Day · Sunny" }, { value: "cloudy", label: "Day · Cloudy", sub: "More swing" }, { value: "night", label: "Night", sub: "Floodlights" }]} />
          </Section>
          <Section title="Difficulty" className="lg:col-span-2">
            <Choice
              testId="difficulty"
              value={difficulty}
              onChange={setDifficulty}
              options={[
                { value: "rookie", label: "Rookie", sub: "Wide timing window" },
                { value: "pro", label: "Pro", sub: "Balanced" },
                { value: "legend", label: "Legend", sub: "Tight timing, sharp AI" },
              ]}
            />
          </Section>
          <div className="lg:col-span-2">
            <Button data-testid="setup-continue-toss-button" disabled={!a || !b || a === b || !stadium} onClick={() => setStep("toss")} className="h-12 w-full bg-amber-400 text-base font-black uppercase text-[#0B132B] hover:bg-amber-300">
              Continue to toss
            </Button>
          </div>
        </div>
      )}
    </Shell>
  );
}
