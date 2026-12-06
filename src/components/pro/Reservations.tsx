"use client";
// Espace Pro (v1.3) — ligne de course et fenêtre de détail (Figma page 18, écrans R1 à R3).
import Link from "@/i18n/LocalizedLink";
import { Modal } from "@/components/ui";
import { useI18n } from "@/i18n/context";
import { fill } from "@/i18n/format";
import { formatDateLocale } from "@/i18n/locales";
import { durationLabel } from "@/lib/pro/duration";
import { bookingQuery } from "@/lib/query";
import type { Reservation } from "@/lib/pro/types";
import { site } from "@/data/site";

/** Lien vers le formulaire du site, prérempli. `modif` = modifier cette réservation au lieu d'en créer une. */
export const formLink = (r: Reservation, mode: "modif" | "again" | "return") => {
  const base = {
    passengers: r.passengers, bags: r.bags, vehicle: r.vehicle, qty: r.qty, extraVehicle: r.extraVan,
    service: r.service === "hourly" ? ("hourly" as const) : undefined, hours: r.hours, days: r.days, other: r.customVehicle ? r.vehicle : undefined,
  };
  if (mode === "modif") return `/reserver/?${bookingQuery({ ...base, from: r.from, to: r.to, date: r.date, time: r.time, modif: r.ref })}`;
  if (mode === "return") return `/reserver/?${bookingQuery({ ...base, from: r.to, to: r.from })}`;
  return `/reserver/?${bookingQuery({ ...base, from: r.from, to: r.to })}`;
};
const editable = (r: Reservation) => r.status === "en_attente" || r.status === "confirmee";

export function Status({ r }: { r: Reservation }) {
  const { t } = useI18n();
  return <span className={`pro-status pro-status--${r.status}`}>{t.pro.status[r.status]}</span>;
}

export function ReservationRow({ r, past, onOpen }: { r: Reservation; past: boolean; onOpen: () => void }) {
  const { t, locale } = useI18n();
  const p = t.pro;
  return (
    <li className="pro-row">
      <button type="button" className="pro-row__main" onClick={onOpen}>
        <span className="pro-row__date"><strong>{formatDateLocale(r.date, locale)}</strong><span className="muted">{r.time}</span></span>
        <span className="pro-row__trip">
          <span>{r.service === "hourly" ? `${r.from} · ${durationLabel(p, r)}` : `${r.from} → ${r.to}`}</span>
          <span className="caption muted">{fill(p.bookedBy, { ref: r.ref, name: r.bookedBy })}{r.client ? ` · ${r.client.firstName} ${r.client.lastName}` : ""}{r.driver ? ` · ${fill(p.driverShort, { name: r.driver.name })}` : ""}</span>
        </span>
        <span className="pro-row__vehicle body-s">{r.qty && r.qty > 1 ? `${r.qty} × ` : ""}{r.vehicle}{r.extraVan ? " + Mercedes Classe V" : ""}</span>
        <span className="pro-row__price">{r.customVehicle || r.price === null ? t.step2.priceOnRequest : `${r.price} €`}</span>
        <Status r={r} />
      </button>
      <div className="pro-row__actions">
        {past ? <Link className="link" href={formLink(r, "again")}>{p.again}</Link>
          : editable(r) && <Link className="link" href={formLink(r, "modif")}>{p.modify}</Link>}
      </div>
    </li>
  );
}

export function ReservationDetail({ r, onClose }: { r: Reservation; onClose: () => void }) {
  const { t, locale } = useI18n();
  const p = t.pro;
  return (
    <Modal title={fill(p.detailTitle, { ref: r.ref })} onClose={onClose}>
      <div className="modal__head">
        <div className="stack" style={{ gap: 8 }}>
          <h2 className="display-s">{fill(p.detailTitle, { ref: r.ref })}</h2>
          <Status r={r} />
        </div>
        <button type="button" className="modal__close" aria-label={p.close} title={p.close} onClick={onClose}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <dl className="pro-detail">
        {r.client && <div><dt>{p.clientRecap}</dt><dd>{r.client.firstName} {r.client.lastName} · {r.client.phone}</dd></div>}
        {r.service === "hourly"
          ? <div><dt>{p.serviceRow}</dt><dd>{durationLabel(p, r)} · {r.from}{r.to !== r.from ? ` → ${r.to}` : ""}</dd></div>
          : <div><dt>{p.trip}</dt><dd>{r.from} → {r.to}</dd></div>}
        <div><dt>{p.date}</dt><dd>{formatDateLocale(r.date, locale)}, {r.time}</dd></div>
        {r.flight && <div><dt>{p.flightRecap}</dt><dd>{r.flight}</dd></div>}
        <div><dt>{p.passengers}</dt><dd>{fill(p.passengersValue, { n: r.passengers, bags: r.bags })}</dd></div>
        <div><dt>{p.vehicle}</dt><dd>{r.qty && r.qty > 1 ? `${r.qty} × ` : ""}{r.vehicle}{r.extraVan ? " + Mercedes Classe V" : ""}</dd></div>
        <div><dt>{p.price}</dt><dd>{r.customVehicle || r.price === null ? p.otherQuote : fill(p.priceValue, { price: r.price })}</dd></div>
        <div><dt>{p.bookedByLabel}</dt><dd>{r.bookedBy}</dd></div>
        <div><dt>{p.driver}</dt><dd>{r.driver ? `${r.driver.name}${r.plate ? ` · ${r.plate}` : ""}` : p.driverPending}</dd></div>
        {r.notes && <div><dt>{p.notesRecap}</dt><dd>{r.notes}</dd></div>}
      </dl>
      {r.voucherUrl && <a className="btn btn--secondary btn--block" href={r.voucherUrl} target="_blank" rel="noopener noreferrer">{p.voucher}</a>}
      <div className="pro-detail__actions">
        {editable(r) && <Link className="btn btn--primary" href={formLink(r, "modif")}>{p.modify}</Link>}
        <Link className="btn btn--secondary" href={formLink(r, "return")}>{p.bookReturn}</Link>
      </div>
      {editable(r) && <p className="caption muted" style={{ margin: 0 }}>{p.cancelBefore} <a className="link" href={site.phoneHref}>{site.phoneDisplay}</a>. {p.cancelAfter}</p>}
    </Modal>
  );
}
