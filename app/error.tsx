"use client";

import { useEffect } from "react";

/** Shown if a page hits an unexpected error. Offers a retry instead of a blank screen. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-medium text-lilac-600">Something went wrong</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight">That didn&apos;t go as planned.</h1>
      <p className="mt-3 max-w-md text-muted">Your data is safe. Try again, and if it keeps happening, refresh the page.</p>
      <div className="mt-8 flex gap-3">
        <button type="button" onClick={reset} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-cream">
          Try again
        </button>
        <a href="/dashboard" className="rounded-full border border-line bg-paper px-5 py-2.5 text-sm font-medium">
          Go to dashboard
        </a>
      </div>
    </main>
  );
}
