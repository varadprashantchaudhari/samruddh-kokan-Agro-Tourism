import Link from "next/link";
import { Header } from "@/components/Header";
import { getDict } from "@/lib/i18n";
import { getCustomer } from "@/lib/customer";
import { site, whatsappLink } from "@/lib/site";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await getDict();
  const brand = lang === "mr" ? site.shortMr : site.shortEn;
  const customer = await getCustomer();

  return (
    <>
      <Header lang={lang} nav={t.nav} brand={brand} loggedIn={Boolean(customer)} />
      <main>{children}</main>

      <footer className="mt-20 bg-palm-dark text-sand">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-3">
          <div>
            <p className="font-display text-2xl">{lang === "mr" ? site.nameMr : site.nameEn}</p>
            <p className="mt-2 text-sand/80">{t.footer.tagline}</p>
          </div>
          <div className="space-y-2 text-sand/90">
            <p>{lang === "mr" ? site.addressMr : site.addressEn}</p>
            <a href={`tel:${site.phoneTel}`} className="block hover:text-gold">
              📞 {site.phoneDisplay}
            </a>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sand/90">
            <Link href="/rooms" className="hover:text-gold">{t.nav.rooms}</Link>
            <Link href="/events" className="hover:text-gold">{t.nav.events}</Link>
            <Link href="/gallery" className="hover:text-gold">{t.nav.gallery}</Link>
            <Link href="/contact" className="hover:text-gold">{t.nav.contact}</Link>
            <Link href="/book" className="hover:text-gold">{t.book.title}</Link>
            <Link href="/account" className="hover:text-gold">{t.nav.account}</Link>
          </div>
        </div>
        <p className="border-t border-white/10 py-4 text-center text-sm text-sand/60">
          © {new Date().getFullYear()} {site.nameEn}. {t.footer.rights}
          {" · "}
          <Link href="/admin/login" className="text-xs text-sand/45 hover:text-sand/85">
            Admin Login
          </Link>
        </p>
      </footer>

      <a
        href={whatsappLink(lang === "mr" ? "नमस्कार! मला मुक्कामाबद्दल माहिती हवी आहे." : "Hello! I'd like to know about a stay.")}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp"
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105"
      >
        <svg viewBox="0 0 32 32" className="h-7 w-7 fill-current" aria-hidden>
          <path d="M16 3C8.8 3 3 8.7 3 15.8c0 2.3.6 4.5 1.8 6.4L3 29l7-1.8c1.8 1 3.9 1.5 6 1.5 7.2 0 13-5.7 13-12.8S23.2 3 16 3zm0 23.4c-1.9 0-3.8-.5-5.4-1.5l-.4-.2-4.1 1.1 1.1-4-.3-.4c-1.1-1.7-1.7-3.6-1.7-5.6C5.2 10 10 5.3 16 5.3s10.8 4.7 10.8 10.5S22 26.4 16 26.4zm5.9-7.8c-.3-.2-1.9-1-2.2-1.1-.3-.1-.5-.2-.7.2-.2.3-.8 1-1 1.2-.2.2-.4.2-.7.1-.3-.2-1.4-.5-2.6-1.6-1-.9-1.6-1.9-1.8-2.2-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.7s1.2 3.2 1.4 3.4c.2.2 2.4 3.6 5.8 5 .8.3 1.4.5 1.9.7.8.3 1.5.2 2.1.1.6-.1 1.9-.8 2.2-1.5.3-.7.3-1.4.2-1.5-.1-.2-.3-.3-.6-.4z" />
        </svg>
      </a>
    </>
  );
}
