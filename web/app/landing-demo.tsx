"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useReducedMotionPreference } from "@/components/motion-provider";
import { BLUR, DISTANCE, DURATION_MS, transition } from "@/lib/motion";

type Line = { id: number; from: "them" | "you"; text: string };

const THREAD: Line[] = [
  { id: 1, from: "them", text: "We are building a small design team. What do you enjoy most?" },
  { id: 2, from: "you", text: "Research that changes what we ship, then sweating the details." },
  { id: 3, from: "them", text: "That is exactly the gap we have. Remote is fine." },
  { id: 4, from: "you", text: "Then I would love to hear more about the team." },
];

const METER = [24, 41, 53, 68];
const UNLOCK = 60;

const BEATS: { at: number; lines: number }[] = [
  { at: DURATION_MS.fast, lines: 1 },
  { at: 1600, lines: 2 },
  { at: 3800, lines: 3 },
  { at: 6000, lines: 4 },
];
const LOOP_MS = 11000;
const RESET_AT = 10400;

const POSTER = { lines: 4, visible: true };

export function LandingDemo() {
  const reduced = useReducedMotionPreference();
  const [narrow, setNarrow] = useState(false);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [frame, setFrame] = useState(POSTER);
  const ref = useRef<HTMLDivElement>(null);
  const still = reduced !== false || narrow;

  useEffect(() => {
    const media = window.matchMedia("(max-width: 640px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (still || paused || !inView) {
      setFrame(POSTER);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    const run = () => {
      setFrame((f) => ({ ...f, visible: false }));
      for (const beat of BEATS) timers.push(setTimeout(() => setFrame({ lines: beat.lines, visible: true }), beat.at));
      timers.push(setTimeout(() => setFrame((f) => ({ ...f, visible: false })), RESET_AT));
      timers.push(setTimeout(run, LOOP_MS));
    };
    run();
    return () => timers.forEach(clearTimeout);
  }, [still, paused, inView]);

  const meter = METER[frame.lines - 1];
  const unlocked = meter >= UNLOCK;

  return (
    <figure className="w-full max-w-xl" ref={ref}>
      <div className="relative overflow-hidden rounded-card border border-line bg-surface text-left sm:h-80" role="img" aria-label="A short demo: a chat between a job seeker and a recruiter warms up, the chemistry meter passes 60 and Spark unlocks.">
        <div aria-hidden className="flex flex-col gap-3 p-4">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-subtle">Recruiter · Design</p>
              <p className="mt-1 text-sm text-fg">“Small team, research led, fully remote”</p>
            </div>
            <p className="tabular text-lg font-semibold text-fg">7:42</p>
          </div>
          <motion.div
            className="flex flex-col gap-3"
            animate={{ opacity: frame.visible ? 1 : 0 }}
            transition={transition(DURATION_MS.fast)}
          >
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-wide text-subtle">Chemistry</span>
            <div className="h-1 flex-1 overflow-hidden bg-raised">
              <motion.div
                className={`h-full origin-left ${unlocked ? "bg-accent" : "bg-white"}`}
                initial={false}
                animate={{ scaleX: meter / 100 }}
                transition={transition(DURATION_MS.fast)}
              />
            </div>
            <span className="tabular w-6 text-right text-xs text-muted">{meter}</span>
            <span
              className={`inline-flex h-7 min-w-20 items-center justify-center overflow-hidden rounded-control px-3 text-xs font-medium ${
                unlocked ? "bg-accent text-accent-fg" : "bg-raised text-subtle"
              }`}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={unlocked ? "on" : "off"}
                  initial={{ opacity: 0, y: still ? 0 : DISTANCE.micro, filter: still ? "blur(0px)" : `blur(${BLUR.small}px)` }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: still ? 0 : -DISTANCE.micro, filter: still ? "blur(0px)" : `blur(${BLUR.small}px)` }}
                  transition={transition(DURATION_MS.quick)}
                >
                  {unlocked ? "Spark" : "Spark at 60"}
                </motion.span>
              </AnimatePresence>
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <AnimatePresence initial={false}>
              {THREAD.slice(0, frame.lines).map((line) => (
                <motion.p
                  key={line.id}
                  initial={{ opacity: 0, y: still ? 0 : DISTANCE.base }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={transition(DURATION_MS.message)}
                  className={`max-w-[80%] rounded-card px-3 py-2 text-sm ${
                    line.from === "you" ? "self-end bg-white text-bg" : "self-start bg-raised text-fg"
                  }`}
                >
                  {line.text}
                </motion.p>
              ))}
            </AnimatePresence>
          </div>
          </motion.div>
        </div>
      </div>
      {!still && (
        <figcaption className="mt-2 flex justify-end">
          <button type="button" onClick={() => setPaused((p) => !p)} className="press rounded-control px-2 py-1 text-xs text-subtle hover:text-fg">
            {paused ? "Play demo" : "Pause demo"}
          </button>
        </figcaption>
      )}
    </figure>
  );
}
