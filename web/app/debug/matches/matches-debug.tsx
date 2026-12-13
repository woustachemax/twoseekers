"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  COUNTRIES,
  EXPERIENCE_BANDS,
  FILTER_ORDER,
  ROLE_FAMILIES,
  familyLabel,
  labelOf,
  skillLabel,
  type DebugMatchesResponse,
  type FilterName,
} from "@two-seekers/shared";
import { CountUp } from "@/components/numbers";
import { Spinner } from "@/components/spinner";
import { Select } from "@/components/select";
import { DISTANCE, DURATION_MS, transition } from "@/lib/motion";
import { SERVER_URL } from "@/lib/server";

const FILTER_LABELS: Record<FilterName, string> = {
  roleFamily: "Role family",
  location: "Location",
  sponsorship: "Sponsorship",
  comp: "Comp",
};

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: DebugMatchesResponse };

export function MatchesDebug() {
  const [seekerIndex, setSeekerIndex] = useState(0);
  const [state, setState] = useState<State>({ status: "loading" });
  const [last, setLast] = useState<DebugMatchesResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${SERVER_URL}/debug/matches?seeker=${seekerIndex}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Server responded ${res.status}`);
        const data = (await res.json()) as DebugMatchesResponse;
        setLast(data);
        setState({ status: "ready", data });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", message: err instanceof Error ? err.message : "Request failed" });
      });
    return () => controller.abort();
  }, [seekerIndex]);

  const data = state.status === "ready" ? state.data : last;
  const pending = data !== null && data.seekerIndex !== seekerIndex;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-semibold tracking-tight">Matches</h1>
          <p className="text-muted">Pick a seeker to see who they would meet.</p>
        </div>
        {data && (
          <Select
            label="Seeker"
            value={String(seekerIndex)}
            onChange={(v) => setSeekerIndex(Number(v))}
            options={data.seekers.map((s) => ({ value: String(s.index), label: s.label }))}
          />
        )}
      </header>

      {state.status === "error" && (
        <p className="rounded-card border border-danger/60 bg-danger/10 px-4 py-3 text-sm text-danger">
          Could not load matches: {state.message}. Is the server running?
        </p>
      )}

      {state.status === "loading" && !data && (
        <div className="flex h-64 items-center justify-center text-muted">
          <Spinner size={20} label="Loading matches" />
        </div>
      )}

      {data && (
        <motion.div
          className="flex flex-col gap-8"
          animate={{ opacity: pending ? 0.5 : 1 }}
          transition={transition(DURATION_MS.quick)}
        >
          <section className="grid gap-6 rounded-card border border-line p-6 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <p className="text-lg font-medium">
                {labelOf(ROLE_FAMILIES, data.seeker.roleFamily)}, {labelOf(EXPERIENCE_BANDS, data.seeker.experienceBand)}
              </p>
              <p className="text-sm text-muted">Based in {labelOf(COUNTRIES, data.seeker.country)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {data.seeker.skills.map((s) => (
                  <span key={s} className="rounded-badge bg-raised px-3 py-1 text-sm">
                    {skillLabel(s)}
                  </span>
                ))}
              </div>
            </div>
            <ul className="flex flex-col gap-1.5 text-sm">
              {FILTER_ORDER.map((f) => (
                <li key={f} className="flex justify-between">
                  <span className="text-muted">Ruled out by {FILTER_LABELS[f].toLowerCase()}</span>
                  <span className="tabular">{data.eliminatedBy[f]}</span>
                </li>
              ))}
              <li className="mt-1 flex justify-between border-t border-line pt-2 font-medium">
                <span>Passed every filter</span>
                <span className="tabular">
                  {data.passedCount} of {data.totalRecruiters}
                </span>
              </li>
            </ul>
          </section>

          <section className="flex flex-col gap-3">
            {data.top.length === 0 && <p className="text-subtle">No recruiter passed every filter for this seeker.</p>}
            {data.top.map((m, i) => (
              <motion.article
                key={`${data.seekerIndex}-${m.recruiterIndex}`}
                initial={{ opacity: 0, y: DISTANCE.base }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ ...transition(DURATION_MS.fast), delay: (i * DURATION_MS.stagger) / 1000 }}
                className="card flex flex-col gap-4 rounded-card border border-line bg-surface p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {m.recruiter.roleFamily === "open" && (
                        <span className="rounded-badge border border-accent/50 px-2 py-0.5 text-xs text-accent">Wildcard</span>
                      )}
                      {familyLabel(m.recruiter.roleFamily)}, {labelOf(EXPERIENCE_BANDS, m.recruiter.experienceBand)},{" "}
                      {labelOf(COUNTRIES, m.recruiter.country)}
                    </p>
                    <p className="text-sm text-muted">
                      {[m.recruiter.roleTitle, m.recruiter.companyName].filter(Boolean).join(" at ")}
                    </p>
                    {m.recruiter.openFamilies && (
                      <p className="text-sm text-muted">Open to {m.recruiter.openFamilies.map(familyLabel).join(", ")}</p>
                    )}
                  </div>
                  <CountUp to={m.score} className="text-3xl font-semibold" />
                </div>
                <div className="h-1 overflow-hidden bg-raised">
                  <motion.div
                    className="h-full origin-left bg-accent"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: m.score / 100 }}
                    transition={{ ...transition(DURATION_MS.fast), delay: (i * DURATION_MS.stagger) / 1000 }}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {m.recruiter.skills.map((s) => {
                    const shared = m.sharedSkills.includes(s);
                    return (
                      <span
                        key={s}
                        className={`rounded-badge px-3 py-1 text-sm ${shared ? "bg-accent-soft text-accent" : "bg-raised text-subtle line-through"}`}
                      >
                        {skillLabel(s)}
                      </span>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  {m.reasons.map((r) => (
                    <span key={r.filter} className="rounded-badge border border-line px-3 py-1 text-xs text-muted">
                      {r.reason}
                    </span>
                  ))}
                </div>
              </motion.article>
            ))}
          </section>
        </motion.div>
      )}
    </main>
  );
}
