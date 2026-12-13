import Link from "next/link";
import { btn } from "@/components/ui";
import { DemoLink } from "./demo-link";
import { ProfileCard } from "./profile-card";
import { Stats } from "./stats";

export default function MePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-6 py-12">
      <ProfileCard />
      <Stats />
      <div className="mt-6 flex flex-col items-center gap-2">
        <Link href="/chat" className={`${btn.primary} px-8 py-3`}>
          Start chatting
        </Link>
        <DemoLink />
      </div>
    </main>
  );
}
