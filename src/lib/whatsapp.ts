import { site } from "@/data/site";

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
  /** Un van supplémentaire a été demandé pour les bagages. */
  extraVehicle?: boolean;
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
  if (b.vehicle) lines.push(`Véhicule : ${b.qty && b.qty > 1 ? `${b.qty} × ` : ""}${b.vehicle}`);
  if (b.extraVehicle) lines.push("Van supplémentaire : Mercedes Classe V, pour les bagages.");
  if (b.price) lines.push(`Prix total : ${b.price} € TTC`);
  if (b.flight) lines.push(`Vol : ${b.flight}`);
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
