import { COOKIE, createLimiter, createSession, destroySession, parseCookies, sessionCookie, userFromToken, verifyAgainstDummy, verifyPassword } from "./auth.js";
import { createAdmin } from "./admin.js";
import { teamMessage, idOfRef } from "./messages.js";
import { HttpError, createReservation, getReservation, listForCompany, parseTrip, toApi, updateReservation } from "./reservations.js";

const MAX_BODY = 100_000;
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function isAllowedOrigin(origin, allowedOrigins) {
  if (!origin) return false;
  if (allowedOrigins.includes(origin)) return true;

  let parsedOrigin;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }
  if (parsedOrigin.origin !== origin) return false;

  return allowedOrigins.some((allowed) => {
    const schemeEnd = allowed.indexOf("://");
    if (schemeEnd < 0 || !allowed.includes("*", schemeEnd + 3)) return false;

    const scheme = allowed.slice(0, schemeEnd + 3);
    const hostPattern = allowed.slice(schemeEnd + 3);
    if (!hostPattern || /[/:?#@]/.test(hostPattern)) return false;

    const hostRegex = new RegExp(`^${hostPattern.split("*").map(escapeRegExp).join("[^.]+")}$`);
    return `${parsedOrigin.protocol}//` === scheme && hostRegex.test(parsedOrigin.host);
  });
}

const publicUser = (u) => ({
  id: String(u.id),
  firstName: u.first_name,
  lastName: u.last_name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  company: { id: String(u.company_id), name: u.company_name },
});

const json = (status, body, headers = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });

async function readJson(request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) throw new HttpError(413, "Requête trop volumineuse.");
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "JSON invalide.");
  }
}

/** Lit la configuration dans les variables du Worker (wrangler.jsonc, secrets). */
export function configFrom(env) {
  const siteUrl = (env.SITE_URL ?? "https://monacoblackcar.mc").replace(/\/$/, "");
  return {
    siteUrl,
    allowedOrigins: (env.ALLOWED_ORIGINS ?? siteUrl).split(",").map((s) => s.trim()).filter(Boolean),
    adminPassword: env.ADMIN_PASSWORD ?? "",
    formspreeEndpoint: env.FORMSPREE_ENDPOINT ?? "https://formspree.io/f/xkjjpdva",
    // SameSite=None + Secure en production (site et API sur des domaines différents) ; Lax en développement local.
    secureCookies: !env.LOCAL_DEV,
  };
}

/** Crée le gestionnaire de requêtes de l'API Pro (Request → Response). `ctx.waitUntil` sert aux envois en arrière-plan. */
export function createHandler({ db, notifier, config }) {
  const loginLimiter = createLimiter(db, 5);
  const admin = createAdmin({ db, config });

  async function pro(request, url, path, origin, ctx) {
    // L'API n'accepte les écritures que des sites autorisés (le cookie est envoyé cross-site).
    if (request.method !== "GET" && origin && !isAllowedOrigin(origin, config.allowedOrigins)) throw new HttpError(403, "Origine refusée.");
    const token = parseCookies(request.headers.get("cookie") ?? "")[COOKIE];
    const user = await userFromToken(db, token);
    const requireUser = () => {
      if (!user) throw new HttpError(401, "Non connecté.");
      return user;
    };
    const notify = (message, replyTo) => ctx.waitUntil(notifier.team(message, replyTo));

    if (request.method === "GET" && path === "/pro/me") return json(200, publicUser(requireUser()));
    if (request.method === "GET" && path === "/pro/features") {
      requireUser();
      return json(200, { extraVan: true });
    }

    if (request.method === "POST" && path === "/pro/login") {
      const { email, password } = await readJson(request);
      if (typeof email !== "string" || typeof password !== "string" || !email || !password || password.length > 200) throw new HttpError(400, "Indiquez votre e-mail et votre mot de passe.");
      const key = `login|${email.trim().toLowerCase()}|${request.headers.get("cf-connecting-ip") ?? "local"}`;
      if (await loginLimiter.blocked(key)) throw new HttpError(429, "Trop de tentatives. Réessayez dans quelques minutes.");
      const row = await db.get("SELECT u.*, c.name AS company_name FROM users u JOIN companies c ON c.id = u.company_id WHERE u.email = ?", email.trim());
      let ok = false;
      if (row) ok = await verifyPassword(password, row.password_hash);
      else await verifyAgainstDummy(password);
      if (!ok) {
        await loginLimiter.fail(key);
        throw new HttpError(403, "E-mail ou mot de passe incorrect."); // pas 401 : le site le lirait comme « non connecté »
      }
      await loginLimiter.reset(key);
      const session = await createSession(db, row.id);
      return json(200, { status: "ok", user: publicUser(row) }, { "Set-Cookie": sessionCookie(session.token, session.expires, config.secureCookies) });
    }

    if (request.method === "POST" && path === "/pro/password/forgot") {
      const { email } = await readJson(request);
      const row = typeof email === "string" ? await db.get("SELECT * FROM users WHERE email = ?", email.trim()) : null;
      // Toujours 204 : on ne révèle pas si l'adresse existe. L'équipe est prévenue et envoie un nouveau mot de passe.
      if (row) {
        notify({
          subject: `Mot de passe oublié — ${row.first_name} ${row.last_name}`,
          message: `${row.first_name} ${row.last_name} (${row.email}, ${row.phone}) demande un nouveau mot de passe.\nÀ générer dans la page d'administration de l'espace Pro.`,
        }, row.email);
      }
      return json(204);
    }

    if (request.method === "POST" && path === "/pro/logout") {
      if (token) await destroySession(db, token);
      return json(204, undefined, { "Set-Cookie": sessionCookie("", 0, config.secureCookies) });
    }

    if (request.method === "GET" && path === "/pro/reservations") {
      const u = requireUser();
      const scope = url.searchParams.get("scope");
      if (scope !== "upcoming" && scope !== "past") throw new HttpError(400, "Période invalide.");
      return json(200, (await listForCompany(db, u.company_id, scope)).map(toApi));
    }

    if (request.method === "POST" && path === "/pro/reservations") {
      const u = requireUser();
      const created = await createReservation(db, u, parseTrip(await readJson(request)));
      notify(teamMessage("created", created), u.email);
      return json(201, toApi(created));
    }

    const one = /^\/pro\/reservations\/([^/]+)$/.exec(path);
    if (request.method === "PATCH" && one) {
      const u = requireUser();
      const id = idOfRef(decodeURIComponent(one[1]));
      const existing = await getReservation(db, id);
      if (!existing || existing.company_id !== u.company_id) throw new HttpError(404, "Réservation introuvable.");
      const updated = await updateReservation(db, id, parseTrip(await readJson(request)));
      notify(teamMessage("updated", updated), u.email);
      return json(200, toApi(updated));
    }

    throw new HttpError(404, "Route inconnue.");
  }

  return async function handle(request, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const allowed = isAllowedOrigin(origin, config.allowedOrigins);
    const cors = (res) => {
      if (allowed) {
        res.headers.set("Access-Control-Allow-Origin", origin);
        res.headers.set("Access-Control-Allow-Credentials", "true");
        res.headers.append("Vary", "Origin");
      }
      return res;
    };
    try {
      if (path === "/health") return json(200, { ok: true });
      if (path === "/admin" || path.startsWith("/admin/")) return await admin(request, url, path);
      if (request.method === "OPTIONS") {
        return cors(new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" } }));
      }
      if (!path.startsWith("/pro/")) throw new HttpError(404, "Route inconnue.");
      return cors(await pro(request, url, path, origin, ctx));
    } catch (err) {
      if (err instanceof HttpError) {
        if (path.startsWith("/admin")) return new Response(err.message, { status: err.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        return cors(json(err.status, { message: err.message }));
      }
      console.error(err);
      return cors(json(500, { message: "Une erreur est survenue. Réessayez ou appelez-nous." }));
    }
  };
}
