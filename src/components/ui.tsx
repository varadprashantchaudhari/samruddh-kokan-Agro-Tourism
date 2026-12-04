import Image from "next/image";
import Link from "next/link";
import type { Event, GalleryImage } from "@/lib/db/schema";
import type { Lang } from "@/lib/i18n";

export function SectionTitle({ title, subtitle, center }: { title: string; subtitle?: string; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <h2 className="text-3xl text-palm-dark sm:text-4xl">{title}</h2>
      <div className={`mt-3 h-1 w-16 rounded bg-laterite ${center ? "mx-auto" : ""}`} />
      {subtitle && <p className="mt-4 text-lg text-ink-soft">{subtitle}</p>}
    </div>
  );
}

export function PageHero({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <section className="pattern-palm text-sand">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:py-20">
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
        {subtitle && <p className="mt-4 max-w-2xl text-lg text-sand/85">{subtitle}</p>}
      </div>
    </section>
  );
}

export function formatDate(d: string, lang: Lang) {
  return new Date(d + "T00:00:00").toLocaleDateString(lang === "mr" ? "mr-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function EventCard({ ev, lang, bookLabel }: { ev: Event; lang: Lang; bookLabel: string }) {
  const title = lang === "mr" ? ev.titleMr : ev.titleEn;
  const desc = lang === "mr" ? ev.descriptionMr : ev.descriptionEn;
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
      <div className="relative aspect-[16/10] pattern-palm">
        {ev.imageUrl ? (
          <Image src={ev.imageUrl} alt={title} fill className="object-cover" sizes="(min-width: 768px) 33vw, 100vw" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-5xl">🎉</span>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-sand px-3 py-1 text-sm font-semibold text-laterite">
          {formatDate(ev.startDate, lang)}
          {ev.endDate && ev.endDate !== ev.startDate ? ` – ${formatDate(ev.endDate, lang)}` : ""}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-xl text-palm-dark">{title}</h3>
        {desc && <p className="mt-2 flex-1 whitespace-pre-line text-ink-soft">{desc}</p>}
        <div className="mt-4 flex items-center justify-between gap-3">
          {ev.price ? <span className="font-semibold text-ink">{ev.price}</span> : <span />}
          <Link href={`/book?kind=event&event=${ev.id}`} className="btn btn-primary !px-4 !py-2 text-sm">
            {bookLabel}
          </Link>
        </div>
      </div>
    </article>
  );
}

export function GalleryGrid({ images, lang }: { images: GalleryImage[]; lang: Lang }) {
  return (
    <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
      {images.map((img) => {
        const cap = (lang === "mr" ? img.captionMr : img.captionEn) ?? "";
        return (
          <figure key={img.id} className="mb-3 break-inside-avoid overflow-hidden rounded-xl bg-sand-2">
            <Image
              src={img.url}
              alt={cap || "Samruddh Kokan"}
              width={600}
              height={450}
              className="h-auto w-full"
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            />
            {cap && <figcaption className="px-3 py-2 text-sm text-ink-soft">{cap}</figcaption>}
          </figure>
        );
      })}
    </div>
  );
}

/** Illustrated Kokan scene used where no photo is available yet. */
export function KokanScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 420" className={className} role="img" aria-label="Kokan farm illustration">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6c98a" />
          <stop offset="1" stopColor="#fbe8c8" />
        </linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a8396" />
          <stop offset="1" stopColor="#1d6f80" />
        </linearGradient>
      </defs>
      <rect width="600" height="420" rx="28" fill="url(#sky)" />
      <circle cx="430" cy="130" r="48" fill="#e9893f" opacity="0.9" />
      <path d="M0 230 Q150 170 300 215 T600 200 V420 H0Z" fill="#5f8a55" opacity="0.55" />
      <rect x="0" y="235" width="600" height="40" fill="url(#sea)" />
      <path d="M0 270 Q150 250 300 268 T600 262 V420 H0Z" fill="#3d6b42" />
      <path d="M0 330 Q200 300 400 325 T600 318 V420 H0Z" fill="#2f5d3a" />
      {/* paddy rows */}
      {[350, 370, 390, 410].map((y) => (
        <path key={y} d={`M20 ${y} Q300 ${y - 14} 580 ${y}`} stroke="#9cc06b" strokeWidth="3" fill="none" opacity="0.6" />
      ))}
      {/* house */}
      <g transform="translate(250 255)">
        <rect x="0" y="22" width="90" height="48" fill="#c7643f" />
        <path d="M-12 26 L45 -8 L102 26Z" fill="#7a2f1d" />
        <rect x="36" y="40" width="18" height="30" fill="#4a2a1a" />
        <rect x="10" y="36" width="16" height="14" fill="#f6d9a4" />
        <rect x="64" y="36" width="16" height="14" fill="#f6d9a4" />
      </g>
      {/* palms */}
      {[
        [90, 300, 1],
        [150, 290, 0.8],
        [470, 300, 1.1],
        [530, 315, 0.85],
      ].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 0 Q-6 -60 6 -120" stroke="#6b4a2b" strokeWidth="7" fill="none" strokeLinecap="round" />
          <g transform="translate(6 -120)" fill="#2f5d3a">
            <path d="M0 0 Q-40 -20 -70 10 Q-35 -5 0 0Z" />
            <path d="M0 0 Q40 -25 72 6 Q35 -8 0 0Z" />
            <path d="M0 0 Q-20 -45 -50 -50 Q-15 -30 0 0Z" />
            <path d="M0 0 Q25 -45 55 -45 Q20 -28 0 0Z" />
            <path d="M0 0 Q-35 10 -45 45 Q-25 15 0 0Z" />
            <path d="M0 0 Q35 10 48 42 Q25 15 0 0Z" />
            <circle cx="-3" cy="6" r="5" fill="#8a5a2b" />
            <circle cx="5" cy="7" r="5" fill="#8a5a2b" />
          </g>
        </g>
      ))}
    </svg>
  );
}
