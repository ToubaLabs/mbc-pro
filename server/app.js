import { CODE_MINUTES, COOKIE, MIN_PASSWORD, RESET_MINUTES, consumeResetToken, createLimiter, createLoginChallenge, createResetToken, createSession, destroySession, dropLoginChallenge, hashPassword, newToken, parseCookies, sessionCookie, sha256, userFromToken, verifyAgainstDummy, verifyLoginChallenge, verifyPassword } from "./auth.js";
import { createAdmin } from "./admin.js";
import { createDispatch } from "./dispatch.js";
import { teamMessage, idOfRef, passwordResetMessage, dispatchMessage, loginCodeMessage, refOf } from "./messages.js";
import { HttpError, createReservation, getReservation, listForCompany, parseTrip, setDispatchToken, toApi, updateReservation } from "./reservations.js";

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

/** « camille@hotel.mc » → « c•••••@hotel.mc » : on indique où le code est parti sans exposer l'adresse entière. */
const maskEmail = (email) => {
  const [name, domain] = String(email).split("@");
  return `${name[0] ?? ""}${"•".repeat(Math.max(name.length - 1, 1))}@${domain ?? ""}`;
};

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
    reviewAllowedOrigins: (env.REVIEW_ALLOWED_ORIGINS ?? env.ALLOWED_ORIGINS ?? siteUrl).split(",").map((s) => s.trim()).filter(Boolean),
    adminPassword: env.ADMIN_PASSWORD ?? "",
    formspreeEndpoint: env.FORMSPREE_ENDPOINT ?? "https://formspree.io/f/xkjjpdva",
    // E-mails envoyés directement aux clients (réinitialisation de mot de passe) via Resend.
    resendApiKey: env.RESEND_API_KEY ?? "",
    mailFrom: env.MAIL_FROM ?? "",
    // Adresses (séparées par des virgules) du service Dispatch, alertées à chaque demande de course.
    dispatchEmails: (env.DISPATCH_EMAIL ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    // Double authentification par e-mail : active dès que l'envoi d'e-mails est configuré (RESEND_API_KEY, MAIL_FROM), sauf TWO_FACTOR=off.
    twoFactor: Boolean(env.RESEND_API_KEY && env.MAIL_FROM) && String(env.TWO_FACTOR ?? "").toLowerCase() !== "off",
    // SameSite=None + Secure en production (site et API sur des domaines différents) ; Lax en développement local.
    secureCookies: !env.LOCAL_DEV,
  };
}

/** Crée le gestionnaire de requêtes de l'API Pro (Request → Response). `ctx.waitUntil` sert aux envois en arrière-plan. */
export function createHandler({ db, notifier, config }) {
  const loginLimiter = createLimiter(db, 5);
  const forgotLimiter = createLimiter(db, 3);
  const codeLimiter = createLimiter(db, 5);
  const admin = createAdmin({ db, config });
  const dispatch = createDispatch({ db, notifier });

  async function reviews(request, url, origin) {
    if (origin && !isAllowedOrigin(origin, config.reviewAllowedOrigins)) throw new HttpError(403, "Origine refusée.");
    const site = !origin || origin === "https://www.monacoblackcar.mc" ? "https://monacoblackcar.mc" : origin;
    if (request.method === "GET") {
      const before = url.searchParams.get("before");
      if (before !== null && (!/^[1-9]\d{0,14}$/.test(before) || !Number.isSafeInteger(Number(before)))) throw new HttpError(400, "Page d'avis invalide.");
      const rows = before
        ? await db.all("SELECT id, name, rating, message, created_at AS createdAt FROM reviews WHERE site = ? AND id < ? ORDER BY id DESC LIMIT 21", site, Number(before))
        : await db.all("SELECT id, name, rating, message, created_at AS createdAt FROM reviews WHERE site = ? ORDER BY id DESC LIMIT 21", site);
      return json(200, { reviews: rows.slice(0, 20), hasMore: rows.length > 20 });
    }
    if (request.method !== "POST") throw new HttpError(405, "Méthode non autorisée.");
    if (!isAllowedOrigin(origin, config.reviewAllowedOrigins)) throw new HttpError(403, "Origine refusée.");

    const body = await readJson(request);
    if (!body || typeof body !== "object" || typeof body.name !== "string" || typeof body.message !== "string" ||
      !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 || body.consent !== true) {
      throw new HttpError(400, "Indiquez votre nom, votre note, votre avis et acceptez sa publication.");
    }
    const name = body.name.trim();
    const message = body.message.trim();
    if (name.length < 2 || name.length > 60 || message.length < 10 || message.length > 1000) {
      throw new HttpError(400, "Le nom doit contenir 2 à 60 caractères et l'avis 10 à 1 000 caractères.");
    }
    const now = Date.now();
    const ip = request.headers.get("cf-connecting-ip") ?? (config.secureCookies ? "" : "local");
    if (!ip) throw new HttpError(503, "Envoi d'avis temporairement indisponible.");
    const key = `review|${await sha256(ip)}`;
    await db.run("DELETE FROM rate_limits WHERE key LIKE 'review|%' AND until <= ?", now);
    const limit = await db.get(
      `INSERT INTO rate_limits (key, count, until) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET count = rate_limits.count + 1
       RETURNING count`, key, now + 24 * 60 * 60_000,
    );
    if (limit.count > 3) throw new HttpError(429, "Trop d'avis envoyés. Réessayez dans 24 heures.");
    const createdAt = new Date(now).toISOString();
    const result = await db.run("INSERT INTO reviews (site, name, rating, message, created_at) VALUES (?, ?, ?, ?, ?)", site, name, body.rating, message, createdAt);
    return json(201, { id: result.lastId, name, rating: body.rating, message, createdAt });
  }

  /**
   * Alerte le dispatch par e-mail avec un lien de confirmation en un clic. Sans adresse Dispatch configurée,
   * ou si l'envoi échoue, l'équipe est prévenue par Formspree comme avant.
   */
  async function alertDispatch(kind, reservation, apiOrigin, ctx, replyTo) {
    const teamNotice = () => notifier.team(teamMessage(kind, reservation), replyTo);
    if (!config.dispatchEmails.length) {
      ctx.waitUntil(teamNotice());
      return;
    }
    const token = newToken();
    await setDispatchToken(db, reservation.id, await sha256(token));
    const { subject, text, html } = dispatchMessage(kind, reservation, `${apiOrigin}/dispatch/${refOf(reservation.id)}?t=${token}`);
    ctx.waitUntil((async () => { if (!(await notifier.mail({ to: config.dispatchEmails, subject, text, html }))) await teamNotice(); })());
  }

  async function pro(request, url, path, origin, ctx) {
    // L'API n'accepte les écritures que des sites autorisés (le cookie est envoyé cross-site).
    if (request.method !== "GET" && origin && !isAllowedOrigin(origin, config.allowedOrigins)) throw new HttpError(403, "Origine refusée.");
    const token = parseCookies(request.headers.get("cookie") ?? "")[COOKIE];
    const user = await userFromToken(db, token);
    const requireUser = () => {
      if (!user) throw new HttpError(401, "Non connecté.");
      return user;
    };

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
      if (config.twoFactor) {
        // Double authentification : le mot de passe ne suffit pas, un code à 6 chiffres part par e-mail.
        const codeKey = `code|${row.id}`;
        if (await codeLimiter.blocked(codeKey)) throw new HttpError(429, "Trop de codes demandés. Réessayez dans quelques minutes.");
        await codeLimiter.fail(codeKey);
        const challenge = await createLoginChallenge(db, row.id);
        const { subject, text, html } = loginCodeMessage(row.first_name, challenge.code, CODE_MINUTES);
        if (await notifier.mail({ to: row.email, subject, text, html })) {
          return json(200, { status: "code", challengeId: challenge.id, sentTo: maskEmail(row.email) });
        }
        // Le code ne peut pas partir (service d'e-mail en panne) : on ne bloque pas le client, la connexion se fait avec le mot de passe seul.
        await dropLoginChallenge(db, challenge.id);
        console.warn(`[auth] code de connexion non envoyé à ${row.email} : connexion par mot de passe seul`);
      }
      const session = await createSession(db, row.id);
      return json(200, { status: "ok", user: publicUser(row) }, { "Set-Cookie": sessionCookie(session.token, session.expires, config.secureCookies) });
    }

    if (request.method === "POST" && path === "/pro/login/verify") {
      const { challengeId, code } = await readJson(request);
      const result = await verifyLoginChallenge(db, challengeId, code);
      if (result.error === "invalid") throw new HttpError(403, "Code incorrect.");
      if (result.error) throw new HttpError(400, "Ce code a expiré. Reconnectez-vous pour en recevoir un nouveau.");
      const row = await db.get("SELECT u.*, c.name AS company_name FROM users u JOIN companies c ON c.id = u.company_id WHERE u.id = ?", result.userId);
      const session = await createSession(db, row.id);
      return json(200, { status: "ok", user: publicUser(row) }, { "Set-Cookie": sessionCookie(session.token, session.expires, config.secureCookies) });
    }

    if (request.method === "POST" && path === "/pro/password/forgot") {
      const { email } = await readJson(request);
      // Toujours 204 : on ne révèle pas si l'adresse existe.
      if (typeof email !== "string" || !email.includes("@") || email.length > 200) return json(204);
      const key = `forgot|${email.trim().toLowerCase()}|${request.headers.get("cf-connecting-ip") ?? "local"}`;
      if (await forgotLimiter.blocked(key)) return json(204);
      await forgotLimiter.fail(key); // chaque demande compte : 3 par quart d'heure et par adresse
      const row = await db.get("SELECT * FROM users WHERE email = ?", email.trim());
      if (row) {
        const token = await createResetToken(db, row.id);
        // Le lien ramène sur le site d'où vient la demande (préproduction, production…).
        const base = origin && isAllowedOrigin(origin, config.allowedOrigins) ? origin : config.siteUrl;
        const link = `${base}/connexion/?reset=${token}`;
        ctx.waitUntil(
          (async () => {
            const { subject, text, html } = passwordResetMessage(row.first_name, link, RESET_MINUTES);
            if (await notifier.mail({ to: row.email, subject, text, html })) return;
            // Envoi impossible (service d'e-mail non configuré ou en panne) : l'équipe génère un mot de passe dans /admin.
            await notifier.team({
              subject: `Mot de passe oublié — ${row.first_name} ${row.last_name}`,
              message: `${row.first_name} ${row.last_name} (${row.email}, ${row.phone}) demande un nouveau mot de passe, mais l'e-mail de réinitialisation n'a pas pu être envoyé.\nÀ générer dans la page d'administration de l'espace Pro.`,
            }, row.email);
          })(),
        );
      }
      return json(204);
    }

    if (request.method === "POST" && path === "/pro/password/reset") {
      const { token, password } = await readJson(request);
      if (typeof password !== "string" || password.length < MIN_PASSWORD || password.length > 200) throw new HttpError(400, `Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.`);
      const userId = await consumeResetToken(db, token);
      if (!userId) throw new HttpError(400, "Ce lien n'est plus valable. Refaites une demande de réinitialisation.");
      await db.run("UPDATE users SET password_hash = ? WHERE id = ?", await hashPassword(password), userId);
      await db.run("DELETE FROM sessions WHERE user_id = ?", userId); // toute session ouverte avec l'ancien mot de passe est fermée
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
      await alertDispatch("created", created, url.origin, ctx, u.email);
      return json(201, toApi(created));
    }

    const one = /^\/pro\/reservations\/([^/]+)$/.exec(path);
    if (request.method === "PATCH" && one) {
      const u = requireUser();
      const id = idOfRef(decodeURIComponent(one[1]));
      const existing = await getReservation(db, id);
      if (!existing || existing.company_id !== u.company_id) throw new HttpError(404, "Réservation introuvable.");
      const updated = await updateReservation(db, id, parseTrip(await readJson(request)));
      await alertDispatch("updated", updated, url.origin, ctx, u.email);
      return json(200, toApi(updated));
    }

    throw new HttpError(404, "Route inconnue.");
  }

  return async function handle(request, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const allowed = isAllowedOrigin(origin, path === "/reviews" ? config.reviewAllowedOrigins : config.allowedOrigins);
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
      if (path.startsWith("/dispatch/")) return await dispatch(request, url, path, ctx);
      if (request.method === "OPTIONS") {
        return cors(new Response(null, { status: 204, headers: { "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" } }));
      }
      if (path === "/reviews") return cors(await reviews(request, url, origin));
      if (!path.startsWith("/pro/")) throw new HttpError(404, "Route inconnue.");
      return cors(await pro(request, url, path, origin, ctx));
    } catch (err) {
      if (err instanceof HttpError) {
        if (path.startsWith("/admin") || path.startsWith("/dispatch")) return new Response(err.message, { status: err.status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        return cors(json(err.status, { message: err.message }));
      }
      console.error(err);
      return cors(json(500, { message: "Une erreur est survenue. Réessayez ou appelez-nous." }));
    }
  };
}
