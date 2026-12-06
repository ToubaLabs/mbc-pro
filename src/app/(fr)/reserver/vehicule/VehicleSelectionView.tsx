"use client";

import Link from "@/i18n/LocalizedLink";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useBooking } from "@/lib/booking";
import { bookingQuery, isBookingComplete } from "@/lib/query";
import { totalPrice } from "@/lib/whatsapp";
import { defaultVehicle, EXTRA_VEHICLE_SLUG, fittingVehicle, hourlyPrice, MIN_HOURS, vehicles } from "@/data/vehicles";
import { routePrice } from "@/data/routes";
import { Counter, Modal, Progress } from "@/components/ui";
import { VehicleOption } from "@/components/Vehicle";
import OtherVehicleOption from "@/components/pro/OtherVehicleOption";
import TripSummary from "@/components/TripSummary";
import { useI18n } from "@/i18n/context";
import { formatDateLocale } from "@/i18n/locales";
import { durationLabel } from "@/lib/pro/duration";
import { usePro } from "@/lib/pro/session"; // Espace Pro : mise à disposition, véhicule libre

function Step2() {
  const { locale, t } = useI18n();
  const { user } = usePro();
  const [b, go] = useBooking();
  const [pax, setPax] = useState(b.passengers);
  const [bags, setBags] = useState(b.bags);
  // Véhicule déjà choisi (retour depuis l'étape 3) s'il convient aux passagers, sinon la Classe S,
  // sauf si ses bagages sont insuffisants (voir defaultVehicle).
  const [sel, setSel] = useState(() => {
    const chosen = vehicles.find((v) => v.name === b.vehicle);
    return (chosen && chosen.passengers >= b.passengers ? chosen : defaultVehicle(b.passengers, b.bags)).slug;
  });
  const selected = vehicles.find((v) => v.slug === sel)!;

  // Espace Pro : mise à disposition (tarif horaire, ou en jours au-delà de 96 h) et « autre véhicule » en champ libre.
  const hourly = Boolean(user) && b.service === "hourly";
  const [useOther, setUseOther] = useState(Boolean(b.other));
  const [other, setOther] = useState(b.other ?? "");
  const [otherError, setOtherError] = useState("");
  const isOther = Boolean(user) && useOther;
  // Prix d'un véhicule sur ce trajet ou cette durée ; indéfini = sur demande.
  const unitPrice = (slug: string) => (hourly ? (b.days ? undefined : hourlyPrice(slug, b.hours ?? MIN_HOURS)) : routePrice(b.from, b.to, slug));
  const quoteOnly = isOther || (hourly && Boolean(b.days));

  const price = isOther ? undefined : unitPrice(sel);
  const complete = isBookingComplete(b);
  const [, recheck] = useState(0);

  // Après le choix du véhicule, si les bagages dépassent sa capacité,
  // on propose un véhicule plus adapté ou un véhicule supplémentaire.
  const [bagsModal, setBagsModal] = useState(false);
  const [extraRequested, setExtraRequested] = useState(Boolean(b.extraVehicle));
  // Le véhicule supplémentaire n'a de sens que si les bagages dépassent le véhicule choisi.
  const extraVehicle = !isOther && extraRequested && bags > selected.bags;
  const extraPrice = extraVehicle ? unitPrice(EXTRA_VEHICLE_SLUG) : undefined;
  const total = isOther ? undefined : totalPrice(price, extraPrice, extraVehicle);
  const extraName = vehicles.find((v) => v.slug === EXTRA_VEHICLE_SLUG)!.name;
  useEffect(() => {
    if (complete && !isOther && bags > selected.bags && !extraRequested) setBagsModal(true);
  }, [complete, isOther, bags, selected.bags, extraRequested]);
  const selectVehicle = (v: (typeof vehicles)[number]) => {
    setUseOther(false);
    setSel(v.slug);
    if (bags <= v.bags) setExtraRequested(false);
    setBagsModal(bags > v.bags && !extraRequested);
  };
  const changeBags = (value: number) => {
    setBags(value);
    if (value <= selected.bags) setExtraRequested(false);
    setBagsModal(!isOther && value > selected.bags && !extraRequested);
  };
  // Si le véhicule choisi devient trop petit pour les passagers, on revient au véhicule adapté.
  const changePax = (value: number) => {
    setPax(value);
    if (isOther || selected.passengers >= value) return;
    const v = defaultVehicle(value, bags);
    setSel(v.slug);
    if (bags <= v.bags) setExtraRequested(false);
  };
  const biggerVehicle = fittingVehicle(pax, bags, sel);
  const bagsOk = isOther || bags <= selected.bags || extraVehicle;
  const passengersOk = isOther || pax <= selected.passengers;
  const vehicleName = isOther ? other.trim() || t.pro.otherTitle : selected.name;

  if (!complete) {
    return (
      <div className="container booking" style={{ display: "block" }}>
        <div className="empty">
          <h1 className="display-s">{t.step2.emptyTitle}</h1>
          <p className="muted">{t.step2.emptyText}</p>
          <Link href={`/reserver/?${bookingQuery(b)}`} className="btn btn--primary">{t.step2.indicateTrip}</Link>
        </div>
      </div>
    );
  }

  const next = () => {
    // Le délai de 2 h a pu s'écouler pendant que la page restait ouverte.
    if (!isBookingComplete(b)) {
      recheck((n) => n + 1);
      return;
    }
    if (isOther && !other.trim()) {
      setOtherError(t.pro.otherError);
      return;
    }
    if (!bagsOk) {
      setBagsModal(true);
      return;
    }
    go(
      isOther
        ? { passengers: pax, bags, vehicle: other.trim(), other: other.trim(), extraVehicle: false, qty: undefined }
        : { passengers: pax, bags, vehicle: selected.name, other: undefined, extraVehicle },
      "/reserver/whatsapp/",
    );
  };

  return (
    <>
      <TripSummary b={{ ...b, passengers: pax, bags }} />
      <div className="container booking">
        <div className="booking__main">
          <Progress step={2} />
          <h1 className="display-l">{t.step2.title}</h1>
          <p className="muted" style={{ margin: 0 }}>{t.step2.subtitle}</p>
          <div className="grid grid-2">
            <Counter label={t.common.passengers} value={pax} min={1} max={7} onChange={changePax} />
            <Counter label={t.common.bags} value={bags} max={7} onChange={changeBags} />
          </div>
          <div className="stack">
            {vehicles.map((v) => (
              <VehicleOption key={v.slug} v={v} price={unitPrice(v.slug)} selected={!isOther && v.slug === sel}
                disabled={v.passengers < pax} onSelect={() => selectVehicle(v)} />
            ))}
            {user && (
              <OtherVehicleOption selected={isOther} value={other} error={otherError}
                onSelect={() => { setUseOther(true); setBagsModal(false); }} onChange={(v) => { setOther(v); setOtherError(""); }} />
            )}
          </div>
        </div>

        <aside className="card card--pad recap">
          <h2 className="display-s">{t.step2.yourTrip}</h2>
          <dl>
            <div><dt>{t.step2.departure}</dt><dd>{b.from}</dd></div>
            {hourly
              ? <div><dt>{t.pro.serviceRow}</dt><dd>{durationLabel(t.pro, { hours: b.hours, days: b.days })}</dd></div>
              : <div><dt>{t.step2.arrival}</dt><dd>{b.to}</dd></div>}
            <div><dt>{t.step2.date}</dt><dd>{formatDateLocale(b.date, locale)} {t.dateTimePicker.at} {b.time}</dd></div>
            <div><dt>{t.step2.vehicle}</dt><dd>{vehicleName} · {price === undefined ? t.step2.priceOnRequest : <>{price}&nbsp;€</>}</dd></div>
            {extraVehicle && <div><dt>{t.step2.vehicle}</dt><dd>{extraName} · {extraPrice === undefined ? t.step2.priceOnRequest : <>+&nbsp;{extraPrice}&nbsp;€</>}</dd></div>}
          </dl>
          <hr className="divider" />
          <div className="row-line" style={{ border: 0, padding: 0, alignItems: "center" }}>
            <span className="label">{t.step2.totalTtc}</span>
            <span className="price">{total === undefined ? t.step2.priceOnRequest : <>{total}&nbsp;€</>}</span>
          </div>
          {total === undefined && !quoteOnly && <p className="caption muted" style={{ margin: 0 }}><Link href="/contact/" className="link">{t.step2.requestQuote}</Link></p>}
          {quoteOnly && <p className="caption muted" style={{ margin: 0 }}>{t.pro.otherQuote}</p>}
          {extraVehicle && <p className="caption gold" style={{ margin: 0 }}>{t.step2.extraVehicleNotice}</p>}
          <button className="btn btn--primary btn--block" onClick={next} disabled={!passengersOk}>{t.step2.continueBtn}</button>
          <p className="caption muted" style={{ textAlign: "center", margin: 0 }}>{t.step2.cancelNotice}</p>
        </aside>
      </div>

      <div className="sticky-bar">
        <div className="sticky-bar__row">
          <span><span className="label">{vehicleName}{extraVehicle ? ` + ${extraName}` : ""}</span><br /><span className="caption muted">{t.step2.totalTtc}</span></span>
          <span className="price">{total === undefined ? t.step2.priceOnRequest : <>{total}&nbsp;€</>}</span>
        </div>
        <button className="btn btn--primary btn--block" onClick={next} disabled={!passengersOk}>{t.step2.continueBtn}</button>
      </div>

      {bagsModal && (
        <Modal title={t.step2.modalTitle} onClose={() => setBagsModal(false)}>
          <div className="stack" style={{ gap: 16 }}>
            <h2 className="display-s">{t.step2.modalHeadingPrefix} {selected.name}</h2>
            <p className="body-s muted" style={{ margin: 0 }}>
              {selected.name} {t.step2.modalTextPrefix} {selected.bags} {t.step2.modalTextMiddle} {bags}.{" "}
              {t.step2.modalTextSuffix}
            </p>
            {biggerVehicle ? (
              <button type="button" className="btn btn--primary btn--block"
                onClick={() => { setSel(biggerVehicle.slug); setExtraRequested(false); setBagsModal(false); }}>
                {t.step2.chooseBiggerPrefix} {biggerVehicle.name} ({biggerVehicle.bags} {t.common.bags.toLowerCase()})
              </button>
            ) : (
              <p className="caption muted" style={{ margin: 0 }}>{t.step2.noBiggerVehicle}</p>
            )}
            <button type="button" className="btn btn--secondary btn--block"
              onClick={() => { setExtraRequested(true); setBagsModal(false); }}>
              {t.step2.addExtraVehicle}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function Page() {
  // La clé relance l'étape si l'adresse de la page change (ex. paramètres disponibles après l'hydratation).
  return <Suspense><Keyed /></Suspense>;
}

function Keyed() {
  return <Step2 key={useSearchParams().toString()} />;
}
