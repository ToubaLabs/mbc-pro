import LegalPage from "@/components/LegalPage";
import { site } from "@/data/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("fr", "/mentions-legales/", {
  title: "Mentions légales", description: "Informations légales et coordonnées de Monaco Black Car.",
}, { translated: false });

export default function Page() {
  return <LegalPage current="/mentions-legales/" title="Mentions légales" updated="décembre 2026" sections={[
    ["Éditeur du site", [
      `Le site ${site.url} est édité par ${site.businessName}, [forme juridique] au capital de [montant] €, dont le siège est situé ${site.address}.`,
      "Numéro d'immatriculation au Répertoire du Commerce et de l'Industrie de Monaco (RCI) : [numéro RCI]. Numéro de TVA : [numéro de TVA].",
      "Directeur de la publication : [nom et prénom].",
    ]],
    ["Activité réglementée", "Monaco Black Car exerce une activité de transport public de personnes avec chauffeur, dans le cadre des autorisations délivrées par les autorités compétentes de la Principauté de Monaco : [référence de l'autorisation d'exploitation]."],
    ["Hébergeur", "Le site est hébergé par [nom de l'hébergeur], [adresse], téléphone : [numéro]."],
    ["Contact", `${site.name}, ${site.address}. Téléphone et WhatsApp : ${site.phoneDisplay}. E-mail : ${site.email}.`],
    ["Propriété intellectuelle", [
      "Les textes, photographies, logo et éléments graphiques du site sont la propriété de Monaco Black Car ou de leurs titulaires respectifs, et sont protégés par la législation applicable en matière de propriété intellectuelle.",
      "Sauf mention contraire, toute reproduction, représentation, modification ou exploitation, totale ou partielle, sans autorisation écrite préalable est interdite.",
      "Certaines images du Journal sont publiées sous licence libre (par exemple CC BY-SA 4.0, via Wikimedia Commons). Leur auteur, leur source et leur licence sont indiqués sous l'image ; elles restent réutilisables dans les conditions de cette licence, sans autorisation de Monaco Black Car, et ces droits ne sont pas affectés par les présentes mentions.",
    ]],
    ["Responsabilité", "Monaco Black Car s'efforce d'assurer l'exactitude des informations publiées, sans pouvoir garantir l'absence d'erreur ou d'omission. Les tarifs affichés sur le site sont indicatifs tant que la réservation n'a pas été confirmée par un conseiller. Le site peut contenir des liens vers des sites tiers (WhatsApp, réseaux sociaux, Google) dont Monaco Black Car n'est pas responsable du contenu."],
    ["Droit applicable", "Les présentes mentions sont soumises au droit monégasque. En cas de litige, les tribunaux de la Principauté de Monaco sont seuls compétents."],
  ]} />;
}
