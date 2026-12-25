import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export default function AuthPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-140px)] max-w-sm flex-col justify-center p-4">
      <h1 className="mb-1 text-2xl font-bold text-slate-100">Welcome back</h1>
      <p className="mb-6 text-sm text-slate-400">
        Sign in to predict overs, chat with fans, and ask the match.
      </p>
      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900" />
        }
      >
        <AuthForm />
      </Suspense>
    </main>
  );
}
