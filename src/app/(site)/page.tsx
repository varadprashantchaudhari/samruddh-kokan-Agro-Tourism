import Image from "next/image";
import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { getGallery, getRooms, getSettings, getUpcomingEvents } from "@/lib/data";
import { site, whatsappLink } from "@/lib/site";
import { EventCard, GalleryGrid, KokanScene, SectionTitle } from "@/components/ui";

export default async function Home() {
  const { lang, t } = await getDict();
  const [events, photos, rooms, settings] = await Promise.all([
    getUpcomingEvents(3),
    getGallery(8),
    getRooms(),
    getSettings(),
  ]);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:py-16 lg:grid-cols-2">
          <div>
            <p className="font-semibold uppercase tracking-wider text-laterite">{t.hero.kicker}</p>
            <h1 className="mt-3 text-4xl leading-tight text-palm-dark sm:text-5xl lg:text-[3.4rem]">
              {t.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">{t.hero.subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/rooms" className="btn btn-primary text-lg">
                {t.hero.cta}
              </Link>
              <a
                href={whatsappLink(lang === "mr" ? "नमस्कार! मला मुक्कामाबद्दल माहिती हवी आहे." : "Hello! I'd like to know about a stay.")}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-green text-lg"
              >
                {t.hero.cta2}
              </a>
            </div>
            <a
              href={site.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 text-ink-soft hover:text-ink"
            >
              <span className="text-gold">★★★★★</span>
              <span className="font-semibold text-ink">{site.rating.toFixed(1)}</span>
              <span>· {site.reviewCount} {t.hero.reviews}</span>
            </a>
          </div>
          {settings.heroPhoto ? (
            <div className="relative aspect-[10/7] overflow-hidden rounded-[28px] shadow-xl">
              <Image src={settings.heroPhoto} alt={site.nameEn} fill priority className="object-cover" sizes="(min-width: 1024px) 50vw, 100vw" />
            </div>
          ) : (
            <KokanScene className="w-full drop-shadow-xl" />
          )}
        </div>
      </section>

      {/* About */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-10 rounded-3xl bg-card p-8 shadow-sm ring-1 ring-line sm:p-12 lg:grid-cols-2">
          <div>
            <SectionTitle title={t.about.title} />
            {settings.ownerPhoto && (
              <div className="mt-8 flex items-center gap-4">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full ring-4 ring-sand-2">
                  <Image src={settings.ownerPhoto} alt={lang === "mr" ? settings.ownerNameMr : settings.ownerNameEn} fill className="object-cover" sizes="96px" />
                </div>
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-laterite">{t.owner.title}</p>
                  <p className="font-display text-2xl text-palm-dark">{lang === "mr" ? settings.ownerNameMr : settings.ownerNameEn}</p>
                </div>
              </div>
            )}
            {(lang === "mr" ? settings.ownerBioMr : settings.ownerBioEn) && (
              <p className="mt-4 whitespace-pre-line text-ink-soft">{lang === "mr" ? settings.ownerBioMr : settings.ownerBioEn}</p>
            )}
          </div>
          <div>
            <p className="text-lg text-ink-soft">{t.about.body}</p>
            <ul className="mt-6 space-y-3">
              {t.about.points.map((p) => (
                <li key={p} className="flex gap-3">
                  <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-palm text-sm text-white">✓</span>
                  <span className="font-medium">{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Experiences */}
      <section id="experiences" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14">
        <SectionTitle title={t.experiences.title} center />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {t.experiences.items.map((x) => (
            <div key={x.title} className="rounded-2xl border border-line bg-card p-6 transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="text-4xl">{x.icon}</div>
              <h3 className="mt-4 text-xl text-palm-dark">{x.title}</h3>
              <p className="mt-2 text-ink-soft">{x.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Stay teaser */}
      <section className="pattern-palm my-10 text-sand">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-[1fr_2fr] md:items-center">
          <div>
            <h2 className="text-3xl sm:text-4xl">{t.stay.title}</h2>
            <p className="mt-3 text-sand/85">{t.stay.subtitle}</p>
            <Link href="/rooms" className="btn btn-ghost mt-6 text-sand hover:bg-white/10">
              {t.rooms.search} →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {rooms.length
              ? rooms.slice(0, 3).map((r) => (
                  <Link key={r.id} href={`/rooms/${r.id}`} className="overflow-hidden rounded-2xl bg-white/10 ring-1 ring-white/15 transition hover:bg-white/15">
                    <div className="relative aspect-[4/3] bg-black/10">
                      {r.photos[0] ? (
                        <Image src={r.photos[0]} alt="" fill className="object-cover" sizes="(min-width: 640px) 22vw, 100vw" />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center text-4xl">🏡</span>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="text-lg">{lang === "mr" ? r.nameMr : r.nameEn}</h3>
                      <p className="mt-1 text-sm text-sand/80">
                        ₹{r.pricePerNight.toLocaleString("en-IN")} {t.rooms.perNight}
                      </p>
                    </div>
                  </Link>
                ))
              : t.stay.options.map((o) => (
                  <div key={o.title} className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15">
                    <h3 className="text-lg">{o.title}</h3>
                    <p className="mt-2 text-sm text-sand/80">{o.body}</p>
                  </div>
                ))}
          </div>
        </div>
      </section>

      {/* Events */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle title={t.events.title} subtitle={t.events.subtitle} />
          <Link href="/events" className="font-semibold text-laterite hover:underline">
            {t.events.all} →
          </Link>
        </div>
        {events.length ? (
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {events.map((ev) => (
              <EventCard key={ev.id} ev={ev} lang={lang} bookLabel={t.events.book} />
            ))}
          </div>
        ) : (
          <p className="mt-8 rounded-2xl border border-dashed border-line bg-card p-8 text-center text-ink-soft">
            {t.events.empty}
          </p>
        )}
      </section>

      {/* Gallery */}
      {photos.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-14">
          <SectionTitle title={t.gallery.title} />
          <div className="mt-10">
            <GalleryGrid images={photos} lang={lang} />
          </div>
        </section>
      )}

      {/* Reviews */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <SectionTitle title={t.reviews.title} center />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {t.reviews.items.map((r) => (
            <blockquote key={r} className="rounded-2xl bg-card p-6 ring-1 ring-line">
              <p className="text-gold">★★★★★</p>
              <p className="mt-3 text-lg">“{r}”</p>
              <p className="mt-3 text-sm text-ink-soft">Google review</p>
            </blockquote>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-laterite p-8 text-white sm:flex-row sm:items-center sm:p-12">
          <div>
            <h2 className="text-3xl">{t.hero.cta}</h2>
            <p className="mt-2 text-white/85">{t.rooms.subtitle}</p>
          </div>
          <Link href="/rooms" className="btn bg-white text-laterite hover:bg-sand">
            {t.nav.book}
          </Link>
        </div>
      </section>
    </>
  );
}
