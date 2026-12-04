// Business details. Edit here to change contact info across the whole site.
export const site = {
  nameEn: "Samruddh Kokan Agro Tourism Center",
  nameMr: "समृद्ध कोकण कृषी पर्यटन केंद्र",
  shortEn: "Samruddh Kokan",
  shortMr: "समृद्ध कोकण",
  phoneDisplay: "+91 93718 80594",
  phoneTel: "+919371880594",
  // WhatsApp number in international format without "+" (used for wa.me links)
  whatsapp: "919371880594",
  addressEn: "Padekap Road, Chindar, near Tarkarli, Malvan, Sindhudurg, Maharashtra 416614",
  addressMr: "पडेकाप रोड, चिंदर, तारकर्लीजवळ, मालवण, सिंधुदुर्ग, महाराष्ट्र ४१६६१४",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Samruddh+Kokan+Agro+Tourism+Center+Chindar+Malvan",
  mapsEmbed:
    "https://www.google.com/maps?q=6FHR%2BX2V+Chindar,+Malvan,+Maharashtra+416614&output=embed",
  rating: 5.0,
  reviewCount: 23,
};

export function whatsappLink(text: string, to: string = site.whatsapp) {
  let num = to.replace(/\D/g, "");
  if (num.length === 10) num = `91${num}`; // assume Indian mobile
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}
