// Espace Pro (v1.3) — MODE DÉMO, utilisé seulement si site.proApi.baseUrl est vide.
// Permet de tester tout le parcours sans API : n'importe quel e-mail et n'importe quel mot de passe,
// puis n'importe quel code à 6 chiffres (comme la double authentification de l'API). Les données restent dans l'onglet (sessionStorage).
import { ApiError, type LoginResult, type NewReservation, type ProUser, type Reservation } from "./types";

const KEY = "mbc-pro-demo";
const user: ProUser = {
  id: "u1", firstName: "Camille", lastName: "Laurent", email: "c.laurent@sbm.mc", phone: "+377 6 12 34 56 78",
  role: "admin", company: { id: "c1", name: "Hôtel Hermitage Monte-Carlo" },
};
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const seed = (): Reservation[] => [
  { id: "1", ref: "MBC-24900", from: "Hôtel Hermitage, Monaco", to: "Aéroport Nice Côte d'Azur, Terminal 2", date: day(1), time: "09:30", passengers: 2, bags: 3, vehicle: "Mercedes Classe S / EQS", price: 160, status: "confirmee", bookedBy: "Jean P.", driver: { name: "Marc B." }, plate: "DS-428-MC", createdAt: new Date().toISOString() },
  { id: "2", ref: "MBC-24910", from: "Héliport de Monaco", to: "Hôtel Hermitage, Monaco", date: day(2), time: "14:00", passengers: 1, bags: 1, vehicle: "Mercedes Classe E", price: 60, status: "en_attente", bookedBy: "Camille L.", createdAt: new Date().toISOString() },
  { id: "3", ref: "MBC-24790", from: "Aéroport Nice Côte d'Azur, Terminal 1", to: "Hôtel Hermitage, Monaco", date: day(-3), time: "18:30", passengers: 3, bags: 4, vehicle: "Mercedes Classe V", price: 180, status: "terminee", bookedBy: "Camille L.", driver: { name: "Sofia R." }, plate: "FK-112-MC", voucherUrl: "#", createdAt: new Date().toISOString() },
  { id: "4", ref: "MBC-24760", from: "Hôtel Hermitage, Monaco", to: "Gare de Monaco", date: day(-8), time: "07:45", passengers: 1, bags: 1, vehicle: "Mercedes Classe E", price: 45, status: "annulee", bookedBy: "Jean P.", createdAt: new Date().toISOString() },
];
type State = { logged: boolean; list: Reservation[] };
const load = (): State => { try { const s = sessionStorage.getItem(KEY); if (s) return JSON.parse(s); } catch {} return { logged: false, list: seed() }; };
const save = (s: State) => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 400));

export const me = async () => wait(load().logged ? user : null);
export const login = async (email: string, password: string): Promise<LoginResult> => {
  if (!email.includes("@") || !password) throw new ApiError("E-mail ou mot de passe incorrect.", 403);
  return wait({ status: "code", challengeId: "demo", sentTo: email });
};
export const verify = async (_: string, code: string) => {
  if (!/^\d{6}$/.test(code)) throw new ApiError("Code incorrect.", 403);
  const s = load(); s.logged = true; save(s); return wait(user);
};
export const logout = async () => { const s = load(); s.logged = false; save(s); };
export const reservations = async (scope: "upcoming" | "past") => {
  const today = new Date().toISOString().slice(0, 10);
  const list = load().list.filter((r) => (scope === "upcoming" ? r.date >= today && r.status !== "terminee" && r.status !== "annulee" : r.date < today || r.status === "terminee" || r.status === "annulee"));
  return wait(list.sort((a, b) => (scope === "upcoming" ? 1 : -1) * (a.date + a.time).localeCompare(b.date + b.time)));
};
export const create = async (r: NewReservation) => {
  const s = load();
  const res: Reservation = { ...r, price: r.price ?? null, customVehicle: Boolean(r.customVehicle), id: String(Date.now()), ref: `MBC-${25000 + s.list.length}`, status: "en_attente", bookedBy: `${user.firstName} ${user.lastName[0]}.`, createdAt: new Date().toISOString() };
  s.list.push(res); save(s); return wait(res);
};
export const update = async (ref: string, r: NewReservation) => {
  const s = load(); const i = s.list.findIndex((x) => x.ref === ref);
  if (i < 0) throw new ApiError("Réservation introuvable.");
  s.list[i] = { ...s.list[i], ...r, price: r.price ?? null, customVehicle: Boolean(r.customVehicle), status: "en_attente" }; save(s); return wait(s.list[i]);
};
