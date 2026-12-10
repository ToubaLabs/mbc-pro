import type { Metadata } from "next";
import Link from "@/i18n/LocalizedLink";
import { PageHead } from "@/components/ui";
import { transferCopy, transferRoute, transfers, lowestPrice } from "@/data/transfers";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale } from "@/i18n/locales";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale ?? "fr";
  if (!isLocale(locale)) throw new Error(`Langue non prise en charge : ${locale}`);
  const c = transferCopy(locale);
  return pageMetadata(locale, "/transferts/", { title: c.hubTitle, description: c.hubDescription });
}

export default async function Page({ params }: Props) {
  const locale = (await params).locale ?? "fr";
  if (!isLocale(locale)) throw new Error(`Langue non prise en charge : ${locale}`);
  const t = getDictionary(locale);
  const c = transferCopy(locale);
  return (
    <>
      <PageHead crumb={`${t.nav.home}  /  ${c.crumbHub}`} title={c.hubTitle}>{c.hubIntro}</PageHead>
      <section className="section" style={{ paddingTop: 48 }}>
        <div className="container grid grid-3">
          {transfers.map((tr) => {
            const { route, index } = transferRoute(tr);
            const price = lowestPrice(route);
            return (
              <Link key={tr.slug} href={`/transferts/${tr.slug}/`} className="card card--pad stack" style={{ gap: 10 }}>
                <span className="display-s">Monaco ↔ {t.pricing.routeLabels[index]}</span>
                <span className="price">{price === undefined ? t.pricing.onRequest : `${c.fromLabel} ${price} €`}</span>
                <span className="caption muted">{c.seeRoute}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </>
  );
}
