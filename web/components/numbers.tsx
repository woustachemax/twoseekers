"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion } from "motion/react";
import { useReducedMotionPreference } from "./motion-provider";
import { DISTANCE, DURATION_MS, transition } from "@/lib/motion";

export function RollingNumber({ value, className = "" }: { value: number; className?: string }) {
  const reduced = useReducedMotionPreference() !== false;
  const shift = reduced ? 0 : DISTANCE.base;
  const previous = useRef(value);
  const direction = value >= previous.current ? 1 : -1;
  useEffect(() => {
    previous.current = value;
  }, [value]);
  return (
    <span className={`relative inline-flex overflow-hidden tabular ${className}`}>
      <AnimatePresence initial={false} mode="popLayout" custom={direction}>
        <motion.span
          key={value}
          custom={direction}
          variants={{
            enter: (d: number) => ({ y: d * shift, opacity: 0 }),
            center: { y: 0, opacity: 1 },
            exit: (d: number) => ({ y: d * -shift, opacity: 0 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={transition(DURATION_MS.fast)}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function CountUp({ to, className = "" }: { to: number; className?: string }) {
  const reduced = useReducedMotionPreference();
  const [shown, setShown] = useState(to);
  useEffect(() => {
    if (reduced !== false) {
      setShown(to);
      return;
    }
    const controls = animate(0, to, {
      ...transition(DURATION_MS.fast),
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [to, reduced]);
  return <span className={`tabular ${className}`}>{shown}</span>;
}
