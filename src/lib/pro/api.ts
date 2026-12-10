// Espace Pro (v1.3) — appels à l'API.
// Le site reste statique : toutes les données Pro viennent de l'API (site.proApi.baseUrl).
// Tant que `baseUrl` est vide, le mode démo (lib/pro/demo.ts) répond à la place de l'API.
import { site } from "@/data/site";
import * as demo from "./demo";
import { ApiError, type LoginResult, type NewReservation, type ProUser, type Reservation } from "./types";

const isDemo = () => !site.proApi.baseUrl;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(site.proApi.baseUrl.replace(/\/$/, "") + path, {
    credentials: "include", // session = cookie HttpOnly posé par l'API
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    let message = "Une erreur est survenue. Réessayez ou appelez-nous.";
    try { message = (await res.json()).message ?? message; } catch {}
    throw new ApiError(res.status === 401 ? "unauthorized" : message, res.status);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

const post = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

async function requireExtraVanSupport(r: NewReservation): Promise<void> {
  if (!r.extraVan || isDemo()) return;
  let features: { extraVan?: boolean };
  try {
    features = await call("/pro/features");
  } catch (e) {
    throw new ApiError(`Impossible de vérifier le tarif du van auprès de l'API : ${e instanceof Error ? e.message : "erreur inconnue"}`);
  }
  if (features.extraVan !== true) throw new ApiError("Le van supplémentaire n'est pas encore disponible. Contactez-nous pour réserver.");
}

export const proApi = {
  /** Utilisateur connecté, ou null. */
  me: (): Promise<ProUser | null> =>
    isDemo() ? demo.me() : call<ProUser>("/pro/me").catch((e) => { if (e.message === "unauthorized") return null; throw e; }),
  login: (email: string, password: string): Promise<LoginResult> =>
    isDemo() ? demo.login(email, password) : call("/pro/login", post({ email, password })),
  /** Double authentification : valide le code à 6 chiffres reçu par e-mail. */
  verify: (challengeId: string, code: string): Promise<ProUser> =>
    isDemo() ? demo.verify(challengeId, code) : call<{ user: ProUser }>("/pro/login/verify", post({ challengeId, code })).then((r) => r.user),
  forgotPassword: (email: string): Promise<void> =>
    isDemo() ? Promise.resolve() : call("/pro/password/forgot", post({ email })),
  resetPassword: (token: string, password: string): Promise<void> =>
    isDemo() ? Promise.resolve() : call("/pro/password/reset", post({ token, password })),
  logout: (): Promise<void> => (isDemo() ? demo.logout() : call("/pro/logout", { method: "POST" })),
  reservations: (scope: "upcoming" | "past"): Promise<Reservation[]> =>
    isDemo() ? demo.reservations(scope) : call(`/pro/reservations?scope=${scope}`),
  create: async (r: NewReservation): Promise<Reservation> => {
    await requireExtraVanSupport(r);
    return isDemo() ? demo.create(r) : call("/pro/reservations", post(r));
  },
  update: async (ref: string, r: NewReservation): Promise<Reservation> => {
    await requireExtraVanSupport(r);
    return isDemo() ? demo.update(ref, r) : call(`/pro/reservations/${encodeURIComponent(ref)}`, { method: "PATCH", body: JSON.stringify(r) });
  },
};
