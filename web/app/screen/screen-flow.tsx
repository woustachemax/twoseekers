"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import {
  LINK_FIELDS,
  ProfileSchema,
  labelOf,
  normalizeLink,
  skillLabel,
  type LinkFieldId,
  type Profile,
  type ProfileRole,
  type RoleFamilyId,
} from "@two-seekers/shared";
import { Chip } from "@/components/chip";
import { btn, cardBase } from "@/components/ui";
import { useReducedMotionPreference } from "@/components/motion-provider";
import { BLUR, DISTANCE, DURATION_MS, transition } from "@/lib/motion";
import { SkillPicker } from "@/components/skill-picker";
import { OUTDATED_NOTICE, saveProfile, useClearOutdatedProfile, useStoredProfile } from "@/lib/profile-storage";
import {
  isOptional,
  isStepAnswered,
  toProfileInput,
  visibleSteps,
  type Draft,
  type DraftValue,
  type Step,
} from "@/lib/questions";

type Phase = "age" | "underage" | "role" | "question" | "review";
type Links = Partial<Record<LinkFieldId, string>>;

export function ScreenFlow({ edit, notice }: { edit: boolean; notice: string | null }) {
  const stored = useStoredProfile();
  useClearOutdatedProfile(stored);
  const banner =
    notice === OUTDATED_NOTICE ? "Screening has changed since you last saved, so your old profile was cleared. It takes under a minute." : null;
  if (!edit) return <Flow banner={banner} />;
  if (stored === undefined || stored === "invalid") return null;
  if (stored === null) return <Flow banner={banner} />;
  return <Flow key="edit" initial={stored} banner={banner} />;
}

function Flow({ initial, banner }: { initial?: Profile; banner: string | null }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>(initial ? "review" : "age");
  const [role, setRole] = useState<ProfileRole | null>(initial?.role ?? null);
  const [draft, setDraft] = useState<Draft>(initial ? ({ ...initial } as Draft) : {});
  const [index, setIndex] = useState(0);
  const [returnToReview, setReturnToReview] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const steps = role ? visibleSteps(role, draft) : [];
  const step = steps[index];

  const chooseRole = (next: ProfileRole) => {
    if (next !== role) setDraft({});
    setRole(next);
    setIndex(0);
    setReturnToReview(false);
    setPhase("question");
  };

  const answer = (key: string, value: DraftValue, next: boolean) => {
    const current = steps.find((s) => s.key === key);
    const updated: Draft = { ...draft, [key]: value };
    if (current?.kind === "single" && current.clears && draft[key] !== value) {
      for (const k of current.clears) delete updated[k];
    }
    setDraft(updated);
    if (next) advance(updated);
  };

  const advance = (d: Draft) => {
    if (returnToReview) {
      const missing = (role ? visibleSteps(role, d) : []).findIndex((s) => !isStepAnswered(s, d));
      if (missing >= 0) setIndex(missing);
      else {
        setReturnToReview(false);
        setPhase("review");
      }
      return;
    }
    if (index >= (role ? visibleSteps(role, d) : []).length - 1) setPhase("review");
    else setIndex(index + 1);
  };

  const back = () => {
    if (phase === "role") setPhase("age");
    else if (phase === "review") {
      setIndex(steps.length - 1);
      setPhase("question");
    } else if (phase === "question") {
      if (returnToReview) {
        setReturnToReview(false);
        setPhase("review");
      } else if (index === 0) setPhase("role");
      else setIndex(index - 1);
    }
  };

  const save = () => {
    if (!role) return;
    const result = ProfileSchema.safeParse(toProfileInput(role, draft));
    if (!result.success) {
      const firstKey = String(result.error.issues[0]?.path[0] ?? "");
      const step = steps.find((s) => s.key === firstKey);
      setError(step ? `“${step.title}” needs an answer. Use Change to fix it, then save again.` : "Some answers need another look. Check each row, then save again.");
      return;
    }
    saveProfile(result.data);
    router.push("/me");
  };

  const progress = phase === "question" ? (index + 1) / (steps.length + 1) : phase === "review" ? 1 : 0;
  const position = { age: 0, underage: 1, role: 1, question: 2 + index, review: 1000 }[phase];
  const lastPosition = useRef(position);
  const direction = position >= lastPosition.current ? 1 : -1;
  useEffect(() => {
    lastPosition.current = position;
  }, [position]);
  const viewKey = phase === "question" ? `q-${role}-${step?.key}` : phase;
  const reduced = useReducedMotionPreference() !== false;
  const slide = reduced ? 0 : DISTANCE.base;
  const blur = reduced ? "blur(0px)" : `blur(${BLUR.small}px)`;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-6 py-8">
      <header className="flex items-center gap-4">
        <button
          type="button"
          onClick={back}
          disabled={phase === "age" || phase === "underage"}
          className={`${btn.quiet} disabled:invisible`}
        >
          ← Back
        </button>
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-none bg-raised"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <motion.div
            className="h-full origin-left rounded-none bg-white"
            initial={false}
            animate={{ scaleX: progress }}
            transition={transition(DURATION_MS.fast)}
          />
        </div>
      </header>

      {banner && phase === "age" && (
        <p className="mt-6 rounded-card border border-accent/40 bg-accent-soft px-4 py-3 text-sm text-accent">{banner}</p>
      )}

      <section className="flex flex-1 flex-col justify-center py-10">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div
          key={viewKey}
          custom={direction}
          variants={{
            enter: (d: number) => ({ opacity: 0, x: d * slide, filter: blur }),
            center: { opacity: 1, x: 0, filter: "blur(0px)" },
            exit: (d: number) => ({ opacity: 0, x: -d * slide, filter: blur }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={transition(DURATION_MS.fast)}
        >
        {phase === "age" && (
          <div className="flex flex-col gap-8">
            <h1 className="text-3xl font-semibold tracking-tight">Before we start</h1>
            <p className="text-lg text-muted">Two Seekers is for adults only.</p>
            <div className="flex flex-wrap items-center gap-4">
              <button type="button" className={btn.primary} onClick={() => setPhase("role")}>
                I am 18 or older
              </button>
              <button type="button" className={btn.quiet} onClick={() => setPhase("underage")}>
                I am under 18
              </button>
            </div>
          </div>
        )}

        {phase === "underage" && (
          <div className="flex flex-col gap-4">
            <h1 className="text-3xl font-semibold tracking-tight">Sorry, not yet</h1>
            <p className="text-lg text-muted">You need to be 18 or older to use Two Seekers.</p>
          </div>
        )}

        {phase === "role" && (
          <div className="flex flex-col gap-8">
            <h1 className="text-3xl font-semibold tracking-tight">Who are you?</h1>
            <div className="grid gap-4 sm:grid-cols-2">
              <RoleButton label="I am a job seeker" sub="Talk to a recruiter without sharing your name." onClick={() => chooseRole("seeker")} />
              <RoleButton label="I am a recruiter" sub="Meet candidates on what they can do." onClick={() => chooseRole("recruiter")} />
            </div>
          </div>
        )}

        {phase === "question" && step && (
          <QuestionView key={`${role}-${step.key}`} step={step} draft={draft} answer={answer} />
        )}

        {phase === "review" && role && (
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h1 className="text-3xl font-semibold tracking-tight">Review</h1>
              <p className="text-muted">Check your answers, then save.</p>
            </div>
            <ul className="divide-y divide-white/10 rounded-card border border-line">
              <li className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="text-sm text-subtle">You are</p>
                  <p className="font-medium">{role === "seeker" ? "A job seeker" : "A recruiter"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPhase("role")}
                  className={btn.quiet}
                >
                  Change
                </button>
              </li>
              {steps.map((s, i) => (
                <li key={s.key} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm text-subtle">
                      {s.title}
                      {(s.kind === "links" || ((s.kind === "single" || s.kind === "text") && s.private)) && (
                        <span className="rounded-badge border border-line px-1.5 text-[10px] uppercase tracking-wide">Private</span>
                      )}
                    </p>
                    <ReviewAnswer step={s} draft={draft} />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIndex(i);
                      setReturnToReview(true);
                      setPhase("question");
                    }}
                    className={`${btn.quiet} shrink-0`}
                  >
                    Change
                  </button>
                </li>
              ))}
            </ul>
            {error && <p className="text-sm text-danger">{error}</p>}
            <button
              type="button"
              onClick={save}
              className={`${btn.primary} self-start px-8 py-3`}
            >
              Save profile
            </button>
          </div>
        )}
        </motion.div>
        </AnimatePresence>
      </section>
    </main>
  );
}

function RoleButton({ label, sub, onClick }: { label: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${cardBase} press flex flex-col gap-2 p-8 text-left`}
    >
      <span className="text-2xl font-semibold">{label}</span>
      <span className="text-muted">{sub}</span>
    </button>
  );
}

const primaryButton = `${btn.primary} self-start px-8 py-3`;

function QuestionView({
  step,
  draft,
  answer,
}: {
  step: Step;
  draft: Draft;
  answer: (key: string, value: DraftValue, next: boolean) => void;
}) {
  const value = draft[step.key];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{step.title}</h1>
        {step.hint && <p className="text-muted">{step.hint}</p>}
      </div>

      {step.kind === "single" && (
        <div className="flex flex-wrap gap-3">
          {step.options(draft).map((o) => (
            <Chip
              key={o.id}
              label={o.label}
              sublabel={o.sublabel}
              size="lg"
              selected={value === o.id}
              onClick={() => answer(step.key, o.id, true)}
            />
          ))}
        </div>
      )}

      {step.kind === "multi" && <MultiStep step={step} initial={Array.isArray(value) ? value : []} answer={answer} />}

      {step.kind === "skills" && (
        <>
          <SkillPicker
            scope={step.scope(draft)}
            value={Array.isArray(value) ? value : []}
            onChange={(next) => answer(step.key, next, false)}
          />
          <button
            type="button"
            onClick={() => answer(step.key, value, true)}
            disabled={!isStepAnswered(step, draft)}
            className={primaryButton}
          >
            Next
          </button>
        </>
      )}

      {step.kind === "text" && (
        <div className="flex flex-col gap-2">
          <input
            autoFocus
            type="text"
            value={typeof value === "string" ? value : ""}
            maxLength={step.maxLength}
            placeholder={step.placeholder}
            onChange={(e) => answer(step.key, e.target.value.replace(/[\r\n]/g, " "), false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && isStepAnswered(step, draft)) answer(step.key, value ?? "", true);
            }}
            className="rounded-control border border-line-strong bg-surface px-4 py-3 text-lg placeholder:text-subtle"
          />
          <span className="self-end text-sm tabular-nums text-subtle">
            {typeof value === "string" ? value.length : 0}/{step.maxLength}
          </span>
          <button
            type="button"
            onClick={() => answer(step.key, value ?? "", true)}
            disabled={!isStepAnswered(step, draft)}
            className={primaryButton}
          >
            {isOptional(step, draft) && !(typeof value === "string" && value.trim()) ? "Skip" : "Next"}
          </button>
        </div>
      )}

      {step.kind === "links" && (
        <LinksStep
          fields={step.fields(draft)}
          initial={(value ?? {}) as Links}
          onDone={(links) => answer(step.key, links, true)}
        />
      )}
    </div>
  );
}

function MultiStep({
  step,
  initial,
  answer,
}: {
  step: Extract<Step, { kind: "multi" }>;
  initial: string[];
  answer: (key: string, value: DraftValue, next: boolean) => void;
}) {
  const [selected, setSelected] = useState<string[]>(initial);
  const full = step.max !== undefined && selected.filter((x) => x !== step.exclusive).length >= step.max;
  const toggle = (id: string) =>
    setSelected((s) => {
      if (s.includes(id)) return s.filter((x) => x !== id);
      if (step.exclusive && id === step.exclusive) return [id];
      const rest = s.filter((x) => x !== step.exclusive);
      return step.max !== undefined && rest.length >= step.max ? rest : [...rest, id];
    });
  const enough = selected.length >= (step.min ?? 0);
  return (
    <>
      <div className="flex flex-wrap gap-3">
        {step.options.map((o) => (
          <Chip
            key={o.id}
            label={o.label}
            size="lg"
            selected={selected.includes(o.id)}
            disabled={full && !selected.includes(o.id) && o.id !== step.exclusive}
            onClick={() => toggle(o.id)}
          />
        ))}
      </div>
      <button type="button" onClick={() => answer(step.key, selected, true)} disabled={!enough} className={primaryButton}>
        {selected.length === 0 && step.emptyLabel ? step.emptyLabel : "Next"}
      </button>
    </>
  );
}

function LinksStep({
  fields,
  initial,
  onDone,
}: {
  fields: LinkFieldId[];
  initial: Links;
  onDone: (links: Links) => void;
}) {
  const [values, setValues] = useState<Links>(() =>
    Object.fromEntries(fields.map((f) => [f, initial[f] ?? ""])),
  );
  const [errors, setErrors] = useState<Partial<Record<LinkFieldId, string>>>({});
  const filled = fields.some((f) => values[f]?.trim());

  const submit = () => {
    const out: Links = {};
    const errs: Partial<Record<LinkFieldId, string>> = {};
    for (const f of fields) {
      const raw = values[f]?.trim();
      if (!raw) continue;
      const result = normalizeLink(f, raw);
      if (result.ok) out[f] = result.value;
      else errs[f] = result.error;
    }
    setErrors(errs);
    if (Object.keys(errs).length === 0) onDone(out);
  };

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {fields.map((f, i) => (
        <label key={f} className="flex flex-col gap-1.5">
          <span className="text-sm text-muted">
            {LINK_FIELDS[f].label} <span className="text-subtle">optional</span>
          </span>
          <input
            autoFocus={i === 0}
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            value={values[f] ?? ""}
            placeholder={LINK_FIELDS[f].placeholder}
            onChange={(e) => setValues((v) => ({ ...v, [f]: e.target.value }))}
            className={`rounded-control border bg-surface px-4 py-3 text-base placeholder:text-subtle ${errors[f] ? "border-danger" : "border-line-strong"}`}
          />
          {errors[f] && <span className="text-sm text-danger">{errors[f]}</span>}
        </label>
      ))}
      <button type="submit" className={primaryButton}>
        {filled ? "Next" : "Skip"}
      </button>
    </form>
  );
}

function ReviewAnswer({ step, draft }: { step: Step; draft: Draft }) {
  const value = draft[step.key];
  const missing = <span className="text-danger">Missing</span>;

  if (step.kind === "links") {
    const links = Object.entries((value ?? {}) as Links).filter(([k, v]) => v && step.fields(draft).includes(k as LinkFieldId));
    if (links.length === 0) return <p className="font-medium text-subtle">None added</p>;
    return (
      <ul className="font-medium">
        {links.map(([k, v]) => (
          <li key={k} className="break-all">
            <span className="text-subtle">{LINK_FIELDS[k as LinkFieldId].label}:</span> {v}
          </li>
        ))}
      </ul>
    );
  }
  if (step.kind === "multi") {
    const list = Array.isArray(value) ? value : [];
    return <p className="font-medium">{list.length ? list.map((id) => labelOf(step.options, id)).join(", ") : "None"}</p>;
  }
  if (step.kind === "skills") {
    return <p className="font-medium">{Array.isArray(value) && value.length ? value.map((id) => skillLabel(id)).join(", ") : missing}</p>;
  }
  if (step.kind === "text") {
    if (typeof value === "string" && value.trim()) return <p className="break-words font-medium">{value.trim()}</p>;
    return isOptional(step, draft) ? <p className="font-medium text-subtle">Skipped</p> : <p className="font-medium">{missing}</p>;
  }
  const option = step.options(draft).find((o) => o.id === value);
  if (!option) return <p className="font-medium">{missing}</p>;
  return (
    <p className="font-medium">
      {option.label}
      {option.sublabel && <span className="block text-xs font-normal text-subtle">{option.sublabel}</span>}
    </p>
  );
}
