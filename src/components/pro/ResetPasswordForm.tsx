"use client";
// Espace Pro — formulaire « Choisir un nouveau mot de passe », ouvert depuis le lien reçu par e-mail (/connexion/?reset=…).
import { useState } from "react";
import { Field } from "@/components/ui";
import { useI18n } from "@/i18n/context";
import { fill } from "@/i18n/format";
import { proApi } from "@/lib/pro/api";
import { ApiError } from "@/lib/pro/types";
import LoginForm from "./LoginForm";

const MIN_LENGTH = 10; // même règle que l'API (server/auth.js)

export default function ResetPasswordForm({ token }: { token: string }) {
  const { t } = useI18n();
  const p = t.pro;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const min = fill(p.minChars, { n: MIN_LENGTH });
    if (password.length < MIN_LENGTH) { setError(min); return; }
    if (password !== confirm) { setError(p.errMismatch); return; }
    setBusy(true); setError("");
    try {
      await proApi.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      // 400 = lien expiré, déjà utilisé ou invalide (la longueur du mot de passe est déjà vérifiée ci-dessus).
      setError(err instanceof ApiError && err.status === 400 ? p.errLinkInvalid : err instanceof Error ? err.message : p.errGeneric);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="stack" style={{ gap: 16 }}>
        <p className="pro-toast" role="status" style={{ margin: 0 }}>{p.resetDone}</p>
        <LoginForm />
      </div>
    );
  }

  return (
    <form className="pro-login" onSubmit={submit} noValidate>
      <h2 className="display-s">{p.resetHeading}</h2>
      <Field label={p.newPassword}>
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
      </Field>
      <Field label={p.confirmPassword} error={error}>
        <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      <p className="caption muted" style={{ margin: 0 }}>{fill(p.minChars, { n: MIN_LENGTH })}</p>
      <button className="btn btn--primary btn--block" disabled={busy}>{busy ? p.saving : p.save}</button>
    </form>
  );
}
