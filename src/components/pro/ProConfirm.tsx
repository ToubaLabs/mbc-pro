"use client";
// Espace Pro (v1.3) — étape 3 « Confirmation » du formulaire du site, à la place de l'étape WhatsApp
// quand un client Pro est connecté (Figma page 18, écran F3).
import Link from "@/i18n/LocalizedLink";
import { useI18n } from "@/i18n/context";
import { localeHref } from "@/i18n/locales";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Progress } from "@/components/ui";
import TripSummary from "@/components/TripSummary";
import { proApi } from "@/lib/pro/api";
import { usePro } from "@/lib/pro/session";
import { formatDate, type Booking } from "@/lib/whatsapp";
import { site } from "@/data/site";

export default function ProConfirm({ b }: { b: Booking }) {
  const { user, setUser } = usePro();
  const router = useRouter();
  const { locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!user) return null;

  if (!b.from || !b.to || !b.vehicle) {
    return (
      <div className="container booking" style={{ display: "block" }}>
        <div className="empty">
          <h1 className="display-s">Réservation incomplète</h1>
          <p className="muted">Reprenez le formulaire pour choisir le trajet et le véhicule.</p>
          <Link href="/reserver/" className="btn btn--primary">Reprendre</Link>
        </div>
      </div>
    );
  }

  if (!b.price) {
    return (
      <div className="container booking" style={{ display: "block" }}>
        <div className="empty">
          <h1 className="display-s">Trajet sur devis</h1>
          <p className="muted">Ce trajet ne dispose pas de prix fixe. Contactez-nous pour obtenir un devis.</p>
          <Link href="/contact/" className="btn btn--primary">Demander un devis</Link>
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
      setError(e instanceof Error ? e.message : "La réservation n'a pas pu être envoyée.");
      setBusy(false);
    }
  };
  const label = b.modif ? "Enregistrer la modification" : "Confirmer la réservation";

  return (
    <>
      <TripSummary b={b} />
      <div className="container booking">
        <div className="booking__main">
          <Progress step={3} />
          <h1 className="display-l">{b.modif ? `Modifier la réservation ${b.modif}` : "Confirmez votre réservation"}</h1>
          <p className="body-l muted" style={{ margin: 0 }}>
            Réservation sur le compte {user.company.name}, facturée en fin de mois. Dès qu'un conseiller l'a validée,
            vous recevez la confirmation par e-mail et par WhatsApp.
          </p>
          <dl className="pro-recap">
            <span className="wa-preview__head pro-recap__head">Récapitulatif</span>
            <div><dt>Trajet</dt><dd>{b.from} → {b.to}</dd></div>
            <div><dt>Date</dt><dd>{formatDate(b.date)}, {b.time}</dd></div>
            <div><dt>Passagers</dt><dd>{b.passengers}, bagages : {b.bags}</dd></div>
            <div><dt>Véhicule</dt><dd>{b.qty && b.qty > 1 ? `${b.qty} × ` : ""}{b.vehicle}{b.extraVehicle ? " + Mercedes Classe V" : ""} ({b.price} € TTC au total)</dd></div>
            <div><dt>Paiement</dt><dd>Sur facture, relevé mensuel</dd></div>
            <div><dt>Réservé par</dt><dd>{user.firstName} {user.lastName}</dd></div>
          </dl>
          {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }} className="hide-mobile">
            <button className="btn btn--primary" onClick={confirm} disabled={busy}>{busy ? "Envoi…" : label}</button>
            <a href={site.phoneHref} className="btn btn--secondary">Appeler le {site.phoneDisplay}</a>
          </div>
          <p className="caption muted" style={{ margin: 0 }}>La confirmation sera envoyée à {user.email} et sur WhatsApp au {user.phone}.</p>
          <ol className="grid grid-3" style={{ listStyle: "none", padding: 0, margin: "16px 0 0" }}>
            {["Demande enregistrée sur le compte Pro", "Validation reçue par e-mail et WhatsApp", "Course visible dans Mes réservations, facturée en fin de mois"].map((t, i) => (
              <li key={t} className="rule-top stack" style={{ gap: 6 }}>
                <span className="display-s gold">{i + 1}</span><span className="body-s">{t}</span>
              </li>
            ))}
          </ol>
        </div>
        <aside className="card card--pad recap hide-mobile" style={{ textAlign: "center" }}>
          <h2 className="display-s">Confirmation par e-mail et WhatsApp</h2>
          <p className="body-s muted" style={{ margin: 0 }}>
            Un e-mail récapitulatif est envoyé à {user.email} et un message WhatsApp au {user.phone},
            puis le nom du chauffeur et la plaque la veille de la course.
          </p>
          <hr className="divider" style={{ width: "100%" }} />
          <span className="caption muted">Validation en moins de 15 minutes, 24h/24.</span>
        </aside>
      </div>
      <div className="sticky-bar">
        <button className="btn btn--primary btn--block" onClick={confirm} disabled={busy}>{busy ? "Envoi…" : label}</button>
        <a href={site.phoneHref} className="btn btn--secondary btn--block">Appeler</a>
      </div>
    </>
  );
}
