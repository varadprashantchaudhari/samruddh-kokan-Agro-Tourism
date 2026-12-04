import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { sendBookingEmails } from "@/lib/mailer";

/**
 * Backup confirmation from Razorpay (in case the guest closes the browser
 * right after paying). Configure in Razorpay Dashboard → Webhooks with the
 * `payment.captured` and `order.paid` events and RAZORPAY_WEBHOOK_SECRET.
 */
export async function POST(req: Request) {
  const body = await req.text();
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(body, sig)) return new Response("invalid signature", { status: 400 });

  const evt = JSON.parse(body) as {
    event: string;
    payload: { payment?: { entity: { id: string; order_id: string; status: string } } };
  };
  const p = evt.payload.payment?.entity;
  if ((evt.event === "payment.captured" || evt.event === "order.paid") && p?.order_id) {
    const db = await getDb();
    // Confirms even if the hold just expired: the guest has paid, owner sees it in admin.
    const updated = await db.bookings.findOneAndUpdate(
      {
        razorpayOrderId: p.order_id,
        status: { $in: ["pending_payment", "expired", "cancelled"] },
      },
      {
        $set: {
          status: "confirmed",
          razorpayPaymentId: p.id,
          paidAt: new Date(),
          holdExpiresAt: null,
        },
      },
      { returnDocument: "after" },
    );

    if (updated) {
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
        paymentId: p.id,
      });
    }
    revalidatePath("/admin");
    revalidatePath("/account");
  }
  return Response.json({ ok: true });
}
