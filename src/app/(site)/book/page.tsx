import { getDict } from "@/lib/i18n";
import { getUpcomingEvents } from "@/lib/data";
import { getCustomer } from "@/lib/customer";
import Link from "next/link";
import { site } from "@/lib/site";
import { PageHero } from "@/components/ui";
import { BookingForm } from "@/components/BookingForm";

export const metadata = { title: "Book" };

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; event?: string }>;
}) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const [events, customer] = await Promise.all([getUpcomingEvents(), getCustomer()]);
  const kind = sp.kind === "event" ? "event" : "day_visit";

  return (
    <>
      <PageHero title={t.book.title} subtitle={t.book.subtitle} />
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-[2fr_1fr]">
        <BookingForm
          t={t.book}
          events={events.map((e) => ({ id: e.id, title: lang === "mr" ? e.titleMr : e.titleEn }))}
          defaultKind={kind}
          defaultEvent={sp.event ? Number(sp.event) : undefined}
          prefill={customer ?? undefined}
        />
        <aside className="h-fit space-y-4 rounded-2xl bg-palm-dark p-6 text-sand">
          <p className="font-display text-2xl">{lang === "mr" ? site.nameMr : site.nameEn}</p>
          <p className="text-sand/85">{lang === "mr" ? site.addressMr : site.addressEn}</p>
          <Link href="/rooms" className="btn w-full bg-sand text-palm-dark hover:bg-white">
            🛏️ {t.nav.rooms} →
          </Link>
          <a href={`tel:${site.phoneTel}`} className="btn btn-ghost w-full text-sand hover:bg-white/10">
            📞 {site.phoneDisplay}
          </a>
        </aside>
      </section>
    </>
  );
}
