import { ButtonLink } from "@/components/ui/primitives";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-medium text-lilac-600">404</p>
      <h1 className="mt-2 font-display text-4xl tracking-tight">This page took the day off.</h1>
      <p className="mt-3 text-muted">The page you were looking for doesn&apos;t exist.</p>
      <ButtonLink href="/dashboard" className="mt-8">
        Back to the dashboard
      </ButtonLink>
    </main>
  );
}
