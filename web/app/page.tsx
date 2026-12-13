import { LandingDemo } from "./landing-demo";
import { LandingHero } from "./landing-hero";
import { LiveCounts } from "./live-counts";

const STEPS = [
  { title: "Screen in a minute", body: "Tap a few chips about role, skills, place and pay." },
  { title: "Chat without names", body: "Matched on fit, not photos or logos." },
  { title: "Spark together", body: "When it clicks, both press Spark to see who is who." },
  { title: "Share if you both want", body: "Contact details only go out after a mutual Share." },
];

export default function Home() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-12 px-6 py-16 text-center">
      <div className="flex flex-col items-center gap-6">
        <LandingHero />
        <LiveCounts />
      </div>
      <LandingDemo />
      <ol className="grid w-full max-w-4xl gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step) => (
          <li key={step.title} className="rounded-card border border-line bg-surface p-4">
            <p className="font-medium">{step.title}</p>
            <p className="mt-1 text-sm text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
    </main>
  );
}
