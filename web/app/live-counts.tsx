"use client";

import { useEffect, useState } from "react";
import { SERVER_URL } from "@/lib/server";

type Counts = { seekers: number; recruiters: number };

export function LiveCounts() {
  const [counts, setCounts] = useState<Counts | null>(null);

  useEffect(() => {
    let active = true;
    const load = () =>
      fetch(`${SERVER_URL}/stats/live`)
        .then((r) => (r.ok ? (r.json() as Promise<Counts>) : null))
        .then((c) => active && setCounts(c))
        .catch(() => active && setCounts(null));
    void load();
    const id = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  if (!counts) return <p className="h-5" />;
  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      <span className="h-2 w-2 rounded-full bg-accent" aria-hidden />
      <span className="tabular-nums">{counts.seekers}</span> job seekers and{" "}
      <span className="tabular-nums">{counts.recruiters}</span> recruiters waiting now
    </p>
  );
}
