"use client";

import Link from "next/link";
import { btn } from "@/components/ui";
import { useDemoBots } from "@/lib/use-demo-bots";

export function DemoLink() {
  const enabled = useDemoBots();
  if (!enabled) return null;
  return (
    <Link href="/chat?demo=1" className={btn.quiet}>
      or try a demo
    </Link>
  );
}
