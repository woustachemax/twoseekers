"use client";

import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";

const OVERRIDE_KEY = "two-seekers.motion";

export function readPreference() {
  if (process.env.NODE_ENV === "development") {
    const param = new URLSearchParams(window.location.search).get("motion");
    if (param === "reduce") window.localStorage.setItem(OVERRIDE_KEY, "reduce");
    if (param === "full") window.localStorage.removeItem(OVERRIDE_KEY);
    if (window.localStorage.getItem(OVERRIDE_KEY) === "reduce") return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(readPreference());
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    document.documentElement.toggleAttribute("data-reduced-motion", reduced);
  }, [reduced]);

  return <MotionConfig reducedMotion={reduced ? "always" : "never"}>{children}</MotionConfig>;
}

export function useReducedMotionPreference() {
  const [reduced, setReduced] = useState<boolean | null>(null);
  useEffect(() => {
    setReduced(readPreference());
  }, []);
  return reduced;
}
