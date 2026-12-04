"use client";

import { useActionState, useMemo, useState } from "react";
import { createAdminBooking, type AdminBookingState } from "../actions";

type CalendarDay = { date: string; free: number };
type AdminRoomOption = {
  id: number;
  name: string;
  quantity: number;
  maxGuests: number;
  maxExtraGuests: number;
  extraGuestPrice: number;
  pricePerNight: number;
  calendar: CalendarDay[];
};

export function AdminBookingForm({ rooms, today }: { rooms: AdminRoomOption[]; today: string }) {
  const [state, action, pending] = useActionState<AdminBookingState, FormData>(createAdminBooking, {});
  const [roomId, setRoomId] = useState<number>(rooms[0]?.id ?? 0);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");

  const selectedRoom = useMemo(() => rooms.find((r) => r.id === roomId) ?? rooms[0], [rooms, roomId]);

  const months = useMemo(() => {
    if (!selectedRoom) return [];
    const map = new Map<string, CalendarDay[]>();
    for (const d of selectedRoom.calendar) {
      const k = d.date.slice(0, 7);
      map.set(k, [...(map.get(k) ?? []), d]);
    }
    return [...map.entries()].slice(0, 2);
  }, [selectedRoom]);

  const minOut = checkIn
    ? new Date(Date.parse(checkIn + "T00:00:00Z") + 86_400_000).toISOString().slice(0, 10)
    : today;

  function pickDate(date: string) {
    if (!checkIn || (checkIn && checkOut) || date <= checkIn) {
      setCheckIn(date);
      setCheckOut("");
    } else {
      setCheckOut(date);
    }
  }

  return (
    <details className="mt-6 rounded-2xl bg-card ring-1 ring-line">
      <summary className="cursor-pointer p-4 font-semibold">+ Add phone / walk-in booking · फोनवरचे बुकिंग जोडा</summary>
      <div className="border-t border-line p-4 space-y-5">
        <form action={action} className="grid gap-3 sm:grid-cols-4">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-semibold">Room</span>
            <select
              name="roomId"
              required
              value={roomId}
              onChange={(e) => setRoomId(Number(e.target.value))}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} (₹{r.pricePerNight}/night · {r.maxGuests}+{r.maxExtraGuests} guests · {r.quantity} units)
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Check-in</span>
            <input
              name="checkIn"
              type="date"
              required
              min={today}
              value={checkIn}
              onChange={(e) => {
                setCheckIn(e.target.value);
                if (checkOut && checkOut <= e.target.value) setCheckOut("");
              }}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Check-out</span>
            <input
              name="checkOut"
              type="date"
              required
              min={minOut}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Guest name</span>
            <input name="name" required />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Mobile</span>
            <input name="phone" type="tel" required />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-sm font-semibold">Email (optional, for confirmation mail)</span>
            <input name="email" type="email" placeholder="guest@example.com" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Rooms</span>
            <input name="units" type="number" min={1} max={selectedRoom?.quantity ?? 20} defaultValue={1} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Adults</span>
            <input name="adults" type="number" min={1} defaultValue={2} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Children</span>
            <input name="children" type="number" min={0} defaultValue={0} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Note</span>
            <input name="message" />
          </label>
          {state.error && <p className="text-sm text-red-700 sm:col-span-4">{state.error}</p>}
          {state.ok && <p className="text-sm font-semibold text-green-800 sm:col-span-4">✓ Booking added</p>}
          <button disabled={pending || rooms.length === 0} className="btn btn-primary sm:col-span-4 disabled:opacity-60">
            {pending ? "…" : "Add booking (confirmed)"}
          </button>
        </form>

        {selectedRoom && months.length > 0 && (
          <div className="border-t border-line pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-palm-dark">
                Availability Calendar — {selectedRoom.name} (click dates to select Check-in / Check-out)
              </p>
              <div className="flex flex-wrap gap-3 text-xs text-ink-soft">
                <span className="flex items-center gap-1">
                  <i className="h-3 w-3 rounded bg-green-200" /> Available
                </span>
                <span className="flex items-center gap-1">
                  <i className="h-3 w-3 rounded bg-amber-200" /> Few left
                </span>
                <span className="flex items-center gap-1">
                  <i className="h-3 w-3 rounded bg-gray-300" /> Full
                </span>
              </div>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {months.map(([month, days]) => {
                const first = new Date(month + "-01T00:00:00Z");
                const pad = first.getUTCDay();
                const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
                const byDate = new Map(days.map((d) => [d.date, d]));
                const allDays: (CalendarDay | null)[] = [];
                for (let i = 0; i < pad; i++) allDays.push(null);
                for (let d = 1; d <= lastDay; d++) {
                  const key = `${month}-${String(d).padStart(2, "0")}`;
                  allDays.push(byDate.get(key) ?? { date: key, free: -1 });
                }
                return (
                  <div key={month} className="rounded-xl bg-sand/50 p-3 ring-1 ring-line">
                    <p className="mb-2 text-sm font-semibold">
                      {first.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}
                    </p>
                    <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-ink-soft">
                      {["S", "M", "T", "W", "T", "F", "S"].map((w, i) => (
                        <span key={i}>{w}</span>
                      ))}
                      {allDays.map((d, i) => {
                        if (!d) return <span key={i} />;
                        const cls =
                          d.free < 0
                            ? "text-ink-soft/40"
                            : d.free === 0
                              ? "bg-gray-200 text-gray-500 line-through"
                              : d.free < selectedRoom.quantity
                                ? "bg-amber-100 text-amber-950 font-semibold"
                                : "bg-green-100 text-green-950 font-semibold";
                        const isSelected = d.date === checkIn || d.date === checkOut;
                        return (
                          <button
                            key={d.date}
                            type="button"
                            disabled={d.free <= 0}
                            onClick={() => pickDate(d.date)}
                            title={d.free >= 0 ? `${d.free} of ${selectedRoom.quantity} free` : undefined}
                            className={`rounded py-1 text-xs transition ${cls} ${
                              isSelected ? "ring-2 ring-palm-dark" : ""
                            } disabled:cursor-default`}
                          >
                            {Number(d.date.slice(8))}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
