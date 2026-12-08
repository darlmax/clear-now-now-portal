"use client";
import { useActionState } from "react";
import { quoteFollowupAction } from "@/app/actions/quote";
import { SOURCES } from "@/lib/sources";

/** Consent-based reminder for a saved quote. */
export function QuoteFollowup({ refCode, on, signedIn }: { refCode: string; on: boolean; signedIn: boolean }) {
  const [s, act, pending] = useActionState(quoteFollowupAction, undefined);
  const active = s?.ok ? !s.ok.startsWith("Done") : on;
  return (
    <div className="mt-5 rounded-2xl border border-line p-4 text-sm print:hidden">
      {s?.ok && <p className="mb-2 font-semibold text-green">{s.ok}</p>}
      {s?.error && <p className="mb-2 font-semibold text-danger">{s.error}</p>}
      {active ? (
        <form action={act} className="flex flex-wrap items-center justify-between gap-2">
          <input type="hidden" name="ref" value={refCode} />
          <input type="hidden" name="stop" value="1" />
          <span>We&apos;ll remind you about this quote after 2 days and 6 days, unless you book.</span>
          <button className="btn-ghost !py-1.5 text-sm" disabled={pending}>
            Stop reminders
          </button>
        </form>
      ) : (
        <form action={act} className="flex flex-col gap-2">
          <input type="hidden" name="ref" value={refCode} />
          <p className="font-bold">Not ready to book yet?</p>
          {!signedIn && <input name="email" type="email" className="input" placeholder="Your email" />}
          <select name="source" className="input" defaultValue="">
            <option value="">How did you hear about us? (optional)</option>
            {SOURCES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="consent" value="1" className="mt-1 accent-green" />
            <span>Remind me about this quote. Two emails at most, after 2 and 6 days. I can stop them at any time.</span>
          </label>
          <button className="btn-navy self-start !py-2" disabled={pending}>
            Remind me
          </button>
        </form>
      )}
    </div>
  );
}
