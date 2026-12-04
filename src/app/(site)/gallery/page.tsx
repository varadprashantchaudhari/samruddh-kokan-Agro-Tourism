import { getDict } from "@/lib/i18n";
import { getGallery } from "@/lib/data";
import { GalleryGrid, PageHero } from "@/components/ui";

export const metadata = { title: "Gallery" };

export default async function GalleryPage() {
  const { lang, t } = await getDict();
  const photos = await getGallery();
  return (
    <>
      <PageHero title={t.gallery.title} />
      <section className="mx-auto max-w-6xl px-4 py-14">
        {photos.length ? (
          <GalleryGrid images={photos} lang={lang} />
        ) : (
          <p className="rounded-2xl border border-dashed border-line bg-card p-10 text-center text-lg text-ink-soft">
            {t.gallery.empty}
          </p>
        )}
      </section>
    </>
  );
}
