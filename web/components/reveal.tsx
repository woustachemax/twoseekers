"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotionPreference } from "./motion-provider";
import { BLUR, DURATION_MS, transition } from "@/lib/motion";

export function Reveal({ label = "Show", children }: { label?: string; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  const reduced = useReducedMotionPreference() !== false;
  return (
    <div className="relative">
      <motion.div
        aria-hidden={!shown}
        inert={!shown}
        className={shown ? "" : "select-none"}
        initial={false}
        animate={{ filter: shown ? "blur(0px)" : `blur(${BLUR.hidden}px)`, opacity: shown ? 1 : 0.45 }}
        transition={{ ...transition(DURATION_MS.fast), filter: reduced ? { duration: 0 } : transition(DURATION_MS.fast) }}
      >
        {children}
      </motion.div>
      <AnimatePresence initial={false}>
        {shown ? (
          <motion.button
            key="hide"
            type="button"
            onClick={() => setShown(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition(DURATION_MS.quick)}
            className="press mt-1 rounded-control text-xs text-subtle hover:text-fg"
          >
            Hide
          </motion.button>
        ) : (
          <motion.button
            key="show"
            type="button"
            onClick={() => setShown(true)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transition(DURATION_MS.quick)}
            className="press absolute inset-0 flex items-center rounded-control text-sm text-muted hover:text-fg"
          >
            {label}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
