"use client";
// Espace Pro (v1.3) — étape 3 « Confirmation » du formulaire du site, à la place de l'étape WhatsApp
// quand un client Pro est connecté (Figma page 18, écran F3).
import Link from "@/i18n/LocalizedLink";
import { useI18n } from "@/i18n/context";
import { fill } from "@/i18n/format";
import { formatDateLocale, localeHref } from "@/i18n/locales";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, Progress } from "@/components/ui";
import TripSummary from "@/components/TripSummary";
import { proApi } from "@/lib/pro/api";
import { usePro } from "@/lib/pro/session";
import { durationLabel } from "@/lib/pro/duration";
import { totalPrice, type Booking } from "@/lib/whatsapp";
import { site } from "@/data/site";

/** Téléphone international : indicatif pays obligatoire, 8 à 15 chiffres (même règle que l'API). */
const validPhone = (v: string) => {
  const m = /^(?:\+|00)(\d[\d\s().-]{6,24})$/.exec(v.trim());
  const digits = m ? m[1].replace(/\D/g, "").length : 0;
  return digits >= 8 && digits <= 15;
};

export default function ProConfirm({ b }: { b: Booking }) {
  const { user, setUser } = usePro();
  const router = useRouter();
  const { locale, t } = useI18n();
  const p = t.pro;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [client, setClient] = useState({ firstName: "", lastName: "", phone: "" });
  const [flight, setFlight] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});

  // Modification d'une course : on reprend les informations déjà saisies.
  useEffect(() => {
    if (!b.modif) return;
    proApi.reservations("upcoming").then((list) => {
      const r = list.find((x) => x.ref === b.modif);
      if (!r) return;
      if (r.client) setClient(r.client);
      setFlight(r.flight ?? "");
      setNotes(r.notes ?? "");
    }).catch(() => {});
  }, [b.modif]);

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

  // Le prix du véhicule et celui du van supplémentaire sont recalculés à chaque étape : le total est leur somme.
  const total = totalPrice(b.price, b.extraPrice, b.extraVehicle);
  if (total === undefined && !b.other && !b.days) {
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
    const next: { name?: string; phone?: string } = {};
    if (!client.firstName.trim() || !client.lastName.trim()) next.name = p.errClientName;
    if (!validPhone(client.phone)) next.phone = p.errClientPhone;
    setErrors(next);
    if (next.name || next.phone) {
      document.getElementById("pro-client-heading")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true); setError("");
    const data = {
      from: b.from, to: b.to, date: b.date, time: b.time, passengers: b.passengers, bags: b.bags, vehicle: b.vehicle!, qty: b.qty, extraVan: b.extraVehicle || undefined,
      service: b.service, hours: b.service === "hourly" && !b.days ? b.hours : undefined, days: b.service === "hourly" ? b.days : undefined, customVehicle: b.other || undefined,
      client: { firstName: client.firstName.trim(), lastName: client.lastName.trim(), phone: client.phone.trim() },
      flight: flight.trim() || undefined, notes: notes.trim() || undefined, price: total,
    };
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
          <p className="body-l muted" style={{ margin: 0 }}>{fill(p.confirmIntro, { company: user.company.name })}{b.other || b.days ? ` ${p.otherQuote}` : ""}</p>
          <section className="stack" style={{ gap: 16 }} aria-labelledby="pro-client-heading">
            <h2 className="display-s" id="pro-client-heading">{p.clientHeading}</h2>
            <div className="grid grid-2">
              <Field label={p.clientFirstName} error={errors.name && !client.firstName.trim() ? errors.name : undefined}>
                <input autoComplete="off" value={client.firstName} onChange={(e) => setClient({ ...client, firstName: e.target.value })} maxLength={80} />
              </Field>
              <Field label={p.clientLastName} error={errors.name && !client.lastName.trim() ? errors.name : undefined}>
                <input autoComplete="off" value={client.lastName} onChange={(e) => setClient({ ...client, lastName: e.target.value })} maxLength={80} />
              </Field>
            </div>
            <Field label={p.clientPhone} error={errors.phone}>
              <input type="tel" inputMode="tel" autoComplete="off" value={client.phone} onChange={(e) => setClient({ ...client, phone: e.target.value })} placeholder="+33 6 12 34 56 78" maxLength={30} />
            </Field>
            <p className="caption muted" style={{ margin: "-8px 0 0" }}>{p.clientPhoneHint}</p>
            <Field label={p.flightLabel}>
              <input autoComplete="off" value={flight} onChange={(e) => setFlight(e.target.value)} placeholder={p.flightPlaceholder} maxLength={40} />
            </Field>
            <Field label={p.notesLabel}>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={p.notesPlaceholder} maxLength={500} />
            </Field>
          </section>
          <dl className="pro-recap">
            <span className="wa-preview__head pro-recap__head">{p.recap}</span>
            {(client.firstName || client.lastName) && <div><dt>{p.clientRecap}</dt><dd>{client.firstName} {client.lastName}{client.phone ? ` · ${client.phone}` : ""}</dd></div>}
            <div><dt>{b.service === "hourly" ? p.serviceRow : p.trip}</dt><dd>{b.service === "hourly" ? `${durationLabel(p, b)} · ${b.from}${b.to !== b.from ? ` → ${b.to}` : ""}` : `${b.from} → ${b.to}`}</dd></div>
            <div><dt>{p.date}</dt><dd>{formatDateLocale(b.date, locale)}, {b.time}</dd></div>
            {flight.trim() && <div><dt>{p.flightRecap}</dt><dd>{flight}</dd></div>}
            <div><dt>{p.passengers}</dt><dd>{fill(p.passengersValue, { n: b.passengers, bags: b.bags })}</dd></div>
            <div><dt>{p.vehicle}</dt><dd>{b.other ? fill(p.otherRecap, { vehicle: b.other }) : <>{b.qty && b.qty > 1 ? `${b.qty} × ` : ""}{b.vehicle}{b.extraVehicle ? " + Mercedes Classe V" : ""}{total ? ` (${fill(p.vehicleTotal, { price: total })})` : ""}</>}</dd></div>
            <div><dt>{p.payment}</dt><dd>{p.paymentValue}</dd></div>
            <div><dt>{p.bookedByLabel}</dt><dd>{user.firstName} {user.lastName}</dd></div>
            {notes.trim() && <div><dt>{p.notesRecap}</dt><dd>{notes}</dd></div>}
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
