"use client";

import { useState } from "react";
import { IconCheck } from "@/components/icons";
import { cx } from "@/components/ui/primitives";
import { downloadIcs, googleCalendarUrl } from "@/lib/calendar-export";
import { useAppData } from "@/lib/store";
import type { PlannedBlock } from "@/lib/types";

const linkCls =
  "inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-lilac-300 hover:bg-lilac-50";

/** One-click "save this to my calendar" for an approved Plan4Me time. */
export function AddToCalendar({ block, title, compact = false }: { block: PlannedBlock; title: string; compact?: boolean }) {
  const { markAddedToCalendar, calendar } = useAppData();
  const [error, setError] = useState<string | null>(null);
  const event = { uid: block.id, title, start: block.start, end: block.end, details: "Planned with Plan4Me" };
  const record = () => markAddedToCalendar(block.id).catch((e: Error) => setError(e.message));
  const preferApple = calendar.connected && calendar.source === "apple";

  const google = (
    <a href={googleCalendarUrl(event)} target="_blank" rel="noreferrer" onClick={record} className={linkCls}>
      Add to Google Calendar
    </a>
  );
  const other = (
    <button
      type="button"
      className={linkCls}
      onClick={() => {
        downloadIcs(title, [event]);
        record();
      }}
    >
      {preferApple ? "Add to Apple Calendar" : "Apple / other (.ics)"}
    </button>
  );

  return (
    <div className={cx("flex flex-wrap items-center gap-2", !compact && "mt-2")}>
      {preferApple ? (
        <>
          {other}
          {google}
        </>
      ) : (
        <>
          {google}
          {other}
        </>
      )}
      {block.addedToCalendarAt && (
        <span className="inline-flex items-center gap-1 text-xs text-sage-600">
          <IconCheck size={13} /> Added
        </span>
      )}
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}
