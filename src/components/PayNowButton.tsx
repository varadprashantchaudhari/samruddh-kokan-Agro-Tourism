"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { retryPayment } from "@/app/actions";
import { payWithRazorpay } from "./razorpay";

export function PayNowButton({ bookingId, label, brand }: { bookingId: number; label: string; brand: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <button
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await retryPayment(bookingId);
            if (!res.ok || res.mode !== "razorpay") {
              setError(res.ok ? null : res.error);
              router.refresh();
              return;
            }
            const outcome = await payWithRazorpay(res.checkout, brand);
            if (outcome === "paid") router.push(`/account?booked=${bookingId}`);
            router.refresh();
          })
        }
        className="btn btn-primary !px-4 !py-2 text-sm disabled:opacity-60"
      >
        {pending ? "…" : label}
      </button>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
