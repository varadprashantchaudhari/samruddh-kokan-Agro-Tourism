import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { getCustomer } from "@/lib/customer";
import { DATE_RE, addDays, holdRoom, nightsBetween, todayIST } from "@/lib/availability";
import { createOrder, razorpayEnabled, razorpayKeyId } from "@/lib/razorpay";

/**
 * POST /api/razorpay/order
 * Creates a Razorpay order for either an existing pending_payment booking (`{ bookingId }`)
 * or a new room booking (`{ roomId, checkIn, checkOut, units, adults, children, message }`).
 */
export async function POST(req: Request) {
  const customer = await getCustomer();
  if (!customer) {
    return Response.json({ ok: false, error: "Authentication required", needLogin: true }, { status: 401 });
  }
  if (!razorpayEnabled()) {
    return Response.json({ ok: false, error: "Razorpay gateway is not configured" }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return Response.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const db = await getDb();

  // Case 1: Retry/create order for an existing pending_payment booking
  if (typeof body.bookingId === "number" || typeof body.bookingId === "string") {
    const bookingId = Math.trunc(Number(body.bookingId));
    if (!Number.isFinite(bookingId) || bookingId <= 0) {
      return Response.json({ ok: false, error: "Invalid bookingId" }, { status: 400 });
    }
    const booking = await db.bookings.findOne({ id: bookingId, customerId: customer.id });
    if (
      !booking ||
      booking.status !== "pending_payment" ||
      !booking.holdExpiresAt ||
      booking.holdExpiresAt < new Date()
    ) {
      return Response.json({ ok: false, error: "Booking hold expired or not found" }, { status: 409 });
    }
    const room = booking.roomId !== null ? await db.rooms.findOne({ id: booking.roomId }) : null;
    const roomName = room?.nameEn ?? "Room";
    const order = await createOrder(booking.amount, `booking_${booking.id}`, {
      booking_id: String(booking.id),
      room: roomName,
      dates: `${booking.checkIn} to ${booking.checkOut}`,
    });
    await db.bookings.updateOne({ id: booking.id }, { $set: { razorpayOrderId: order.id } });
    return Response.json({
      ok: true,
      checkout: {
        keyId: razorpayKeyId(),
        orderId: order.id,
        amount: booking.amount,
        bookingId: booking.id,
        description: `${roomName} · ${booking.checkIn} → ${booking.checkOut}`,
        prefill: { name: booking.name, contact: `+91${booking.phone}`, email: booking.email ?? undefined },
      },
    });
  }

  // Case 2: New room booking hold + Razorpay order
  const roomId = Math.trunc(Number(body.roomId));
  const checkIn = String(body.checkIn ?? "").trim();
  const checkOut = String(body.checkOut ?? "").trim();
  const units = Math.min(Math.max(Math.trunc(Number(body.units ?? 1)), 1), 20);
  const adults = Math.min(Math.max(Math.trunc(Number(body.adults ?? 1)), 1), 100);
  const children = Math.min(Math.max(Math.trunc(Number(body.children ?? 0)), 0), 100);
  const message = body.message ? String(body.message).trim().slice(0, 1000) : null;

  if (
    !Number.isFinite(roomId) ||
    roomId <= 0 ||
    !DATE_RE.test(checkIn) ||
    !DATE_RE.test(checkOut) ||
    checkIn < todayIST() ||
    checkOut <= checkIn ||
    nightsBetween(checkIn, checkOut) > 30 ||
    checkIn > addDays(todayIST(), 365)
  ) {
    return Response.json({ ok: false, error: "Invalid room or dates" }, { status: 400 });
  }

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
    status: "pending_payment",
    source: "online",
  });
  if (!hold.ok) {
    return Response.json({ ok: false, error: hold.reason }, { status: 409 });
  }

  try {
    const order = await createOrder(hold.amount, `booking_${hold.bookingId}`, {
      booking_id: String(hold.bookingId),
      room: hold.roomName,
      dates: `${checkIn} to ${checkOut}`,
    });
    await db.bookings.updateOne({ id: hold.bookingId }, { $set: { razorpayOrderId: order.id } });
    revalidatePath("/admin");
    return Response.json({
      ok: true,
      checkout: {
        keyId: razorpayKeyId(),
        orderId: order.id,
        amount: hold.amount,
        bookingId: hold.bookingId,
        description: `${hold.roomName} · ${checkIn} → ${checkOut}`,
        prefill: { name: customer.name, contact: `+91${customer.phone}`, email: customer.email ?? undefined },
      },
    });
  } catch (e) {
    console.error("[razorpay/order]", e);
    await db.bookings.updateOne({ id: hold.bookingId }, { $set: { status: "cancelled" } });
    return Response.json({ ok: false, error: "Failed to create Razorpay order" }, { status: 502 });
  }
}
