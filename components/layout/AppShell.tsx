"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCalendar, IconHome, IconPlus, IconSliders, IconSparkle } from "../icons";
import { cx } from "../ui/primitives";
import { Logo } from "./Logo";

const NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Home", Icon: IconHome },
  { href: "/calendar", label: "My Calendar", short: "Calendar", Icon: IconCalendar },
  { href: "/tasks/new", label: "Add a Task", short: "Add", Icon: IconPlus },
  { href: "/assistant", label: "Assistant", short: "Assistant", Icon: IconSparkle },
  { href: "/settings", label: "Settings", short: "Settings", Icon: IconSliders },
];

export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-paper/60 px-5 py-6 backdrop-blur lg:flex">
        <Logo href="/dashboard" />
        <nav className="mt-10 flex flex-col gap-1" aria-label="Main">
          {NAV.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={cx(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors duration-200",
                isActive(href)
                  ? "bg-lilac-100 text-lilac-700"
                  : "text-muted hover:bg-stone-100 hover:text-ink",
              )}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <div className="rounded-2xl bg-gradient-to-br from-mist-50 to-lilac-50 p-4 text-xs leading-relaxed text-muted ring-1 ring-line">
            <p className="font-semibold text-ink">Sample calendar</p>
            <p className="mt-1">Events are examples until Google Calendar connects in Stage 3. Your tasks and settings are saved to your account.</p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl px-2 py-1">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-lilac-100 text-xs font-semibold uppercase text-lilac-700">
              {email.slice(0, 1) || "?"}
            </span>
            <p className="min-w-0 flex-1 truncate text-xs text-muted" title={email}>
              {email}
            </p>
          </div>
          <form action="/auth/signout" method="post">
            <button type="submit" className="w-full rounded-xl px-3 py-2 text-left text-sm text-muted transition-colors hover:bg-stone-100 hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-cream/85 px-5 py-3 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <span className="rounded-full bg-lilac-100 px-2.5 py-1 text-[0.7rem] font-semibold text-lilac-700">Sample data</span>
      </div>

      <main className="min-w-0 flex-1 px-5 pb-28 pt-6 sm:px-8 lg:px-12 lg:pb-12 lg:pt-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>

      {/* Mobile bottom tabs */}
      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-paper/95 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur lg:hidden"
        aria-label="Main"
      >
        {NAV.map(({ href, short, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={cx(
              "flex flex-col items-center gap-1 rounded-xl py-1.5 text-[0.68rem] font-medium transition-colors",
              isActive(href) ? "text-lilac-700" : "text-faint hover:text-ink",
            )}
          >
            <span className={cx("grid h-8 w-12 place-items-center rounded-full transition-colors", isActive(href) && "bg-lilac-100")}>
              <Icon size={19} />
            </span>
            {short}
          </Link>
        ))}
      </nav>
    </div>
  );
}
