export const EASE_OUT = [0.23, 1, 0.32, 1] as const;
export const EASE_OUT_CSS = `cubic-bezier(${EASE_OUT.join(", ")})`;

export const DURATION_MS = {
  press: 120,
  stagger: 40,
  quick: 150,
  message: 180,
  fast: 250,
  medium: 350,
  slow: 400,
  verySlow: 500,
  reward: 600,
} as const;

export const DISTANCE = { micro: 4, base: 8, medium: 12, hover: 1 } as const;
export const BLUR = { small: 2, hidden: 12 } as const;
export const SCALE = { large: 0.96, medium: 0.97, small: 0.98, tiny: 0.99, press: 0.97 } as const;
export const LOOP_MS = { spinner: 800, spinnerReduced: 2400, typing: 1200 } as const;

export function transition(ms: number = DURATION_MS.fast) {
  return { duration: ms / 1000, ease: EASE_OUT };
}

export const CSS_MOTION_VARS = {
  "--ease-smooth-out": EASE_OUT_CSS,
  "--duration-press": `${DURATION_MS.press}ms`,
  "--duration-quick": `${DURATION_MS.quick}ms`,
  "--duration-fast": `${DURATION_MS.fast}ms`,
  "--duration-medium": `${DURATION_MS.medium}ms`,
  "--duration-slow": `${DURATION_MS.slow}ms`,
  "--scale-press": `${SCALE.press}`,
  "--scale-medium": `${SCALE.medium}`,
  "--scale-tiny": `${SCALE.tiny}`,
  "--distance-hover": `-${DISTANCE.hover}px`,
  "--loop-spinner": `${LOOP_MS.spinner}ms`,
  "--loop-spinner-reduced": `${LOOP_MS.spinnerReduced}ms`,
  "--loop-typing": `${LOOP_MS.typing}ms`,
} as const;
