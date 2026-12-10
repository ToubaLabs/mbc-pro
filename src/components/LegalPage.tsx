import Link from "@/i18n/LocalizedLink";

const DOCS = [
  { href: "/mentions-legales/", label: "Mentions légales" },
  { href: "/cgv/", label: "Conditions générales de vente" },
  { href: "/confidentialite/", label: "Politique de confidentialité" },
];

/** Gabarit des pages légales. ⚠️ Les mentions entre crochets [ ] sont à compléter par le client ; faire valider les textes par son conseil juridique. */
export default function LegalPage({ current, title, updated, sections }: { current: string; title: string; updated: string; sections: [string, string | string[]][] }) {
  return (
    <>
      <section className="page-head"><div className="container"><div className="crumb">Informations légales</div><h1 className="display-l">{title}</h1></div></section>
      <section className="section" style={{ paddingTop: 56 }}>
        <div className="container legal-layout">
          <nav className="legal-nav" aria-label="Documents légaux">
            {DOCS.map((d) => <Link key={d.href} href={d.href} aria-current={d.href === current ? "page" : undefined}>{d.label}</Link>)}
          </nav>
          <div className="stack" style={{ gap: 32, maxWidth: 760 }}>
            <span className="caption muted">Dernière mise à jour : {updated}</span>
            {sections.map(([t, d]) => (
              <div key={t} className="stack" style={{ gap: 10 }}>
                <h2 className="display-s">{t}</h2>
                {(Array.isArray(d) ? d : [d]).map((p) => <p key={p} className="muted" style={{ margin: 0 }}>{p}</p>)}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
