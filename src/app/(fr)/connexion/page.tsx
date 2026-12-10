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

// « next » doit rester un chemin du site. On l'analyse comme le navigateur (qui ignore tabulations et retours à la ligne,
// d'où « /\t/evil.com » = « //evil.com ») et on exige la même origine.
function safeNext(next: string | null): string | null {
  if (!next?.startsWith("/")) return null;
  const url = new URL(next, window.location.origin);
  return url.origin === window.location.origin ? url.pathname + url.search + url.hash : null;
}

function Connexion() {
  const { user } = usePro();
  const { locale, t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const reset = params.get("reset"); // lien « mot de passe oublié » reçu par e-mail
  const fallback = localeHref(locale, "/mes-reservations/");
  useEffect(() => { if (user) router.replace(safeNext(next) ?? fallback); }, [user, router, next, fallback]);
  return (
    <section className="section section--alt">
      <div className="container pro-connexion">
        <div className="stack">
          <span className="kicker">{t.pro.pageKicker}</span>
          <h1 className="display-l">{reset ? t.pro.pageResetTitle : t.pro.pageTitle}</h1>
          <p className="muted" style={{ margin: 0 }}>{t.pro.pageIntro}</p>
        </div>
        <div className="card card--pad pro-connexion__card">{reset ? <ResetPasswordForm token={reset} /> : <LoginForm />}</div>
      </div>
    </section>
  );
}

export default function Page() {
  return <Suspense><Connexion /></Suspense>;
}
