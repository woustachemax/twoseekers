import { Spinner } from "@/components/spinner";

export default function Loading() {
  return (
    <main className="flex min-h-dvh items-center justify-center text-muted">
      <Spinner size={20} label="Loading page" />
    </main>
  );
}
