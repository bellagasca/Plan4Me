/** Shown briefly while an app page loads. */
export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center" aria-busy="true" aria-label="Loading">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-lilac-100">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-lilac-300" />
      </div>
    </div>
  );
}
