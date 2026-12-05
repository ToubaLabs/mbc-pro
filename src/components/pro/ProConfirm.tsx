"use client";
// Espace Pro (v1.3) — étape 3 « Confirmation » du formulaire du site, à la place de l'étape WhatsApp
// quand un client Pro est connecté (Figma page 18, écran F3).
import Link from "@/i18n/LocalizedLink";
import { useI18n } from "@/i18n/context";
import { fill } from "@/i18n/format";
import { formatDateLocale, localeHref } from "@/i18n/locales";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Progress } from "@/components/ui";
import TripSummary from "@/components/TripSummary";
import { proApi } from "@/lib/pro/api";
import { usePro } from "@/lib/pro/session";
import type { Booking } from "@/lib/whatsapp";
import { site } from "@/data/site";

export default function ProConfirm({ b }: { b: Booking }) {
  const { user, setUser } = usePro();
  const router = useRouter();
  const { locale, t } = useI18n();
  const p = t.pro;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!user) return null;

  if (!b.from || !b.to || !b.vehicle) {
    return (
      <div className="container booking" style={{ display: "block" }}>
        <div className="empty">
          <h1 className="display-s">{p.incompleteTitle}</h1>
          <p className="muted">{p.incompleteText}</p>
          <Link href="/reserver/" className="btn btn--primary">{p.incompleteCta}</Link>
        </div>
      </div>
    );
  }

  if (!b.price) {
    return (
      <div className="container booking" style={{ display: "block" }}>
        <div className="empty">
          <h1 className="display-s">{p.quoteTitle}</h1>
          <p className="muted">{p.quoteText}</p>
          <Link href="/contact/" className="btn btn--primary">{p.quoteCta}</Link>
        </div>
      </div>
    );
  }

  const confirm = async () => {
    setBusy(true); setError("");
    const data = { from: b.from, to: b.to, date: b.date, time: b.time, passengers: b.passengers, bags: b.bags, vehicle: b.vehicle!, qty: b.qty, extraVan: b.extraVehicle || undefined, price: b.price! };
    try {
      const r = b.modif ? await proApi.update(b.modif, data) : await proApi.create(data);
      router.push(localeHref(locale, `/mes-reservations/?ok=${encodeURIComponent(r.ref)}`));
    } catch (e) {
      if (e instanceof Error && e.message === "unauthorized") { setUser(null); return; }
      setError(e instanceof Error ? e.message : p.sendError);
      setBusy(false);
    }
  };
  const label = b.modif ? p.confirmModify : p.confirmBook;
  const contact = { email: user.email, phone: user.phone };

  return (
    <>
      <TripSummary b={b} />
      <div className="container booking">
        <div className="booking__main">
          <Progress step={3} />
          <h1 className="display-l">{b.modif ? fill(p.modifyTitle, { ref: b.modif }) : p.confirmTitle}</h1>
          <p className="body-l muted" style={{ margin: 0 }}>{fill(p.confirmIntro, { company: user.company.name })}</p>
          <dl className="pro-recap">
            <span className="wa-preview__head pro-recap__head">{p.recap}</span>
            <div><dt>{p.trip}</dt><dd>{b.from} → {b.to}</dd></div>
            <div><dt>{p.date}</dt><dd>{formatDateLocale(b.date, locale)}, {b.time}</dd></div>
            <div><dt>{p.passengers}</dt><dd>{fill(p.passengersValue, { n: b.passengers, bags: b.bags })}</dd></div>
            <div><dt>{p.vehicle}</dt><dd>{b.qty && b.qty > 1 ? `${b.qty} × ` : ""}{b.vehicle}{b.extraVehicle ? " + Mercedes Classe V" : ""} ({fill(p.vehicleTotal, { price: b.price })})</dd></div>
            <div><dt>{p.payment}</dt><dd>{p.paymentValue}</dd></div>
            <div><dt>{p.bookedByLabel}</dt><dd>{user.firstName} {user.lastName}</dd></div>
          </dl>
          {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }} className="hide-mobile">
            <button className="btn btn--primary" onClick={confirm} disabled={busy}>{busy ? p.sending : label}</button>
            <a href={site.phoneHref} className="btn btn--secondary">{fill(p.callWithPhone, { phone: site.phoneDisplay })}</a>
          </div>
          <p className="caption muted" style={{ margin: 0 }}>{fill(p.confirmNote, contact)}</p>
          <ol className="grid grid-3" style={{ listStyle: "none", padding: 0, margin: "16px 0 0" }}>
            {p.steps.map((s, i) => (
              <li key={s} className="rule-top stack" style={{ gap: 6 }}>
                <span className="display-s gold">{i + 1}</span><span className="body-s">{s}</span>
              </li>
            ))}
          </ol>
        </div>
        <aside className="card card--pad recap hide-mobile" style={{ textAlign: "center" }}>
          <h2 className="display-s">{p.asideTitle}</h2>
          <p className="body-s muted" style={{ margin: 0 }}>{fill(p.asideText, contact)}</p>
          <hr className="divider" style={{ width: "100%" }} />
          <span className="caption muted">{p.asideCaption}</span>
        </aside>
      </div>
      <div className="sticky-bar">
        <button className="btn btn--primary btn--block" onClick={confirm} disabled={busy}>{busy ? p.sending : label}</button>
        <a href={site.phoneHref} className="btn btn--secondary btn--block">{p.call}</a>
      </div>
    </>
  );
}
