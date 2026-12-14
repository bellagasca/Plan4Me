import Link from "next/link";
import { IconArrowRight, IconCalendar, IconCheck, IconHand, IconLeaf, IconLock, IconSparkle } from "@/components/icons";
import { Logo } from "@/components/layout/Logo";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ButtonLink } from "@/components/ui/primitives";

const STEPS = [
  {
    Icon: IconCalendar,
    title: "Connect your calendar",
    body: "Sign in with Google and Plan4Me reads what's already on your schedule. Nothing is changed.",
  },
  {
    Icon: IconSparkle,
    title: "Say what you need",
    body: "“I need three hours for my research paper by Sunday.” Plain words are enough.",
  },
  {
    Icon: IconCheck,
    title: "Approve the plan",
    body: "It suggests the best time and explains why. You say yes, and it lands on your calendar.",
  },
];

const PROMISES = [
  {
    Icon: IconLeaf,
    title: "It won't fill every gap",
    body: "Free time is part of the plan. You set how much breathing room each day keeps.",
  },
  {
    Icon: IconHand,
    title: "Nothing moves without you",
    body: "Existing commitments are never moved, changed or deleted without your approval.",
  },
  {
    Icon: IconLock,
    title: "Your calendar stays private",
    body: "Only the permissions it needs, with access tokens kept safely on the server.",
  },
];

/** Decorative week preview for the hero. */
function HeroWeek() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  const blocks: Array<{ day: number; top: number; h: number; cls: string; label: string }> = [
    { day: 0, top: 8, h: 18, cls: "bg-mist-100 text-mist-700 border-l-mist-600", label: "Accounting" },
    { day: 0, top: 52, h: 22, cls: "bg-stone-100 text-stone-600 border-l-stone-600", label: "Library shift" },
    { day: 1, top: 16, h: 20, cls: "bg-mist-100 text-mist-700 border-l-mist-600", label: "Seminar" },
    { day: 1, top: 70, h: 18, cls: "bg-sage-100 text-sage-600 border-l-sage-600", label: "Soccer" },
    { day: 2, top: 8, h: 18, cls: "bg-mist-100 text-mist-700 border-l-mist-600", label: "Accounting" },
    { day: 2, top: 52, h: 22, cls: "bg-stone-100 text-stone-600 border-l-stone-600", label: "Library shift" },
    { day: 3, top: 16, h: 20, cls: "bg-mist-100 text-mist-700 border-l-mist-600", label: "Seminar" },
    { day: 3, top: 70, h: 16, cls: "bg-sage-100 text-sage-600 border-l-sage-600", label: "Yoga" },
    { day: 4, top: 26, h: 26, cls: "bg-stone-100 text-stone-600 border-l-stone-600", label: "Library shift" },
    { day: 4, top: 62, h: 14, cls: "bg-peach-100 text-peach-600 border-l-peach-600", label: "Coffee" },
  ];
  return (
    <div className="relative animate-fade-up [animation-delay:150ms]">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-mist-100 via-cream to-lilac-100 blur-2xl" />
      <div className="rounded-[1.75rem] border border-line bg-paper p-5 shadow-[var(--shadow-soft)]">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-semibold">This week</p>
          <p className="text-xs text-muted">9 AM – 8 PM</p>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {days.map((d, i) => (
            <div key={d}>
              <p className="mb-2 text-center text-xs font-medium text-muted">{d}</p>
              <div className="relative h-64 rounded-xl bg-cream/70">
                {blocks
                  .filter((b) => b.day === i)
                  .map((b) => (
                    <div
                      key={b.label + b.top}
                      className={`absolute inset-x-1 overflow-hidden rounded-lg border-l-[3px] px-1.5 py-1 text-[0.62rem] font-medium leading-tight ${b.cls}`}
                      style={{ top: `${b.top}%`, height: `${b.h}%` }}
                    >
                      {b.label}
                    </div>
                  ))}
                {i === 3 && (
                  <div
                    className="absolute inset-x-1 rounded-lg border-2 border-dashed border-lilac-600/60 bg-lilac-50 px-1.5 py-1 text-[0.62rem] font-semibold leading-tight text-lilac-700"
                    style={{ top: "40%", height: "22%" }}
                  >
                    Study accounting
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="relative mt-4 animate-float rounded-2xl border border-line bg-paper p-4 shadow-[var(--shadow-soft)] sm:absolute sm:-bottom-8 sm:-left-10 sm:mt-0 sm:w-60">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-lilac-700">
          <IconSparkle size={14} /> Suggested time
        </p>
        <p className="mt-1 text-sm font-semibold">Thursday, 12:00 – 2:00 PM</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Your longest open stretch before the deadline, with a break after class.
        </p>
        <div className="mt-3 flex gap-2">
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-medium text-cream">Approve</span>
          <span className="rounded-full border border-line px-3 py-1 text-xs font-medium text-muted">Other times</span>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <a href="#how" className="hidden rounded-full px-4 py-2 text-sm text-muted transition-colors hover:text-ink sm:inline-flex">
            How it works
          </a>
          <Link href="/login" className="rounded-full px-4 py-2 text-sm text-muted transition-colors hover:text-ink">
            Sign in
          </Link>
          <ButtonLink href="/signup" size="sm">
            Get started
          </ButtonLink>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-16 px-6 pb-24 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
          <div className="animate-fade-up">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 text-xs font-medium text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-sage-600" /> Your calm scheduling assistant
            </p>
            <h1 className="font-display text-5xl leading-[1.05] tracking-tight sm:text-6xl">
              Tell it what you need to do.{" "}
              <span className="bg-gradient-to-r from-mist-600 to-lilac-600 bg-clip-text text-transparent">It finds the time.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">
              Plan4Me reads your calendar, understands your tasks in plain language and suggests the best
              moment for each one, leaving room for breaks, rest and life.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/signup">
                Get started free <IconArrowRight size={16} />
              </ButtonLink>
              <ButtonLink href="/login" variant="secondary">
                Sign in
              </ButtonLink>
            </div>
          </div>
          <HeroWeek />
        </section>

        <section id="how" className="scroll-mt-8 border-y border-line bg-paper/70">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <p className="text-sm font-medium text-lilac-600">How it works</p>
            <h2 className="mt-2 font-display text-3xl tracking-tight sm:text-4xl">Three steps, then it's planned.</h2>
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {STEPS.map(({ Icon, title, body }, i) => (
                <li key={title} className="rounded-[var(--radius-card)] border border-line bg-cream/60 p-6 transition-transform duration-300 hover:-translate-y-1">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-paper text-lilac-600 ring-1 ring-line">
                      <Icon />
                    </span>
                    <span className="text-xs font-semibold text-faint">0{i + 1}</span>
                  </div>
                  <h3 className="mt-5 font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="max-w-xl font-display text-3xl tracking-tight sm:text-4xl">Built to lower your stress, not your free time.</h2>
          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {PROMISES.map(({ Icon, title, body }) => (
              <div key={title}>
                <span className="grid h-10 w-10 place-items-center rounded-full bg-mist-100 text-mist-700">
                  <Icon />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
