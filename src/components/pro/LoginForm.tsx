"use client";
// Espace Pro (v1.3) — formulaire de connexion, utilisé dans le panneau « Se connecter » et sur /connexion.
import Link from "@/i18n/LocalizedLink";
import { useState } from "react";
import { Field } from "@/components/ui";
import { useI18n } from "@/i18n/context";
import { fill } from "@/i18n/format";
import { proApi } from "@/lib/pro/api";
import { usePro } from "@/lib/pro/session";
import { ApiError, type ProUser } from "@/lib/pro/types";
import { site } from "@/data/site";
import { whatsappLink } from "@/lib/whatsapp";

export default function LoginForm({ onDone }: { onDone?: (u: ProUser) => void }) {
  const { setUser, closeLogin } = usePro();
  const { t } = useI18n();
  const p = t.pro;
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
    try { await fn(); } catch (e) {
      // L'API répond en français : on affiche le texte de la langue courante pour les cas connus.
      const status = e instanceof ApiError ? e.status : undefined;
      const known = step === "code"
        ? { 403: p.errBadCode, 400: p.errCodeExpired, 429: p.errTooMany }
        : { 403: p.errBadLogin, 429: p.errTooMany };
      setError((status && (known as Record<number, string>)[status]) || (e instanceof Error ? e.message : p.errGeneric));
    } finally { setBusy(false); }
  };
  const login = async () => {
    const r = await proApi.login(email.trim(), password);
    if (r.status === "ok") done(r.user);
    else { setChallenge({ id: r.challengeId, sentTo: r.sentTo }); setStep("code"); setCode(""); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || !password) { setError(p.errFields); return; }
    run(login);
  };
  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) { setError(p.errCodeFormat); return; }
    run(async () => done(await proApi.verify(challenge.id, code)));
  };
  const resend = () => run(async () => { await login(); setInfo(p.codeResent); });
  const forgot = () => {
    if (!email.includes("@")) { setError(p.errEmailFirst); return; }
    run(async () => { await proApi.forgotPassword(email.trim()); setInfo(p.forgotSent); });
  };

  if (step === "code") {
    return (
      <form className="pro-login" onSubmit={verify} noValidate>
        <h2 className="display-s">{p.codeTitle}</h2>
        <p className="body-s muted">{fill(p.codeIntro, { email: challenge.sentTo })}</p>
        <Field label={p.codeLabel} error={error}>
          <input className="pro-login__code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
        </Field>
        <button className="btn btn--primary btn--block" disabled={busy}>{busy ? p.codeSubmitting : p.codeSubmit}</button>
        <div className="pro-login__links">
          <button type="button" className="link" onClick={resend} disabled={busy}>{p.codeResend}</button>
          <button type="button" className="link" onClick={() => { setStep("form"); setCode(""); setError(""); setInfo(""); }}>{p.codeChange}</button>
        </div>
        {info && <p className="caption muted" role="status">{info}</p>}
      </form>
    );
  }

  return (
    <form className="pro-login" onSubmit={submit} noValidate>
      <div className="pro-login__type" role="radiogroup" aria-label={p.accountType}>
        {(["particulier", "pro"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={type === k} className="chip" aria-pressed={type === k} onClick={() => { setType(k); setError(""); }}>
            {k === "pro" ? p.typePro : p.typePrivate}
          </button>
        ))}
      </div>

      {type === "particulier" ? (
        <div className="stack" style={{ gap: 12 }}>
          <p className="body-s muted" style={{ margin: 0 }}>{p.privateText}</p>
          <a className="btn btn--whatsapp btn--block" href={whatsappLink("Bonjour, je souhaite retrouver ma réservation.")} target="_blank" rel="noopener noreferrer">{p.privateCta}</a>
        </div>
      ) : (
        <>
          <Field label={p.email}>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@etablissement.com" />
          </Field>
          <Field label={p.password}>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && <p className="field-error" role="alert" style={{ margin: 0 }}>{error}</p>}
          {info && <p className="caption muted" role="status" style={{ margin: 0 }}>{info}</p>}
          <button className="btn btn--primary btn--block" disabled={busy}>{busy ? p.signingIn : p.signIn}</button>
          <div className="pro-login__links">
            <button type="button" className="link" onClick={forgot}>{p.forgot}</button>
            <Link className="link" href="/contact/#formulaire" onClick={closeLogin}>{p.openAccount}</Link>
          </div>
          <p className="caption muted" style={{ margin: 0 }}>{fill(p.invoiceNote, { phone: site.phoneDisplay })}</p>
        </>
      )}
    </form>
  );
}
