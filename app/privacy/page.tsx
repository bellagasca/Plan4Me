import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Privacy", description: "What Plan4Me stores, why, and how you stay in control." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy" updated="December 14, 2026">
      <section>
        <p>
          Plan4Me is a personal scheduling assistant. This page explains, in plain language, what it stores, why, and how you stay in
          control. The short version: <strong>it only keeps what it needs to plan your time, it never sells or shares your data, and you
          can download or delete everything at any time.</strong>
        </p>
      </section>

      <section>
        <h2>What Plan4Me stores</h2>
        <ul>
          <li>
            <strong>Your account:</strong> your email address and first name. Your password is handled by our sign-in provider and stored
            only in scrambled (hashed) form; nobody, including us, can read it.
          </li>
          <li>
            <strong>Your preferences:</strong> working hours, wake-up and bedtime, breaks, workout time, daily limits, study days and protected
            personal time.
          </li>
          <li>
            <strong>Your tasks and plan:</strong> the tasks you add, and the times you approve for them, including whether a session was done or missed.
          </li>
          <li>
            <strong>Your calendar link, if you connect one:</strong> the private link is encrypted before it is saved, and the key to unlock it
            is kept separately on the server. We also store your calendar&apos;s name and time zone, and when it was last updated.
          </li>
        </ul>
      </section>

      <section>
        <h2>Your calendar events</h2>
        <p>
          When you use Plan4Me, its server reads your calendar through the private link you provided, works out your free time, and shows
          you your events. <strong>Your events are not saved in Plan4Me&apos;s database.</strong> They are read fresh each time (about every
          10 minutes while you use the site). Plan4Me can only read your calendar; it can&apos;t add, change or delete anything in it. When
          you approve a time, you choose whether to add it to your calendar yourself.
        </p>
      </section>

      <section>
        <h2>What Plan4Me does not do</h2>
        <ul>
          <li>No selling or sharing your data with anyone.</li>
          <li>No advertising and no advertising trackers.</li>
          <li>No analytics services that follow you around the web.</li>
          <li>No AI service reads your tasks or calendar. Plan4Me&apos;s understanding of your requests and its scheduling run on its own logic.</li>
        </ul>
      </section>

      <section>
        <h2>Cookies and browser storage</h2>
        <p>
          Plan4Me uses only the cookies needed to keep you signed in. It also remembers a few small things in your browser for convenience,
          such as clashes you chose to keep. There are no tracking cookies, so there&apos;s no cookie banner.
        </p>
      </section>

      <section>
        <h2>Where your data lives</h2>
        <p>
          The website runs on Vercel, and your account and plan are stored with Supabase. Both are well-known hosting providers that process
          data on our behalf. Data is sent over encrypted connections (HTTPS), and each account can only ever read or change its own data.
        </p>
      </section>

      <section>
        <h2>Your choices</h2>
        <ul>
          <li>
            <strong>Download your data:</strong> in <Link href="/settings">Settings</Link>, “Download my data” gives you a copy of everything
            stored about you.
          </li>
          <li>
            <strong>Disconnect your calendar:</strong> in Settings, at any time. The stored link is deleted immediately. You can also reset the
            link in your calendar&apos;s own settings, which cuts off access completely.
          </li>
          <li>
            <strong>Delete your account:</strong> in Settings, “Delete my account” permanently removes your account and everything linked to
            it: preferences, tasks, plan and calendar link.
          </li>
        </ul>
      </section>

      <section>
        <h2>Questions or changes</h2>
        <p>
          If this page changes in a meaningful way, the date at the top will change too. For questions, open an issue on{" "}
          <a href="https://github.com/bellagasca/Plan4Me/issues" target="_blank" rel="noreferrer">
            Plan4Me&apos;s GitHub page
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
