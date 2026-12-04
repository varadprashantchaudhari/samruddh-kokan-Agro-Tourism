import { getDict } from "@/lib/i18n";
import { getUpcomingEvents } from "@/lib/data";
import { EventCard, PageHero } from "@/components/ui";

export const metadata = { title: "Events" };

export default async function EventsPage() {
  const { lang, t } = await getDict();
  const events = await getUpcomingEvents();
  return (
    <>
      <PageHero title={t.events.title} subtitle={t.events.subtitle} />
      <section className="mx-auto max-w-6xl px-4 py-14">
        {events.length ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <EventCard key={ev.id} ev={ev} lang={lang} bookLabel={t.events.book} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line bg-card p-10 text-center text-lg text-ink-soft">
            {t.events.empty}
          </p>
        )}
      </section>
    </>
  );
}
