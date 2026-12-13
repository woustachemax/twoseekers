import { notFound } from "next/navigation";
import { MatchesDebug } from "./matches-debug";

export default function DebugMatchesPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <MatchesDebug />;
}
