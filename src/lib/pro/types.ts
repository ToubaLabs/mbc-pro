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

/** Client final pour qui la course est réservée (saisi par l'établissement). */
export type ClientInfo = { firstName: string; lastName: string; phone: string };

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
  /** Transfert simple (par défaut) ou mise à disposition au tarif horaire */
  service?: "transfer" | "hourly";
  /** Durée de la mise à disposition, en heures */
  hours?: number;
  /** Anciennes courses seulement (durée en jours, plus proposée) : prix sur demande */
  days?: number;
  /** Véhicule libre saisi par l'établissement : prix sur demande (price vaut null) */
  customVehicle?: boolean;
  /** Absent sur les courses créées avant l'ajout de ces informations */
  client?: ClientInfo;
  /** Numéro de vol ou de train */
  flight?: string;
  /** Instructions pour le chauffeur */
  notes?: string;
  price: number | null; // en euros, TTC ; null = prix sur demande (véhicule libre)
  status: ReservationStatus;
  bookedBy: string; // prénom + initiale de la personne qui a réservé
  driver?: { name: string; phone?: string };
  plate?: string;
  /** Lien du bon signé (PDF), disponible quand la course est terminée */
  voucherUrl?: string;
  createdAt: string; // ISO
};

/** Données envoyées par l'étape 3 « Confirmation » du formulaire du site. */
export type NewReservation = Pick<Reservation, "from" | "to" | "date" | "time" | "passengers" | "bags" | "vehicle" | "qty" | "extraVan" | "service" | "hours" | "client" | "flight" | "notes"> & {
  /** Prix calculé côté serveur (celui du navigateur est ignoré) ; absent pour un véhicule libre */
  price?: number;
  /** Véhicule libre demandé (texte) : le prix est alors sur demande */
  customVehicle?: string;
};

export type LoginResult =
  | { status: "ok"; user: ProUser }
  | { status: "code"; challengeId: string; sentTo: string };

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}
