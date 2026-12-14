import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5" aria-label="Plan4Me home">
      <span className="relative grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-mist-100 to-lilac-100 ring-1 ring-line transition-transform duration-300 group-hover:rotate-6">
        <span className="h-3 w-3 rounded-[5px] bg-lilac-600/80" />
        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-mist-600" />
      </span>
      <span className="font-display text-xl tracking-tight text-ink">Plan4Me</span>
    </Link>
  );
}
