"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Card, CardHeader } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/lib/store";

const inputCls =
  "w-full rounded-xl border border-line bg-cream/40 px-3.5 py-2.5 text-sm text-ink transition-colors focus:border-rose-600/50 focus:bg-paper";

export function YourDataCard() {
  const { account, preferences, tasks, plannedBlocks, calendar } = useAppData();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function download() {
    const data = {
      exportedAt: new Date().toISOString(),
      account: { email: account.email },
      preferences,
      tasks,
      plannedSessions: plannedBlocks.map((b) => ({ ...b, start: b.start.toISOString(), end: b.end.toISOString() })),
      // The private calendar link itself is never sent to the browser, so it can't be exported.
      calendar: calendar.connected
        ? { connected: true, source: calendar.source, calendarName: calendar.calendarName, lastSyncedAt: calendar.lastSyncedAt }
        : { connected: false },
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `plan4me-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function deleteAccount() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setBusy(false);
      setError(`Couldn't delete your account: ${error.message}`);
      return;
    }
    await supabase.auth.signOut().catch(() => undefined);
    window.location.assign("/login?deleted=1");
  }

  return (
    <Card className="animate-fade-up [animation-delay:120ms]">
      <CardHeader title="Your data" />
      <p className="text-sm text-muted">
        See what&apos;s stored and how it&apos;s used on the{" "}
        <Link href="/privacy" className="text-lilac-700 underline underline-offset-4">
          Privacy page
        </Link>
        .
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={download}>
          Download my data
        </Button>
        {!confirming && (
          <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} className="text-rose-600 hover:bg-rose-100 hover:text-rose-600">
            Delete my account
          </Button>
        )}
      </div>

      {confirming && (
        <div className="mt-4 rounded-2xl border border-rose-600/30 bg-rose-100/50 p-4">
          <p className="text-sm font-semibold text-rose-600">Delete your account permanently?</p>
          <p className="mt-1 text-sm text-muted">
            This removes your account, preferences, tasks, plan and calendar link. It can&apos;t be undone. Events in your own calendar
            aren&apos;t affected.
          </p>
          <label htmlFor="confirm-delete" className="mt-3 block text-xs font-medium text-ink">
            Type DELETE to confirm
          </label>
          <input id="confirm-delete" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={`${inputCls} mt-1`} />
          {error && (
            <p role="alert" className="mt-2 text-sm text-rose-600">
              {error}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" disabled={typed.trim() !== "DELETE" || busy} onClick={deleteAccount} className="bg-rose-600 hover:bg-rose-600/90">
              {busy ? "Deleting…" : "Delete everything"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setConfirming(false);
                setTyped("");
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
