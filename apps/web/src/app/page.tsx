import { MatchesClient } from "@/components/MatchesClient";

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl p-4">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">Krikbuzz Live</h1>
        <p className="text-sm text-zinc-500">Live cricket, ball by ball.</p>
      </header>
      <MatchesClient />
    </main>
  );
}
