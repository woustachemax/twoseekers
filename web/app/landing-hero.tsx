"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { btn } from "@/components/ui";
import { motion } from "motion/react";
import { useReducedMotionPreference } from "@/components/motion-provider";
import { BLUR, DISTANCE, DURATION_MS, transition } from "@/lib/motion";

const HEADLINE = "Two Seekers";
const SEEN_KEY = "two-seekers.headline-seen";

export function LandingHero() {
  const reduced = useReducedMotionPreference();
  const [animateWords, setAnimateWords] = useState(false);

  useEffect(() => {
    if (reduced !== false || window.sessionStorage.getItem(SEEN_KEY)) return;
    window.sessionStorage.setItem(SEEN_KEY, "1");
    setAnimateWords(true);
  }, [reduced]);


  return (
    <>
      <h1 className="text-5xl font-semibold tracking-tight">
        {HEADLINE.split(" ").map((word, i) => (
          <motion.span
            key={word}
            className="inline-block"
            initial={animateWords ? { opacity: 0, y: DISTANCE.medium, filter: `blur(${BLUR.small}px)` } : false}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ ...transition(DURATION_MS.verySlow), delay: animateWords ? (i * DURATION_MS.stagger) / 1000 : 0 }}
          >
            {word}
            {i < HEADLINE.split(" ").length - 1 ? " " : ""}
          </motion.span>
        ))}
      </h1>
      <p className="max-w-md text-lg text-muted">Talk to a recruiter or a job seeker without names. Share more only when you both want to.</p>
      <Link href="/screen" className={`${btn.primary} px-8 py-3 text-base`}>
        Start
      </Link>
    </>
  );
}
