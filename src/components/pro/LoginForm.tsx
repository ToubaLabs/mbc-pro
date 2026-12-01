"use client";
// Espace Pro (v1.3) — formulaire de connexion, utilisé dans le panneau « Se connecter » et sur /connexion.
import Link from "@/i18n/LocalizedLink";
import { useState } from "react";
import { Field } from "@/components/ui";
import { proApi } from "@/lib/pro/api";
import { usePro } from "@/lib/pro/session";
import type { ProUser } from "@/lib/pro/types";
import { site } from "@/data/site";
import { whatsappLink } from "@/lib/whatsapp";

export default function LoginForm({ onDone }: { onDone?: (u: ProUser) => void }) {
  const { setUser } = usePro();
  const [type, setType] = useState<"pro" | "particulier">("pro");
  const [step, setStep] = useState<"form" | "code">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState({ id: "", sentTo: "" });
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const done = (u: ProUser) => { setUser(u); onDone?.(u); };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(""); setInfo("");
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Une erreur est survenue."); } finally { setBusy(false); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || !password) { setError("Indiquez votre e-mail et votre mot de passe."); return; }
    run(async () => {
      const r = await proApi.login(email.trim(), password);
      if (r.status === "ok") done(r.user);
      else { setChallenge({ id: r.challengeId, sentTo: r.sentTo }); setStep("code"); }
    });
  };
  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) { setError("Le code contient 6 chiffres."); return; }
    run(async () => done(await proApi.verify(challenge.id, code)));
  };
  const forgot = () => {
    if (!email.includes("@")) { setError("Indiquez d'abord votre e-mail."); return; }
    run(async () => { await proApi.forgotPassword(email.trim()); setInfo(`Un lien pour choisir un nouveau mot de passe a été envoyé à ${email}.`); });
  };

  if (step === "code") {
    return (
      <form className="pro-login" onSubmit={verify} noValidate>
        <h2 className="display-s">Vérification</h2>
        <p className="body-s muted">Nous avons envoyé un code à 6 chiffres à <strong>{challenge.sentTo}</strong>. Il est valable 10 minutes.</p>
        <Field label="Code de vérification" error={error}>
          <input className="pro-login__code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
        </Field>
        <button className="btn btn--primary btn--block" disabled={busy}>{busy ? "Vérification…" : "Valider"}</button>
        <div className="pro-login__links">
          <button type="button" className="link" onClick={() => run(async () => { await proApi.login(email, password); setInfo("Nouveau code envoyé."); })}>Renvoyer le code</button>
          <button type="button" className="link" onClick={() => { setStep("form"); setCode(""); setError(""); }}>Changer d'adresse</button>
        </div>
        {info && <p className="caption muted" role="status">{info}</p>}
      </form>
    );
  }

  return (
    <form className="pro-login" onSubmit={submit} noValidate>
      <div className="pro-login__type" role="radiogroup" aria-label="Type de compte">
        {(["particulier", "pro"] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={type === t} className="chip" aria-pressed={type === t} onClick={() => { setType(t); setError(""); }}>
            {t === "pro" ? "Professionnel" : "Particulier"}
          </button>
        ))}
      </div>

      {type === "particulier" ? (
        <div className="stack" style={{ gap: 12 }}>
          <p className="body-s muted" style={{ margin: 0 }}>Pas besoin de compte : vos réservations se font et se suivent sur WhatsApp.</p>
          <a className="btn btn--whatsapp btn--block" href={whatsappLink("Bonjour, je souhaite retrouver ma réservation.")} target="_blank" rel="noopener noreferrer">Retrouver une réservation</a>
        </div>
      ) : (
        <>
          <Field label="E-mail professionnel">
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@etablissement.com" />
          </Field>
          <Field label="Mot de passe">
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}
          {info && <p className="caption muted" role="status" style={{ margin: 0 }}>{info}</p>}
          <button className="btn btn--primary btn--block" disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
          <div className="pro-login__links">
            <button type="button" className="link" onClick={forgot}>Mot de passe oublié ?</button>
            <Link className="link" href="/contact/#formulaire">Ouvrir un compte Pro</Link>
          </div>
          <p className="caption muted" style={{ margin: 0 }}>Réservation sur facture pour les hôtels, conciergeries et entreprises. Besoin d'aide ? {site.phoneDisplay}</p>
        </>
      )}
    </form>
  );
}
