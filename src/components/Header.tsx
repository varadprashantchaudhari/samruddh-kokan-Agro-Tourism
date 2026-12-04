"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { setLang } from "@/app/actions";
import type { Dict, Lang } from "@/lib/i18n";

type Props = { lang: Lang; nav: Dict["nav"]; brand: string; loggedIn: boolean };

export function Header({ lang, nav, brand, loggedIn }: Props) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const path = usePathname();

  const links = [
    { href: "/", label: nav.home },
    { href: "/rooms", label: nav.rooms },
    { href: "/#experiences", label: nav.experiences },
    { href: "/events", label: nav.events },
    { href: "/gallery", label: nav.gallery },
    { href: "/contact", label: nav.contact },
    { href: loggedIn ? "/account" : "/login", label: loggedIn ? nav.account : nav.login },
  ];

  const toggle = () => start(() => setLang(lang === "mr" ? "en" : "mr"));

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-sand/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <Image src="/logo.png" alt={brand} width={40} height={40} className="h-10 w-10 rounded-full object-cover ring-1 ring-line" />
          <span className="font-display text-lg leading-tight text-palm-dark">{brand}</span>
        </Link>

        <nav className="hidden items-center gap-5 text-[15px] font-medium lg:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`hover:text-laterite ${path === l.href ? "text-laterite" : "text-ink-soft"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={toggle}
            disabled={pending}
            className="rounded-full border border-line bg-card px-3 py-1.5 text-sm font-semibold text-palm-dark hover:border-palm"
            aria-label="Change language"
          >
            {lang === "mr" ? "English" : "मराठी"}
          </button>
          <Link href="/rooms" className="btn btn-primary hidden !py-2 text-sm sm:inline-flex">
            {nav.book}
          </Link>
          <button
            className="grid h-10 w-10 place-items-center rounded-lg border border-line lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={open}
          >
            <span className="text-xl">{open ? "✕" : "☰"}</span>
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-line bg-sand px-4 pb-4 lg:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block border-b border-line/60 py-3 font-medium"
            >
              {l.label}
            </Link>
          ))}
          <Link href="/rooms" onClick={() => setOpen(false)} className="btn btn-primary mt-4 w-full">
            {nav.book}
          </Link>
        </nav>
      )}
    </header>
  );
}
