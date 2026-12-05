"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type { Booking } from "./whatsapp";

/**
 * Le trajet circule d'une étape à l'autre dans l'adresse de la page (paramètres d'URL).
 * Pas de stockage : si le visiteur ferme l'onglet, rien n'est conservé.
 */
export function useBooking(): [Booking, (b: Partial<Booking>, path: string) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const booking: Booking = {
    from: params.get("from") ?? "",
    to: params.get("to") ?? "",
    date: params.get("date") ?? "",
    time: params.get("time") ?? "",
    passengers: Number(params.get("pax") ?? 2),
    bags: Number(params.get("bags") ?? 2),
    vehicle: params.get("vehicle") ?? undefined,
    qty: params.get("qty") ? Number(params.get("qty")) : undefined,
    price: params.get("price") ? Number(params.get("price")) : undefined,
    extraVehicle: params.get("extraVehicle") === "true" || undefined,
    modif: params.get("modif") ?? undefined,
    service: params.get("service") === "hourly" ? "hourly" : undefined,
    hours: params.get("hours") ? Number(params.get("hours")) : undefined,
    days: params.get("days") ? Number(params.get("days")) : undefined,
    other: params.get("other") ?? undefined,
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
    if (next.price) q.set("price", String(next.price));
    if (next.extraVehicle) q.set("extraVehicle", "true");
    if (next.modif) q.set("modif", next.modif);
    if (next.service) q.set("service", next.service);
    if (next.hours) q.set("hours", String(next.hours));
    if (next.days) q.set("days", String(next.days));
    if (next.other) q.set("other", next.other);
    router.push(`${path}?${q.toString()}`);
  };
  return [booking, go];
}
