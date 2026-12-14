import Link from "next/link";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function Card({
  className,
  children,
  as: Tag = "section",
}: {
  className?: string;
  children: React.ReactNode;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag className={cx("rounded-[var(--radius-card)] border border-line bg-paper p-5 shadow-[var(--shadow-soft)] sm:p-6", className)}>
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  icon,
  action,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-[0.95rem] font-semibold text-ink">
        {icon && <span className="text-lilac-600">{icon}</span>}
        {title}
      </h2>
      {action}
    </div>
  );
}

type Variant = "primary" | "secondary" | "ghost";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-ink text-cream hover:bg-ink/90 shadow-sm",
  secondary: "bg-paper text-ink border border-line hover:border-lilac-300 hover:bg-lilac-50",
  ghost: "text-muted hover:text-ink hover:bg-stone-100",
};

type Size = "md" | "sm" | "icon";

const SIZES: Record<Size, string> = {
  md: "px-5 py-2.5",
  sm: "px-4 py-2",
  icon: "h-10 w-10",
};

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-full text-sm font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50";

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={cx(BASE, VARIANTS[variant], SIZES[size], className)}>
      {children}
    </Link>
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={cx(BASE, VARIANTS[variant], SIZES[size], className)} {...rest} />;
}

/**
 * Marks a feature that a later build stage switches on, so no control
 * pretends to work before it does.
 */
export function StageTag({ stage, className }: { stage: number; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-full bg-lilac-100 px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wide text-lilac-700",
        className,
      )}
    >
      Stage {stage}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="animate-fade-up">
        {eyebrow && <p className="mb-1 text-sm font-medium text-lilac-600">{eyebrow}</p>}
        <h1 className="font-display text-3xl tracking-tight text-ink sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-xl text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-cream/60 px-4 py-6 text-center text-sm text-muted">
      {children}
    </div>
  );
}
