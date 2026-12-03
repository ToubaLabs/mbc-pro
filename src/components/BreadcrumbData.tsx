"use client";

import { usePathname } from "next/navigation";
import { articles } from "@/data/content";
import { localizeArticle } from "@/data/articles-i18n";
import { getVehicle } from "@/data/vehicles";
import { getTransfer, transferCopy, transferRoute } from "@/data/transfers";
import { useI18n } from "@/i18n/context";
import { allLocales, localeHref } from "@/i18n/locales";
import { absoluteUrl } from "@/lib/seo";
import JsonLd from "./JsonLd";

/**
 * Fil d'Ariane en données structurées (BreadcrumbList), déduit de l'adresse de la page.
 * Rendu une seule fois depuis les layouts ; aucune donnée n'est affichée.
 */
export default function BreadcrumbData() {
  const pathname = usePathname() ?? "/";
  const { locale, t } = useI18n();

  // Retire le préfixe de langue (/en/…) et normalise la barre oblique finale.
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length && (allLocales as string[]).includes(parts[0]) && parts[0] !== "fr") parts.shift();
  if (parts.length === 0 || parts[0] === "reserver") return null;

  const fixed: Record<string, string> = {
    services: t.nav.services,
    flotte: t.nav.fleet,
    tarifs: t.nav.pricing,
    contact: t.nav.contact,
    faq: t.footer.faq,
    "a-propos": t.footer.about,
    evenements: t.footer.events,
    journal: t.footer.journal,
    transferts: transferCopy(locale).crumbHub,
    "mentions-legales": t.footer.legalNotice,
    cgv: t.footer.cgv,
    confidentialite: t.footer.privacy,
    "transferts-aeroport": t.services.transfers.title,
    "mise-a-disposition": t.services.hire.title,
  };

  const detailLabel = (section: string, slug: string) => {
    if (section === "flotte") return getVehicle(slug)?.name;
    if (section === "journal") {
      const a = articles.find((x) => x.slug === slug);
      return a ? localizeArticle(a, locale).title : undefined;
    }
    if (section === "transferts") {
      const tr = getTransfer(slug);
      return tr ? `Monaco ↔ ${t.pricing.routeLabels[transferRoute(tr).index]}` : undefined;
    }
    return undefined;
  };

  const items = [{ name: t.nav.home, path: "/" }];
  for (let i = 0; i < parts.length; i++) {
    const path = `/${parts.slice(0, i + 1).join("/")}/`;
    const name = i === 1 && ["flotte", "journal", "transferts"].includes(parts[0]) ? detailLabel(parts[0], parts[i]) : fixed[parts[i]];
    if (!name) return null;
    items.push({ name, path });
  }

  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: items.map((item, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: item.name,
          item: absoluteUrl(localeHref(locale, item.path)),
        })),
      }}
    />
  );
}
