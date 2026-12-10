import type { Booking } from "./whatsapp";

/** Utilitaires sans React : utilisables côté serveur et côté navigateur. */
export function bookingQuery(b: Partial<Booking>) {
  const q = new URLSearchParams();
  Object.entries(b).forEach(([k, v]) => {
    // Le prix est recalculé à chaque étape ; le numéro de vol n'est saisi qu'à la dernière.
    if (k === "price" || k === "extraPrice" || k === "flight") return;
    if (v === undefined || v === "") return;
    q.set(k === "passengers" ? "pax" : k, String(v));
  });
  return q.toString();
}

const MONACO_TZ = "Europe/Monaco";
/** Délai minimum entre la réservation et la prise en charge. */
const MIN_LEAD_MS = 2 * 3600 * 1000;

const monacoFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: MONACO_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

/** Date (AAAA-MM-JJ) et heure (HH:MM) à Monaco pour un instant donné. */
function monacoParts(ms: number) {
  const p = Object.fromEntries(monacoFormat.formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Date du jour au format AAAA-MM-JJ, à l'heure de Monaco (et non celle du navigateur). */
export function todayIso() {
  return monacoParts(Date.now()).date;
}

/** Dernier jour réservable : six mois calendaires à partir d'aujourd'hui à Monaco. */
export function latestPickupDate() {
  const [year, month, day] = todayIso().split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + 6, 0)).getUTCDate();
  return new Date(Date.UTC(year, month + 5, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

/** Premier créneau de prise en charge possible : maintenant + 2 h, à l'heure de Monaco. */
export function earliestPickup() {
  return monacoParts(Date.now() + MIN_LEAD_MS);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Vrai si la chaîne est une date AAAA-MM-JJ qui existe vraiment. */
export function isValidDate(value: string) {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidTime(value: string) {
  return TIME_RE.test(value);
}

/** Vrai si le créneau est compris entre +2 h et six mois (heure de Monaco). */
export function isPickupValid(date: string, time: string) {
  if (!isValidDate(date) || !isValidTime(time)) return false;
  const min = earliestPickup();
  return date <= latestPickupDate() && `${date}T${time}` >= `${min.date}T${min.time}`;
}

/** Un trajet est complet (départ, arrivée, créneau valide) pour passer aux étapes suivantes. */
export function isBookingComplete(b: Pick<Booking, "from" | "to" | "date" | "time">) {
  return Boolean(b.from.trim() && b.to.trim() && isPickupValid(b.date, b.time));
}

/** Compare deux adresses sans tenir compte de la casse, des accents ni de la ponctuation. */
export function sameAddress(a: string, b: string) {
  const n = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return n(a) !== "" && n(a) === n(b);
}

/** Détecte un aéroport dans une adresse (pour proposer la saisie du numéro de vol). */
export function isAirportAddress(value: string) {
  return /a[eé]roport|airport|aeroporto|аэропорт|nice c[oô]te d'azur/i.test(value);
}

/** Terminaux proposés quand l'adresse saisie correspond à l'aéroport de Nice Côte d'Azur. */
export const niceAirportTerminals = ["Terminal 1", "Terminal 2", "Terminal Affaires"];

const NICE_AIRPORT_RE = /a[eé]roport.*nice|nice.*a[eé]roport|nice c[oô]te d'azur/i;

/** Détecte si une adresse saisie correspond à l'aéroport de Nice, pour proposer un terminal. */
export function isNiceAirport(value: string) {
  return NICE_AIRPORT_RE.test(value);
}

/** Ajoute (ou remplace) la mention du terminal à la fin d'une adresse d'aéroport. */
export function withNiceTerminal(value: string, terminal: string) {
  const base = value.replace(/,?\s*Terminal\s+(1|2|Affaires)\s*$/i, "").trim();
  return `${base}, ${terminal}`;
}
