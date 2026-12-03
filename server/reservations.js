import { findVehicle, priceFor } from "./pricing.js";
import { refOf } from "./messages.js";

const now = () => new Date().toISOString();
/** Date du jour à Monaco, au format AAAA-MM-JJ. */
export const todayMonaco = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const text = (value, label) => {
  const s = typeof value === "string" ? value.trim() : "";
  if (!s || s.length > 200) throw new HttpError(400, `${label} : valeur manquante ou trop longue.`);
  return s;
};
const int = (value, label, min, max) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${label} : valeur invalide.`);
  return n;
};

/** Valide une demande de course et recalcule le prix : celui envoyé par le navigateur est ignoré. */
export function parseTrip(body) {
  if (!body || typeof body !== "object") throw new HttpError(400, "Demande invalide.");
  if (body.extraVan !== undefined && typeof body.extraVan !== "boolean") throw new HttpError(400, "Van supplémentaire : valeur invalide.");
  const trip = {
    from: text(body.from, "Départ"),
    to: text(body.to, "Destination"),
    date: String(body.date ?? ""),
    time: String(body.time ?? ""),
    passengers: int(body.passengers, "Passagers", 1, 20),
    bags: int(body.bags, "Bagages", 0, 30),
    vehicle: text(body.vehicle, "Véhicule"),
    qty: body.qty === undefined || body.qty === null ? 1 : int(body.qty, "Quantité", 1, 2),
    extraVan: body.extraVan === true,
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trip.date) || Number.isNaN(Date.parse(trip.date))) throw new HttpError(400, "Date invalide.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(trip.time)) throw new HttpError(400, "Heure invalide.");
  if (trip.date < todayMonaco()) throw new HttpError(422, "La date de la course est déjà passée.");
  const vehicle = findVehicle(trip.vehicle);
  if (!vehicle) throw new HttpError(422, "Véhicule inconnu.");
  if (trip.extraVan && trip.qty !== 1) throw new HttpError(400, "Quantité incompatible avec le van supplémentaire.");
  if (trip.passengers > vehicle.passengers * trip.qty) throw new HttpError(422, "Trop de passagers pour ce véhicule.");
  const price = priceFor(trip.from, trip.to, trip.vehicle, trip.extraVan);
  if (price === undefined) throw new HttpError(422, "Ce trajet est sur devis : appelez-nous au +33 6 49 83 14 34.");
  return { ...trip, vehicle: vehicle.name, price };
}

const SELECT = `
  SELECT r.*, u.first_name, u.last_name, u.email, u.phone, c.name AS company_name
  FROM reservations r JOIN users u ON u.id = r.user_id JOIN companies c ON c.id = r.company_id`;

export const getReservation = (db, id) => db.get(`${SELECT} WHERE r.id = ?`, id);

export function toApi(r) {
  return {
    id: String(r.id),
    ref: refOf(r.id),
    from: r.from_addr,
    to: r.to_addr,
    date: r.date,
    time: r.time,
    passengers: r.passengers,
    bags: r.bags,
    vehicle: r.vehicle,
    qty: r.qty > 1 ? r.qty : undefined,
    extraVan: Boolean(r.extra_van),
    price: r.price,
    status: r.status,
    bookedBy: `${r.first_name} ${r.last_name[0]}.`,
    driver: r.driver_name ? { name: r.driver_name } : undefined,
    plate: r.plate || undefined,
    createdAt: r.created_at,
  };
}

export function listForCompany(db, companyId, scope) {
  const upcoming = scope === "upcoming";
  const where = upcoming ? "r.date >= ? AND r.status IN ('en_attente', 'confirmee')" : "(r.date < ? OR r.status IN ('terminee', 'annulee'))";
  const order = upcoming ? "r.date, r.time" : "r.date DESC, r.time DESC";
  return db.all(`${SELECT} WHERE r.company_id = ? AND ${where} ORDER BY ${order}`, companyId, todayMonaco());
}

export const listByStatus = (db, status) => db.all(`${SELECT} WHERE r.status = ? ORDER BY r.date, r.time`, status);
export const listToNotify = (db) => db.all(`${SELECT} WHERE r.notify IS NOT NULL ORDER BY r.updated_at`);

const addHistory = (db, id, status, note = null) =>
  db.run("INSERT INTO status_history (reservation_id, status, note, at) VALUES (?, ?, ?, ?)", id, status, note, now());

export async function createReservation(db, user, trip) {
  const at = now();
  const { lastId } = await db.run(
    `INSERT INTO reservations (company_id, user_id, from_addr, to_addr, date, time, passengers, bags, vehicle, qty, extra_van, price, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    user.company_id, user.id, trip.from, trip.to, trip.date, trip.time, trip.passengers, trip.bags, trip.vehicle, trip.qty, Number(trip.extraVan), trip.price, at, at,
  );
  await addHistory(db, lastId, "en_attente", "Demande créée");
  return getReservation(db, lastId);
}

/** Une modification repasse la course en attente de validation ; refusée si terminée ou annulée. */
export async function updateReservation(db, id, trip) {
  const current = await getReservation(db, id);
  if (!current) throw new HttpError(404, "Réservation introuvable.");
  if (current.status === "terminee" || current.status === "annulee") throw new HttpError(409, "Cette course ne peut plus être modifiée.");
  await db.run(
    `UPDATE reservations SET from_addr = ?, to_addr = ?, date = ?, time = ?, passengers = ?, bags = ?, vehicle = ?, qty = ?, extra_van = ?, price = ?,
       status = 'en_attente', driver_name = NULL, plate = NULL, notify = NULL, updated_at = ? WHERE id = ?`,
    trip.from, trip.to, trip.date, trip.time, trip.passengers, trip.bags, trip.vehicle, trip.qty, Number(trip.extraVan), trip.price, now(), id,
  );
  await addHistory(db, id, "en_attente", "Demande modifiée");
  return getReservation(db, id);
}

const TRANSITIONS = { confirmee: ["en_attente"], annulee: ["en_attente", "confirmee"], terminee: ["confirmee"] };

/** Changement de statut décidé par l'équipe (page d'administration). */
export async function setStatus(db, id, status, { driver, plate } = {}) {
  const current = await getReservation(db, id);
  if (!current) throw new HttpError(404, "Réservation introuvable.");
  if (!TRANSITIONS[status]?.includes(current.status)) throw new HttpError(409, `Passage impossible de « ${current.status} » à « ${status} ».`);
  const notify = status === "confirmee" || status === "annulee" ? status : null;
  await db.run(
    "UPDATE reservations SET status = ?, driver_name = COALESCE(?, driver_name), plate = COALESCE(?, plate), notify = ?, updated_at = ? WHERE id = ?",
    status, driver || null, plate || null, notify, now(), id,
  );
  await addHistory(db, id, status);
  return getReservation(db, id);
}

export const markNotified = (db, id) => db.run("UPDATE reservations SET notify = NULL WHERE id = ?", id);
