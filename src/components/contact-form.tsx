"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Send, CheckCircle2 } from "lucide-react";
import { useText } from "@/components/site-settings";

export function ContactForm() {
  const t = useText();
  const [sentBefore, sentAfter = ""] = t("contact.sentText").split("{email}");
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast.error(t("msg.contactMissing"));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t("msg.contactFailed"));
        setLoading(false);
        return;
      }
      setSent(true);
      toast.success(t("msg.contactSent"));
    } catch {
      toast.error(t("msg.contactNetwork"));
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-forest/30 bg-forest/5 p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-forest" />
        <h3 className="mt-3 font-display text-xl font-bold text-ink">{t("contact.sentTitle")}</h3>
        <p className="mt-2 text-sm text-ink-soft leading-relaxed max-w-md mx-auto">
          {sentBefore}
          <strong>{form.email}</strong>
          {sentAfter}
        </p>
        <button
          onClick={() => {
            setForm({ name: "", email: "", phone: "", subject: "", message: "" });
            setSent(false);
            setLoading(false);
          }}
          className="mt-6 text-xs font-semibold uppercase tracking-wider text-signal underline hover:text-ink"
        >
          {t("contact.again")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border hairline bg-paper p-6 sm:p-8 shadow-sm">
      <h3 className="font-display text-xl font-bold text-ink mb-1">{t("contact.formTitle")}</h3>
      <p className="text-xs text-ink-soft mb-6">
        {t("contact.formText")}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gold mb-1.5">
            {t("contact.name")}
          </label>
          <input
            required
            type="text"
            placeholder={t("contact.namePlaceholder")}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-lg border hairline bg-cream/50 px-3.5 py-2.5 text-sm focus:border-signal focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gold mb-1.5">
            {t("contact.email")}
          </label>
          <input
            required
            type="email"
            placeholder={t("contact.emailPlaceholder")}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-lg border hairline bg-cream/50 px-3.5 py-2.5 text-sm focus:border-signal focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gold mb-1.5">
            {t("contact.phone")}
          </label>
          <input
            type="tel"
            placeholder={t("contact.phonePlaceholder")}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="w-full rounded-lg border hairline bg-cream/50 px-3.5 py-2.5 text-sm focus:border-signal focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-gold mb-1.5">
            {t("contact.subject")}
          </label>
          <input
            required
            type="text"
            placeholder={t("contact.subjectPlaceholder")}
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            className="w-full rounded-lg border hairline bg-cream/50 px-3.5 py-2.5 text-sm focus:border-signal focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4">
        <label className="block text-xs font-bold uppercase tracking-wider text-gold mb-1.5">
          {t("contact.message")}
        </label>
        <textarea
          required
          rows={4}
          placeholder={t("contact.messagePlaceholder")}
          value={form.message}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
          className="w-full rounded-lg border hairline bg-cream/50 px-3.5 py-2.5 text-sm focus:border-signal focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-signal px-8 py-3.5 text-xs font-semibold uppercase tracking-wider text-cream shadow transition-colors hover:bg-ink disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        <span>{loading ? t("contact.sending") : t("contact.send")}</span>
      </button>
    </form>
  );
}

