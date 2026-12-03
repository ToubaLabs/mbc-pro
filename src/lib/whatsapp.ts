import { site } from "@/data/site";
import { EXTRA_VEHICLE_SLUG, vehicles } from "@/data/vehicles";

/**
 * Construit un lien WhatsApp avec un message pré-rempli.
 * Rien n'est envoyé à un serveur : le lien ouvre l'application WhatsApp du visiteur,
 * qui choisit lui-même d'envoyer le message.
 */
export function whatsappLink(message?: string) {
  const base = `https://wa.me/${site.whatsapp}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export type Booking = {
  from: string;
  to: string;
  date: string; // AAAA-MM-JJ
  time: string; // HH:MM
  passengers: number;
  bags: number;
  vehicle?: string;
  qty?: number;
  price?: number;
  flight?: string;
  /** Un véhicule supplémentaire (van) a été ajouté car les bagages dépassent la capacité du véhicule choisi. */
  extraVehicle?: boolean;
  /** Prix du véhicule supplémentaire sur le même trajet. */
  extraPrice?: number;
  /** Espace Pro (v1.3) : référence de la réservation en cours de modification */
  modif?: string;
  /** Espace Pro : mise à disposition (tarif horaire) au lieu d'un transfert simple */
  service?: "hourly";
  /** Espace Pro : durée de la mise à disposition, en heures (3 à 96) */
  hours?: number;
  /** Espace Pro : durée de la mise à disposition en jours (5 et plus, au-delà de 96 h) ; prix sur demande */
  days?: number;
  /** Espace Pro : véhicule libre saisi par l'établissement (prix sur demande) */
  other?: string;
};

/** Total du trajet : prix du véhicule choisi, plus celui du van supplémentaire le cas échéant. Indéfini si un prix manque. */
export function totalPrice(price?: number, extraPrice?: number, extra?: boolean) {
  if (price === undefined) return undefined;
  if (!extra) return price;
  return extraPrice === undefined ? undefined : price + extraPrice;
}

export function formatDate(iso: string) {
  if (!iso) return "";
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function bookingMessage(b: Booking) {
  const lines = [
    "Bonjour, je souhaite réserver un chauffeur.",
    `Trajet : ${b.from} → ${b.to}`,
    `Date : ${formatDate(b.date)}, ${b.time}`,
    `Passagers : ${b.passengers}, bagages : ${b.bags}`,
  ];
  if (b.vehicle) lines.push(`Véhicule : ${b.qty && b.qty > 1 ? `${b.qty} × ` : ""}${b.vehicle} (${b.price ? `${b.price} €` : "tarif sur demande"})`);
  if (b.extraVehicle) {
    const van = vehicles.find((v) => v.slug === EXTRA_VEHICLE_SLUG);
    lines.push(`Véhicule supplémentaire pour les bagages : ${van?.name ?? "Mercedes Classe V"} (${b.extraPrice ? `${b.extraPrice} €` : "tarif sur demande"})`);
    const total = totalPrice(b.price, b.extraPrice, true);
    if (total !== undefined) lines.push(`Total : ${total} €`);
  }
  if (b.flight?.trim()) lines.push(`Vol : ${b.flight.trim()}`);
  return lines.join("\n");
}

export type EventRequest = {
  type: string;
  date: string;
  hours: string;
  place: string;
  guests: number;
  sedans: number;
  vans: number;
  /** Véhicule souhaité, choisi dans le menu déroulant du formulaire de devis. */
  vehicle: string;
  passengers: number;
  bags: number;
  notes: string;
};

export function eventMessage(e: EventRequest) {
  const lines = [
    "Bonjour, je souhaite un devis pour un événement.",
    `Événement : ${e.type}, ${formatDate(e.date)}`,
  ];
  if (e.hours) lines.push(`Horaires : ${e.hours}`);
  lines.push(`Lieu : ${e.place}`);
  lines.push(`Invités : ${e.guests}, véhicules : ${e.sedans} berline(s) et ${e.vans} van(s)`);
  if (e.vehicle) lines.push(`Véhicule souhaité : ${e.vehicle}, ${e.passengers} passager(s), ${e.bags} bagage(s)`);
  if (e.notes) lines.push(`Précisions : ${e.notes}`);
  return lines.join("\n");
}
