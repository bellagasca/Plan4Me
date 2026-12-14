import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Terms", description: "The simple terms for using Plan4Me." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="December 14, 2026">
      <section>
        <p>
          By creating an account or using Plan4Me, you agree to these terms. They&apos;re short on purpose. Please also read the{" "}
          <Link href="/privacy">Privacy page</Link>, which explains how your data is handled.
        </p>
      </section>

      <section>
        <h2>What Plan4Me is</h2>
        <p>
          Plan4Me suggests times for your tasks based on your calendar and preferences. It&apos;s a planning aid: you decide what to approve,
          and you remain responsible for your own schedule, commitments and deadlines.
        </p>
      </section>

      <section>
        <h2>Suggestions can be wrong</h2>
        <p>
          Plan4Me works from the information it has. A calendar that hasn&apos;t updated yet, an event marked as “free”, or a task description
          it misread can lead to an unsuitable suggestion. Always check a suggestion before relying on it, especially for anything important.
        </p>
      </section>

      <section>
        <h2>Your account</h2>
        <ul>
          <li>Keep your password private, and let us know if you think someone else has access to your account.</li>
          <li>Only connect calendars you&apos;re allowed to share with Plan4Me.</li>
          <li>Don&apos;t try to access other people&apos;s data, disrupt the service, or use it for anything unlawful.</li>
        </ul>
      </section>

      <section>
        <h2>The service is provided “as is”</h2>
        <p>
          Plan4Me is offered free of charge and without guarantees. It may change, be unavailable at times, or be discontinued. To the extent
          the law allows, Plan4Me isn&apos;t liable for missed events, deadlines or other losses that come from using it.
        </p>
      </section>

      <section>
        <h2>Ending things</h2>
        <p>
          You can stop using Plan4Me and delete your account at any time in Settings. Accounts used to misuse the service may be closed.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If these terms change, the date at the top will change too. Continuing to use Plan4Me after a change means you accept the updated
          terms. Questions are welcome on{" "}
          <a href="https://github.com/bellagasca/Plan4Me/issues" target="_blank" rel="noreferrer">
            Plan4Me&apos;s GitHub page
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}
