"use client";
// Espace Pro — formulaire « Choisir un nouveau mot de passe », ouvert depuis le lien reçu par e-mail (/connexion/?reset=…).
import { useState } from "react";
import { Field } from "@/components/ui";
import { proApi } from "@/lib/pro/api";
import LoginForm from "./LoginForm";

const MIN_LENGTH = 10; // même règle que l'API (server/auth.js)

export default function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_LENGTH) { setError(`Le mot de passe doit contenir au moins ${MIN_LENGTH} caractères.`); return; }
    if (password !== confirm) { setError("Les deux mots de passe ne sont pas identiques."); return; }
    setBusy(true); setError("");
    try {
      await proApi.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="stack" style={{ gap: 16 }}>
        <p className="pro-toast" role="status" style={{ margin: 0 }}>Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe.</p>
        <LoginForm />
      </div>
    );
  }

  return (
    <form className="pro-login" onSubmit={submit} noValidate>
      <h2 className="display-s">Nouveau mot de passe</h2>
      <Field label="Nouveau mot de passe">
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
      </Field>
      <Field label="Confirmer le mot de passe" error={error}>
        <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      <p className="caption muted" style={{ margin: 0 }}>{MIN_LENGTH} caractères minimum.</p>
      <button className="btn btn--primary btn--block" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
    </form>
  );
}
