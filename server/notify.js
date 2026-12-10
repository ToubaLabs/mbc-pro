/**
 * Prévient l'équipe par e-mail via le même formulaire Formspree que la page Contact.
 * Un échec d'envoi ne doit jamais empêcher d'enregistrer une réservation : il est seulement journalisé.
 */
export function createNotifier({ endpoint, siteUrl, resendApiKey = "", mailFrom = "", fetchImpl = fetch, log = console }) {
  return {
    /**
     * Envoie un e-mail directement au client via Resend. Renvoie false si le service n'est pas configuré
     * (RESEND_API_KEY / MAIL_FROM) ou si l'envoi échoue : l'appelant prévient alors l'équipe.
     */
    async mail({ to, subject, text, html }) {
      if (!resendApiKey || !mailFrom) {
        log.warn(`[notify] RESEND_API_KEY ou MAIL_FROM non défini, e-mail non envoyé : ${subject}`);
        return false;
      }
      try {
        const res = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${resendApiKey}` },
          body: JSON.stringify({ from: mailFrom, to: Array.isArray(to) ? to : [to], subject, text, html }),
        });
        if (!res.ok) log.warn(`[notify] Resend a répondu ${res.status} pour : ${subject}`);
        return res.ok;
      } catch (err) {
        log.warn(`[notify] envoi impossible : ${err.message}`);
        return false;
      }
    },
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
