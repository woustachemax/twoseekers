"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  COUNTRIES,
  EXPERIENCE_BANDS,
  LINK_FIELDS,
  familyLabel,
  labelOf,
  type HistoryItem,
  type LinkFieldId,
  type Verdict,
} from "@two-seekers/shared";
import { Spinner } from "@/components/spinner";
import { btn } from "@/components/ui";
import { getJson, sendFeedback } from "@/lib/server";

const VERDICT_LABELS: Record<Verdict, string> = { again: "Would talk again", not_fit: "Not a fit", report: "Reported" };

export function HistoryList() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getJson<{ items: HistoryItem[] }>("/history")
      .then((d) => setItems(d.items))
      .catch(() => setError("Could not load your history. Is the server running?"));
  }, []);

  if (error) return <p className="text-danger">{error}</p>;
  if (!items) {
    return (
      <div className="flex h-40 items-center justify-center text-muted">
        <Spinner size={20} label="Loading your history" />
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-muted">No chats yet.</p>
        <Link href="/chat" className={btn.primary}>
          Start chatting
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <HistoryRow
          key={item.id}
          item={item}
          onFeedback={(verdict) => setItems((list) => list!.map((i) => (i.id === item.id ? { ...i, feedback: verdict } : i)))}
        />
      ))}
    </ul>
  );
}

function HistoryRow({ item, onFeedback }: { item: HistoryItem; onFeedback: (v: Verdict) => void }) {
  const [busy, setBusy] = useState<Verdict | null>(null);
  const p = item.partner;
  const when = new Date(item.startedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

  const give = async (verdict: Verdict) => {
    setBusy(verdict);
    try {
      await sendFeedback(item.id, verdict);
      onFeedback(verdict);
    } finally {
      setBusy(null);
    }
  };

  return (
    <li className="card flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs text-subtle">
            {when}
            {item.demo && <span className="ml-2 rounded-badge border border-line px-1.5">Demo</span>}
          </p>
          <p className="mt-1 font-medium">
            {p ? `${p.role === "recruiter" ? "Recruiter" : "Job seeker"} · ${familyLabel(p.roleFamily)}` : "Chat"}
          </p>
          {p && p.stage !== 0 && (
            <p className="text-sm text-fg">
              {p.role === "recruiter" ? [p.roleTitle, p.companyName].filter(Boolean).join(" at ") : p.firstName ?? "Name not shared"}
              {" · "}
              {labelOf(EXPERIENCE_BANDS, p.experienceBand)} · {labelOf(COUNTRIES, p.country)}
            </p>
          )}
          {p && <p className="mt-1 break-words text-sm text-muted">“{p.oneLine}”</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="text-2xl font-semibold tabular-nums">{item.finalMeter}</span>
          <div className="flex gap-1.5 text-xs">
            {item.sparked && <span className="rounded-badge bg-accent-soft px-2 py-0.5 text-accent">Spark</span>}
            {item.shared && <span className="rounded-badge bg-accent-soft px-2 py-0.5 text-accent">Share</span>}
          </div>
        </div>
      </div>

      {p && p.stage === 2 && Object.keys(p.links).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {(Object.entries(p.links) as [LinkFieldId, string][]).map(([field, url]) => (
            <a key={field} href={url} target="_blank" rel="noreferrer noopener" className="press rounded-control border border-line px-3 py-1 text-sm hover:border-line-strong">
              {LINK_FIELDS[field].label}
            </a>
          ))}
        </div>
      )}

      {item.feedback ? (
        <p className="text-sm text-subtle">{VERDICT_LABELS[item.feedback]}</p>
      ) : item.endedAt ? (
        <div className="flex flex-wrap gap-2 text-sm">
          {(["again", "not_fit", "report"] as Verdict[]).map((v) => (
            <button
              key={v}
              type="button"
              disabled={busy !== null}
              onClick={() => give(v)}
              className="press inline-flex items-center gap-2 rounded-control border border-line px-3 py-1 text-fg hover:border-line-strong disabled:opacity-40"
            >
              {busy === v && <Spinner label="Saving" />}
              {v === "report" ? "Report and block" : VERDICT_LABELS[v]}
            </button>
          ))}
        </div>
      ) : null}
    </li>
  );
}
