import { AuthForm } from "@/components/AuthForm";

export default function AuthPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center p-4">
      <h1 className="mb-1 text-2xl font-bold">Krikbuzz Live</h1>
      <p className="mb-6 text-sm text-zinc-500">
        Sign in to chat, predict and ask the match.
      </p>
      <AuthForm />
    </main>
  );
}
