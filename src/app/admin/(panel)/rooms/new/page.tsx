import Link from "next/link";
import { createRoom } from "../../../actions";
import { RoomForm } from "../../RoomForm";

export default function NewRoom() {
  return (
    <>
      <Link href="/admin/rooms" className="text-sm font-semibold text-laterite">← Rooms</Link>
      <h1 className="mb-6 mt-2 text-3xl text-palm-dark">Add room · नवीन रूम</h1>
      <RoomForm action={createRoom} withPhotos submitLabel="Save room · सेव्ह करा" />
    </>
  );
}
