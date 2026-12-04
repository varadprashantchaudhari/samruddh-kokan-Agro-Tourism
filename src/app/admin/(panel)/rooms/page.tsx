import Image from "next/image";
import Link from "next/link";
import { getRooms } from "@/lib/data";
import { roomCalendar } from "@/lib/availability";

export default async function RoomsAdmin() {
  const rooms = await getRooms({ includeInactive: true });
  const cals = await Promise.all(rooms.map((r) => roomCalendar(r.id, r.quantity, 14)));
  const days = cals[0]?.map((d) => d.date) ?? [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl text-palm-dark">Rooms · रूम्स</h1>
        <Link href="/admin/rooms/new" className="btn btn-primary">
          + Add room · नवीन रूम
        </Link>
      </div>

      {rooms.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-line bg-card p-10 text-center text-ink-soft">
          No rooms yet. Add your first room with photos and price. · अजून रूम नाहीत.
        </p>
      ) : (
        <>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {rooms.map((r) => (
              <Link key={r.id} href={`/admin/rooms/${r.id}`} className="flex gap-4 rounded-2xl bg-card p-4 ring-1 ring-line hover:ring-palm">
                <div className="pattern-palm relative h-24 w-32 shrink-0 overflow-hidden rounded-lg">
                  {r.photos[0] && <Image src={r.photos[0]} alt="" fill className="object-cover" sizes="128px" />}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">
                    {r.nameEn} <span className="text-ink-soft">· {r.nameMr}</span>
                  </p>
                  <p className="text-sm text-ink-soft">
                    ₹{r.pricePerNight.toLocaleString("en-IN")} / night · {r.quantity} room(s) · up to {r.maxGuests} guests
                  </p>
                  <p className="text-sm text-ink-soft">{r.photos.length} photo(s)</p>
                  {!r.active && <span className="mt-1 inline-block rounded-full bg-gray-200 px-2 py-0.5 text-xs">Hidden</span>}
                </div>
              </Link>
            ))}
          </div>

          <h2 className="mt-10 text-2xl text-palm-dark">Next 14 days · पुढील १४ दिवस (rooms free)</h2>
          <div className="mt-3 overflow-x-auto rounded-2xl bg-card ring-1 ring-line">
            <table className="w-full text-center text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className="p-2 text-left">Room</th>
                  {days.map((d) => (
                    <th key={d} className="p-2 font-medium text-ink-soft">
                      {new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rooms.map((r, i) => (
                  <tr key={r.id} className="border-b border-line/60 last:border-0">
                    <td className="whitespace-nowrap p-2 text-left font-semibold">{r.nameEn}</td>
                    {cals[i].map((d) => (
                      <td key={d.date} className="p-1">
                        <span
                          className={`block rounded py-1 font-semibold ${
                            d.free === 0 ? "bg-gray-300 text-gray-600" : d.free < r.quantity ? "bg-amber-200" : "bg-green-200"
                          }`}
                        >
                          {d.free}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
