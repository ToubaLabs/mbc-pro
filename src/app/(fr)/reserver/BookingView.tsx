"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import TripForm from "@/components/TripForm";
import { Progress } from "@/components/ui";
import { WhatsAppIcon } from "@/components/WhatsAppButton";
import { useBooking } from "@/lib/booking";
import { whatsappLink } from "@/lib/whatsapp";
import { useI18n } from "@/i18n/context";
import { usePro } from "@/lib/pro/session"; // Espace Pro (v1.3)

function Step1() {
  const [b] = useBooking();
  const search = useSearchParams().toString();
  const { t } = useI18n();
  const { user } = usePro();
  return (
    <div className="container booking">
      <div className="booking__main">
        <Progress step={1} />
        <h1 className="display-l">{t.step1.title}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {user ? t.pro.step1Subtitle : t.step1.subtitle}
        </p>
        <TripForm
          key={search}
          initial={{
            from: b.from,
            // Mise à disposition : sans lieu de fin, la course se termine au lieu de départ (champ laissé vide).
            to: b.service === "hourly" && b.to === b.from ? "" : b.to,
            date: b.date,
            time: b.time,
            passengers: b.passengers,
            bags: b.bags,
            vehicle: b.vehicle,
            qty: b.qty,
            extraVehicle: b.extraVehicle,
            // Espace Pro (v1.3) : modification d'une course, mise à disposition, véhicule libre
            modif: b.modif,
            service: b.service,
            hours: b.hours,
            days: b.days,
            other: b.other,
          }}
        />
      </div>
      <aside className="card card--pad recap">
        <h2 className="display-s">{t.step1.goodToKnow}</h2>
        <ul className="dot-list body-s">
          {t.step1.bullets.map((b) => <li key={b}>{b}</li>)}
        </ul>
        <hr className="divider" />
        <span className="label">{t.step1.preferWriting}</span>
        <a className="btn btn--whatsapp btn--block" href={whatsappLink("Bonjour, je souhaite réserver un chauffeur.")} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon size={18} /> {t.step1.writeOnWhatsapp}
        </a>
      </aside>
    </div>
  );
}

export default function Page() {
  return <Suspense><Step1 /></Suspense>;
}
