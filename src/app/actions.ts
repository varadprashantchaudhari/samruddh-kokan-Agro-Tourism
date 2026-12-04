"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { getDb, getNextId } from "@/lib/db";
import type { Booking } from "@/lib/db/schema";
import { dict, getLang } from "@/lib/i18n";
import { site, whatsappLink } from "@/lib/site";
import {
  endCustomerSession,
  getCustomer,
  normalizePhone,
  startCustomerSession,
} from "@/lib/customer";
import { DATE_RE, addDays, holdRoom, nightsBetween, todayIST } from "@/lib/availability";
import { createOrder, razorpayEnabled, razorpayKeyId, verifyCheckoutSignature } from "@/lib/razorpay";
import { sendBookingEmails, sendEnquiryEmails, sendMail, smtpEnabled } from "@/lib/mailer";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const int = (f: FormData, k: string, min: number, max: number, def: number) => {
  const n = Number(str(f, k));
  return Number.isFinite(n) ? Math.min(Math.max(Math.trunc(n), min), max) : def;
};

function safeNext(n: string) {
  return n.startsWith("/") && !n.startsWith("//") ? n : "/account";
}

// ---------------------------------------------------------------- language

export async function setLang(lang: "mr" | "en") {
  (await cookies()).set("lang", lang === "en" ? "en" : "mr", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- accounts

export type FormState = { error?: string };

export async function register(_prev: FormState, form: FormData): Promise<FormState> {
  const t = dict[await getLang()].auth.errors;
  const name = str(form, "name").slice(0, 100);
  const phone = normalizePhone(str(form, "phone"));
  const email = str(form, "email").slice(0, 120) || null;
  const password = str(form, "password");
  if (!name) return { error: t.name };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: t.phone };
  if (password.length < 6 || password.length > 100) return { error: t.password };

  const db = await getDb();
  const existing = await db.customers.findOne({ phone }, { projection: { id: 1 } });
  if (existing) return { error: t.exists };

  const id = await getNextId(db, "customers");
  await db.customers.insertOne({
    id,
    name,
    phone,
    email,
    passwordHash: await bcrypt.hash(password, 10),
    createdAt: new Date(),
  });
  await startCustomerSession(id);
  redirect(safeNext(str(form, "next")));
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const t = dict[await getLang()].auth.errors;
  const phone = normalizePhone(str(form, "phone"));
  const password = str(form, "password");
  const db = await getDb();
  const c = await db.customers.findOne({ phone });
  if (!c || !(await bcrypt.compare(password, c.passwordHash))) return { error: t.invalid };
  await startCustomerSession(c.id);
  redirect(safeNext(str(form, "next")));
}

export async function logout() {
  await endCustomerSession();
  redirect("/");
}

export type CustomerResetState = {
  ok?: boolean;
  step?: "otp";
  customerId?: number;
  error?: string;
  message?: string;
};

function customerOtpSig(customerId: number, otp: string) {
  const s = process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD || "fallback-secret";
  return createHmac("sha256", s).update(`cust_otp:${customerId}:${otp}`).digest("hex");
}

function maskEmail(email: string) {
  const [u, d] = email.split("@");
  if (!u || !d) return email;
  return `${u.slice(0, 2)}${"*".repeat(Math.max(1, u.length - 2))}@${d}`;
}

export async function sendCustomerResetOtp(_prev: CustomerResetState, form: FormData): Promise<CustomerResetState> {
  if (!smtpEnabled()) {
    return { error: "Email service is not configured. Please contact +91 93718 80594." };
  }
  const raw = str(form, "identifier");
  if (!raw) return { error: "Please enter your mobile number or email" };

  const db = await getDb();
  const phone = normalizePhone(raw);
  const customer = raw.includes("@")
    ? await db.customers.findOne({ email: { $regex: `^${raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } })
    : await db.customers.findOne({ phone });

  if (!customer) {
    return { error: "No account found with that mobile number or email" };
  }
  if (!customer.email) {
    return { error: `No email is linked to this account. Please contact ${site.phoneDisplay}.` };
  }

  const otp = String(randomInt(100000, 1000000));
  const otpKey = `customerOtp:${customer.id}`;
  await db.settings.updateOne(
    { key: otpKey },
    {
      $set: {
        key: otpKey,
        value: JSON.stringify({
          otpHash: customerOtpSig(customer.id, otp),
          expiresAt: Date.now() + 10 * 60_000,
          attempts: 0,
        }),
      },
    },
    { upsert: true },
  );

  const sent = await sendMail({
    to: customer.email,
    subject: `${site.nameEn} — Password Reset OTP`,
    text: `Namaskar ${customer.name},\n\nYour OTP to reset your password is: ${otp}\n\nThis OTP is valid for 10 minutes.\n\nFor assistance, contact ${site.phoneDisplay}.`,
  });

  if (!sent.ok) {
    return { error: "Failed to send OTP email. Please try again." };
  }

  return {
    ok: true,
    step: "otp",
    customerId: customer.id,
    message: `OTP sent to ${maskEmail(customer.email)}`,
  };
}

export async function resetCustomerPassword(_prev: CustomerResetState, form: FormData): Promise<CustomerResetState> {
  const customerId = int(form, "customerId", 1, 1e9, 0);
  const otp = str(form, "otp");
  const password = str(form, "password");
  const confirm = str(form, "confirmPassword");

  if (!customerId) return { error: "Session expired. Please request a new OTP." };
  if (!/^\d{6}$/.test(otp)) return { step: "otp", customerId, error: "Please enter a valid 6-digit OTP" };
  if (password.length < 6 || password.length > 100) {
    return { step: "otp", customerId, error: "Password must be 6 to 100 characters" };
  }
  if (password !== confirm) {
    return { step: "otp", customerId, error: "Passwords do not match" };
  }

  const db = await getDb();
  const otpKey = `customerOtp:${customerId}`;
  const row = await db.settings.findOne({ key: otpKey });
  if (!row?.value) {
    return { error: "OTP expired or not found. Please request a new OTP." };
  }

  const stored = JSON.parse(row.value) as { otpHash: string; expiresAt: number; attempts: number };
  if (stored.expiresAt < Date.now()) {
    await db.settings.deleteOne({ key: otpKey });
    return { error: "OTP has expired. Please request a new OTP." };
  }
  if (stored.attempts >= 5) {
    await db.settings.deleteOne({ key: otpKey });
    return { error: "Too many failed attempts. Please request a new OTP." };
  }

  const expected = Buffer.from(customerOtpSig(customerId, otp));
  const got = Buffer.from(stored.otpHash);
  if (expected.length !== got.length || !timingSafeEqual(expected, got)) {
    stored.attempts += 1;
    await db.settings.updateOne({ key: otpKey }, { $set: { key: otpKey, value: JSON.stringify(stored) } });
    return { step: "otp", customerId, error: "Incorrect OTP" };
  }

  await db.customers.updateOne(
    { id: customerId },
    { $set: { passwordHash: await bcrypt.hash(password, 10) } },
  );
  await db.settings.deleteOne({ key: otpKey });
  return { ok: true, message: "Password updated successfully. You can now log in." };
}

// ---------------------------------------------------------------- room booking

export type CheckoutInfo = {
  keyId: string;
  orderId: string;
  amount: number;
  bookingId: number;
  description: string;
  prefill: { name: string; contact: string; email?: string };
};

export type RoomBookingResult =
  | { ok: false; error: string; needLogin?: boolean }
  | { ok: true; mode: "requested"; bookingId: number }
  | { ok: true; mode: "razorpay"; checkout: CheckoutInfo };

async function orderFor(booking: Booking, roomName: string): Promise<CheckoutInfo> {
  const order = await createOrder(booking.amount, `booking_${booking.id}`, {
    booking_id: String(booking.id),
    room: roomName,
    dates: `${booking.checkIn} to ${booking.checkOut}`,
  });
  const db = await getDb();
  await db.bookings.updateOne({ id: booking.id }, { $set: { razorpayOrderId: order.id } });
  return {
    keyId: razorpayKeyId(),
    orderId: order.id,
    amount: booking.amount,
    bookingId: booking.id,
    description: `${roomName} · ${booking.checkIn} → ${booking.checkOut}`,
    prefill: { name: booking.name, contact: `+91${booking.phone}`, email: booking.email ?? undefined },
  };
}

export async function startRoomBooking(form: FormData): Promise<RoomBookingResult> {
  const t = dict[await getLang()].rooms.errors;
  const customer = await getCustomer();
  if (!customer) return { ok: false, error: "login", needLogin: true };

  const roomId = int(form, "roomId", 1, 1e9, 0);
  const checkIn = str(form, "checkIn");
  const checkOut = str(form, "checkOut");
  const units = int(form, "units", 1, 20, 1);
  const adults = int(form, "adults", 1, 100, 1);
  const children = int(form, "children", 0, 100, 0);
  const message = str(form, "message").slice(0, 1000) || null;

  if (
    !DATE_RE.test(checkIn) ||
    !DATE_RE.test(checkOut) ||
    checkIn < todayIST() ||
    checkOut <= checkIn ||
    nightsBetween(checkIn, checkOut) > 30 ||
    checkIn > addDays(todayIST(), 365)
  ) {
    return { ok: false, error: t.dates };
  }

  const online = razorpayEnabled();
  const hold = await holdRoom({
    roomId,
    checkIn,
    checkOut,
    units,
    adults,
    children,
    name: customer.name,
    phone: customer.phone,
    email: customer.email,
    customerId: customer.id,
    message,
    status: online ? "pending_payment" : "requested",
    source: "online",
  });
  if (!hold.ok) return { ok: false, error: t[hold.reason] };

  revalidatePath("/admin");
  if (!online) {
    await sendBookingEmails({
      bookingId: hold.bookingId,
      status: "requested",
      roomName: hold.roomName,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
      checkIn,
      checkOut,
      units,
      adults,
      children,
      amountPaise: hold.amount,
    });
    return { ok: true, mode: "requested", bookingId: hold.bookingId };
  }

  const db = await getDb();
  const booking = await db.bookings.findOne({ id: hold.bookingId });
  if (!booking) return { ok: false, error: t.payment };

  try {
    return { ok: true, mode: "razorpay", checkout: await orderFor(booking, hold.roomName) };
  } catch (e) {
    console.error("[razorpay]", e);
    await db.bookings.updateOne({ id: booking.id }, { $set: { status: "cancelled" } });
    return { ok: false, error: t.payment };
  }
}

/** Pay again for a booking still inside its hold window. */
export async function retryPayment(bookingId: number): Promise<RoomBookingResult> {
  const t = dict[await getLang()].rooms.errors;
  const customer = await getCustomer();
  if (!customer) return { ok: false, error: "login", needLogin: true };
  if (!razorpayEnabled()) return { ok: false, error: t.payment };
  const db = await getDb();
  const booking = await db.bookings.findOne({ id: bookingId, customerId: customer.id });
  if (
    !booking ||
    booking.status !== "pending_payment" ||
    !booking.holdExpiresAt ||
    booking.holdExpiresAt < new Date()
  ) {
    return { ok: false, error: t.full };
  }
  const room = booking.roomId !== null ? await db.rooms.findOne({ id: booking.roomId }) : null;
  try {
    return { ok: true, mode: "razorpay", checkout: await orderFor(booking, room?.nameEn ?? "Room") };
  } catch (e) {
    console.error("[razorpay]", e);
    return { ok: false, error: t.payment };
  }
}

/** Marks a booking paid once Razorpay's checkout signature checks out. */
export async function confirmPayment(input: {
  bookingId: number;
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<{ ok: boolean; error?: string }> {
  const t = dict[await getLang()].rooms.errors;
  const customer = await getCustomer();
  if (!customer) return { ok: false, error: t.verify };
  if (!verifyCheckoutSignature(input.orderId, input.paymentId, input.signature)) {
    return { ok: false, error: t.verify };
  }
  const db = await getDb();
  const updated = await db.bookings.findOneAndUpdate(
    {
      id: input.bookingId,
      customerId: customer.id,
      razorpayOrderId: input.orderId,
    },
    {
      $set: {
        status: "confirmed",
        razorpayPaymentId: input.paymentId,
        paidAt: new Date(),
        holdExpiresAt: null,
      },
    },
    { returnDocument: "after" },
  );
  if (!updated) return { ok: false, error: t.verify };

  const room = updated.roomId !== null ? await db.rooms.findOne({ id: updated.roomId }) : null;
  await sendBookingEmails({
    bookingId: updated.id,
    status: "confirmed",
    roomName: room?.nameEn ?? "Room",
    name: updated.name,
    phone: updated.phone,
    email: updated.email,
    checkIn: updated.checkIn,
    checkOut: updated.checkOut,
    units: updated.units,
    adults: updated.adults,
    children: updated.children,
    amountPaise: updated.amount,
    paymentId: input.paymentId,
  });

  revalidatePath("/account");
  revalidatePath("/admin");
  return { ok: true };
}

// ---------------------------------------------------------------- enquiries (events / day visits)

export type EnquiryState = { ok: boolean; error?: string; whatsapp?: string };

export async function submitEnquiry(_prev: EnquiryState, form: FormData): Promise<EnquiryState> {
  const t = dict[await getLang()].book;
  const customer = await getCustomer();
  const name = str(form, "name").slice(0, 100) || customer?.name || "";
  const phone = normalizePhone(str(form, "phone") || customer?.phone || "");
  const email = str(form, "email").slice(0, 120) || customer?.email || null;
  const checkIn = str(form, "checkIn");
  const checkOut = str(form, "checkOut") || checkIn;
  const adults = int(form, "adults", 1, 200, 2);
  const children = int(form, "children", 0, 200, 0);
  const kind = str(form, "kind") === "event" ? "event" : "day_visit";
  const eventId = kind === "event" ? int(form, "eventId", 0, 1e9, 0) || null : null;
  const message = str(form, "message").slice(0, 1000) || null;

  if (!name || !phone || !DATE_RE.test(checkIn) || !DATE_RE.test(checkOut)) return { ok: false, error: t.errors.required };
  if (!/^\d{10}$/.test(phone)) return { ok: false, error: t.errors.phone };
  if (checkIn < todayIST()) return { ok: false, error: t.errors.past };
  if (checkOut < checkIn) return { ok: false, error: t.errors.dates };

  let eventTitle = "";
  try {
    const db = await getDb();
    if (eventId) {
      const ev = await db.events.findOne({ id: eventId });
      eventTitle = ev?.titleEn ?? "";
    }
    const id = await getNextId(db, "bookings");
    await db.bookings.insertOne({
      id,
      kind,
      customerId: customer?.id ?? null,
      roomId: null,
      eventId,
      name,
      phone,
      email,
      checkIn,
      checkOut,
      units: 1,
      adults,
      children,
      amount: 0,
      message,
      status: "new",
      source: "enquiry",
      holdExpiresAt: null,
      razorpayOrderId: null,
      razorpayPaymentId: null,
      paidAt: null,
      createdAt: new Date(),
    });
    revalidatePath("/admin");
  } catch (e) {
    console.error("[enquiry]", e);
    return { ok: false, error: t.errors.server };
  }

  await sendEnquiryEmails({
    kind: dict.en.book.kinds[kind],
    name,
    phone,
    email,
    checkIn,
    checkOut,
    adults,
    children,
    message,
    eventTitle,
  });

  const lines = [
    `Namaskar! Enquiry for ${site.nameEn}`,
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Type: ${dict.en.book.kinds[kind]}${eventTitle ? ` (${eventTitle})` : ""}`,
    `Dates: ${checkIn}${checkOut !== checkIn ? ` to ${checkOut}` : ""}`,
    `Guests: ${adults} adults, ${children} children`,
    message ? `Note: ${message}` : "",
  ].filter(Boolean);
  return { ok: true, whatsapp: whatsappLink(lines.join("\n")) };
}
