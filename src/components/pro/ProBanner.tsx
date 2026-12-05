"use client";
// Espace Pro (v1.3) — bandeau sous l'en-tête quand un client Pro est connecté.
import Link from "@/i18n/LocalizedLink";
import { usePathname } from "next/navigation";
import { usePro } from "@/lib/pro/session";

export default function ProBanner() {
  const { user } = usePro();
  const path = usePathname();
  if (!user) return null;
  return (
    <div className="pro-banner">
      <div className="container pro-banner__inner">
        <span>Connecté(e) en tant que <strong>{user.company.name}</strong> · compte Pro. Vos réservations sont facturées en fin de mois.</span>
        {!path.includes("/mes-reservations") && <Link href="/mes-reservations/" className="pro-banner__btn">Mes réservations →</Link>}
      </div>
    </div>
  );
}
