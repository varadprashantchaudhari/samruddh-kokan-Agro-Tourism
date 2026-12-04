import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { requireCustomer } from "@/lib/customer";
import { getCustomerBookings } from "@/lib/data";
import { razorpayEnabled } from "@/lib/razorpay";
import { site, whatsappLink } from "@/lib/site";
import { formatDate } from "@/components/ui";
import { PayNowButton } from "@/components/PayNowButton";
import { logout } from "@/app/actions";

export const metadata = { title: "My bookings", robots: { index: false } };

const badge: Record<string, string> = {
  new: "bg-sky-100 text-sky-900",
  requested: "bg-amber-100 text-amber-900",
  pending_payment: "bg-amber-100 text-amber-900",
  confirmed: "bg-green-100 text-green-900",
  cancelled: "bg-gray-200 text-gray-700",
  expired: "bg-gray-200 text-gray-700",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ booked?: string; requested?: string }>;
}) {
  const customer = await requireCustomer("/account");
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const rows = await getCustomerBookings(customer.id);
  const now = new Date();
  const online = razorpayEnabled();

  return (
    <section className="mx-auto max-w-4xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-ink-soft">
            {t.account.hello}, {customer.name} · {customer.phone}
          </p>
          <h1 className="text-4xl text-palm-dark">{t.account.title}</h1>
        </div>
        <form action={logout}>
          <button className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-card">{t.auth.logout}</button>
        </form>
      </div>

      {sp.booked && (
        <div className="mt-6 rounded-xl bg-green-100 p-4 text-green-900">
          <p className="font-semibold">✓ {t.account.booked}</p>
          <p className="mt-1 text-sm">
            Please contact{" "}
            <a href={`tel:${site.phoneTel}`} className="font-semibold underline">
              {site.phoneDisplay}
            </a>{" "}
            for any convenience or assistance.
          </p>
        </div>
      )}
      {sp.requested && (
        <div className="mt-6 rounded-xl bg-amber-100 p-4 text-amber-900">
          <p className="font-semibold">✓ {t.account.requested}</p>
          <p className="mt-1 text-sm">
            Please contact{" "}
            <a href={`tel:${site.phoneTel}`} className="font-semibold underline">
              {site.phoneDisplay}
            </a>{" "}
            for any convenience or assistance.
          </p>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-card p-10 text-center">
          <p className="text-ink-soft">{t.account.empty}</p>
          <Link href="/rooms" className="btn btn-primary mt-5">{t.account.browse}</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {rows.map(({ booking: b, roomNameEn, roomNameMr }) => {
            const holdLive = b.status === "pending_payment" && b.holdExpiresAt && b.holdExpiresAt > now;
            const status = b.status === "pending_payment" && !holdLive ? "expired" : b.status;
            const title =
              (lang === "mr" ? roomNameMr : roomNameEn) ??
              (b.kind === "event" ? t.book.kinds.event : t.book.kinds.day_visit);
            return (
              <article key={b.id} className="rounded-2xl bg-card p-5 ring-1 ring-line">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm text-ink-soft">#{b.id}</p>
                    <h2 className="text-xl text-palm-dark">
                      {title}
                      {b.units > 1 ? ` × ${b.units}` : ""}
                    </h2>
                    <p className="text-ink-soft">
                      {formatDate(b.checkIn, lang)}
                      {b.checkOut !== b.checkIn ? ` → ${formatDate(b.checkOut, lang)}` : ""} · {b.adults + b.children}{" "}
                      {t.rooms.persons}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${badge[status] ?? ""}`}>
                    {t.account.status[status as keyof typeof t.account.status] ?? status}
                  </span>
                </div>
                {b.amount > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <p>
                      {t.account.amount}: <b>₹{(b.amount / 100).toLocaleString("en-IN")}</b>
                      {b.paidAt && <span className="ml-2 text-sm text-green-800">({t.account.paid})</span>}
                    </p>
                    {holdLive && online && <PayNowButton bookingId={b.id} label={t.account.payNow} brand={site.nameEn} />}
                  </div>
                )}
              </article>
            );
          })}
          <p className="pt-2 text-sm text-ink-soft">
            {t.account.contactToCancel}{" "}
            <a href={whatsappLink(`Namaskar! Booking baddal (${customer.phone})`)} className="font-semibold text-laterite" target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>{" "}
            · <a href={`tel:${site.phoneTel}`} className="font-semibold text-laterite">{site.phoneDisplay}</a>
          </p>
        </div>
      )}
    </section>
  );
}
