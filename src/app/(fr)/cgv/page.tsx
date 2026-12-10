import LegalPage from "@/components/LegalPage";
import { site } from "@/data/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("fr", "/cgv/", {
  title: "Conditions générales de vente", description: "Conditions de réservation et de transport avec Monaco Black Car.",
}, { translated: false });

export default function Page() {
  return <LegalPage current="/cgv/" title="Conditions générales de vente" updated="décembre 2026" sections={[
    ["Objet", [
      "Les présentes conditions générales de vente régissent les prestations de transport de personnes avec chauffeur proposées par MBC Monaco Black Car : transferts (aéroport, gare, hôtel, événement), mise à disposition d'un véhicule avec chauffeur à l'heure et transport pour événements.",
      "Toute réservation implique l'acceptation sans réserve des présentes conditions.",
    ]],
    ["Réservation", [
      "Le site permet de configurer un trajet et d'obtenir un prix. La demande est ensuite transmise par WhatsApp : la réservation n'est effective qu'après confirmation par un conseiller, qui valide la disponibilité, le véhicule, le chauffeur et le prix.",
      "Le client garantit l'exactitude des informations transmises (lieux, date, heure, numéro de vol, nombre de passagers et de bagages). Une réservation peut être effectuée pour un tiers, dont le nom doit être indiqué dans la conversation.",
      "Les demandes doivent être faites au moins 2 heures avant la prise en charge. Pour les événements très demandés (Grand Prix de Monaco, Monaco Yacht Show), il est recommandé de réserver plusieurs semaines à l'avance.",
      "Clients Pro : la demande saisie depuis l'espace Pro est enregistrée « en attente de validation », puis confirmée par un conseiller, avec une confirmation par e-mail et par WhatsApp. L'établissement indique le nom et le téléphone du client final et garantit en avoir informé ce dernier.",
    ]],
    ["Véhicules, passagers et bagages", "Le véhicule est choisi selon le nombre de passagers et de bagages déclarés. Si les bagages dépassent la capacité du véhicule, un véhicule supplémentaire peut être nécessaire et sera précisé avant la confirmation. Il est interdit de fumer à bord ; le chauffeur peut refuser un transport mettant en cause la sécurité des personnes ou la propreté du véhicule."],
    ["Prix et paiement", [
      "Les prix sont fixes, exprimés en euros, toutes taxes comprises (TTC), et incluent les péages. Le prix confirmé par le conseiller dans la conversation WhatsApp fait foi.",
      "Le paiement s'effectue auprès du chauffeur ou par lien de paiement sécurisé envoyé par le conseiller. Tout supplément éventuel (arrêt supplémentaire, dépassement de durée, trajet hors zone) est annoncé et accepté par le client avant d'être facturé.",
      "Clients Pro : paiement sur facture, avec relevé mensuel. Pour un véhicule hors flotte ou un trajet sans tarif fixe, le prix est communiqué sur demande avant confirmation.",
    ]],
    ["Attente et retards du client", "15 minutes d'attente sont offertes à la prise en charge. Au-delà, chaque heure d'attente commencée est facturée au tarif horaire du véhicule. Pour les arrivées aéroport, le vol est suivi et l'heure de prise en charge est adaptée, sans frais, en cas de retard du vol."],
    ["Annulation et modification", [
      "L'annulation est gratuite jusqu'à 2 heures avant la prise en charge, par message dans la conversation WhatsApp. Pour les clients Pro, elle est gratuite jusqu'à 1 heure avant la prise en charge.",
      "Passé ce délai, ou en cas d'absence du client, la prestation peut être facturée en tout ou partie. Toute modification (horaire, lieu, nombre de passagers) est soumise à disponibilité et confirmée par un conseiller.",
      "Monaco Black Car peut annuler ou remplacer un véhicule en cas de force majeure ou d'indisponibilité ; le client est alors prévenu sans délai et, le cas échéant, intégralement remboursé des sommes déjà versées.",
    ]],
    ["Responsabilité", [
      "Monaco Black Car s'engage à fournir une prestation de transport conforme à la réservation confirmée, avec des véhicules entretenus et assurés et des chauffeurs professionnels.",
      "La société ne peut être tenue responsable des retards ou impossibilités de transport dus à des événements indépendants de sa volonté (circulation, conditions météorologiques, restrictions de circulation, grèves, décisions des autorités). Elle n'est pas responsable des objets personnels oubliés dans le véhicule ; tout objet retrouvé est conservé et restitué sur demande.",
      "Le client est responsable des dégradations causées au véhicule pendant le trajet et du comportement des passagers qu'il accompagne.",
    ]],
    ["Réclamations", `Toute réclamation peut être adressée par e-mail à ${site.email} dans un délai de 7 jours suivant la prestation. Monaco Black Car s'efforce d'y répondre dans les meilleurs délais.`],
    ["Données personnelles", "Les informations transmises pour une réservation sont traitées conformément à la politique de confidentialité du site."],
    ["Droit applicable et litiges", "Les présentes conditions sont soumises au droit monégasque. En cas de litige, une solution amiable sera recherchée en priorité ; à défaut, les tribunaux de la Principauté de Monaco sont seuls compétents."],
  ]} />;
}
