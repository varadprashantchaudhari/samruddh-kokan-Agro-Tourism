"use client";

import type { CheckoutInfo } from "@/app/actions";

type RazorpayResponse = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: () => void) => void };
  }
}

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Razorpay script failed to load"));
    document.body.appendChild(s);
  });
}

/** Opens Razorpay Checkout and verifies payment via /api/razorpay/verify. */
export async function payWithRazorpay(c: CheckoutInfo, brand: string): Promise<"paid" | "dismissed" | "failed"> {
  await loadScript();
  return new Promise((resolve) => {
    const rzp = new window.Razorpay!({
      key: c.keyId,
      order_id: c.orderId,
      amount: c.amount,
      currency: "INR",
      name: brand,
      description: c.description,
      prefill: c.prefill,
      theme: { color: "#a8432a" },
      handler: async (r: RazorpayResponse) => {
        try {
          const res = await fetch("/api/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookingId: c.bookingId,
              orderId: r.razorpay_order_id,
              paymentId: r.razorpay_payment_id,
              signature: r.razorpay_signature,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as { ok?: boolean };
          resolve(res.ok && data.ok ? "paid" : "failed");
        } catch {
          resolve("failed");
        }
      },
      modal: { ondismiss: () => resolve("dismissed") },
    });
    rzp.on("payment.failed", () => {
      /* Razorpay shows its own retry UI; dismiss resolves the promise */
    });
    rzp.open();
  });
}
