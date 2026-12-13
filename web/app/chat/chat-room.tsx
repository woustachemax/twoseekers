"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import {
  COUNTRIES,
  DEMO_WAIT_MS,
  EXPERIENCE_BANDS,
  LINK_FIELDS,
  MESSAGE_MAX,
  SPARK_UNLOCK_METER,
  familyLabel,
  labelOf,
  skillLabel,
  type LinkFieldId,
  type Profile,
  type VisibleProfile,
} from "@two-seekers/shared";
import { useClearOutdatedProfile, useStoredProfile } from "@/lib/profile-storage";
import { Revealed } from "@/components/revealed";
import { Spinner } from "@/components/spinner";
import { btn } from "@/components/ui";
import { DISTANCE, DURATION_MS, transition } from "@/lib/motion";
import { sendFeedback, type Verdict } from "@/lib/server";
import { useChat, type ChatState } from "@/lib/use-chat";

const primary = btn.primary;
const accent = btn.accent;
const secondary = btn.secondary;

export function ChatRoom({ demo }: { demo: boolean }) {
  const stored = useStoredProfile();
  useClearOutdatedProfile(stored);

  if (stored === undefined || stored === "invalid") {
    return (
      <Shell>
        <div className="flex justify-center text-muted">
          <Spinner size={20} label="Loading your profile" />
        </div>
      </Shell>
    );
  }
  if (stored === null) {
    return (
      <Shell>
        <Centered title="Set up your profile first" body="Chat matches you on your screening answers.">
          <Link href="/screen" className={primary}>
            Start screening
          </Link>
        </Centered>
      </Shell>
    );
  }
  return <Connected profile={stored} demo={demo} />;
}

function Connected({ profile, demo }: { profile: Profile; demo: boolean }) {
  const chat = useChat(profile, demo);
  const { state } = chat;

  useEffect(() => {
    if (state.phase !== "chatting") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        chat.skip();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.phase, chat]);

  if (state.phase === "connecting") {
    return (
      <Shell>
        <Centered title="Connecting…">
          <Spinner size={20} label="Connecting to chat" className="text-muted" />
        </Centered>
      </Shell>
    );
  }
  if (state.phase === "error") {
    return (
      <Shell>
        <Centered title={state.message} body="Check that the server is running, then try again.">
          <button type="button" onClick={chat.reconnect} className={primary}>
            Reconnect
          </button>
        </Centered>
      </Shell>
    );
  }
  if (state.phase === "queued") return <Shell><Queued since={state.since} demo={chat.demo} /></Shell>;
  if (state.phase === "ended") {
    return (
      <Shell>
        <Feedback state={state} onAnother={chat.findAnother} />
      </Shell>
    );
  }
  return <Room state={state} chat={chat} />;
}

const VERDICTS: { id: Verdict; label: string }[] = [
  { id: "again", label: "Would talk again" },
  { id: "not_fit", label: "Not a fit" },
  { id: "report", label: "Report and block" },
];

function Feedback({ state, onAnother }: { state: Extract<ChatState, { phase: "ended" }>; onAnother: () => void }) {
  const [sent, setSent] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Verdict | null>(null);
  const stage = state.partner?.stage ?? 0;

  const submit = async (verdict: Verdict) => {
    setBusy(verdict);
    setError(null);
    try {
      await sendFeedback(state.chatId, verdict);
      setSent(verdict);
    } catch {
      setError("Could not save that. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 text-center">
      {state.demo && <span className="rounded-badge border border-line px-2.5 py-0.5 text-xs text-muted">Demo chat</span>}
      <h1 className="text-3xl font-semibold tracking-tight">{endTitle(state.reason)}</h1>
      <p className="text-muted">
        {stage === 2 ? "You shared contact details." : stage === 1 ? "You sparked. Contact details were not shared." : "Nothing was revealed."}
      </p>
      {sent ? (
        <>
          <p className="text-sm text-fg">{sent === "report" ? "Reported. You will not be matched again." : "Thanks, noted."}</p>
          <div className="flex gap-3">
            <button type="button" onClick={onAnother} className={primary}>
              Find another match
            </button>
            <Link href="/history" className={secondary}>
              History
            </Link>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap justify-center gap-3">
          {VERDICTS.map((v) => (
            <button
              key={v.id}
              type="button"
              disabled={busy !== null}
              onClick={() => submit(v.id)}
              className={v.id === "report" ? `${secondary} hover:border-danger hover:text-danger` : secondary}
            >
              {busy === v.id && <Spinner label="Saving" />}
              {v.label}
            </button>
          ))}
        </div>
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function endTitle(reason: Extract<ChatState, { phase: "ended" }>["reason"]) {
  if (reason === "timeout") return "Time is up";
  if (reason === "partner_skipped") return "They moved on";
  if (reason === "partner_left") return "They left the chat";
  return "Chat ended";
}

function Queued({ since, demo }: { since: number; demo: boolean }) {
  const now = useNow(1000);
  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return (
    <Centered
      title="Looking for a match"
      body={
        demo
          ? seconds >= DEMO_WAIT_MS / 1000
            ? "Bringing in a demo partner."
            : `A demo partner joins in ${Math.ceil(DEMO_WAIT_MS / 1000 - seconds)}s if nobody real is around.`
          : seconds >= 20
            ? "Widening the search. Your must-match filters stay on."
            : "Usually under a minute."
      }
    >
      <Spinner size={20} label="Looking for a match" className="text-muted" />
      <Link href="/me" className={secondary}>
        Cancel
      </Link>
    </Centered>
  );
}

function Room({ state, chat }: { state: Extract<ChatState, { phase: "chatting" }>; chat: ReturnType<typeof useChat> }) {
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const now = useNow(1000);
  const remaining = Math.max(0, state.endsAt - now);
  const stage = state.partner.stage;

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [state.messages.length, state.partnerTyping]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const lastMine = [...state.messages].reverse().find((m) => m.from === "you");
  useEffect(() => {
    if (lastMine) setDraft("");
  }, [lastMine?.id]);

  const submit = () => {
    const text = draft.trim();
    if (text) chat.sendMessage(text);
  };

  return (
    <main className="relative mx-auto flex h-dvh w-full max-w-2xl flex-col px-4 py-4">
      <PartnerCard partner={state.partner} remaining={remaining} demo={state.demo} />
      <Meter value={state.meter} />

      <div ref={listRef} className="flex flex-1 flex-col gap-2 overflow-y-auto py-4" aria-live="polite">
        {state.messages.length === 0 && (
          <p className="m-auto max-w-xs text-center text-sm text-subtle">
            Say hello. Names, companies, links and emails stay hidden for now.
          </p>
        )}
        {state.messages.map((m) => (
          <motion.div
            key={m.id}
            initial={{ opacity: 0, y: DISTANCE.base }}
            animate={{ opacity: 1, y: 0 }}
            transition={transition(DURATION_MS.message)}
            className={`max-w-[80%] whitespace-pre-wrap break-words rounded-card px-4 py-2 ${
              m.from === "you" ? "self-end bg-white text-bg" : "self-start bg-raised text-fg"
            }`}
          >
            {m.text}
          </motion.div>
        ))}
        <AnimatePresence>
          {state.partnerTyping && (
            <motion.div
              key="typing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transition(DURATION_MS.quick)}
              className="flex gap-1 self-start rounded-card bg-raised px-4 py-3"
              aria-label="They are typing"
            >
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-fg" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-fg" />
              <span className="typing-dot h-1.5 w-1.5 rounded-full bg-fg" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {state.notice && (
        <p role="alert" className="mb-2 rounded-card border border-accent/40 bg-accent-soft px-3 py-2 text-sm text-accent">
          {state.notice}
        </p>
      )}

      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="relative flex-1">
          <input
            ref={inputRef}
            value={draft}
            maxLength={MESSAGE_MAX}
            onChange={(e) => {
              setDraft(e.target.value);
              if (state.notice) chat.clearNotice();
              chat.typed();
            }}
            placeholder="Type a message"
            aria-label="Message"
            className="w-full rounded-control border border-line-strong bg-surface py-3 pl-4 pr-16 placeholder:text-subtle"
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-xs tabular-nums text-subtle">
            {draft.length}/{MESSAGE_MAX}
          </span>
        </div>
        <button type="submit" disabled={!draft.trim()} className={primary}>
          Send
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-subtle">
        <button type="button" onClick={chat.skip} className={btn.quiet}>
          Skip <kbd className="ml-1 rounded-badge border border-line px-1.5 text-xs">Esc</kbd>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={chat.extend} disabled={state.extend.you} className={secondary}>
            {state.extend.you ? "Waiting to extend" : state.extend.them ? "They want 5 more min" : "Extend 5 min"}
          </button>
          {stage === 0 && <SparkButton state={state} now={now} onPress={chat.spark} />}
          {stage === 1 && (
            <button type="button" onClick={chat.share} disabled={state.sharePressed} className={accent}>
              {state.sharePressed ? "Waiting for them" : "Share contact"}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

function SparkButton({ state, now, onPress }: { state: Extract<ChatState, { phase: "chatting" }>; now: number; onPress: () => void }) {
  const waitMs = Math.max(0, state.sparkUnlockAt - now);
  const locked = state.meter < SPARK_UNLOCK_METER || waitMs > 0;
  const hint =
    waitMs > 0
      ? `Spark unlocks in ${Math.floor(waitMs / 60000)}:${String(Math.floor((waitMs % 60000) / 1000)).padStart(2, "0")}`
      : `Spark unlocks at ${SPARK_UNLOCK_METER} chemistry`;
  if (state.sparkPressed) {
    return (
      <button type="button" disabled className={accent}>
        Waiting for them
      </button>
    );
  }
  if (locked) {
    return (
      <button type="button" disabled title={hint} className={accent}>
        <span className="tabular-nums">{hint}</span>
      </button>
    );
  }
  return (
    <button type="button" onClick={onPress} className={accent}>
      Spark
    </button>
  );
}

function Meter({ value }: { value: number }) {
  return (
    <div className="mt-3 flex items-center gap-3" aria-label={`Chemistry ${value} of 100`}>
      <span className="text-xs uppercase tracking-wide text-subtle">Chemistry</span>
      <div className="h-1.5 flex-1 overflow-hidden bg-raised" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
        <motion.div
          className={`h-full origin-left ${value >= SPARK_UNLOCK_METER ? "bg-accent" : "bg-white"}`}
          initial={false}
          animate={{ scaleX: value / 100 }}
          transition={transition(DURATION_MS.fast)}
        />
      </div>
      <span className="w-7 text-right text-xs tabular-nums text-muted">{value}</span>
    </div>
  );
}

function PartnerCard({ partner, remaining, demo }: { partner: VisibleProfile; remaining: number; demo: boolean }) {
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  const who = partner.role === "recruiter" ? "Recruiter" : "Job seeker";
  return (
    <header className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-subtle">
            {demo && <span className="mr-2 rounded-badge border border-line px-1.5 normal-case tracking-normal">Demo</span>}
            {who} · {familyLabel(partner.roleFamily)}
          </p>
          {partner.stage !== 0 && (
            <Revealed distance={DISTANCE.medium} duration={DURATION_MS.verySlow}>
              <p className="mt-1 font-medium text-fg">
                {partner.role === "recruiter"
                  ? [partner.roleTitle, partner.companyName].filter(Boolean).join(" at ")
                  : partner.firstName ?? "Name not shared"}
              </p>
            </Revealed>
          )}
          <p className="mt-1 break-words text-fg">“{partner.oneLine}”</p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-2xl font-semibold tabular-nums ${remaining < 60000 ? "text-accent" : ""}`}>
            {minutes}:{String(seconds).padStart(2, "0")}
          </p>
          <p className="text-xs tabular-nums text-subtle">Match {partner.score}</p>
        </div>
      </div>
      {partner.stage !== 0 && (
        <Revealed index={1} distance={DISTANCE.medium} duration={DURATION_MS.verySlow}>
          <p className="text-sm text-muted">
            {labelOf(EXPERIENCE_BANDS, partner.experienceBand)} · {labelOf(COUNTRIES, partner.country)}
            {partner.openFamilies ? ` · Open to ${partner.openFamilies.map(familyLabel).join(", ")}` : ""}
          </p>
        </Revealed>
      )}
      <div className="flex flex-wrap gap-1.5">
        {(partner.stage !== 0 ? partner.skills : partner.sharedSkills).map((s) => (
          <span
            key={s}
            className={`inline-flex items-center gap-1 rounded-badge px-2.5 py-0.5 text-xs ${
              partner.sharedSkills.includes(s) ? "bg-accent-soft text-accent" : "bg-raised text-fg"
            }`}
          >
            {partner.sharedSkills.includes(s) && (
              <>
                <span aria-hidden>✓</span>
                <span className="sr-only">Shared skill:</span>
              </>
            )}
            {skillLabel(s)}
          </span>
        ))}
      </div>
      {partner.stage === 2 && (
        <Revealed distance={DISTANCE.base} duration={DURATION_MS.slow}>
          <LinkCards links={partner.links} />
        </Revealed>
      )}
    </header>
  );
}

function LinkCards({ links }: { links: Partial<Record<LinkFieldId, string>> }) {
  const entries = Object.entries(links) as [LinkFieldId, string][];
  if (entries.length === 0) return <p className="text-sm text-subtle">They shared no links.</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {entries.map(([field, url]) => (
        <a
          key={field}
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          className="card flex flex-col rounded-control border border-line px-3 py-2"
        >
          <span className="text-xs text-subtle">{LINK_FIELDS[field].label}</span>
          <span className="truncate text-sm text-fg">{url.replace(/^https:\/\//, "")}</span>
        </a>
      ))}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-6 py-10">{children}</main>;
}

function Centered({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {body && <p className="text-muted">{body}</p>}
      {children}
    </div>
  );
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
