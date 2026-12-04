import Link from "next/link";
import { notFound } from "next/navigation";
import { getDict } from "@/lib/i18n";
import { getRoom } from "@/lib/data";
import { getCustomer } from "@/lib/customer";
import { DATE_RE, roomCalendar, todayIST } from "@/lib/availability";
import { razorpayEnabled } from "@/lib/razorpay";
import { site } from "@/lib/site";
import { RoomPhotos } from "@/components/RoomPhotos";
import { RoomBookingWidget } from "@/components/RoomBookingWidget";

export default async function RoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ checkIn?: string; checkOut?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const room = await getRoom(Number(id));
  if (!room) notFound();

  const { lang, t } = await getDict();
  const [customer, cal] = await Promise.all([getCustomer(), roomCalendar(room.id, room.quantity)]);
  const name = lang === "mr" ? room.nameMr : room.nameEn;
  const desc = lang === "mr" ? room.descriptionMr : room.descriptionEn;
  const amenities = (lang === "mr" ? room.amenitiesMr || room.amenitiesEn : room.amenitiesEn)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const self = `/rooms/${room.id}${sp.checkIn ? `?checkIn=${sp.checkIn}&checkOut=${sp.checkOut ?? ""}` : ""}`;

  // Group the calendar into months for display
  const months = new Map<string, typeof cal>();
  for (const d of cal) {
    const k = d.date.slice(0, 7);
    months.set(k, [...(months.get(k) ?? []), d]);
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/rooms" className="text-sm font-semibold text-laterite hover:underline">
        ← {t.nav.rooms}
      </Link>
      <h1 className="mt-3 text-4xl text-palm-dark">{name}</h1>
      <p className="mt-1 text-ink-soft">
        {t.rooms.upTo} {room.maxGuests + (room.maxExtraGuests ?? 0)} {t.rooms.persons}
        {(room.maxExtraGuests ?? 0) > 0 && (
          <span className="ml-2 text-sm">
            ({room.maxGuests} included{(room.extraGuestPrice ?? 0) > 0 ? `, +₹${room.extraGuestPrice}/extra guest/night` : ""})
          </span>
        )}
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-8">
          <RoomPhotos photos={room.photos} alt={name} />
          {desc && <p className="whitespace-pre-line text-lg text-ink-soft">{desc}</p>}
          {amenities.length > 0 && (
            <div>
              <h2 className="text-2xl text-palm-dark">{t.rooms.amenities}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {amenities.map((a) => (
                  <li key={a} className="rounded-full bg-card px-3 py-1.5 text-sm ring-1 ring-line">
                    ✓ {a}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h2 className="text-2xl text-palm-dark">{t.rooms.calendar}</h2>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-ink-soft">
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-green-200" /> {t.rooms.legendFree}</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-amber-200" /> {t.rooms.legendFew}</span>
              <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-gray-300" /> {t.rooms.legendFull}</span>
            </div>
            <div className="mt-4 grid gap-6 sm:grid-cols-2">
              {[...months.entries()].slice(0, 2).map(([month, days]) => {
                const first = new Date(month + "-01T00:00:00Z");
                const pad = first.getUTCDay();
                const allDays: ({ date: string; free: number } | null)[] = [];
                const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
                const byDate = new Map(days.map((d) => [d.date, d]));
                for (let i = 0; i < pad; i++) allDays.push(null);
                for (let d = 1; d <= lastDay; d++) {
                  const key = `${month}-${String(d).padStart(2, "0")}`;
                  allDays.push(byDate.get(key) ?? { date: key, free: -1 });
                }
                return (
                  <div key={month} className="rounded-2xl bg-card p-4 ring-1 ring-line">
                    <p className="mb-3 font-semibold">
                      {first.toLocaleDateString(lang === "mr" ? "mr-IN" : "en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}
                    </p>
                    <div className="grid grid-cols-7 gap-1 text-center text-sm">
                      {allDays.map((d, i) =>
                        d === null ? (
                          <span key={i} />
                        ) : (
                          <span
                            key={d.date}
                            title={d.free >= 0 ? `${d.free} free` : ""}
                            className={`rounded-md py-1.5 ${
                              d.free < 0
                                ? "text-ink-soft/40"
                                : d.free === 0
                                  ? "bg-gray-300 text-gray-600 line-through"
                                  : d.free < room.quantity
                                    ? "bg-amber-200"
                                    : "bg-green-200"
                            }`}
                          >
                            {Number(d.date.slice(8))}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <RoomBookingWidget
            t={t.rooms}
            roomId={room.id}
            price={room.pricePerNight}
            maxGuests={room.maxGuests}
            maxExtraGuests={room.maxExtraGuests ?? 0}
            extraGuestPrice={room.extraGuestPrice ?? 0}
            quantity={room.quantity}
            loggedIn={Boolean(customer)}
            online={razorpayEnabled()}
            today={todayIST()}
            initial={{
              checkIn: sp.checkIn && DATE_RE.test(sp.checkIn) ? sp.checkIn : undefined,
              checkOut: sp.checkOut && DATE_RE.test(sp.checkOut) ? sp.checkOut : undefined,
            }}
            brand={site.nameEn}
            loginHref={`/login?next=${encodeURIComponent(self)}`}
          />
        </aside>
      </div>
    </section>
  );
}
