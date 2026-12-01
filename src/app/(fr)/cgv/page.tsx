import LegalPage from "@/components/LegalPage";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("fr", "/cgv/", {
  title: "Conditions générales de vente", description: "Conditions de réservation et de transport avec Monaco Black Car.",
}, { translated: false });

export default function Page() {
  return <LegalPage current="/cgv/" title="Conditions générales de vente" sections={[
    ["Objet", "Conditions applicables aux prestations de transport avec chauffeur."],
    ["Réservation", "La réservation est confirmée par un conseiller dans la conversation WhatsApp. Pour les clients Pro, elle est enregistrée « en attente de validation » puis confirmée par un conseiller, avec une confirmation par e-mail et par WhatsApp."],
    ["Prix et paiement", "Prix fixes TTC, péages inclus. Paiement au chauffeur ou par lien sécurisé. Clients Pro : paiement sur facture, avec relevé mensuel."],
    ["Annulation", "Gratuite jusqu'à 24 heures avant la prise en charge."],
    ["Responsabilité", "Retards, objets oubliés, comportement à bord."],
  ]} />;
}
