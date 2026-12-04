import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRoom } from "@/lib/data";
import { deleteRoom, deleteRoomPhoto, updateRoom, uploadRoomPhotos } from "../../../actions";
import { RoomForm } from "../../RoomForm";
import { SubmitButton } from "../../SubmitButton";

export default async function EditRoom({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const room = await getRoom(Number(id), true);
  if (!room) notFound();

  return (
    <>
      <Link href="/admin/rooms" className="text-sm font-semibold text-laterite">← Rooms</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-palm-dark">{room.nameEn}</h1>
        <Link href={`/rooms/${room.id}`} target="_blank" className="text-sm font-semibold text-palm hover:underline">
          View on site ↗
        </Link>
      </div>

      <section className="mb-8 rounded-2xl bg-card p-6 ring-1 ring-line">
        <h2 className="text-xl text-palm-dark">Photos · फोटो</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {room.photoRows.map((p) => (
            <figure key={p.id} className="overflow-hidden rounded-lg ring-1 ring-line">
              <div className="relative aspect-[4/3]">
                <Image src={p.url} alt="" fill className="object-cover" sizes="25vw" />
              </div>
              <form action={deleteRoomPhoto} className="p-1.5 text-right">
                <input type="hidden" name="id" value={p.id} />
                <button className="text-sm font-semibold text-red-700">Delete</button>
              </form>
            </figure>
          ))}
          {room.photoRows.length === 0 && <p className="col-span-full text-ink-soft">No photos yet.</p>}
        </div>
        <form action={uploadRoomPhotos} className="mt-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="roomId" value={room.id} />
          <label className="block min-w-60 flex-1">
            <span className="mb-1.5 block text-sm font-semibold">Add photos (each under 4 MB)</span>
            <input name="photos" type="file" accept="image/*" multiple required />
          </label>
          <SubmitButton>Upload</SubmitButton>
        </form>
      </section>

      <RoomForm action={updateRoom} room={room} submitLabel="Save changes · बदल सेव्ह करा" />

      <form action={deleteRoom} className="mt-8 text-right">
        <input type="hidden" name="id" value={room.id} />
        <button className="rounded-full px-4 py-2 text-sm font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50">
          Delete room permanently
        </button>
      </form>
    </>
  );
}
