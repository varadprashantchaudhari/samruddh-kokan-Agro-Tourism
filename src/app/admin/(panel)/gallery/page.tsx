import Image from "next/image";
import { getGallery } from "@/lib/data";
import { addGalleryImages, deleteGalleryImage } from "../../actions";
import { SubmitButton } from "../SubmitButton";

export default async function GalleryAdmin() {
  const photos = await getGallery();
  const blobReady = Boolean(process.env.BLOB_READ_WRITE_TOKEN) || process.env.NODE_ENV !== "production";
  return (
    <>
      <h1 className="text-3xl text-palm-dark">Gallery · फोटो</h1>

      {!blobReady && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-amber-900">
          Photo storage not connected (BLOB_READ_WRITE_TOKEN missing). Uploads won&apos;t work yet.
        </p>
      )}

      <form action={addGalleryImages} className="mt-6 grid gap-4 rounded-2xl bg-card p-6 ring-1 ring-line sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-sm font-semibold">Photos (each under 4 MB, total under 4.5 MB per upload)</span>
          <input name="images" type="file" accept="image/*" multiple required />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Caption (English)</span>
          <input name="captionEn" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">मथळा (मराठी)</span>
          <input name="captionMr" />
        </label>
        <SubmitButton className="sm:col-span-2">Upload</SubmitButton>
      </form>

      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map((p) => (
          <figure key={p.id} className="overflow-hidden rounded-xl bg-card ring-1 ring-line">
            <div className="relative aspect-[4/3]">
              <Image src={p.url} alt={p.captionEn ?? ""} fill className="object-cover" sizes="25vw" />
            </div>
            <figcaption className="flex items-center justify-between gap-2 p-2 text-sm">
              <span className="truncate text-ink-soft">{p.captionEn ?? "—"}</span>
              <form action={deleteGalleryImage}>
                <input type="hidden" name="id" value={p.id} />
                <button className="font-semibold text-red-700">Delete</button>
              </form>
            </figcaption>
          </figure>
        ))}
      </div>
      {photos.length === 0 && <p className="mt-4 text-ink-soft">No photos yet.</p>}
    </>
  );
}
