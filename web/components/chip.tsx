"use client";

import { AnimatePresence, motion } from "motion/react";
import { DURATION_MS, SCALE, transition } from "@/lib/motion";

type ChipProps = {
  label: string;
  sublabel?: string;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  size?: "md" | "lg";
  layoutId?: string;
  removable?: boolean;
};

export function Chip({ label, sublabel, selected = false, disabled = false, onClick, size = "md", layoutId, removable }: ChipProps) {
  const sizing = size === "lg" ? "px-5 py-3 text-base" : "px-4 py-2 text-sm";
  const shape = "rounded-control";
  const tone = selected ? "border-white bg-white text-bg" : "border-line bg-surface text-fg hover:border-line-strong";
  return (
    <motion.button
      layoutId={layoutId}
      layout={layoutId ? "position" : undefined}
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      whileTap={disabled ? undefined : { scale: SCALE.press }}
      transition={transition(DURATION_MS.quick)}
      className={`flex items-center gap-2 border font-medium ${shape} ${sizing} ${tone} disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-line`}
    >
      <AnimatePresence initial={false}>
        {selected && !removable && (
          <motion.span
            key="check"
            aria-hidden
            initial={{ opacity: 0, scale: SCALE.medium }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={transition(DURATION_MS.press)}
            className="text-xs"
          >
            ✓
          </motion.span>
        )}
      </AnimatePresence>
      <span className="flex flex-col items-start text-left">
        <span>{label}</span>
        {sublabel && <span className={`text-xs font-normal ${selected ? "text-bg/60" : "text-subtle"}`}>{sublabel}</span>}
      </span>
      {removable && <span aria-hidden className="text-xs opacity-60">×</span>}
    </motion.button>
  );
}
