import type { Metadata } from "next";
import { Mukta, Tiro_Devanagari_Marathi } from "next/font/google";
import "./globals.css";
import { getLang } from "@/lib/i18n";
import { site } from "@/lib/site";

const mukta = Mukta({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
});

const tiro = Tiro_Devanagari_Marathi({
  subsets: ["devanagari", "latin"],
  weight: "400",
  variable: "--font-tiro",
});

export const metadata: Metadata = {
  title: {
    default: `${site.nameEn} | Chindar, Malvan`,
    template: `%s | ${site.shortEn}`,
  },
  description:
    "Family-run agro tourism farm stay in Chindar near Tarkarli, Malvan. Home-cooked Malvani food, farm walks, events and stays. समृद्ध कोकण कृषी पर्यटन केंद्र.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} data-scroll-behavior="smooth" className={`${mukta.variable} ${tiro.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
