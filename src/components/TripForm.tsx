"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { shortcutLabels, shortcuts } from "@/data/routes";
import { MAX_DAYS, MAX_HOURS, MIN_DAYS, MIN_HOURS } from "@/data/vehicles";
import { bookingQuery, isPickupValid, sameAddress } from "@/lib/query";
import { usePro } from "@/lib/pro/session"; // Espace Pro : mise à disposition
import type { Booking } from "@/lib/whatsapp";
import { useI18n } from "@/i18n/context";
import { fill } from "@/i18n/format";
import { localeHref, formatDateLocale } from "@/i18n/locales";
import AddressField from "./AddressField";
import DateTimePicker from "./DateTimePicker";
import { Counter, Field } from "./ui";

type Errors = Partial<Record<"from" | "to" | "date", string>>;

/**
 * Étape 1 : le trajet. Utilisé en barre horizontale sur l'accueil (variant="bar")
 * et en formulaire complet sur /reserver (variant="page").
 */
export default function TripForm({ initial, variant = "page" }: { initial?: Partial<Booking>; variant?: "bar" | "page" }) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const { user } = usePro();
  const [b, setB] = useState<Booking>({ from: "", to: "", date: "", time: "", passengers: 2, bags: 2, ...initial });
  const [errors, setErrors] = useState<Errors>({});
  const [picker, setPicker] = useState(false);
  const set = (p: Partial<Booking>) => { setB((x) => ({ ...x, ...p })); setErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(p).map((k) => [k, undefined])) })); };
  // La mise à disposition n'est proposée qu'aux clients Pro connectés.
  const proForm = variant === "page" && Boolean(user);
  const hourly = proForm && b.service === "hourly";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err: Errors = {};
    if (!b.from.trim()) err.from = t.tripForm.fromError;
    if (!hourly && !b.to.trim()) err.to = t.tripForm.toError;
    else if (!hourly && b.from.trim() && sameAddress(b.from, b.to)) err.to = t.tripForm.sameAddressError;
    if (!b.date || !b.time) err.date = t.tripForm.dateError;
    else if (!isPickupValid(b.date, b.time)) err.date = t.tripForm.dateTooSoonError;
    setErrors(err);
    if (Object.keys(err).length) {
      const first = document.querySelector<HTMLElement>(".field--error input, .field--error button");
      first?.focus();
      return;
    }
    // Mise à disposition : sans lieu de fin, la mission se termine là où elle commence.
    const trip: Booking = hourly
      ? { ...b, to: b.to.trim() || b.from, hours: b.days ? undefined : b.hours ?? MIN_HOURS }
      : { ...b, service: undefined, hours: undefined, days: undefined };
    router.push(`${localeHref(locale, "/reserver/vehicule/")}?${bookingQuery(trip)}`);
  };

  const dateLabel = b.date
    ? `${formatDateLocale(b.date, locale, { weekday: "short", day: "numeric", month: "long" })}${b.time ? `, ${b.time}` : ""}`
    : "";

  const dateField = (
    <div className={`field ${errors.date ? "field--error" : ""}`}>
      <span className="field-label">{t.tripForm.dateTimeLabel}</span>
      <button type="button" className="field-value picker-trigger" onClick={() => setPicker(true)}>
        {dateLabel || <span className="placeholder">{t.tripForm.chooseDateTime}</span>}
      </button>
      {errors.date && <span className="field-error" role="alert">{errors.date}</span>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className={variant === "bar" ? "trip-bar" : "trip-form"}>
      {proForm && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="field-label">{t.pro.serviceLabel}</span>
          <div className="chips" role="radiogroup" aria-label={t.pro.serviceLabel}>
            {([["transfer", t.pro.serviceTransfer], ["hourly", t.pro.serviceHourly]] as const).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={(k === "hourly") === hourly} className="chip" aria-pressed={(k === "hourly") === hourly}
                onClick={() => set(k === "hourly" ? { service: "hourly", hours: b.days ? undefined : b.hours ?? MIN_HOURS } : { service: undefined, hours: undefined, days: undefined })}>{label}</button>
            ))}
          </div>
        </div>
      )}
      <Field label={t.tripForm.fromLabel} error={errors.from}>
        <AddressField value={b.from} onChange={(v) => set({ from: v })} placeholder={t.tripForm.fromPlaceholder} autoComplete="street-address" geolocate />
      </Field>
      <Field label={hourly ? t.pro.endLabel : t.tripForm.toLabel} error={errors.to}>
        <AddressField value={b.to} onChange={(v) => set({ to: v })} placeholder={t.tripForm.toPlaceholder} />
      </Field>

      {hourly && (
        <div className="stack" style={{ gap: 6 }}>
          {b.days ? (
            <>
              <Counter label={t.pro.daysLabel} value={b.days} min={MIN_DAYS} max={MAX_DAYS} onChange={(v) => set({ days: v })} />
              <span className="caption muted">{fill(t.pro.daysMin, { min: MIN_DAYS })}</span>
              <button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => set({ days: undefined, hours: MAX_HOURS })}>{t.pro.toHours}</button>
            </>
          ) : (
            <>
              <Counter label={t.pro.hoursLabel} value={b.hours ?? MIN_HOURS} min={MIN_HOURS} max={MAX_HOURS} onChange={(v) => set({ hours: v })} />
              <span className="caption muted">{fill(t.pro.hoursMin, { min: MIN_HOURS })}</span>
              <button type="button" className="link" style={{ justifySelf: "start" }} onClick={() => set({ days: MIN_DAYS, hours: undefined })}>{t.pro.toDays}</button>
            </>
          )}
        </div>
      )}

      {variant === "page" && !hourly && (
        <div className="chips" aria-label={t.tripForm.frequentDestinationsAria}>
          {shortcutLabels.map((s, k) => (
            <button key={s} type="button" className="chip" aria-pressed={b.to === shortcuts[k]} onClick={() => set({ to: shortcuts[k] })}>{s}</button>
          ))}
        </div>
      )}

      {dateField}

      {variant === "page" && (
        <div className="grid grid-2">
          <Counter label={t.common.passengers} value={b.passengers} min={1} max={7} onChange={(v) => set({ passengers: v })} />
          <Counter label={t.common.bags} value={b.bags} max={7} onChange={(v) => set({ bags: v })} />
        </div>
      )}

      <button type="submit" className={`btn btn--primary ${variant === "page" ? "btn--block" : ""}`}>
        {variant === "page" ? t.tripForm.submitPage : t.tripForm.submitBar}
      </button>

      {picker && (
        <DateTimePicker date={b.date} time={b.time} onClose={() => setPicker(false)}
          onConfirm={(date, time) => { set({ date, time }); setPicker(false); }} />
      )}
    </form>
  );
}
