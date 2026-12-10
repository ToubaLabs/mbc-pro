import { createLimiter, hashPassword, safeEqual, sha256, temporaryPassword } from "./auth.js";
import { clientMessage, mailtoUrl, refOf, idOfRef, whatsappUrl } from "./messages.js";
import { HttpError, getReservation, listByStatus, listToNotify, markNotified, setStatus } from "./reservations.js";

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const CSS = `
  body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f6f4ef;color:#1a1a1a}
  main{max-width:960px;margin:0 auto;padding:24px 16px 64px}
  h1{font-size:24px}h2{margin-top:40px;font-size:18px;border-bottom:1px solid #ccc;padding-bottom:6px}
  .card{background:#fff;border:1px solid #ddd;border-radius:8px;padding:14px 16px;margin:12px 0}
  .muted{color:#666}.msg{background:#e8f3e8;border:1px solid #9c9;padding:10px 14px;border-radius:8px}
  form{display:inline-flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 8px 0 0}
  input,select{padding:6px 8px;border:1px solid #bbb;border-radius:6px;font:inherit}
  button,.btn{padding:6px 12px;border:1px solid #1a1a1a;border-radius:6px;background:#1a1a1a;color:#fff;font:inherit;cursor:pointer;text-decoration:none;display:inline-block}
  .ghost{background:#fff;color:#1a1a1a}.wa{background:#1f9d55;border-color:#1f9d55}
  code{background:#eee;padding:2px 6px;border-radius:4px;font-size:16px}`;

export const page = (title, body) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>`;

export const trip = (r) =>
  `<strong>${esc(refOf(r.id))}</strong> · ${esc(r.company_name)}<br>${r.service === "hourly" ? `Mise à disposition ${r.days ? `${r.days} jours` : `${r.hours} h`} · ${esc(r.from_addr)}${r.to_addr !== r.from_addr ? ` (fin : ${esc(r.to_addr)})` : ""}` : `${esc(r.from_addr)} → ${esc(r.to_addr)}`}<br>
   ${esc(r.date)} à ${esc(r.time)} · ${r.passengers} passager(s), ${r.bags} bagage(s) · ${r.qty > 1 ? `${r.qty} × ` : ""}${esc(r.vehicle)}${r.extra_van ? " + Mercedes Classe V" : ""} · ${r.custom_vehicle ? "<strong>véhicule libre, prix sur demande</strong>" : r.days ? "<strong>prix sur demande</strong>" : `${r.price} €`}<br>
   ${r.client_last_name ? `Client : <strong>${esc(r.client_first_name)} ${esc(r.client_last_name)}</strong> · ${esc(r.client_phone)}<br>` : ""}${r.flight ? `Vol / train : ${esc(r.flight)}<br>` : ""}${r.notes ? `Instructions : ${esc(r.notes)}<br>` : ""}
   <span class="muted">Réservé par ${esc(r.first_name)} ${esc(r.last_name)} · ${esc(r.email)} · ${esc(r.phone)}</span>`;

/**
 * Refuse les formulaires envoyés depuis un autre site (CSRF). Nos pages sont servies avec « no-referrer » :
 * le navigateur envoie alors « Origin: null » même pour un envoi du même site, que Sec-Fetch-Site permet de distinguer.
 */
export function assertSameOrigin(request, url) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  let host = null;
  try {
    host = new URL(origin).host;
  } catch {}
  if (host === url.host) return;
  if (origin === "null" && request.headers.get("sec-fetch-site") === "same-origin") return;
  throw new HttpError(403, "Origine refusée.");
}

const post = (action, label, fields = "", cls = "") => `<form method="post" action="${action}">${fields}<button class="${cls}">${label}</button></form>`;

async function dashboard(db, flash, reviewBefore) {
  const [pending, confirmed, outbox, companies, users, reviews] = await Promise.all([
    listByStatus(db, "en_attente"),
    listByStatus(db, "confirmee"),
    listToNotify(db),
    db.all("SELECT * FROM companies ORDER BY name"),
    db.all("SELECT * FROM users ORDER BY last_name"),
    reviewBefore
      ? db.all("SELECT * FROM reviews WHERE id < ? ORDER BY id DESC LIMIT 51", reviewBefore)
      : db.all("SELECT * FROM reviews ORDER BY id DESC LIMIT 51"),
  ]);

  const pendingHtml = pending.map((r) => `<div class="card">${trip(r)}<br>
    ${post(`/admin/reservations/${refOf(r.id)}/validate`, "Valider", `<input name="driver" placeholder="Chauffeur (facultatif)"><input name="plate" placeholder="Plaque (facultatif)">`)}
    ${post(`/admin/reservations/${refOf(r.id)}/cancel`, "Refuser / annuler", "", "ghost")}</div>`).join("") || `<p class="muted">Aucune demande en attente.</p>`;

  const outboxHtml = outbox.map((r) => {
    const m = clientMessage(r.notify, r);
    return `<div class="card">${trip(r)}<br><span class="muted">${r.notify === "confirmee" ? "Confirmation" : "Annulation"} à envoyer au client :</span><br>
      <a class="btn wa" href="${esc(whatsappUrl(r.phone, m.text))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
      <a class="btn ghost" href="${esc(mailtoUrl(r.email, m.subject, m.text))}">E-mail</a>
      ${post(`/admin/reservations/${refOf(r.id)}/sent`, "Marquer comme envoyé", "", "ghost")}</div>`;
  }).join("") || `<p class="muted">Rien à envoyer.</p>`;

  const confirmedHtml = confirmed.map((r) => `<div class="card">${trip(r)}<br><span class="muted">Chauffeur : ${esc(r.driver_name || "non renseigné")} ${esc(r.plate || "")}</span><br>
    ${post(`/admin/reservations/${refOf(r.id)}/finish`, "Course terminée")}
    ${post(`/admin/reservations/${refOf(r.id)}/cancel`, "Annuler", "", "ghost")}</div>`).join("") || `<p class="muted">Aucune course confirmée.</p>`;

  const companiesHtml = companies.map((c) => `<div class="card"><strong>${esc(c.name)}</strong> <span class="muted">${esc(c.billing_address)}</span>
    <ul>${users.filter((u) => u.company_id === c.id).map((u) => `<li>${esc(u.first_name)} ${esc(u.last_name)} (${esc(u.role)}) · ${esc(u.email)} · ${esc(u.phone)}
      ${post(`/admin/users/${u.id}/reset`, "Nouveau mot de passe", "", "ghost")}</li>`).join("") || `<li class="muted">Aucun utilisateur</li>`}</ul></div>`).join("");

  const companyOptions = companies.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  const reviewPage = reviews.slice(0, 50);
  const reviewsHtml = reviewPage.map((r) => `<div class="card"><strong>${esc(r.name)}</strong> · ${r.rating}/5 · ${esc(r.created_at)} · ${esc(r.site)}<p>${esc(r.message)}</p>
    ${post(`/admin/reviews/${r.id}/delete`, "Supprimer", "", "ghost")}</div>`).join("") || `<p class="muted">Aucun avis.</p>`;
  const reviewNavigation = `${reviewBefore ? '<a href="/admin#avis">Avis récents</a> ' : ""}${reviews.length > 50 ? `<a href="/admin?reviewsBefore=${reviewPage.at(-1).id}#avis">Avis plus anciens</a>` : ""}`;

  return page("Administration — espace Pro", `
    <h1>Espace Pro — administration</h1>
    ${flash ? `<p class="msg">${esc(flash)}</p>` : ""}
    <h2>À valider (${pending.length})</h2>${pendingHtml}
    <h2>Confirmations à envoyer au client (${outbox.length})</h2>
    <p class="muted">Le message part du téléphone de l'équipe (+33 6 49 83 14 34) : cliquez sur WhatsApp ou E-mail, vérifiez, envoyez.</p>${outboxHtml}
    <h2>Courses confirmées (${confirmed.length})</h2>${confirmedHtml}
    <h2 id="avis">Avis publiés</h2>${reviewsHtml}${reviewNavigation}
    <h2>Établissements et utilisateurs</h2>${companiesHtml}
    <div class="card"><strong>Nouvel établissement</strong><br>
      <form method="post" action="/admin/companies"><input name="name" placeholder="Nom" required><input name="billing_address" placeholder="Adresse de facturation"><button>Ajouter</button></form></div>
    <div class="card"><strong>Nouvel utilisateur</strong> <span class="muted">(un mot de passe provisoire est généré et affiché une seule fois)</span><br>
      <form method="post" action="/admin/users"><select name="company_id" required>${companyOptions}</select>
      <input name="first_name" placeholder="Prénom" required><input name="last_name" placeholder="Nom" required>
      <input name="email" type="email" placeholder="E-mail" required><input name="phone" placeholder="Téléphone WhatsApp (+377…)" required>
      <select name="role"><option value="membre">Membre</option><option value="admin">Admin</option></select><button>Créer</button></form></div>`);
}

const passwordPage = (name, password) =>
  page("Mot de passe provisoire", `<h1>Mot de passe provisoire</h1>
    <p>Pour <strong>${esc(name)}</strong> — à transmettre au client, il ne sera plus affiché :</p><p><code>${esc(password)}</code></p><p><a href="/admin">← Retour</a></p>`);

const html = (status, body) => new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
const redirect = (msg) => new Response(null, { status: 303, headers: { Location: `/admin?msg=${encodeURIComponent(msg)}` } });

/** Page d'administration (équipe MBC) : validation des courses, confirmations clients, comptes Pro. */
export function createAdmin({ db, config }) {
  const limiter = createLimiter(db, 10);

  async function authorized(request) {
    const [scheme, encoded] = String(request.headers.get("authorization") ?? "").split(" ");
    if (scheme !== "Basic" || !encoded) return false;
    let password;
    try {
      password = new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))).split(":").slice(1).join(":");
    } catch {
      return false;
    }
    return safeEqual(await sha256(password), await sha256(config.adminPassword));
  }

  async function reservationFor(path) {
    const m = /^\/admin\/reservations\/([^/]+)\/(validate|cancel|finish|sent)$/.exec(path);
    if (!m) return null;
    const id = idOfRef(decodeURIComponent(m[1]));
    if (!(await getReservation(db, id))) throw new HttpError(404, "Réservation introuvable.");
    return { id, action: m[2] };
  }

  return async function handle(request, url, path) {
    if (!config.adminPassword) throw new HttpError(503, "Administration désactivée : définir le secret ADMIN_PASSWORD.");
    const key = `admin|${request.headers.get("cf-connecting-ip") ?? "local"}`;
    if (await limiter.blocked(key)) throw new HttpError(429, "Trop de tentatives. Réessayez plus tard.");
    if (!(await authorized(request))) {
      await limiter.fail(key);
      return new Response("Authentification requise", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="MBC administration", charset="UTF-8"' } });
    }
    await limiter.reset(key);

    if (request.method === "GET" && path === "/admin") {
      const before = url.searchParams.get("reviewsBefore");
      if (before !== null && (!/^[1-9]\d{0,14}$/.test(before) || !Number.isSafeInteger(Number(before)))) throw new HttpError(400, "Page d'avis invalide.");
      return html(200, await dashboard(db, url.searchParams.get("msg"), before ? Number(before) : null));
    }
    if (request.method !== "POST") throw new HttpError(405, "Méthode non autorisée.");

    assertSameOrigin(request, url);
    const form = new URLSearchParams(await request.text());
    const field = (k, max = 200) => String(form.get(k) ?? "").trim().slice(0, max);

    const review = /^\/admin\/reviews\/([1-9]\d{0,14})\/delete$/.exec(path);
    if (review) {
      const result = await db.run("DELETE FROM reviews WHERE id = ?", Number(review[1]));
      if (!result.changes) throw new HttpError(404, "Avis introuvable.");
      return redirect("Avis supprimé.");
    }

    const target = await reservationFor(path);
    if (target) {
      const { id, action } = target;
      if (action === "sent") {
        await markNotified(db, id);
        return redirect("Marqué comme envoyé.");
      }
      const status = { validate: "confirmee", cancel: "annulee", finish: "terminee" }[action];
      await setStatus(db, id, status, { driver: field("driver", 100), plate: field("plate", 30) });
      return redirect(`${refOf(id)} : ${{ confirmee: "confirmée", annulee: "annulée", terminee: "terminée" }[status]}.`);
    }

    if (path === "/admin/companies") {
      if (!field("name")) throw new HttpError(400, "Nom manquant.");
      await db.run("INSERT INTO companies (name, billing_address) VALUES (?, ?)", field("name"), field("billing_address"));
      return redirect(`Établissement « ${field("name")} » ajouté.`);
    }

    if (path === "/admin/users") {
      const company = await db.get("SELECT id FROM companies WHERE id = ?", Number(field("company_id")));
      if (!company || !field("first_name") || !field("last_name") || !field("email").includes("@") || !field("phone")) throw new HttpError(400, "Champs manquants ou invalides.");
      const role = field("role") === "admin" ? "admin" : "membre";
      const password = temporaryPassword();
      try {
        await db.run(
          "INSERT INTO users (company_id, first_name, last_name, email, phone, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          company.id, field("first_name"), field("last_name"), field("email"), field("phone"), role, await hashPassword(password), new Date().toISOString(),
        );
      } catch {
        throw new HttpError(409, "Un utilisateur avec cet e-mail existe déjà.");
      }
      return html(200, passwordPage(`${field("first_name")} ${field("last_name")}`, password));
    }

    const reset = /^\/admin\/users\/(\d+)\/reset$/.exec(path);
    if (reset) {
      const user = await db.get("SELECT * FROM users WHERE id = ?", Number(reset[1]));
      if (!user) throw new HttpError(404, "Utilisateur introuvable.");
      const password = temporaryPassword();
      await db.run("UPDATE users SET password_hash = ? WHERE id = ?", await hashPassword(password), user.id);
      await db.run("DELETE FROM sessions WHERE user_id = ?", user.id);
      return html(200, passwordPage(`${user.first_name} ${user.last_name}`, password));
    }
    throw new HttpError(404, "Page introuvable.");
  };
}
