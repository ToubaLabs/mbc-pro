"use client";
// Espace Pro (v1.3) — ligne de course et fenêtre de détail (Figma page 18, écrans R1 à R3).
import Link from "@/i18n/LocalizedLink";
import { Modal } from "@/components/ui";
import { bookingQuery } from "@/lib/query";
import { formatDate } from "@/lib/whatsapp";
import { statusLabel, type Reservation } from "@/lib/pro/types";
import { site } from "@/data/site";

/** Lien vers le formulaire du site, prérempli. `modif` = modifier cette réservation au lieu d'en créer une. */
export const formLink = (r: Reservation, mode: "modif" | "again" | "return") => {
  const base = { passengers: r.passengers, bags: r.bags, vehicle: r.vehicle, qty: r.qty, extraVehicle: r.extraVan };
  if (mode === "modif") return `/reserver/?${bookingQuery({ ...base, from: r.from, to: r.to, date: r.date, time: r.time, modif: r.ref })}`;
  if (mode === "return") return `/reserver/?${bookingQuery({ ...base, from: r.to, to: r.from })}`;
  return `/reserver/?${bookingQuery({ ...base, from: r.from, to: r.to })}`;
};
const editable = (r: Reservation) => r.status === "en_attente" || r.status === "confirmee";

export function Status({ r }: { r: Reservation }) {
  return <span className={`pro-status pro-status--${r.status}`}>{statusLabel[r.status]}</span>;
}

export function ReservationRow({ r, past, onOpen }: { r: Reservation; past: boolean; onOpen: () => void }) {
  return (
    <li className="pro-row">
      <button type="button" className="pro-row__main" onClick={onOpen}>
        <span className="pro-row__date"><strong>{formatDate(r.date)}</strong><span className="muted">{r.time}</span></span>
        <span className="pro-row__trip">
          <span>{r.from} → {r.to}</span>
          <span className="caption muted">{r.ref} · réservé par {r.bookedBy}{r.driver ? ` · chauffeur ${r.driver.name}` : ""}</span>
        </span>
        <span className="pro-row__vehicle body-s">{r.qty && r.qty > 1 ? `${r.qty} × ` : ""}{r.vehicle}{r.extraVan ? " + Mercedes Classe V" : ""}</span>
        <span className="pro-row__price">{r.price} €</span>
        <Status r={r} />
      </button>
      <div className="pro-row__actions">
        {past ? <Link className="link" href={formLink(r, "again")}>Réserver à nouveau</Link>
          : editable(r) && <Link className="link" href={formLink(r, "modif")}>Modifier</Link>}
      </div>
    </li>
  );
}

export function ReservationDetail({ r, onClose }: { r: Reservation; onClose: () => void }) {
  return (
    <Modal title={`Course ${r.ref}`} onClose={onClose}>
      <Status r={r} />
      <dl className="pro-detail">
        <div><dt>Trajet</dt><dd>{r.from} → {r.to}</dd></div>
        <div><dt>Date</dt><dd>{formatDate(r.date)}, {r.time}</dd></div>
        <div><dt>Passagers</dt><dd>{r.passengers}, bagages : {r.bags}</dd></div>
        <div><dt>Véhicule</dt><dd>{r.qty && r.qty > 1 ? `${r.qty} × ` : ""}{r.vehicle}{r.extraVan ? " + Mercedes Classe V" : ""}</dd></div>
        <div><dt>Prix</dt><dd>{r.price} € TTC, sur facture</dd></div>
        <div><dt>Réservé par</dt><dd>{r.bookedBy}</dd></div>
        <div><dt>Chauffeur</dt><dd>{r.driver ? `${r.driver.name}${r.plate ? ` · ${r.plate}` : ""}` : "Communiqué la veille par e-mail et WhatsApp"}</dd></div>
      </dl>
      {r.voucherUrl && <a className="btn btn--secondary btn--block" href={r.voucherUrl} target="_blank" rel="noopener noreferrer">Télécharger le bon signé</a>}
      <div className="pro-detail__actions">
        {editable(r) && <Link className="btn btn--primary" href={formLink(r, "modif")}>Modifier</Link>}
        <Link className="btn btn--secondary" href={formLink(r, "return")}>Réserver le retour</Link>
      </div>
      {editable(r) && <p className="caption muted" style={{ margin: 0 }}>Pour annuler, appelez le <a className="link" href={site.phoneHref}>{site.phoneDisplay}</a>. Annulation gratuite jusqu'à 24 h avant.</p>}
    </Modal>
  );
}
