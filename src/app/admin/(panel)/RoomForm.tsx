import type { Room } from "@/lib/db/schema";
import { SubmitButton } from "./SubmitButton";

function L({ label, hint, children, wide }: { label: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-soft">{hint}</span>}
    </label>
  );
}

export function RoomForm({
  action,
  room,
  withPhotos,
  submitLabel,
}: {
  action: (f: FormData) => Promise<void>;
  room?: Room;
  withPhotos?: boolean;
  submitLabel: string;
}) {
  return (
    <form action={action} className="grid gap-4 rounded-2xl bg-card p-6 ring-1 ring-line sm:grid-cols-2">
      {room && <input type="hidden" name="id" value={room.id} />}
      <L label="Room name (English) *">
        <input name="nameEn" required defaultValue={room?.nameEn} placeholder="Family Room" />
      </L>
      <L label="रूमचे नाव (मराठी)">
        <input name="nameMr" defaultValue={room?.nameMr} placeholder="फॅमिली रूम" />
      </L>
      <L label="Description (English)">
        <textarea name="descriptionEn" rows={4} defaultValue={room?.descriptionEn} />
      </L>
      <L label="वर्णन (मराठी)">
        <textarea name="descriptionMr" rows={4} defaultValue={room?.descriptionMr} />
      </L>
      <L label="Amenities (English)" hint="Comma separated: AC, Attached bathroom, Hot water">
        <input name="amenitiesEn" defaultValue={room?.amenitiesEn} />
      </L>
      <L label="सुविधा (मराठी)" hint="स्वल्पविरामाने: एसी, अटॅच बाथरूम, गरम पाणी">
        <input name="amenitiesMr" defaultValue={room?.amenitiesMr} />
      </L>
      <L label="Room price per night (₹) · रूम दर प्रति रात्र *" hint="Charge is per room (not per person)">
        <input name="pricePerNight" type="number" min={1} required defaultValue={room?.pricePerNight} />
      </L>
      <L label="Included guests per room · रूममध्ये समाविष्ट पाहुणे" hint="Guests included in base room price">
        <input name="maxGuests" type="number" min={1} defaultValue={room?.maxGuests ?? 2} />
      </L>
      <L
        label="Max extra guests per room · अतिरिक्त पाहुणे (मर्यादा)"
        hint="e.g. 2 (if a 3-guest room can fit up to 5 people)"
      >
        <input name="maxExtraGuests" type="number" min={0} defaultValue={room?.maxExtraGuests ?? 0} />
      </L>
      <L
        label="Extra guest charge / night (₹) · अतिरिक्त पाहुणा दर"
        hint="Charged per extra person above included guests"
      >
        <input name="extraGuestPrice" type="number" min={0} defaultValue={room?.extraGuestPrice ?? 0} />
      </L>
      <L label="How many rooms of this type · अशा किती रूम्स" hint="Availability is calculated from this number">
        <input name="quantity" type="number" min={1} defaultValue={room?.quantity ?? 1} />
      </L>
      <L label="Display order" hint="Lower numbers show first">
        <input name="sortOrder" type="number" defaultValue={room?.sortOrder ?? 0} />
      </L>
      {withPhotos && (
        <L label="Photos · फोटो (each under 4 MB)" wide>
          <input name="photos" type="file" accept="image/*" multiple />
        </L>
      )}
      <label className="flex items-center gap-2 sm:col-span-2">
        <input name="active" type="checkbox" defaultChecked={room?.active ?? true} className="!w-auto" />
        <span className="font-semibold">Show on website · वेबसाइटवर दाखवा</span>
      </label>
      <SubmitButton className="sm:col-span-2">{submitLabel}</SubmitButton>
    </form>
  );
}
