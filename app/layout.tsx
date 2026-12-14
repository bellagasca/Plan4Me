import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://plan4-me.vercel.app"),
  applicationName: "Plan4Me",
  openGraph: {
    type: "website",
    siteName: "Plan4Me",
    title: "Plan4Me · Your calm scheduling assistant",
    description: "Tell Plan4Me what you need to do. It reads your calendar and finds the best time.",
  },
  title: {
    default: "Plan4Me · Your calm scheduling assistant",
    template: "%s · Plan4Me",
  },
  description:
    "Tell Plan4Me what you need to do. It reads your calendar and finds the best time, so you don't have to.",
};

export const viewport: Viewport = {
  themeColor: "#fbf8f3",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${fraunces.variable}`}>
      <body className="min-h-screen bg-cream text-ink">{children}</body>
    </html>
  );
}
