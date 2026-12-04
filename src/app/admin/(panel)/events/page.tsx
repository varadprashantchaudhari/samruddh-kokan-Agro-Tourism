import Image from "next/image";
import { getAllEvents } from "@/lib/data";
import { createEvent, deleteEvent, toggleEvent } from "../../actions";
import { SubmitButton } from "../SubmitButton";

export default async function EventsAdmin() {
  const events = await getAllEvents();
  return (
    <>
      <h1 className="text-3xl text-palm-dark">Events · कार्यक्रम</h1>

      <form action={createEvent} className="mt-6 grid gap-4 rounded-2xl bg-card p-6 ring-1 ring-line sm:grid-cols-2">
        <h2 className="text-xl text-palm-dark sm:col-span-2">Add event · नवीन कार्यक्रम</h2>
        <L label="Title (English) *"><input name="titleEn" required /></L>
        <L label="शीर्षक (मराठी)"><input name="titleMr" /></L>
        <L label="Description (English)"><textarea name="descriptionEn" rows={3} /></L>
        <L label="वर्णन (मराठी)"><textarea name="descriptionMr" rows={3} /></L>
        <L label="Start date *"><input name="startDate" type="date" required /></L>
        <L label="End date"><input name="endDate" type="date" /></L>
        <L label="Price (e.g. ₹1500 / person)"><input name="price" /></L>
        <L label="Photo (max 4 MB)"><input name="image" type="file" accept="image/*" /></L>
        <SubmitButton className="sm:col-span-2">Add event</SubmitButton>
      </form>

      <div className="mt-8 grid gap-4">
        {events.map((ev) => (
          <article key={ev.id} className="flex flex-wrap items-center gap-4 rounded-2xl bg-card p-4 ring-1 ring-line">
            <div className="pattern-palm relative h-20 w-28 shrink-0 overflow-hidden rounded-lg">
              {ev.imageUrl && <Image src={ev.imageUrl} alt="" fill className="object-cover" sizes="112px" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {ev.titleEn} <span className="text-ink-soft">· {ev.titleMr}</span>
              </p>
              <p className="text-sm text-ink-soft">
                {ev.startDate}
                {ev.endDate ? ` → ${ev.endDate}` : ""} {ev.price ? `· ${ev.price}` : ""} ·{" "}
                {ev.published ? "Published" : "Hidden"}
              </p>
            </div>
            <form action={toggleEvent}>
              <input type="hidden" name="id" value={ev.id} />
              <input type="hidden" name="published" value={String(ev.published)} />
              <button className="rounded-full bg-sand-2 px-3 py-1.5 text-sm font-semibold hover:bg-line">
                {ev.published ? "Hide" : "Publish"}
              </button>
            </form>
            <form action={deleteEvent}>
              <input type="hidden" name="id" value={ev.id} />
              <button className="rounded-full px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50">Delete</button>
            </form>
          </article>
        ))}
        {events.length === 0 && <p className="text-ink-soft">No events yet.</p>}
      </div>
    </>
  );
}

function L({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}
