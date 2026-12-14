import { Logo } from "@/components/layout/Logo";
import { SiteFooter } from "@/components/layout/SiteFooter";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto w-full max-w-3xl px-6 py-6">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pb-20 pt-6">
        <h1 className="font-display text-4xl tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
        <div className="legal mt-10 space-y-8 text-[0.95rem] leading-relaxed text-ink [&_h2]:mb-3 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:tracking-tight [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_p]:text-muted [&_li]:text-muted [&_ul]:space-y-1.5 [&_a]:text-lilac-700 [&_a]:underline [&_a]:underline-offset-4 [&_strong]:text-ink">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
