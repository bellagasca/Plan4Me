import { AppShell } from "@/components/layout/AppShell";
import { AppDataProvider } from "@/lib/store";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <AppDataProvider>{children}</AppDataProvider>
    </AppShell>
  );
}
