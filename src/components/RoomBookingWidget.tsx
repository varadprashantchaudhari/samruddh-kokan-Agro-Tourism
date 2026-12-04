"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { startRoomBooking } from "@/app/actions";
import { payWithRazorpay } from "./razorpay";
import type { Dict } from "@/lib/i18n";
import { site } from "@/lib/site";

type Props = {
  t: Dict["rooms"];
  roomId: number;
  price: number;
  maxGuests: number;
  maxExtraGuests?: number;
  extraGuestPrice?: number;
  quantity: number;
  loggedIn: boolean;
  online: boolean;
  today: string;
  initial: { checkIn?: string; checkOut?: string };
  brand: string;
  loginHref: string;
};

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function RoomBookingWidget(p: Props) {
  const { t } = p;
  const router = useRouter();
  const [checkIn, setCheckIn] = useState(p.initial.checkIn ?? "");
  const [checkOut, setCheckOut] = useState(p.initial.checkOut ?? "");
  const [units, setUnits] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const nights = useMemo(() => {
    if (!checkIn || !checkOut) return 0;
    return Math.max(0, Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000));
  }, [checkIn, checkOut]);

  const maxExtra = p.maxExtraGuests ?? 0;
  const extraPrice = p.extraGuestPrice ?? 0;
  const baseCapacity = p.maxGuests * units;
  const maxCapacity = (p.maxGuests + maxExtra) * units;
  const extraGuests = Math.max(0, adults + children - baseCapacity);
  const roomTotal = p.price * nights * units;
  const extraTotal = extraGuests * extraPrice * nights;
  const grandTotal = roomTotal + extraTotal;

  const minOut = checkIn
    ? new Date(Date.parse(checkIn) + 86_400_000).toISOString().slice(0, 10)
    : p.today;

  function submit(form: FormData) {
    setError(null);
    start(async () => {
      const res = await startRoomBooking(form);
      if (!res.ok) {
        if (res.needLogin) router.push(p.loginHref);
        else setError(res.error);
        return;
      }
      if (res.mode === "requested") {
        router.push(`/account?requested=${res.bookingId}`);
        return;
      }
      const outcome = await payWithRazorpay(res.checkout, p.brand);
      if (outcome === "paid") router.push(`/account?booked=${res.checkout.bookingId}`);
      else if (outcome === "failed") setError(t.errors.verify);
      else setError(t.errors.cancelled);
    });
  }

  return (
    <form action={submit} className="space-y-4 rounded-2xl bg-card p-6 shadow-sm ring-1 ring-line">
      <p className="text-2xl font-semibold text-ink">
        {inr(p.price)} <span className="text-base font-normal text-ink-soft">{t.perNight}</span>
      </p>
      <input type="hidden" name="roomId" value={p.roomId} />
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t.checkIn}</span>
          <input
            name="checkIn"
            type="date"
            required
            min={p.today}
            value={checkIn}
            onChange={(e) => {
              setCheckIn(e.target.value);
              if (checkOut && checkOut <= e.target.value) setCheckOut("");
            }}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t.checkOut}</span>
          <input name="checkOut" type="date" required min={minOut} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t.rooms}</span>
          <select name="units" value={units} onChange={(e) => setUnits(Number(e.target.value))}>
            {Array.from({ length: p.quantity }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t.adults}</span>
          <input name="adults" type="number" min={1} max={maxCapacity} value={adults} onChange={(e) => setAdults(Number(e.target.value))} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">{t.children}</span>
          <input name="children" type="number" min={0} max={maxCapacity} value={children} onChange={(e) => setChildren(Number(e.target.value))} />
        </label>
        <p className="self-end pb-2 text-sm text-ink-soft">
          {t.upTo} {maxCapacity} {t.persons}
          {maxExtra > 0 && (
            <span className="block text-xs">
              ({baseCapacity} included{extraPrice > 0 ? `, +₹${extraPrice}/extra/night` : ""})
            </span>
          )}
        </p>
      </div>

      {nights > 0 && (
        <div className="rounded-xl bg-sand-2 p-4">
          <div className="flex justify-between text-ink-soft">
            <span>
              {inr(p.price)} × {nights} {t.nights} × {units}
            </span>
            <span>{inr(roomTotal)}</span>
          </div>
          {extraGuests > 0 && extraPrice > 0 && (
            <div className="mt-1 flex justify-between text-sm text-ink-soft">
              <span>
                Extra guests ({extraGuests} × {inr(extraPrice)} × {nights} {t.nights})
              </span>
              <span>{inr(extraTotal)}</span>
            </div>
          )}
          <div className="mt-2 flex justify-between border-t border-line pt-2 text-lg font-semibold">
            <span>{t.total}</span>
            <span>{inr(grandTotal)}</span>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {p.loggedIn ? (
        <button type="submit" disabled={pending} className="btn btn-primary w-full text-lg disabled:opacity-60">
          {pending ? t.processing : p.online ? t.payBook : t.requestBook}
        </button>
      ) : (
        <Link href={p.loginHref} className="btn btn-primary w-full text-lg">
          {t.loginToBook}
        </Link>
      )}
      <p className="text-center text-xs text-ink-soft">{p.online ? t.holdNote : t.noPaymentNote}</p>
      <p className="text-center text-xs text-ink-soft">
        For any convenience, please contact{" "}
        <a href={`tel:${site.phoneTel}`} className="font-semibold text-laterite hover:underline">
          {site.phoneDisplay}
        </a>
      </p>
    </form>
  );
}
