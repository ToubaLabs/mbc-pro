"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { routePrice } from "@/data/routes";
import { EXTRA_VEHICLE_SLUG, MAX_DAYS, MAX_HOURS, MIN_DAYS, MIN_HOURS, hourlyPrice, vehicles } from "@/data/vehicles";
import { useI18n } from "@/i18n/context";
import { localeHref } from "@/i18n/locales";
import { isValidDate, isValidTime } from "./query";
import type { Booking } from "./whatsapp";

const MAX_PEOPLE = 7;

/** Entier borné ; une valeur absente ou invalide (ex. `pax=abc`) retombe sur la valeur par défaut. */
function count(raw: string | null, min: number, fallback: number) {
  const n = Number(raw);
  if (raw === null || raw.trim() === "" || !Number.isInteger(n)) return fallback;
  return Math.min(MAX_PEOPLE, Math.max(min, n));
}

/** Entier compris entre min et max, ou undefined si la valeur est absente ou invalide. */
function bounded(raw: string | null, min: number, max: number) {
  const n = Number(raw);
  if (raw === null || raw.trim() === "" || !Number.isInteger(n)) return undefined;
  return Math.min(max, Math.max(min, n));
}

/**
 * Le trajet circule d'une étape à l'autre dans l'adresse de la page (paramètres d'URL).
 * Pas de stockage : si le visiteur ferme l'onglet, rien n'est conservé.
 * Les valeurs de l'URL sont nettoyées, et le prix est toujours recalculé (jamais lu dans l'URL).
 */
export function useBooking(): [Booking, (b: Partial<Booking>, path: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const { locale } = useI18n();
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const date = params.get("date") ?? "";
  const time = params.get("time") ?? "";
  const vehicle = vehicles.find((v) => v.name === params.get("vehicle"));
  const extraVehicle = params.get("extraVehicle") === "true" || undefined;
  // Espace Pro : mise à disposition (heures, ou jours au-delà de 96 h), véhicule libre, modification d'une course.
  const hourly = params.get("service") === "hourly";
  const days = hourly ? bounded(params.get("days"), MIN_DAYS, MAX_DAYS) : undefined;
  const hours = hourly && !days ? bounded(params.get("hours"), MIN_HOURS, MAX_HOURS) ?? MIN_HOURS : undefined;
  const other = params.get("other")?.trim().slice(0, 80) || undefined;
  const modif = /^MBC-\d{1,9}$/.test(params.get("modif") ?? "") ? params.get("modif")! : undefined;
  const qty = params.get("qty") ? count(params.get("qty"), 1, 1) : undefined;
  // Prix du véhicule sur ce trajet ou cette durée ; sur demande (indéfini) au-delà de 96 h.
  const priceOf = (slug: string) => (hourly ? (hours ? hourlyPrice(slug, hours) : undefined) : routePrice(from, to, slug));
  const booking: Booking = {
    from,
    to,
    date: isValidDate(date) ? date : "",
    time: isValidTime(time) ? time : "",
    passengers: count(params.get("pax"), 1, 2),
    bags: count(params.get("bags"), 0, 2),
    vehicle: vehicle?.name ?? other,
    qty: qty && qty <= 2 ? qty : undefined,
    price: vehicle ? priceOf(vehicle.slug) : undefined,
    extraVehicle,
    extraPrice: vehicle && extraVehicle ? priceOf(EXTRA_VEHICLE_SLUG) : undefined,
    modif,
    service: hourly ? "hourly" : undefined,
    hours,
    days,
    other,
  };
  const go = (b: Partial<Booking>, path: string) => {
    const next = { ...booking, ...b };
    const q = new URLSearchParams();
    if (next.from) q.set("from", next.from);
    if (next.to) q.set("to", next.to);
    if (next.date) q.set("date", next.date);
    if (next.time) q.set("time", next.time);
    q.set("pax", String(next.passengers));
    q.set("bags", String(next.bags));
    if (next.vehicle) q.set("vehicle", next.vehicle);
    if (next.qty) q.set("qty", String(next.qty));
    if (next.extraVehicle) q.set("extraVehicle", "true");
    if (next.modif) q.set("modif", next.modif);
    if (next.service) q.set("service", next.service);
    if (next.hours) q.set("hours", String(next.hours));
    if (next.days) q.set("days", String(next.days));
    if (next.other) q.set("other", next.other);
    router.push(`${localeHref(locale, path)}?${q.toString()}`);
  };
  return [booking, go];
}
