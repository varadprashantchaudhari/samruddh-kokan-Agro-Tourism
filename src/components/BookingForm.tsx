"use client";

import { useActionState, useState } from "react";
import { submitEnquiry, type EnquiryState } from "@/app/actions";
import type { Dict } from "@/lib/i18n";

type EventOpt = { id: number; title: string };

export function BookingForm({
  t,
  events,
  defaultKind,
  defaultEvent,
  prefill,
}: {
  t: Dict["book"];
  events: EventOpt[];
  defaultKind: string;
  defaultEvent?: number;
  prefill?: { name: string; phone: string; email: string | null };
}) {
  const [state, action, pending] = useActionState<EnquiryState, FormData>(submitEnquiry, { ok: false });
  const [kind, setKind] = useState(defaultKind);
  const today = new Date().toISOString().slice(0, 10);
  const [checkIn, setCheckIn] = useState("");

  if (state.ok) {
    return (
      <div className="rounded-2xl bg-card p-8 text-center ring-1 ring-line">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-palm text-3xl text-white">✓</div>
        <h2 className="mt-5 text-3xl text-palm-dark">{t.successTitle}</h2>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">{t.successBody}</p>
        {state.whatsapp && (
          <a href={state.whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-green mt-6 text-lg">
            {t.sendWhatsapp}
          </a>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5 rounded-2xl bg-card p-6 ring-1 ring-line sm:grid-cols-2 sm:p-8">
      <Field label={t.name} className="sm:col-span-2">
        <input name="name" required maxLength={100} autoComplete="name" defaultValue={prefill?.name} />
      </Field>
      <Field label={t.phone}>
        <input name="phone" type="tel" required inputMode="tel" autoComplete="tel" placeholder="98xxxxxxxx" defaultValue={prefill?.phone} />
      </Field>
      <Field label={t.email}>
        <input name="email" type="email" autoComplete="email" defaultValue={prefill?.email ?? ""} />
      </Field>

      <Field label={t.kind} className="sm:col-span-2">
        <div className="flex flex-wrap gap-2">
          {(["day_visit", "event"] as const).map((k) => (
            <label
              key={k}
              className={`cursor-pointer rounded-full border px-4 py-2 font-medium transition ${
                kind === k ? "border-palm bg-palm text-white" : "border-line bg-white hover:border-palm"
              }`}
            >
              <input
                type="radio"
                name="kind"
                value={k}
                checked={kind === k}
                onChange={() => setKind(k)}
                className="sr-only"
              />
              {t.kinds[k]}
            </label>
          ))}
        </div>
      </Field>

      {kind === "event" && (
        <Field label={t.event} className="sm:col-span-2">
          <select name="eventId" defaultValue={defaultEvent ?? ""}>
            <option value="">—</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label={t.checkIn}>
        <input name="checkIn" type="date" required min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
      </Field>
      <Field label={t.checkOut}>
        <input name="checkOut" type="date" min={checkIn || today} />
      </Field>
      <Field label={t.adults}>
        <input name="adults" type="number" min={1} max={50} defaultValue={2} />
      </Field>
      <Field label={t.children}>
        <input name="children" type="number" min={0} max={50} defaultValue={0} />
      </Field>
      <Field label={t.message} className="sm:col-span-2">
        <textarea name="message" rows={3} maxLength={1000} />
      </Field>

      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800 sm:col-span-2">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary text-lg disabled:opacity-60 sm:col-span-2">
        {pending ? t.sending : t.submit}
      </button>
    </form>
  );
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block font-semibold text-ink">{label}</span>
      {children}
    </label>
  );
}
