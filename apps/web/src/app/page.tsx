import { MatchesClient } from "@/components/MatchesClient";

export default function Home() {
  return (
    <main className="mx-auto max-w-md p-4">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Krikbuzz Live</h1>
        <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-semibold text-red-400">
          ● LIVE
        </span>
      </header>
      <MatchesClient />
    </main>
  );
}
