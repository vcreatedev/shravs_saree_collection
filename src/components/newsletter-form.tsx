"use client";

import { useState } from "react";
import { useText } from "@/components/site-settings";

/** The footer's newsletter box: the address goes to the store's inbox (app/api/newsletter). */
export function NewsletterForm() {
  const t = useText();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not sign you up right now. Please try again.");
      setState("done");
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error. Please try again.");
      setState("error");
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 text-center lg:flex-row lg:justify-between lg:text-left">
      <div>
        <h3 className="font-display text-lg font-bold">{t("footer.newsletterTitle")}</h3>
        <p className="mt-0.5 text-xs text-band-soft">{t("footer.newsletterText")}</p>
      </div>
      {state === "done" ? (
        <p role="status" className="text-xs font-medium text-band-accent">
          {t("footer.newsletterDone")}
        </p>
      ) : (
        <form onSubmit={subscribe} className="w-full max-w-sm">
          <div className="flex gap-2">
            <input
              type="email"
              required
              maxLength={200}
              autoComplete="email"
              aria-label="Email address"
              placeholder={t("footer.newsletterPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-w-0 flex-1 rounded-full border border-band-line bg-band px-4 py-2.5 text-[13px] text-band-fg placeholder:text-band-soft/70 focus:border-band-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={state === "sending"}
              className="shrink-0 rounded-full bg-gold px-5 py-2.5 text-[13px] font-semibold text-band transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {t("footer.newsletterButton")}
            </button>
          </div>
          {state === "error" && (
            <p role="alert" className="mt-1.5 text-[11px] text-band-soft">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
