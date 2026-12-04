import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { getCustomer } from "@/lib/customer";
import { verifyCheckoutSignature } from "@/lib/razorpay";
import { sendBookingEmails } from "@/lib/mailer";

/**
 * POST /api/razorpay/verify
 * Verifies Razorpay Checkout signature and confirms the booking in MongoDB.
 */
export async function POST(req: Request) {
  const customer = await getCustomer();
  if (!customer) {
    return Response.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return Response.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const bookingId = Math.trunc(Number(body.bookingId));
  const orderId = String(body.orderId ?? body.razorpay_order_id ?? "").trim();
  const paymentId = String(body.paymentId ?? body.razorpay_payment_id ?? "").trim();
  const signature = String(body.signature ?? body.razorpay_signature ?? "").trim();

  if (!Number.isFinite(bookingId) || bookingId <= 0 || !orderId || !paymentId || !signature) {
    return Response.json({ ok: false, error: "Missing payment verification fields" }, { status: 400 });
  }

  if (!verifyCheckoutSignature(orderId, paymentId, signature)) {
    return Response.json({ ok: false, error: "Invalid payment signature" }, { status: 400 });
  }

  const db = await getDb();
  const updated = await db.bookings.findOneAndUpdate(
    {
      id: bookingId,
      customerId: customer.id,
      razorpayOrderId: orderId,
    },
    {
      $set: {
        status: "confirmed",
        razorpayPaymentId: paymentId,
        paidAt: new Date(),
        holdExpiresAt: null,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    return Response.json({ ok: false, error: "Booking not found" }, { status: 404 });
  }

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
    paymentId,
  });

  revalidatePath("/account");
  revalidatePath("/admin");
  return Response.json({ ok: true, bookingId: updated.id });
}
