import { useSyncExternalStore } from "react";
import { profileStore, type Profile } from "@/game/storage";

// Reactive view of the localStorage-backed profile store.
export function useProfile(): Profile {
  return useSyncExternalStore(profileStore.subscribe, profileStore.get, profileStore.get);
}
