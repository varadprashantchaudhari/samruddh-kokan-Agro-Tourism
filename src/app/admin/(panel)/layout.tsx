import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../actions";

export const metadata = { title: "Admin", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const links = [
    { href: "/admin", label: "Bookings · बुकिंग" },
    { href: "/admin/reports", label: "Reports · अहवाल" },
    { href: "/admin/rooms", label: "Rooms · रूम्स" },
    { href: "/admin/events", label: "Events · कार्यक्रम" },
    { href: "/admin/gallery", label: "Gallery · फोटो" },
    { href: "/admin/customers", label: "Customers · ग्राहक" },
    { href: "/admin/settings", label: "My photo · माझा फोटो" },
  ];
  return (
    <div className="min-h-screen">
      <header className="bg-palm-dark text-sand">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/admin" className="flex items-center gap-2.5 font-display text-lg">
            <Image src="/logo.png" alt="Samruddh Kokan" width={32} height={32} className="h-8 w-8 rounded-full object-cover" />
            <span>Samruddh Kokan · Admin</span>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/" className="hover:text-gold" target="_blank">View site ↗</Link>
            <form action={logout}>
              <button className="rounded-full border border-sand/40 px-3 py-1 hover:bg-white/10">Logout</button>
            </form>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-t-lg px-4 py-2 text-sm font-semibold hover:bg-white/10">
              {l.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
