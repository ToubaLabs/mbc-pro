import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("fr", "/confidentialite/", {
  title: "Politique de confidentialité", description: "Confidentialité et données personnelles sur le site Monaco Black Car.",
}, { translated: false });

export default function Page() {
  return <LegalPage current="/confidentialite/" title="Politique de confidentialité" sections={[
    ["Aucune donnée collectée pour les visiteurs", "Pour les visiteurs sans compte, le site ne collecte ni ne conserve aucune donnée : les demandes sont envoyées sur WhatsApp à l'initiative du visiteur."],
    ["Comptes Pro", "Les clients Pro (hôtels, conciergeries, entreprises) disposent d'un compte créé par notre équipe. Nous y traitons : nom, prénom, e-mail et numéro WhatsApp des utilisateurs, nom et adresse de facturation de l'établissement, et l'historique des réservations (trajets, dates, véhicules, prix, chauffeur). Ces données servent uniquement à gérer le compte, exécuter et facturer les courses et envoyer les confirmations. Elles sont conservées pendant la durée de la relation commerciale, puis le temps imposé par nos obligations légales et comptables."],
    ["Confirmations par e-mail et WhatsApp", "Pour un compte Pro, la confirmation de chaque course est envoyée par e-mail et par WhatsApp à l'utilisateur, avec le nom du chauffeur et la plaque la veille de la course. Ces envois sont strictement liés au service."],
    ["Connexion et cookies", "La connexion à l'espace Pro utilise un cookie de session strictement nécessaire, qui n'est déposé qu'après connexion. Un code de vérification à 6 chiffres peut être envoyé par e-mail lors de la connexion depuis un nouvel appareil."],
    ["Échanges WhatsApp", "Données traitées dans WhatsApp : finalité, durée de conservation, droits du client."],
    ["Mesure d'audience", "Statistiques anonymes, uniquement après consentement."],
    ["Vos droits", "Accès, rectification, suppression : contact par e-mail à info@monacoblackcar.mc."],
  ]} />;
}
