import { getBookings, getRooms } from "@/lib/data";
import { roomCalendar, todayIST } from "@/lib/availability";
import { deleteBooking, setBookingStatus } from "../actions";
import { whatsappLink } from "@/lib/site";
import { AdminBookingForm } from "./AdminBookingForm";

const statusStyle: Record<string, string> = {
  new: "bg-sky-100 text-sky-900",
  requested: "bg-amber-100 text-amber-900",
  pending_payment: "bg-amber-100 text-amber-900",
  confirmed: "bg-green-100 text-green-900",
  cancelled: "bg-gray-200 text-gray-700",
  expired: "bg-gray-200 text-gray-700",
};

const FILTERS = [
  ["", "All"],
  ["action", "Needs action"],
  ["confirmed", "Confirmed"],
  ["new", "Enquiries"],
  ["cancelled", "Cancelled"],
] as const;

export default async function BookingsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "" } = await searchParams;
  const [all, rooms] = await Promise.all([getBookings(), getRooms({ includeInactive: true })]);
  const roomsWithCal = await Promise.all(
    rooms.map(async (r) => ({
      id: r.id,
      name: r.nameEn,
      quantity: r.quantity,
      maxGuests: r.maxGuests,
      maxExtraGuests: r.maxExtraGuests ?? 0,
      extraGuestPrice: r.extraGuestPrice ?? 0,
      pricePerNight: r.pricePerNight,
      calendar: await roomCalendar(r.id, r.quantity),
    })),
  );
  const today = todayIST();
  const now = new Date();

  // Treat lapsed payment holds as expired for display
  const rows = all.map((r) => ({
    ...r,
    status:
      r.booking.status === "pending_payment" && (!r.booking.holdExpiresAt || r.booking.holdExpiresAt < now)
        ? "expired"
        : r.booking.status,
  }));
  const match = (s: string, f: string) =>
    f === "" ||
    (f === "action" && (s === "requested" || s === "new")) ||
    (f === "cancelled" && (s === "cancelled" || s === "expired")) ||
    s === f;
  const list = rows.filter((r) => match(r.status, status));
  const paidTotal = all.reduce((sum, r) => sum + (r.booking.paidAt ? r.booking.amount : 0), 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl text-palm-dark">Bookings · बुकिंग</h1>
        <p className="rounded-full bg-card px-4 py-2 text-sm ring-1 ring-line">
          Online payments received: <b>₹{(paidTotal / 100).toLocaleString("en-IN")}</b>
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {FILTERS.map(([f, label]) => (
          <a
            key={f}
            href={f ? `/admin?status=${f}` : "/admin"}
            className={`rounded-full px-3 py-1.5 font-semibold ring-1 ring-line ${status === f ? "bg-palm text-white" : "bg-card"}`}
          >
            {label} ({rows.filter((r) => match(r.status, f)).length})
          </a>
        ))}
      </div>

      <AdminBookingForm rooms={roomsWithCal} today={today} />

      {list.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-line bg-card p-10 text-center text-ink-soft">
          No bookings here · इथे बुकिंग नाही
        </p>
      ) : (
        <div className="mt-6 grid gap-4">
          {list.map(({ booking: b, roomName, eventName, status: st }) => (
            <article key={b.id} className="rounded-2xl bg-card p-5 ring-1 ring-line">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">
                    #{b.id} · {b.name}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[st]}`}>
                      {st.replace("_", " ")}
                    </span>
                    {b.paidAt && <span className="ml-2 rounded-full bg-green-700 px-2 py-0.5 text-xs font-semibold text-white">PAID</span>}
                  </p>
                  <p className="font-medium">
                    {roomName ? `🛏️ ${roomName}${b.units > 1 ? ` × ${b.units}` : ""}` : b.kind === "event" ? `🎉 ${eventName ?? "Event"}` : "🌴 Day visit"}
                  </p>
                  <p className="text-ink-soft">
                    {b.checkIn}
                    {b.checkOut !== b.checkIn ? ` → ${b.checkOut}` : ""} · {b.adults} adults, {b.children} children
                    {b.amount > 0 && ` · ₹${(b.amount / 100).toLocaleString("en-IN")}`}
                  </p>
                  {b.message && <p className="mt-2 whitespace-pre-line">“{b.message}”</p>}
                  <p className="mt-2 text-xs text-ink-soft">
                    {b.source} · received {b.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                    {b.razorpayPaymentId && ` · payment ${b.razorpayPaymentId}`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:+91${b.phone}`} className="btn btn-ghost !px-3 !py-1.5 text-sm text-palm">
                    📞 {b.phone}
                  </a>
                  <a
                    href={whatsappLink(`Namaskar ${b.name}! Regarding your booking #${b.id} (${b.checkIn}) at Samruddh Kokan Agro Tourism.`, b.phone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-green !px-3 !py-1.5 text-sm"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                {(["confirmed", "cancelled"] as const)
                  .filter((s) => s !== st)
                  .map((s) => (
                    <form key={s} action={setBookingStatus}>
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="status" value={s} />
                      <button className="rounded-full bg-sand-2 px-3 py-1.5 text-sm font-semibold hover:bg-line">
                        {s === "confirmed" ? "✓ Confirm" : "✕ Cancel"}
                      </button>
                    </form>
                  ))}
                <form action={deleteBooking} className="ml-auto">
                  <input type="hidden" name="id" value={b.id} />
                  <button className="rounded-full px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50">Delete</button>
                </form>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
