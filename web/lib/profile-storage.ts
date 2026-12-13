"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ProfileSchema, type Profile } from "@two-seekers/shared";

const KEY = "two-seekers.profile";
const EVENT = "two-seekers:profile";

export type StoredProfile = Profile | null | undefined | "invalid";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

export function saveProfile(profile: Profile) {
  window.localStorage.setItem(KEY, JSON.stringify(profile));
  window.dispatchEvent(new Event(EVENT));
}

export function clearProfile() {
  window.localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}

function parse(raw: string | null): Profile | null | "invalid" {
  if (!raw) return null;
  try {
    const result = ProfileSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : "invalid";
  } catch {
    return "invalid";
  }
}

export function useStoredProfile(): StoredProfile {
  const raw = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(KEY),
    () => undefined,
  );
  return useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
}

export const OUTDATED_NOTICE = "outdated";

export function useClearOutdatedProfile(stored: StoredProfile) {
  const router = useRouter();
  useEffect(() => {
    if (stored !== "invalid") return;
    clearProfile();
    router.replace(`/screen?notice=${OUTDATED_NOTICE}`);
  }, [stored, router]);
}
