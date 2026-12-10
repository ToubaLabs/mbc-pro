"use client";
// Espace Pro (v1.3) — page « Mes réservations » : à venir et passées (Figma page 18, écrans R1 à R4, R6).
import Link from "@/i18n/LocalizedLink";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import LoginForm from "@/components/pro/LoginForm";
import { ReservationDetail, ReservationRow } from "@/components/pro/Reservations";
import { useI18n } from "@/i18n/context";
import { fill } from "@/i18n/format";
import { proApi } from "@/lib/pro/api";
import { usePro } from "@/lib/pro/session";
import type { Reservation } from "@/lib/pro/types";

function MesReservations() {
  const { user, ready, setUser } = usePro();
  const p = useI18n().t.pro;
  const ok = useSearchParams().get("ok");
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [list, setList] = useState<Reservation[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Reservation | null>(null);

  useEffect(() => {
    if (!user) return;
    setList(null); setError("");
    proApi.reservations(tab).then(setList).catch((e) => {
      // Session expirée : on revient au formulaire de connexion.
      if (e instanceof Error && e.message === "unauthorized") setUser(null);
      else setError(p.loadError);
    });
  }, [user, tab, setUser, p.loadError]);

  // Rafraîchit la liste toutes les 30 s : la confirmation du dispatch apparaît sans recharger la page.
  useEffect(() => {
    if (!user) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") proApi.reservations(tab).then(setList).catch(() => {});
    }, 30_000);
    return () => clearInterval(id);
  }, [user, tab]);

  if (!ready) return <div className="container section"><p className="muted">{p.loading}</p></div>;
  if (!user) {
    return (
      <section className="section section--alt">
        <div className="container pro-connexion">
          <div className="stack">
            <h1 className="display-l">{p.myTitle}</h1>
            <p className="muted" style={{ margin: 0 }}>{p.myLoginPrompt}</p>
          </div>
          <div className="card card--pad pro-connexion__card"><LoginForm /></div>
        </div>
      </section>
    );
  }

  return (
    <section className="section section--alt pro-page">
      <div className="container stack" style={{ gap: 28 }}>
        <div className="section-head--row section-head" style={{ marginBottom: 0 }}>
          <div className="stack" style={{ gap: 8 }}>
            <h1 className="display-l">{p.myTitle}</h1>
            <p className="muted" style={{ margin: 0 }}>{fill(p.myIntro, { company: user.company.name })}</p>
          </div>
          <Link href="/reserver/" className="btn btn--primary">{p.bookRide}</Link>
        </div>

        {ok && (
          <p className="pro-toast" role="status">{fill(p.sent, { ref: ok })}</p>
        )}

        <div className="chips" role="tablist" aria-label={p.tabsAria}>
          {([["upcoming", p.upcoming], ["past", p.past]] as const).map(([k, l]) => (
            <button key={k} role="tab" type="button" className="chip" aria-selected={tab === k} aria-pressed={tab === k} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>

        {error && <p className="field-error" role="alert">{error}</p>}
        {!list && !error && <p className="muted">{p.loading}</p>}
        {list && list.length === 0 && (
          <div className="empty">
            <h2 className="display-s">{tab === "upcoming" ? p.emptyUpcoming : p.emptyPast}</h2>
            <p className="muted">{p.emptyText}</p>
            <Link href="/reserver/" className="btn btn--primary">{p.bookRide}</Link>
          </div>
        )}
        {list && list.length > 0 && (
          <ul className="pro-list">
            {list.map((r) => <ReservationRow key={r.id} r={r} past={tab === "past"} onOpen={() => setOpen(r)} />)}
          </ul>
        )}
      </div>
      {open && <ReservationDetail r={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

export default function Page() {
  return <Suspense><MesReservations /></Suspense>;
}
