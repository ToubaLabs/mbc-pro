"use client";
// Espace Pro (v1.3) — bandeau sous l'en-tête quand un client Pro est connecté.
import Link from "@/i18n/LocalizedLink";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/context";
import { usePro } from "@/lib/pro/session";

export default function ProBanner() {
  const { user } = usePro();
  const { t } = useI18n();
  const path = usePathname();
  if (!user) return null;
  const b = t.pro.banner;
  return (
    <div className="pro-banner">
      <div className="container pro-banner__inner">
        <span>{b.before} <strong>{user.company.name}</strong> {b.after}</span>
        {!path.includes("/mes-reservations") && <Link href="/mes-reservations/" className="pro-banner__btn">{b.cta}</Link>}
      </div>
    </div>
  );
}
