"use client";

/** Last-resort error screen (used if the root layout itself fails). */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#fbf8f3", color: "#2b2e3b", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontWeight: 500 }}>Plan4Me hit a problem.</h1>
          <p style={{ color: "#6f7487" }}>Your data is safe. Please try again.</p>
          <button type="button" onClick={reset} style={{ marginTop: 16, padding: "10px 20px", borderRadius: 999, border: 0, background: "#2b2e3b", color: "#fbf8f3" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
