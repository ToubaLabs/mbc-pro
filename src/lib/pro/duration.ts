import { fill } from "@/i18n/format";
import type { ProCopy } from "@/i18n/dictionary";

/** Libellé de la durée d'une mise à disposition : « Mise à disposition, 4 h » (ou « …, 6 jours » pour d'anciennes courses). */
export const durationLabel = (p: ProCopy, d: { hours?: number; days?: number }) =>
  d.days ? fill(p.daysRecap, { days: d.days }) : fill(p.hourlyRecap, { hours: d.hours ?? "" });
