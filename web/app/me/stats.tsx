"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { StatsResponse } from "@two-seekers/shared";
import { getJson } from "@/lib/server";

export function Stats() {
  const [stats, setStats] = useState<StatsResponse | null>(null);

  useEffect(() => {
    getJson<StatsResponse>("/me/stats")
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  if (!stats) return null;
  return (
    <Link href="/history" className="card mt-4 grid grid-cols-3 gap-2 rounded-card border border-line p-4 text-center">
      {(["chats", "sparks", "shares"] as const).map((k) => (
        <div key={k}>
          <p className="text-2xl font-semibold tabular-nums">{stats[k]}</p>
          <p className="text-xs uppercase tracking-wide text-subtle">{k}</p>
        </div>
      ))}
    </Link>
  );
}
