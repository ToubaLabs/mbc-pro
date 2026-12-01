/**
 * Prévient l'équipe par e-mail via le même formulaire Formspree que la page Contact.
 * Un échec d'envoi ne doit jamais empêcher d'enregistrer une réservation : il est seulement journalisé.
 */
export function createNotifier({ endpoint, siteUrl, fetchImpl = fetch, log = console }) {
  return {
    async team({ subject, message }, replyTo) {
      if (!endpoint) {
        log.warn(`[notify] FORMSPREE_ENDPOINT non défini, e-mail équipe non envoyé : ${subject}`);
        return false;
      }
      try {
        const res = await fetchImpl(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json", Origin: siteUrl, Referer: `${siteUrl}/` },
          body: JSON.stringify({ _subject: subject, name: "Espace Pro", email: replyTo, message }),
        });
        if (!res.ok) log.warn(`[notify] Formspree a répondu ${res.status} pour : ${subject}`);
        return res.ok;
      } catch (err) {
        log.warn(`[notify] envoi impossible : ${err.message}`);
        return false;
      }
    },
  };
}
