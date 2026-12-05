import { createLimiter, sha256 } from "./auth.js";
import { esc, page, trip } from "./admin.js";
import { clientMessage, idOfRef, refOf } from "./messages.js";
import { HttpError, confirmByDispatch, getReservation, isAwaitingDispatch, markNotified } from "./reservations.js";

const html = (status, body) =>
  new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });

const notice = (title, message) => page(title, `<h1>${esc(title)}</h1><p>${esc(message)}</p>`);

/**
 * Confirmation en un clic par le dispatch, depuis le lien de l'e-mail d'alerte (/dispatch/MBC-25001?t=<jeton>).
 * Le lien ouvre une page avec un bouton (et non une confirmation directe) : les antivirus et aperçus de messagerie
 * ouvrent les liens automatiquement et confirmeraient la course à tort.
 */
export function createDispatch({ db, notifier }) {
  const limiter = createLimiter(db, 20);

  return async function handle(request, url, path, ctx) {
    const m = /^\/dispatch\/([^/]+?)(\/confirm)?$/.exec(path);
    if (!m) throw new HttpError(404, "Page introuvable.");
    const id = idOfRef(decodeURIComponent(m[1]));
    const confirming = Boolean(m[2]);
    if (confirming ? request.method !== "POST" : request.method !== "GET") throw new HttpError(405, "Méthode non autorisée.");

    const key = `dispatch|${request.headers.get("cf-connecting-ip") ?? "local"}`;
    if (await limiter.blocked(key)) throw new HttpError(429, "Trop de tentatives. Réessayez plus tard.");

    let form;
    if (confirming) {
      // Les formulaires envoient Origin : on refuse les envois venant d'un autre site (CSRF).
      const origin = request.headers.get("origin");
      if (origin && new URL(origin).host !== url.host) throw new HttpError(403, "Origine refusée.");
      form = new URLSearchParams(await request.text());
    }
    const token = String((confirming ? form.get("t") : url.searchParams.get("t")) ?? "");
    const tokenHash = await sha256(token);
    const reservation = Number.isInteger(id) ? await getReservation(db, id) : null;

    if (!reservation || !token || !isAwaitingDispatch(reservation, tokenHash)) {
      await limiter.fail(key);
      return html(410, notice("Lien non valable", "Ce lien n'est plus valable : la course est déjà confirmée, a été modifiée ou annulée, ou le lien est incorrect. Consultez la page d'administration."));
    }

    const ref = refOf(reservation.id);
    if (!confirming) {
      return html(200, page(`Confirmer ${ref}`, `<h1>Confirmer la course ${esc(ref)}</h1>
        <div class="card">${trip(reservation)}</div>
        <form method="post" action="/dispatch/${esc(ref)}/confirm">
          <input type="hidden" name="t" value="${esc(token)}">
          <input name="driver" placeholder="Chauffeur (facultatif)" maxlength="100"><input name="plate" placeholder="Plaque (facultatif)" maxlength="30">
          <button>Confirmer la course</button>
        </form>`));
    }

    const field = (k, max) => String(form.get(k) ?? "").trim().slice(0, max);
    const confirmed = await confirmByDispatch(db, reservation.id, tokenHash, { driver: field("driver", 100), plate: field("plate", 30) });
    if (!confirmed) return html(410, notice("Lien non valable", "Cette course vient d'être confirmée ou modifiée."));

    // Confirmation automatique à l'établissement ; si elle ne part pas, la course reste dans « Confirmations à envoyer » de /admin.
    const { subject, text } = clientMessage("confirmee", confirmed);
    ctx.waitUntil((async () => { if (await notifier.mail({ to: confirmed.email, subject, text })) await markNotified(db, confirmed.id); })());

    return html(200, page(`${ref} confirmée`, `<h1>Course ${esc(ref)} confirmée ✓</h1>
      <p class="msg">${esc(confirmed.company_name)} reçoit la confirmation${confirmed.driver_name ? ` avec le chauffeur ${esc(confirmed.driver_name)}` : ""}.</p>
      <div class="card">${trip(confirmed)}</div>`));
  };
}
