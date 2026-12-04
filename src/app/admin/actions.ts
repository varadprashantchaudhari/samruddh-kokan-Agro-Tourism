"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb, getNextId } from "@/lib/db";
import {
  checkPassword,
  createSession,
  destroySession,
  isAdmin,
  requestAdminOtp,
  verifyAdminOtpAndReset,
} from "@/lib/auth";
import { deleteImage, saveImage } from "@/lib/storage";
import { DATE_RE, holdRoom } from "@/lib/availability";
import { normalizePhone } from "@/lib/customer";
import { sendBookingEmails } from "@/lib/mailer";

async function guard() {
  if (!(await isAdmin())) throw new Error("Unauthorized");
}

function refresh() {
  revalidatePath("/", "layout");
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string, def = 0) => {
  const n = Number(str(f, k));
  return Number.isFinite(n) ? Math.trunc(n) : def;
};

// ---------------------------------------------------------------- session

export async function login(_prev: { error?: string }, form: FormData) {
  if (!(await checkPassword(str(form, "password")))) {
    return { error: "चुकीचा पासवर्ड / Wrong password" };
  }
  await createSession();
  redirect("/admin");
}

export type ResetOtpState = { ok?: boolean; step?: "otp"; email?: string; error?: string; message?: string };

export async function sendAdminResetOtp(_prev: ResetOtpState): Promise<ResetOtpState> {
  const res = await requestAdminOtp();
  if (!res.ok) return { error: res.error };
  return { ok: true, step: "otp", email: res.email, message: `OTP sent to ${res.email}` };
}

export async function resetAdminPassword(_prev: ResetOtpState, form: FormData): Promise<ResetOtpState> {
  const otp = str(form, "otp");
  const password = str(form, "password");
  const confirm = str(form, "confirmPassword");
  if (password !== confirm) {
    return { step: "otp", error: "Passwords do not match" };
  }
  const res = await verifyAdminOtpAndReset(otp, password);
  if (!res.ok) return { step: "otp", error: res.error };
  return { ok: true, message: "Password updated successfully. You can now log in." };
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

// ---------------------------------------------------------------- bookings

const STATUSES = ["new", "requested", "pending_payment", "confirmed", "cancelled", "expired"];

export async function setBookingStatus(form: FormData) {
  await guard();
  const status = str(form, "status");
  if (!STATUSES.includes(status)) return;
  const db = await getDb();
  const updated = await db.bookings.findOneAndUpdate(
    { id: num(form, "id") },
    { $set: { status, holdExpiresAt: null } },
    { returnDocument: "after" },
  );
  if (updated && (status === "confirmed" || status === "cancelled" || status === "requested")) {
    const room = updated.roomId !== null ? await db.rooms.findOne({ id: updated.roomId }) : null;
    await sendBookingEmails({
      bookingId: updated.id,
      status,
      roomName: room?.nameEn ?? (updated.kind === "event" ? "Event" : "Day Visit"),
      name: updated.name,
      phone: updated.phone,
      email: updated.email,
      checkIn: updated.checkIn,
      checkOut: updated.checkOut,
      units: updated.units,
      adults: updated.adults,
      children: updated.children,
      amountPaise: updated.amount,
      paymentId: updated.razorpayPaymentId,
    });
  }
  refresh();
}

export async function deleteBooking(form: FormData) {
  await guard();
  const db = await getDb();
  await db.bookings.deleteOne({ id: num(form, "id") });
  refresh();
}

export type AdminBookingState = { ok?: boolean; error?: string };

/** Owner adds a phone / walk-in booking so the room shows as taken online. */
export async function createAdminBooking(_prev: AdminBookingState, form: FormData): Promise<AdminBookingState> {
  await guard();
  const checkIn = str(form, "checkIn");
  const checkOut = str(form, "checkOut");
  const name = str(form, "name");
  const phone = normalizePhone(str(form, "phone"));
  const email = str(form, "email").slice(0, 120) || null;
  if (!name || !phone || !DATE_RE.test(checkIn) || !DATE_RE.test(checkOut) || checkOut <= checkIn) {
    return { error: "Name, phone and valid dates are required" };
  }
  const units = Math.max(1, num(form, "units", 1));
  const adults = Math.max(1, num(form, "adults", 2));
  const children = Math.max(0, num(form, "children", 0));
  const res = await holdRoom({
    roomId: num(form, "roomId"),
    checkIn,
    checkOut,
    units,
    adults,
    children,
    name,
    phone,
    email,
    customerId: null,
    message: str(form, "message") || null,
    status: "confirmed",
    source: "admin",
  });
  if (!res.ok) {
    return {
      error:
        res.reason === "full"
          ? "Not enough rooms free on these dates"
          : res.reason === "capacity"
            ? "Too many guests for the rooms selected"
            : "Room not found",
    };
  }
  await sendBookingEmails({
    bookingId: res.bookingId,
    status: "confirmed",
    roomName: res.roomName,
    name,
    phone,
    email,
    checkIn,
    checkOut,
    units,
    adults,
    children,
    amountPaise: res.amount,
  });
  refresh();
  return { ok: true };
}

// ---------------------------------------------------------------- rooms

function roomValues(form: FormData) {
  const nameEn = str(form, "nameEn");
  return {
    nameEn,
    nameMr: str(form, "nameMr") || nameEn,
    descriptionEn: str(form, "descriptionEn"),
    descriptionMr: str(form, "descriptionMr") || str(form, "descriptionEn"),
    amenitiesEn: str(form, "amenitiesEn"),
    amenitiesMr: str(form, "amenitiesMr"),
    pricePerNight: Math.max(0, num(form, "pricePerNight")),
    maxGuests: Math.max(1, num(form, "maxGuests", 2)),
    maxExtraGuests: Math.max(0, num(form, "maxExtraGuests", 0)),
    extraGuestPrice: Math.max(0, num(form, "extraGuestPrice", 0)),
    quantity: Math.max(1, num(form, "quantity", 1)),
    sortOrder: num(form, "sortOrder"),
    active: form.get("active") === "on",
  };
}

async function addPhotos(roomId: number, files: FormDataEntryValue[]) {
  const db = await getDb();
  for (const f of files) {
    const url = await saveImage(f, "rooms");
    if (url) {
      const id = await getNextId(db, "room_photos");
      await db.roomPhotos.insertOne({ id, roomId, url, createdAt: new Date() });
    }
  }
}

export async function createRoom(form: FormData) {
  await guard();
  const v = roomValues(form);
  if (!v.nameEn || !v.pricePerNight) return;
  const db = await getDb();
  const id = await getNextId(db, "rooms");
  await db.rooms.insertOne({ id, ...v, createdAt: new Date() });
  await addPhotos(id, form.getAll("photos"));
  refresh();
  redirect(`/admin/rooms/${id}`);
}

export async function updateRoom(form: FormData) {
  await guard();
  const id = num(form, "id");
  const v = roomValues(form);
  if (!v.nameEn || !v.pricePerNight) return;
  const db = await getDb();
  await db.rooms.updateOne({ id }, { $set: v });
  refresh();
}

export async function uploadRoomPhotos(form: FormData) {
  await guard();
  await addPhotos(num(form, "roomId"), form.getAll("photos"));
  refresh();
}

export async function deleteRoomPhoto(form: FormData) {
  await guard();
  const db = await getDb();
  const p = await db.roomPhotos.findOneAndDelete({ id: num(form, "id") });
  await deleteImage(p?.url);
  refresh();
}

export async function deleteRoom(form: FormData) {
  await guard();
  const id = num(form, "id");
  const db = await getDb();
  const photos = await db.roomPhotos.find({ roomId: id }).toArray();
  await db.roomPhotos.deleteMany({ roomId: id });
  await db.rooms.deleteOne({ id });
  for (const p of photos) await deleteImage(p.url);
  refresh();
  redirect("/admin/rooms");
}

// ---------------------------------------------------------------- site settings (owner photo etc.)

async function setSetting(key: string, value: string) {
  const db = await getDb();
  await db.settings.updateOne({ key }, { $set: { key, value } }, { upsert: true });
}

async function getSetting(key: string) {
  const db = await getDb();
  const row = await db.settings.findOne({ key });
  return row?.value;
}

export async function saveSettings(form: FormData) {
  await guard();
  for (const k of ["ownerNameEn", "ownerNameMr", "ownerBioEn", "ownerBioMr"]) {
    await setSetting(k, str(form, k));
  }
  for (const k of ["ownerPhoto", "heroPhoto"]) {
    const url = await saveImage(form.get(k), "site");
    if (url) {
      await deleteImage(await getSetting(k));
      await setSetting(k, url);
    }
  }
  refresh();
}

export async function removeSettingPhoto(form: FormData) {
  await guard();
  const key = str(form, "key");
  if (!["ownerPhoto", "heroPhoto"].includes(key)) return;
  await deleteImage(await getSetting(key));
  const db = await getDb();
  await db.settings.deleteOne({ key });
  refresh();
}

// ---------------------------------------------------------------- events

export async function createEvent(form: FormData) {
  await guard();
  const titleEn = str(form, "titleEn");
  const startDate = str(form, "startDate");
  if (!titleEn || !startDate) return;
  const imageUrl = await saveImage(form.get("image"), "events");
  const db = await getDb();
  const id = await getNextId(db, "events");
  await db.events.insertOne({
    id,
    titleEn,
    titleMr: str(form, "titleMr") || titleEn,
    descriptionEn: str(form, "descriptionEn"),
    descriptionMr: str(form, "descriptionMr") || str(form, "descriptionEn"),
    startDate,
    endDate: str(form, "endDate") || null,
    price: str(form, "price") || null,
    imageUrl: imageUrl ?? null,
    published: true,
    createdAt: new Date(),
  });
  refresh();
}

export async function toggleEvent(form: FormData) {
  await guard();
  const db = await getDb();
  await db.events.updateOne(
    { id: num(form, "id") },
    { $set: { published: str(form, "published") !== "true" } },
  );
  refresh();
}

export async function deleteEvent(form: FormData) {
  await guard();
  const db = await getDb();
  const ev = await db.events.findOneAndDelete({ id: num(form, "id") });
  await deleteImage(ev?.imageUrl);
  refresh();
}

// ---------------------------------------------------------------- gallery

export async function addGalleryImages(form: FormData) {
  await guard();
  const captionEn = str(form, "captionEn") || null;
  const captionMr = str(form, "captionMr") || captionEn;
  const db = await getDb();
  for (const f of form.getAll("images")) {
    const url = await saveImage(f, "gallery");
    if (url) {
      const id = await getNextId(db, "gallery");
      await db.gallery.insertOne({ id, url, captionEn, captionMr, createdAt: new Date() });
    }
  }
  refresh();
}

export async function deleteGalleryImage(form: FormData) {
  await guard();
  const db = await getDb();
  const img = await db.gallery.findOneAndDelete({ id: num(form, "id") });
  await deleteImage(img?.url);
  refresh();
}
