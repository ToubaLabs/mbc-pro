// Espace Pro (v1.3) — types partagés entre le site et l'API.
// Le contrat de l'API est décrit dans server/README.md.

export type ProUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  /** Numéro WhatsApp qui reçoit les confirmations (format international) */
  phone: string;
  role: "admin" | "membre";
  company: {
    id: string;
    name: string; // ex. « Hôtel Hermitage Monte-Carlo »
  };
};

export type ReservationStatus = "en_attente" | "confirmee" | "terminee" | "annulee";

export type Reservation = {
  id: string;
  ref: string; // ex. « MBC-24903 »
  from: string;
  to: string;
  date: string; // AAAA-MM-JJ
  time: string; // HH:MM
  passengers: number;
  bags: number;
  vehicle: string;
  qty?: number;
  extraVan?: boolean;
  price: number; // en euros, TTC
  status: ReservationStatus;
  bookedBy: string; // prénom + initiale de la personne qui a réservé
  driver?: { name: string; phone?: string };
  plate?: string;
  /** Lien du bon signé (PDF), disponible quand la course est terminée */
  voucherUrl?: string;
  createdAt: string; // ISO
};

/** Données envoyées par l'étape 3 « Confirmation » du formulaire du site. */
export type NewReservation = Pick<Reservation, "from" | "to" | "date" | "time" | "passengers" | "bags" | "vehicle" | "qty" | "extraVan" | "price">;

export type LoginResult =
  | { status: "ok"; user: ProUser }
  | { status: "code"; challengeId: string; sentTo: string };

export const statusLabel: Record<ReservationStatus, string> = {
  en_attente: "En attente de validation",
  confirmee: "Confirmée",
  terminee: "Terminée",
  annulee: "Annulée",
};

export class ApiError extends Error {}
