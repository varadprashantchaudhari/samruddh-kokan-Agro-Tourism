import Link from "next/link";
import { getRevenueReport } from "@/lib/data";

function inr(paise: number) {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

export default async function ReportsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const { month = "" } = await searchParams;
  const activeMonth = /^\d{4}-\d{2}$/.test(month) ? month : undefined;
  const report = await getRevenueReport(activeMonth);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl text-palm-dark">Revenue Reports · उत्पन्न अहवाल</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Confirmed bookings, online Razorpay payments, and room-wise revenue breakdown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href="/admin/reports"
            className={`rounded-full px-3 py-1.5 font-semibold ring-1 ring-line ${
              !activeMonth ? "bg-palm text-white" : "bg-card"
            }`}
          >
            All time
          </Link>
          {report.availableMonths.slice(0, 6).map((m) => (
            <Link
              key={m}
              href={`/admin/reports?month=${m}`}
              className={`rounded-full px-3 py-1.5 font-semibold ring-1 ring-line ${
                activeMonth === m ? "bg-palm text-white" : "bg-card"
              }`}
            >
              {m}
            </Link>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Total Confirmed Revenue</p>
          <p className="mt-2 text-3xl font-bold text-palm-dark">{inr(report.confirmedRevenuePaise)}</p>
          <p className="mt-1 text-xs text-ink-soft">{report.counts.confirmed} confirmed bookings</p>
        </div>

        <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Online (Razorpay)</p>
          <p className="mt-2 text-3xl font-bold text-green-800">{inr(report.onlinePaidPaise)}</p>
          <p className="mt-1 text-xs text-ink-soft">Paid via checkout / webhook</p>
        </div>

        <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Walk-in / Manual</p>
          <p className="mt-2 text-3xl font-bold text-laterite">{inr(report.walkInConfirmedPaise)}</p>
          <p className="mt-1 text-xs text-ink-soft">Confirmed by admin / offline</p>
        </div>

        <div className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Pending / Requested</p>
          <p className="mt-2 text-3xl font-bold text-amber-800">{inr(report.pendingRevenuePaise)}</p>
          <p className="mt-1 text-xs text-ink-soft">
            {report.counts.requested} requested · {report.counts.pendingPayment} awaiting pay
          </p>
        </div>
      </div>

      {/* Booking Summary Strip */}
      <div className="flex flex-wrap gap-3 rounded-2xl bg-card p-4 text-sm ring-1 ring-line">
        <span>
          Total records: <b>{report.counts.total}</b>
        </span>
        <span className="text-ink-soft">·</span>
        <span>
          Confirmed: <b className="text-green-800">{report.counts.confirmed}</b>
        </span>
        <span className="text-ink-soft">·</span>
        <span>
          Enquiries: <b className="text-sky-800">{report.counts.enquiries}</b>
        </span>
        <span className="text-ink-soft">·</span>
        <span>
          Cancelled / Expired: <b className="text-gray-600">{report.counts.cancelledOrExpired}</b>
        </span>
      </div>

      {/* Monthly + Room-wise Breakdown */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
          <h2 className="text-xl font-semibold text-palm-dark">Monthly Revenue</h2>
          {report.monthly.length === 0 ? (
            <p className="mt-4 text-sm text-ink-soft">No confirmed bookings for this period.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-ink-soft">
                  <tr>
                    <th className="py-2 pr-3">Month</th>
                    <th className="py-2 pr-3">Bookings</th>
                    <th className="py-2 pr-3">Online</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {report.monthly.map((m) => (
                    <tr key={m.month}>
                      <td className="py-2.5 pr-3 font-semibold">{m.month}</td>
                      <td className="py-2.5 pr-3">{m.bookings}</td>
                      <td className="py-2.5 pr-3 text-green-800">{inr(m.onlinePaise)}</td>
                      <td className="py-2.5 text-right font-semibold">{inr(m.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
          <h2 className="text-xl font-semibold text-palm-dark">Revenue by Room</h2>
          {report.byRoom.length === 0 ? (
            <p className="mt-4 text-sm text-ink-soft">No room revenue recorded yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-ink-soft">
                  <tr>
                    <th className="py-2 pr-3">Room</th>
                    <th className="py-2 pr-3">Bookings</th>
                    <th className="py-2 pr-3">Units</th>
                    <th className="py-2 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {report.byRoom.map((r) => (
                    <tr key={r.roomName}>
                      <td className="py-2.5 pr-3 font-semibold">{r.roomName}</td>
                      <td className="py-2.5 pr-3">{r.bookings}</td>
                      <td className="py-2.5 pr-3">{r.units}</td>
                      <td className="py-2.5 text-right font-semibold">{inr(r.totalPaise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Recent Confirmed Transactions */}
      <section className="rounded-2xl bg-card p-5 shadow-sm ring-1 ring-line">
        <h2 className="text-xl font-semibold text-palm-dark">Recent Confirmed Bookings</h2>
        {report.recentConfirmed.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">No confirmed bookings found.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Guest</th>
                  <th className="py-2 pr-3">Room</th>
                  <th className="py-2 pr-3">Dates</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2 pr-3">Payment ID</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {report.recentConfirmed.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs">#{b.id}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold">{b.name}</div>
                      <div className="text-xs text-ink-soft">{b.phone}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {b.roomName} ({b.units})
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {b.checkIn} → {b.checkOut}
                    </td>
                    <td className="py-2.5 pr-3 capitalize">{b.source}</td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-ink-soft">
                      {b.razorpayPaymentId ?? "—"}
                    </td>
                    <td className="py-2.5 text-right font-semibold">{inr(b.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
