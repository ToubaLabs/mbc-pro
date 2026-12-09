import LegalPage from "@/components/LegalPage";
import { site } from "@/data/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("fr", "/confidentialite/", {
  title: "Politique de confidentialité", description: "Confidentialité et données personnelles sur le site Monaco Black Car.",
}, { translated: false });

export default function Page() {
  return <LegalPage current="/confidentialite/" title="Politique de confidentialité" updated="décembre 2026" sections={[
    ["Responsable du traitement", `Le responsable du traitement des données personnelles est ${site.businessName}, ${site.address}. Contact : ${site.email}.`],
    ["Visiteurs : réservations sans compte", "Pour les visiteurs, le site ne comporte ni compte client ni paiement en ligne. Nous n'enregistrons pas les informations de votre trajet (lieux, date, heure, passagers, bagages) : elles sont conservées dans l'adresse de la page affichée dans votre navigateur et ne nous sont transmises que si vous choisissez d'envoyer votre demande sur WhatsApp. Les avis publiés et les comptes Pro sont décrits ci-dessous."],
    ["Avis publiés sur le site", `Si vous publiez un avis, le nom affiché, la note, le texte et la date sont enregistrés chez notre hébergeur Cloudflare et accessibles publiquement dès leur envoi. N'incluez pas d'informations personnelles que vous ne souhaitez pas rendre publiques. Les avis ne sont pas vérifiés. Ils restent publiés jusqu'à leur suppression ; pour demander leur retrait, contactez ${site.email}. Afin de limiter les envois abusifs, une empreinte de l'adresse IP est conservée pendant 24 heures puis supprimée lors du prochain envoi d'avis.`],
    ["Comptes Pro", "Les clients Pro (hôtels, conciergeries, entreprises) disposent d'un compte créé par notre équipe. Nous y traitons : nom, prénom, e-mail et numéro WhatsApp des utilisateurs, nom et adresse de facturation de l'établissement, et l'historique des réservations (trajets, dates, véhicules, prix, chauffeur). Pour chaque course, l'établissement renseigne aussi le nom, le prénom et le téléphone de son client final, ainsi que, le cas échéant, son numéro de vol ou de train et des instructions pour le chauffeur. L'établissement veille à informer son client de ce traitement. Ces données servent uniquement à gérer le compte, exécuter et facturer les courses, alerter notre service de dispatch et envoyer les confirmations. Elles sont conservées pendant la durée de la relation commerciale, puis le temps imposé par nos obligations légales et comptables."],
    ["Connexion à l'espace Pro et e-mails", "La connexion à l'espace Pro utilise un cookie de session strictement nécessaire, qui n'est déposé qu'après connexion. Un code de vérification à 6 chiffres est envoyé par e-mail à chaque connexion (double authentification). Un mot de passe oublié peut être réinitialisé grâce à un lien à usage unique, valable une heure, envoyé par e-mail. La confirmation de chaque course est envoyée par e-mail et par WhatsApp à l'utilisateur, avec le nom du chauffeur et la plaque la veille de la course. Ces envois sont strictement liés au service."],
    ["Recherche d'adresses et géolocalisation", [
      "Pour vous proposer des adresses de prise en charge et de destination, les caractères saisis dans les champs d'adresse sont envoyés au service de cartographie Nominatim (OpenStreetMap), avec votre adresse IP. Si vous utilisez le bouton de géolocalisation, votre navigateur vous demande d'abord l'autorisation ; vos coordonnées GPS sont alors envoyées à Nominatim pour retrouver l'adresse correspondante.",
      "Ces données sont traitées par Nominatim selon sa propre politique de confidentialité, uniquement pour afficher des suggestions d'adresses. Nous n'y avons pas accès et ne les conservons pas. Vous pouvez refuser la géolocalisation et saisir l'adresse manuellement.",
    ]],
    ["Hébergement et journaux techniques", "Les paramètres de votre trajet figurant dans l'adresse de la page (par exemple lors du chargement d'un lien ou de l'actualisation de la page) sont reçus par notre hébergeur, comme toute adresse consultée, et peuvent apparaître dans ses journaux techniques de sécurité et de fonctionnement, avec votre adresse IP. Nous ne les utilisons pas à d'autres fins."],
    ["Échanges WhatsApp", [
      "Lorsque vous nous écrivez sur WhatsApp, nous traitons les informations que vous nous communiquez (numéro de téléphone, nom, détails du trajet, numéro de vol) afin de répondre à votre demande, confirmer et exécuter la prestation de transport, et assurer le suivi de la réservation.",
      "Ces échanges sont également soumis aux conditions et à la politique de confidentialité de WhatsApp. Les données sont conservées le temps nécessaire à la prestation, puis pendant la durée imposée par nos obligations légales, comptables et de gestion des réclamations.",
    ]],
    ["Formulaires de contact et d'événements", "Les messages envoyés via le formulaire de contact (nom, adresse e-mail, message) sont transmis par le service de formulaires Formspree à notre adresse e-mail, uniquement pour répondre à votre demande. Ils ne sont pas utilisés à d'autres fins ni vendus à des tiers."],
    ["Cookies et mesure d'audience", [
      "Le site affiche un bandeau vous permettant d'accepter ou de refuser la mesure d'audience. Votre choix est conservé uniquement dans votre navigateur (stockage local) afin de ne plus vous solliciter.",
      "La mesure d'audience, si vous l'acceptez, produit des statistiques anonymes destinées à améliorer le site. Elle ne collecte aucune donnée personnelle et n'est pas utilisée à des fins publicitaires. Vous pouvez changer d'avis à tout moment en effaçant les données du site dans votre navigateur.",
    ]],
    ["Destinataires des données", "Vos données sont destinées exclusivement à Monaco Black Car et à ses chauffeurs, dans la mesure nécessaire à la prestation. Elles ne sont ni vendues ni cédées à des fins commerciales. Nos prestataires techniques (WhatsApp, Formspree, Resend pour les e-mails de l'espace Pro, Nominatim, hébergeur du site) n'y accèdent que pour fournir leur service."],
    ["Vos droits", [
      "Conformément à la législation applicable en matière de protection des données personnelles, vous disposez d'un droit d'accès, de rectification, d'effacement et d'opposition, ainsi que d'un droit à la limitation du traitement et à la portabilité de vos données lorsque ces droits s'appliquent.",
      `Pour exercer vos droits, écrivez-nous à ${site.email}. Nous répondons dans un délai maximal d'un mois. Vous pouvez également introduire une réclamation auprès de l'autorité de protection des données compétente (Autorité de Protection des Données Personnelles de Monaco).`,
    ]],
    ["Modification de la politique", "Cette politique peut être mise à jour pour refléter l'évolution du site ou de la réglementation. La date de dernière mise à jour figure en haut de la page."],
  ]} />;
}
