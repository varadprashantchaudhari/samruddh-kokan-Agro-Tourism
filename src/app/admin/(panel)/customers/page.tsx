import { getBookings, getCustomers } from "@/lib/data";
import { whatsappLink } from "@/lib/site";

export default async function CustomersAdmin() {
  const [customers, bookings] = await Promise.all([getCustomers(), getBookings()]);
  const stats = new Map<number, { count: number; paid: number }>();
  for (const { booking: b } of bookings) {
    if (!b.customerId) continue;
    const s = stats.get(b.customerId) ?? { count: 0, paid: 0 };
    s.count++;
    if (b.paidAt) s.paid += b.amount;
    stats.set(b.customerId, s);
  }

  return (
    <>
      <h1 className="text-3xl text-palm-dark">Customers · ग्राहक ({customers.length})</h1>
      <div className="mt-6 overflow-x-auto rounded-2xl bg-card ring-1 ring-line">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Mobile</th>
              <th className="p-3">Email</th>
              <th className="p-3">Bookings</th>
              <th className="p-3">Paid</th>
              <th className="p-3">Joined</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => {
              const s = stats.get(c.id);
              return (
                <tr key={c.id} className="border-b border-line/60 last:border-0">
                  <td className="p-3 font-semibold">{c.name}</td>
                  <td className="p-3"><a href={`tel:+91${c.phone}`} className="hover:underline">{c.phone}</a></td>
                  <td className="p-3">{c.email ?? "—"}</td>
                  <td className="p-3">{s?.count ?? 0}</td>
                  <td className="p-3">₹{((s?.paid ?? 0) / 100).toLocaleString("en-IN")}</td>
                  <td className="p-3 text-ink-soft">{c.createdAt.toLocaleDateString("en-IN")}</td>
                  <td className="p-3">
                    <a href={whatsappLink(`Namaskar ${c.name}!`, c.phone)} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-700">
                      WhatsApp
                    </a>
                  </td>
                </tr>
              );
            })}
            {customers.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-ink-soft">No customers yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
