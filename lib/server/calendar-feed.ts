import "server-only";

/**
 * Checks and downloads a private calendar feed link.
 * Only links from known calendar services are accepted, so the server can't be
 * pointed at arbitrary addresses. Downloads are capped in size and time.
 */

export type CalendarSource = "google" | "apple" | "outlook";

const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 12_000;

function hostSource(host: string): CalendarSource | null {
  const h = host.toLowerCase();
  if (h === "calendar.google.com") return "google";
  if (h === "icloud.com" || h.endsWith(".icloud.com")) return "apple";
  if (h === "outlook.office365.com" || h === "outlook.live.com" || h === "outlook.office.com") return "outlook";
  return null;
}

export class FeedError extends Error {}

/** Cleans up a pasted link and confirms it's a supported private calendar feed. */
export function normalizeFeedUrl(input: string): { url: string; source: CalendarSource } {
  let raw = input.trim().replace(/^["'<]+|["'>]+$/g, "");
  if (/^webcals?:\/\//i.test(raw)) raw = raw.replace(/^webcals?:\/\//i, "https://");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FeedError("That doesn't look like a link. Copy the whole address, starting with https:// (or webcal://).");
  }
  if (url.protocol !== "https:") throw new FeedError("The link must start with https:// or webcal://.");
  if (url.username || url.password || (url.port && url.port !== "443")) throw new FeedError("That link isn't a supported calendar address.");
  const source = hostSource(url.hostname);
  if (!source) {
    throw new FeedError("Plan4Me can connect Google Calendar, Apple (iCloud) Calendar, or Outlook calendar links.");
  }
  if (source === "google") {
    if (!/\/calendar\/ical\/.+\.ics$/.test(url.pathname)) {
      throw new FeedError(
        "That's a Google Calendar link, but not the calendar feed. In Google Calendar settings, copy “Secret address in iCal format”. It ends in .ics.",
      );
    }
    if (url.pathname.includes("/public/")) {
      throw new FeedError(
        "That's your calendar's public address, which only works if the calendar is public. Copy “Secret address in iCal format” instead.",
      );
    }
  }
  return { url: url.toString(), source };
}

/** Downloads the feed text, following redirects only within supported services. */
export async function fetchFeed(rawUrl: string): Promise<string> {
  let url = rawUrl;
  for (let hop = 0; hop < 4; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(url, {
        redirect: "manual",
        signal: controller.signal,
        headers: { Accept: "text/calendar, text/plain;q=0.9, */*;q=0.1", "User-Agent": "Plan4Me calendar reader" },
        cache: "no-store",
      });
    } catch (e) {
      clearTimeout(timer);
      throw new FeedError((e as Error).name === "AbortError" ? "The calendar took too long to respond. Try again." : "Couldn't reach the calendar service.");
    }

    if (res.status >= 300 && res.status < 400) {
      clearTimeout(timer);
      const next = res.headers.get("location");
      if (!next) throw new FeedError("The calendar service sent an unexpected response.");
      const target = new URL(next, url);
      if (target.protocol !== "https:" || !hostSource(target.hostname)) throw new FeedError("The calendar link redirected somewhere unexpected.");
      url = target.toString();
      continue;
    }
    if (res.status === 404 || res.status === 401 || res.status === 403) {
      clearTimeout(timer);
      throw new FeedError("The calendar service refused this link. It may have been reset or turned off. Copy a fresh link and reconnect.");
    }
    if (!res.ok || !res.body) {
      clearTimeout(timer);
      throw new FeedError(`The calendar service returned an error (${res.status}). Try again in a few minutes.`);
    }

    // Read with a size cap.
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_BYTES) {
          await reader.cancel();
          throw new FeedError("This calendar is too large to read (over 8 MB).");
        }
        chunks.push(value);
      }
    } finally {
      clearTimeout(timer);
    }
    return new TextDecoder("utf-8").decode(Buffer.concat(chunks.map((c) => Buffer.from(c))));
  }
  throw new FeedError("The calendar link redirected too many times.");
}
