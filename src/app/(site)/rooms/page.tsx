import Image from "next/image";
import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { getRooms } from "@/lib/data";
import { DATE_RE, addDays, availabilityForRange, todayIST } from "@/lib/availability";
import { whatsappLink } from "@/lib/site";
import { PageHero } from "@/components/ui";

export const metadata = { title: "Rooms" };

export default async function RoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ checkIn?: string; checkOut?: string; guests?: string }>;
}) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const today = todayIST();
  const checkIn = sp.checkIn && DATE_RE.test(sp.checkIn) && sp.checkIn >= today ? sp.checkIn : "";
  const checkOut = checkIn && sp.checkOut && DATE_RE.test(sp.checkOut) && sp.checkOut > checkIn ? sp.checkOut : "";
  const guests = Math.max(1, Number(sp.guests) || 2);

  const rooms = await getRooms();
  const avail = checkIn && checkOut ? await availabilityForRange(checkIn, checkOut) : null;
  const qs = checkIn && checkOut ? `?checkIn=${checkIn}&checkOut=${checkOut}` : "";

  return (
    <>
      <PageHero title={t.rooms.title} subtitle={t.rooms.subtitle} />

      <section className="mx-auto -mt-8 max-w-6xl px-4">
        <form className="grid gap-3 rounded-2xl bg-card p-4 shadow-md ring-1 ring-line sm:grid-cols-[1fr_1fr_120px_auto] sm:items-end">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{t.rooms.checkIn}</span>
            <input type="date" name="checkIn" min={today} defaultValue={checkIn} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{t.rooms.checkOut}</span>
            <input type="date" name="checkOut" min={addDays(today, 1)} defaultValue={checkOut} required />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">{t.rooms.guests}</span>
            <input type="number" name="guests" min={1} max={50} defaultValue={guests} />
          </label>
          <button className="btn btn-primary">{t.rooms.search}</button>
        </form>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12">
        {!avail && <p className="mb-6 text-ink-soft">{t.rooms.pickDates}</p>}
        {rooms.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-card p-10 text-center">
            <p className="text-lg text-ink-soft">{t.rooms.empty}</p>
            <a href={whatsappLink("Namaskar! Room booking baddal mahiti havi ahe.")} className="btn btn-green mt-5" target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((r) => {
              const name = lang === "mr" ? r.nameMr : r.nameEn;
              const desc = lang === "mr" ? r.descriptionMr : r.descriptionEn;
              const left = avail?.get(r.id);
              const full = avail && (left ?? 0) === 0;
              return (
                <article key={r.id} className={`flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-sm ${full ? "opacity-70" : ""}`}>
                  <div className="pattern-palm relative aspect-[16/10]">
                    {r.photos[0] ? (
                      <Image src={r.photos[0]} alt={name} fill className="object-cover" sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" />
                    ) : (
                      <span className="absolute inset-0 grid place-items-center text-5xl">🏡</span>
                    )}
                    {avail && (
                      <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-sm font-semibold ${full ? "bg-gray-800 text-white" : "bg-palm text-white"}`}>
                        {full ? t.rooms.full : `${left} ${t.rooms.left}`}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="text-2xl text-palm-dark">{name}</h2>
                    <p className="mt-1 text-sm text-ink-soft">
                      {t.rooms.upTo} {r.maxGuests + (r.maxExtraGuests ?? 0)} {t.rooms.persons}
                      {(r.maxExtraGuests ?? 0) > 0 && (r.extraGuestPrice ?? 0) > 0 && (
                        <span> · +₹{r.extraGuestPrice}/extra</span>
                      )}
                    </p>
                    {desc && <p className="mt-3 line-clamp-3 flex-1 text-ink-soft">{desc}</p>}
                    <div className="mt-5 flex items-center justify-between gap-3">
                      <p className="text-xl font-semibold">
                        ₹{r.pricePerNight.toLocaleString("en-IN")}{" "}
                        <span className="text-sm font-normal text-ink-soft">{t.rooms.perNight}</span>
                      </p>
                      <Link href={`/rooms/${r.id}${qs}`} className="btn btn-primary !px-4 !py-2 text-sm">
                        {t.rooms.view}
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
