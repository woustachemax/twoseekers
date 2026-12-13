import { HistoryList } from "./history-list";

export default function HistoryPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-6 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">History</h1>
      <HistoryList />
    </main>
  );
}
