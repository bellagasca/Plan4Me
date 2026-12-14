import { ImageResponse } from "next/og";

export const alt = "Plan4Me: tell it what you need to do, it finds the time.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview image shown when the site is shared in messages or social posts. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #e3eefb 0%, #fbf8f3 50%, #ece8fa 100%)",
          color: "#2b2e3b",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40 }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: "#ece8fa", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 22, height: 22, borderRadius: 7, background: "#7461c4" }} />
          </div>
          Plan4Me
        </div>
        <div style={{ marginTop: 48, fontSize: 76, lineHeight: 1.1, maxWidth: 950 }}>Tell it what you need to do.</div>
        <div style={{ fontSize: 76, lineHeight: 1.1, color: "#5d4da3" }}>It finds the time.</div>
        <div style={{ marginTop: 40, fontSize: 30, color: "#6f7487", fontFamily: "sans-serif" }}>
          A calm scheduling assistant that works from your real calendar.
        </div>
      </div>
    ),
    size,
  );
}
