import { Logo } from "@/components/layout/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center px-5 py-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-96 bg-gradient-to-b from-lilac-50 via-mist-50/60 to-transparent" />
      <div className="w-full max-w-md">
        <Logo />
      </div>
      <main className="flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</main>
    </div>
  );
}
