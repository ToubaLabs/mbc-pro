// Textes des notifications. Le site n'ayant ni service d'e-mail ni API WhatsApp, ces textes servent :
//  - à prévenir l'équipe par e-mail (Formspree, comme le formulaire de contact) ;
//  - à préparer, pour l'équipe, la confirmation client en un clic (lien wa.me ou mailto).
export const TEAM_PHONE_DISPLAY = "+33 6 49 83 14 34";

export const refOf = (id) => `MBC-${25000 + id}`;
export const idOfRef = (ref) => {
  const m = /^MBC-(\d{1,9})$/.exec(String(ref));
  return m ? Number(m[1]) - 25000 : NaN;
};

const longDate = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const tripLines = (r) => [
  ...(r.client_last_name ? [`Client : ${r.client_first_name} ${r.client_last_name}, ${r.client_phone}`] : []),
  ...(r.service === "hourly"
    ? [`Service : mise à disposition, ${r.days ? `${r.days} jours` : `${r.hours} h`}`, `Lieu de prise en charge : ${r.from_addr}${r.to_addr !== r.from_addr ? ` (fin : ${r.to_addr})` : ""}`]
    : [`Trajet : ${r.from_addr} → ${r.to_addr}`]),
  `Date : ${longDate(r.date)}, ${r.time}`,
  ...(r.flight ? [`Vol / train : ${r.flight}`] : []),
  `Passagers : ${r.passengers}, bagages : ${r.bags}`,
  r.custom_vehicle
    ? `Véhicule demandé : ${r.vehicle} (prix sur demande)`
    : `Véhicule : ${r.qty > 1 ? `${r.qty} × ` : ""}${r.vehicle}${r.extra_van ? " + Mercedes Classe V" : ""} (${r.days ? "prix sur demande" : `${r.price} € TTC au total`})`,
  ...(r.notes ? [`Instructions : ${r.notes}`] : []),
];

export function teamMessage(kind, r) {
  const head = { created: "Nouvelle demande Pro", updated: "Demande Pro modifiée" }[kind];
  return {
    subject: `${head} ${refOf(r.id)} — ${r.company_name}`,
    message: [
      `${head} ${refOf(r.id)} (en attente de validation)`,
      `Établissement : ${r.company_name}`,
      `Réservé par : ${r.first_name} ${r.last_name} (${r.email}, ${r.phone})`,
      ...tripLines(r),
      "Paiement : sur facture, fin de mois",
      "",
      "À valider dans la page d'administration de l'espace Pro.",
    ].join("\n"),
  };
}

export function clientMessage(kind, r) {
  const ref = refOf(r.id);
  if (kind === "annulee") {
    const text = [
      `Bonjour ${r.first_name}, votre course ${ref} du ${longDate(r.date)} à ${r.time} (${r.from_addr} → ${r.to_addr}) est annulée.`,
      `Pour toute question : ${TEAM_PHONE_DISPLAY}. Monaco Black Car`,
    ].join("\n");
    return { subject: `Course ${ref} annulée`, text };
  }
  const lines = [
    `Bonjour ${r.first_name}, votre course ${ref} est confirmée.`,
    ...tripLines(r),
  ];
  if (r.driver_name) lines.push(`Chauffeur : ${r.driver_name}${r.plate ? `, plaque ${r.plate}` : ""}`);
  lines.push(
    "Paiement : sur facture, relevé mensuel.",
    "Annulation gratuite jusqu'à 24 h avant la prise en charge.",
    `Monaco Black Car, ${TEAM_PHONE_DISPLAY}`,
  );
  return { subject: `Course ${ref} confirmée`, text: lines.join("\n") };
}

/** Lien WhatsApp vers le numéro du client (le message part du téléphone de l'équipe). */
export function whatsappUrl(phone, text) {
  const digits = String(phone).replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const mailtoUrl = (email, subject, text) =>
  `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** E-mail du code de connexion (double authentification). */
export function loginCodeMessage(firstName, code, minutes) {
  const subject = `${code} est votre code de connexion Monaco Black Car`;
  const text = [
    `Bonjour ${firstName},`,
    "",
    `Votre code de connexion à l'espace Pro : ${code}`,
    `Il est valable ${minutes} minutes et ne peut servir qu'une fois.`,
    "",
    "Si vous n'êtes pas à l'origine de cette connexion, ne communiquez ce code à personne et changez votre mot de passe.",
    "",
    `Monaco Black Car, ${TEAM_PHONE_DISPLAY}`,
  ].join("\n");
  const html = `<p>Bonjour ${escapeHtml(firstName)},</p>
<p>Votre code de connexion à l'espace Pro :</p>
<p style="font-size:28px;letter-spacing:6px;font-weight:700">${escapeHtml(code)}</p>
<p>Il est valable ${minutes} minutes et ne peut servir qu'une fois.</p>
<p style="color:#666;font-size:13px">Si vous n'êtes pas à l'origine de cette connexion, ne communiquez ce code à personne et changez votre mot de passe.</p>
<p>Monaco Black Car, ${TEAM_PHONE_DISPLAY}</p>`;
  return { subject, text, html };
}

/** E-mail d'alerte au dispatch : détail de la course et lien de confirmation en un clic. */
export function dispatchMessage(kind, r, link) {
  const ref = refOf(r.id);
  const head = { created: "Nouvelle course", updated: "Course modifiée" }[kind];
  const lines = [
    `Établissement : ${r.company_name}`,
    ...tripLines(r),
    `Réservé par : ${r.first_name} ${r.last_name} (${r.email}, ${r.phone})`,
  ];
  const subject = `${head} ${ref} — ${r.company_name} — ${r.date} ${r.time}`;
  const text = [`${head} ${ref} à confirmer et attribuer.`, "", ...lines, "", "Confirmer la course (chauffeur et plaque facultatifs) :", link].join("\n");
  const html = `<p><strong>${head} ${ref}</strong> à confirmer et attribuer.</p>
<p>${lines.map(escapeHtml).join("<br>")}</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 22px;background:#c8a96a;color:#1a1a1a;text-decoration:none;border-radius:8px;font-weight:600">Confirmer la course — Dispatch</a></p>
<p style="color:#666;font-size:13px">Lien personnel à usage unique : il ne fonctionne plus une fois la course confirmée ou modifiée.</p>`;
  return { subject, text, html };
}

/** E-mail envoyé au client avec le lien pour choisir un nouveau mot de passe. */
export function passwordResetMessage(firstName, link, minutes) {
  const subject = "Monaco Black Car — nouveau mot de passe";
  const text = [
    `Bonjour ${firstName},`,
    "",
    "Vous avez demandé à réinitialiser le mot de passe de votre espace Pro Monaco Black Car.",
    `Choisissez un nouveau mot de passe avec ce lien (valable ${minutes} minutes, utilisable une seule fois) :`,
    link,
    "",
    "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.",
    "",
    `Monaco Black Car, ${TEAM_PHONE_DISPLAY}`,
  ].join("\n");
  const html = `<p>Bonjour ${escapeHtml(firstName)},</p>
<p>Vous avez demandé à réinitialiser le mot de passe de votre espace Pro Monaco Black Car.</p>
<p><a href="${escapeHtml(link)}">Choisir un nouveau mot de passe</a><br>Ce lien est valable ${minutes} minutes et ne peut servir qu'une seule fois.</p>
<p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.</p>
<p>Monaco Black Car, ${TEAM_PHONE_DISPLAY}</p>`;
  return { subject, text, html };
}
