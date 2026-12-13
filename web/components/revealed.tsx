"use client";

import { motion } from "motion/react";
import { useReducedMotionPreference } from "./motion-provider";
import { BLUR, DURATION_MS, transition } from "@/lib/motion";

export function Revealed({
  children,
  index = 0,
  distance,
  duration,
  className,
}: {
  children: React.ReactNode;
  index?: number;
  distance: number;
  duration: number;
  className?: string;
}) {
  const reduced = useReducedMotionPreference() !== false;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: reduced ? 0 : distance, filter: reduced ? "blur(0px)" : `blur(${BLUR.small}px)` }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ ...transition(duration), delay: (index * DURATION_MS.stagger) / 1000 }}
    >
      {children}
    </motion.div>
  );
}
