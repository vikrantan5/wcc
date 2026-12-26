// Catalog data hooks: teams, stadiums and the daily challenge.
// Primary source is the FastAPI backend; if it is unreachable (e.g. the static
// preview CDN) we fall back to the bundled /data/catalog.json so the game stays
// fully playable offline.

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api";
import type { DailyChallenge, Stadium, Team } from "@/game/types";
import { profileStore } from "@/game/storage";

interface CatalogBundle {
  teams: Team[];
  stadiums: Stadium[];
  daily: DailyChallenge[];
}

export interface Catalog {
  teams: Team[];
  stadiums: Stadium[];
  daily: DailyChallenge | null;
  offline: boolean;
}

async function loadLocalCatalog(): Promise<CatalogBundle> {
  const res = await fetch("/data/catalog.json");
  if (!res.ok) throw new Error("catalog unavailable");
  return (await res.json()) as CatalogBundle;
}

function pickDailyLocal(pool: DailyChallenge[]): DailyChallenge | null {
  const date = new Date().toISOString().slice(0, 10);
  if (!pool.length) return null;
  let h = 0;
  for (const ch of date) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { ...pool[h % pool.length], date };
}

export function useCatalog() {
  return useQuery<Catalog>({
    queryKey: ["catalog"],
    staleTime: 60_000,
    retry: false,
    queryFn: async () => {
      try {
        const [teams, stadiums, daily] = await Promise.all([
          apiGet<Team[]>("/teams"),
          apiGet<Stadium[]>("/stadiums"),
          apiGet<DailyChallenge>("/daily"),
        ]);
        return { teams, stadiums, daily, offline: false };
      } catch {
        const local = await loadLocalCatalog();
        return {
          teams: local.teams,
          stadiums: local.stadiums,
          daily: pickDailyLocal(local.daily),
          offline: true,
        };
      }
    },
  });
}

export function allTeams(catalog: Catalog | undefined): Team[] {
  if (!catalog) return [];
  const custom = profileStore.get().customTeams;
  return [...catalog.teams, ...custom];
}

export function teamById(catalog: Catalog | undefined, id: string | null): Team | undefined {
  if (!id) return undefined;
  return allTeams(catalog).find((t) => t.id === id);
}
