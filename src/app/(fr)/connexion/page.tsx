"use client";
// Espace Pro (v1.3) — page /connexion (Figma page 18, écran L3) : même formulaire que le panneau,
// pour les liens envoyés par e-mail et l'accès direct à « Mes réservations ».
import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import LoginForm from "@/components/pro/LoginForm";
import ResetPasswordForm from "@/components/pro/ResetPasswordForm";
import { useI18n } from "@/i18n/context";
import { localeHref } from "@/i18n/locales";
import { usePro } from "@/lib/pro/session";

function Connexion() {
  const { user } = usePro();
  const { locale } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const reset = params.get("reset"); // lien « mot de passe oublié » reçu par e-mail
  // « next » doit rester un chemin du site (pas de // ni de \ qui mèneraient vers un autre domaine).
  const target = next && /^\/(?![/\\])/.test(next) ? next : localeHref(locale, "/mes-reservations/");
  useEffect(() => { if (user) router.replace(target); }, [user, router, target]);
  return (
    <section className="section section--alt">
      <div className="container pro-connexion">
        <div className="stack">
          <span className="kicker">Espace client</span>
          <h1 className="display-l">{reset ? "Choisissez un nouveau mot de passe" : "Retrouvez vos réservations"}</h1>
          <p className="muted" style={{ margin: 0 }}>Clients Pro : réservez sur facture et suivez toutes les courses de votre établissement.</p>
        </div>
        <div className="card card--pad pro-connexion__card">{reset ? <ResetPasswordForm token={reset} /> : <LoginForm />}</div>
      </div>
    </section>
  );
}

export default function Page() {
  return <Suspense><Connexion /></Suspense>;
}
