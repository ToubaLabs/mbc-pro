import { routes, type Route } from "./routes";
import type { Locale } from "@/i18n/locales";

/**
 * Pages « chauffeur privé Monaco ↔ destination » : une par trajet de la grille tarifaire (routes.ts).
 * Les noms de destination sont ceux de `pricing.routeLabels` (déjà traduits) ; les prix viennent de routes.ts.
 */
export type Transfer = {
  slug: string;
  routeId: Route["id"];
  /** Destination (en français) pré-remplie dans la réservation : doit être reconnue par `routePrice`. */
  bookingTo: string;
};

export const transfers: Transfer[] = [
  { slug: "monaco-nice-aeroport", routeId: "nice", bookingTo: "Aéroport Nice Côte d'Azur" },
  { slug: "monaco-beaulieu-eze-cap-ferrat", routeId: "beaulieu-eze-cap-ferrat-villefranche", bookingTo: "Beaulieu-sur-Mer" },
  { slug: "monaco-cannes", routeId: "cap-antibes-cannes", bookingTo: "Cannes" },
  { slug: "monaco-saint-tropez", routeId: "saint-tropez", bookingTo: "Saint-Tropez" },
  { slug: "monaco-marseille", routeId: "marseille", bookingTo: "Marseille" },
  { slug: "monaco-megeve-courchevel", routeId: "megeve-courchevel-saint-moritz", bookingTo: "Megève" },
  { slug: "monaco-geneve", routeId: "geneva", bookingTo: "Genève" },
  { slug: "monaco-zurich", routeId: "zurich", bookingTo: "Zurich" },
  { slug: "monaco-vintimille", routeId: "ventimiglia", bookingTo: "Ventimiglia" },
  { slug: "monaco-san-remo", routeId: "san-remo", bookingTo: "San Remo" },
  { slug: "monaco-genes", routeId: "genova-albenga", bookingTo: "Genova" },
  { slug: "monaco-portofino", routeId: "rapallo-portofino", bookingTo: "Portofino" },
  { slug: "monaco-milan", routeId: "milan", bookingTo: "Milano" },
];

export const getTransfer = (slug: string) => transfers.find((t) => t.slug === slug);

export function transferRoute(t: Transfer) {
  const index = routes.findIndex((r) => r.id === t.routeId);
  return { route: routes[index], index };
}

/** Prix le plus bas de la grille pour ce trajet. */
export function lowestPrice(route: Route) {
  const values = Object.values(route.prices).filter((p): p is number => p !== undefined);
  return values.length ? Math.min(...values) : undefined;
}

const approx: Record<Locale, { about: string; min: string; h: string; km: string }> = {
  fr: { about: "environ", min: "min", h: "h", km: "km" },
  en: { about: "about", min: "min", h: "h", km: "km" },
  it: { about: "circa", min: "min", h: "h", km: "km" },
  ru: { about: "около", min: "мин", h: "ч", km: "км" },
};

/** Distance et durée (saisies en français dans routes.ts) dans la langue demandée. */
function localizeApprox(value: string, locale: Locale) {
  const w = approx[locale];
  return value.replace("environ", w.about).replace(/\bmin\b/, w.min).replace(/\bh\b/, w.h).replace("km", w.km);
}

type Copy = {
  linkLabel: string;
  hubTitle: string;
  hubDescription: string;
  hubIntro: string;
  crumbHub: string;
  fromLabel: string;
  seeRoute: string;
  title: (name: string) => string;
  description: (name: string, price?: number) => string;
  intro: (name: string, facts: string) => string;
  distance: string;
  duration: string;
  tariffsHeading: string;
  bothWays: string;
  reserve: string;
  hourlyHint: string;
  otherHeading: string;
  seeAll: string;
  serviceType: string;
};

const copy: Record<Locale, Copy> = {
  fr: {
    linkLabel: "Trajets au départ de Monaco",
    hubTitle: "Chauffeur privé depuis Monaco : trajets et prix fixes",
    hubDescription: "Transferts avec chauffeur au départ de Monaco vers Nice, Cannes, Saint-Tropez, Milan, Genève et plus : prix fixe, péages inclus.",
    hubIntro: "Choisissez votre destination : chaque trajet a un prix fixe annoncé à l'avance, péages inclus, avec 15 minutes d'attente offertes.",
    crumbHub: "Trajets",
    fromLabel: "dès",
    seeRoute: "Voir le trajet",
    title: (n) => `Chauffeur privé Monaco ↔ ${n}`,
    description: (n, p) => `Transfert avec chauffeur Monaco ↔ ${n} : prix fixe${p ? ` dès ${p} €` : ""}, péages inclus, 15 minutes d'attente offertes. Réservation sur WhatsApp.`,
    intro: (n, f) => `Réservez un transfert privé avec chauffeur entre Monaco et ${n}, dans les deux sens. ${f}Le prix est fixe et annoncé avant la réservation, péages inclus.`,
    distance: "Distance :",
    duration: "Durée :",
    tariffsHeading: "Tarifs fixes par véhicule",
    bothWays: "Le tarif est identique dans les deux sens. Péages inclus.",
    reserve: "Réserver ce trajet",
    hourlyHint: "Pour plusieurs étapes dans la journée, voir la mise à disposition à l'heure.",
    otherHeading: "Autres trajets au départ de Monaco",
    seeAll: "Voir tous les trajets",
    serviceType: "Transfert privé avec chauffeur",
  },
  en: {
    linkLabel: "Trips from Monaco",
    hubTitle: "Private driver from Monaco: routes and fixed prices",
    hubDescription: "Chauffeur transfers from Monaco to Nice, Cannes, Saint-Tropez, Milan, Geneva and more: fixed price, tolls included.",
    hubIntro: "Choose your destination: every trip has a fixed price announced in advance, tolls included, with 15 minutes of waiting time free.",
    crumbHub: "Trips",
    fromLabel: "from",
    seeRoute: "See the trip",
    title: (n) => `Private driver Monaco ↔ ${n}`,
    description: (n, p) => `Chauffeur transfer Monaco ↔ ${n}: fixed price${p ? ` from ${p} €` : ""}, tolls included, 15 minutes' waiting free. Book on WhatsApp.`,
    intro: (n, f) => `Book a private chauffeur transfer between Monaco and ${n}, in both directions. ${f}The price is fixed and announced before you book, tolls included.`,
    distance: "Distance:",
    duration: "Duration:",
    tariffsHeading: "Fixed prices by vehicle",
    bothWays: "The price is the same in both directions. Tolls included.",
    reserve: "Book this trip",
    hourlyHint: "For several stops during the day, see hourly chauffeur hire.",
    otherHeading: "Other trips from Monaco",
    seeAll: "See all trips",
    serviceType: "Private chauffeur transfer",
  },
  it: {
    linkLabel: "Tratte da Monaco",
    hubTitle: "Autista privato da Monaco: tratte e prezzi fissi",
    hubDescription: "Transfer con autista da Monaco a Nizza, Cannes, Saint-Tropez, Milano, Ginevra e altro: prezzo fisso, pedaggi inclusi.",
    hubIntro: "Scegli la destinazione: ogni tratta ha un prezzo fisso comunicato in anticipo, pedaggi inclusi, con 15 minuti di attesa gratuiti.",
    crumbHub: "Tratte",
    fromLabel: "da",
    seeRoute: "Vedi la tratta",
    title: (n) => `Autista privato Monaco ↔ ${n}`,
    description: (n, p) => `Transfer con autista Monaco ↔ ${n}: prezzo fisso${p ? ` da ${p} €` : ""}, pedaggi inclusi, 15 minuti di attesa gratuiti. Prenota su WhatsApp.`,
    intro: (n, f) => `Prenota un transfer privato con autista tra Monaco e ${n}, in entrambe le direzioni. ${f}Il prezzo è fisso e comunicato prima della prenotazione, pedaggi inclusi.`,
    distance: "Distanza:",
    duration: "Durata:",
    tariffsHeading: "Prezzi fissi per veicolo",
    bothWays: "La tariffa è la stessa nei due sensi. Pedaggi inclusi.",
    reserve: "Prenota questa tratta",
    hourlyHint: "Per più tappe nella giornata, scopri il servizio con autista a ore.",
    otherHeading: "Altre tratte da Monaco",
    seeAll: "Vedi tutte le tratte",
    serviceType: "Transfer privato con autista",
  },
  ru: {
    linkLabel: "Маршруты из Монако",
    hubTitle: "Частный водитель из Монако: маршруты и фиксированные цены",
    hubDescription: "Трансферы с водителем из Монако в Ниццу, Канны, Сен-Тропе, Милан, Женеву и другие города: фиксированная цена, пошлины включены.",
    hubIntro: "Выберите направление: у каждого маршрута фиксированная цена, известная заранее, дорожные сборы включены, 15 минут ожидания бесплатно.",
    crumbHub: "Маршруты",
    fromLabel: "от",
    seeRoute: "Смотреть маршрут",
    title: (n) => `Частный водитель Монако ↔ ${n}`,
    description: (n, p) => `Трансфер с водителем Монако ↔ ${n}: фиксированная цена${p ? ` от ${p} €` : ""}, дорожные сборы включены, 15 минут ожидания бесплатно. Бронирование в WhatsApp.`,
    intro: (n, f) => `Закажите частный трансфер с водителем между Монако и ${n} в обе стороны. ${f}Цена фиксирована и сообщается до бронирования, дорожные сборы включены.`,
    distance: "Расстояние:",
    duration: "Время в пути:",
    tariffsHeading: "Фиксированные цены по автомобилям",
    bothWays: "Цена одинакова в обе стороны. Дорожные сборы включены.",
    reserve: "Забронировать маршрут",
    hourlyHint: "Для нескольких остановок в течение дня смотрите почасовую аренду с водителем.",
    otherHeading: "Другие маршруты из Монако",
    seeAll: "Все маршруты",
    serviceType: "Частный трансфер с водителем",
  },
};

export const transferCopy = (locale: Locale) => copy[locale];

/** Phrase « Distance : … Durée : … » si la grille les renseigne, sinon vide. */
export function transferFacts(route: Route, locale: Locale) {
  const c = copy[locale];
  const parts = [
    route.distance ? `${c.distance} ${localizeApprox(route.distance, locale)}.` : "",
    route.duration ? `${c.duration} ${localizeApprox(route.duration, locale)}.` : "",
  ].filter(Boolean);
  return parts.length ? `${parts.join(" ")} ` : "";
}
