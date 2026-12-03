import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/i18n/LocalizedLink";
import { FaqItem, PageHead } from "@/components/ui";
import JsonLd from "@/components/JsonLd";
import { vehicles } from "@/data/vehicles";
import { site } from "@/data/site";
import { getTransfer, lowestPrice, transferCopy, transferFacts, transferRoute, transfers } from "@/data/transfers";
import { getDictionary } from "@/i18n/dictionaries";
import { isLocale, localeHref } from "@/i18n/locales";
import { bookingQuery } from "@/lib/query";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale?: string; slug: string }> };

export function generateStaticParams() {
  return transfers.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale = "fr", slug } = await params;
  const transfer = getTransfer(slug);
  if (!isLocale(locale) || !transfer) notFound();
  const { route, index } = transferRoute(transfer);
  const c = transferCopy(locale);
  const name = getDictionary(locale).pricing.routeLabels[index];
  return pageMetadata(locale, `/transferts/${slug}/`, { title: c.title(name), description: c.description(name, lowestPrice(route)) });
}

export default async function Page({ params }: Props) {
  const { locale = "fr", slug } = await params;
  const transfer = getTransfer(slug);
  if (!isLocale(locale) || !transfer) notFound();
  const t = getDictionary(locale);
  const c = transferCopy(locale);
  const { route, index } = transferRoute(transfer);
  const name = t.pricing.routeLabels[index];
  const priced = vehicles.flatMap((v) => (route.prices[v.slug] === undefined ? [] : [{ v, price: route.prices[v.slug]! }]));
  const others = transfers.filter((x) => x.slug !== slug).slice(0, 6);
  const url = absoluteUrl(localeHref(locale, `/transferts/${slug}/`));

  const service = {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    name: c.title(name),
    serviceType: c.serviceType,
    url,
    inLanguage: locale,
    provider: { "@id": `${site.url}/#business` },
    areaServed: ["Monaco", name],
    offers: priced.map(({ v, price }) => ({ "@type": "Offer", name: v.name, price, priceCurrency: "EUR", url })),
  };
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: t.pricing.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <>
      <JsonLd data={service} />
      <JsonLd data={faq} />
      <PageHead crumb={`${t.nav.home}  /  ${c.crumbHub}  /  ${name}`} title={c.title(name)}>{c.intro(name, transferFacts(route, locale))}</PageHead>

      <section className="section" style={{ paddingTop: 48 }}>
        <div className="container split">
          <div className="stack">
            <h2 className="display-l">{c.tariffsHeading}</h2>
            <div>
              {priced.map(({ v, price }) => (
                <div key={v.slug} className="row-line body-l">
                  <span>{v.name} <span className="caption muted">· {v.passengers} {t.vehicleOption.passengersWord}, {v.bags} {t.vehicleOption.bagsWord}</span></span>
                  <span className="price">{price}&nbsp;€</span>
                </div>
              ))}
            </div>
            <p className="caption muted" style={{ margin: 0 }}>{c.bothWays}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href={`/reserver/?${bookingQuery({ from: "Monaco", to: transfer.bookingTo })}`} className="btn btn--primary">{c.reserve}</Link>
              <a href={site.phoneHref} className="btn btn--secondary">{t.common.call} {site.phoneDisplay}</a>
            </div>
          </div>
          <div className="stack">
            <h2 className="display-m">{t.pricing.goodToKnowHeading}</h2>
            <ul className="dot-list">{t.pricing.extras.map((e) => <li key={e}>{e}</li>)}</ul>
            <p className="muted" style={{ margin: 0 }}>{c.hourlyHint} <Link href="/services/mise-a-disposition/" className="link">{t.services.hire.title}</Link></p>
          </div>
        </div>
      </section>

      <section className="section section--surface">
        <div className="container">
          {t.pricing.faq.map((f, i) => <FaqItem key={f.q} q={f.q} a={f.a} open={i === 0} />)}
        </div>
      </section>

      <section className="section">
        <div className="container stack" style={{ gap: 24 }}>
          <h2 className="display-l">{c.otherHeading}</h2>
          <div className="grid grid-3">
            {others.map((o) => {
              const r = transferRoute(o);
              const price = lowestPrice(r.route);
              return (
                <Link key={o.slug} href={`/transferts/${o.slug}/`} className="card card--pad stack" style={{ gap: 8 }}>
                  <span className="display-s">Monaco ↔ {t.pricing.routeLabels[r.index]}</span>
                  <span className="price">{price === undefined ? t.pricing.onRequest : `${c.fromLabel} ${price} €`}</span>
                </Link>
              );
            })}
          </div>
          <Link href="/transferts/" className="link">{c.seeAll}</Link>
        </div>
      </section>
    </>
  );
}
