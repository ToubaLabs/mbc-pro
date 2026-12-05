import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("fr", "/confidentialite/", {
  title: "Politique de confidentialité", description: "Confidentialité et données personnelles sur le site Monaco Black Car.",
}, { translated: false });

export default function Page() {
  return <LegalPage current="/confidentialite/" title="Politique de confidentialité" sections={[
    ["Aucune donnée collectée pour les visiteurs", "Pour les visiteurs sans compte, le site ne collecte ni ne conserve aucune donnée : les demandes sont envoyées sur WhatsApp à l'initiative du visiteur."],
    ["Comptes Pro", "Les clients Pro (hôtels, conciergeries, entreprises) disposent d'un compte créé par notre équipe. Nous y traitons : nom, prénom, e-mail et numéro WhatsApp des utilisateurs, nom et adresse de facturation de l'établissement, et l'historique des réservations (trajets, dates, véhicules, prix, chauffeur). Pour chaque course, l'établissement renseigne aussi le nom, le prénom et le téléphone de son client final, ainsi que, le cas échéant, son numéro de vol ou de train et des instructions pour le chauffeur. L'établissement veille à informer son client de ce traitement. Ces données servent uniquement à gérer le compte, exécuter et facturer les courses, alerter notre service de dispatch et envoyer les confirmations. Elles sont conservées pendant la durée de la relation commerciale, puis le temps imposé par nos obligations légales et comptables."],
    ["Confirmations par e-mail et WhatsApp", "Pour un compte Pro, la confirmation de chaque course est envoyée par e-mail et par WhatsApp à l'utilisateur, avec le nom du chauffeur et la plaque la veille de la course. Ces envois sont strictement liés au service."],
    ["Connexion et cookies", "La connexion à l'espace Pro utilise un cookie de session strictement nécessaire, qui n'est déposé qu'après connexion. Un code de vérification à 6 chiffres est envoyé par e-mail à chaque connexion (double authentification). Un mot de passe oublié peut être réinitialisé grâce à un lien à usage unique, valable une heure, envoyé par e-mail."],
    ["Échanges WhatsApp", "Données traitées dans WhatsApp : finalité, durée de conservation, droits du client."],
    ["Mesure d'audience", "Statistiques anonymes, uniquement après consentement."],
    ["Vos droits", "Accès, rectification, suppression : contact par e-mail à info@monacoblackcar.mc."],
  ]} />;
}
