import { getDict } from "@/lib/i18n";
import { site, whatsappLink } from "@/lib/site";
import { PageHero } from "@/components/ui";

export const metadata = { title: "Contact" };

export default async function ContactPage() {
  const { lang, t } = await getDict();
  return (
    <>
      <PageHero title={t.contact.title} />
      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-2">
        <div className="space-y-6">
          <div className="rounded-2xl bg-card p-6 ring-1 ring-line">
            <p className="text-lg">{lang === "mr" ? site.addressMr : site.addressEn}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={`tel:${site.phoneTel}`} className="btn btn-primary">
                📞 {t.contact.call}
              </a>
              <a href={whatsappLink("Namaskar!")} target="_blank" rel="noopener noreferrer" className="btn btn-green">
                WhatsApp
              </a>
              <a href={site.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost text-palm">
                📍 {t.contact.directions}
              </a>
            </div>
            <p className="mt-4 text-ink-soft">{site.phoneDisplay}</p>
          </div>
          <div className="rounded-2xl bg-card p-6 ring-1 ring-line">
            <h2 className="text-2xl text-palm-dark">{t.contact.reach}</h2>
            <p className="mt-3 text-ink-soft">{t.contact.reachBody}</p>
          </div>
        </div>
        <iframe
          title="Map"
          src={site.mapsEmbed}
          className="min-h-[360px] w-full rounded-2xl border-0 ring-1 ring-line"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </section>
    </>
  );
}
