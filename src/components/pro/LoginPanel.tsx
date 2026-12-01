"use client";
// Espace Pro (v1.3) — panneau « Se connecter » qui glisse depuis la droite (Figma page 18, écrans L1 et L2).
import { useEffect } from "react";
import { usePro } from "@/lib/pro/session";
import LoginForm from "./LoginForm";

export default function LoginPanel() {
  const { loginOpen, closeLogin, user } = usePro();
  useEffect(() => {
    if (!loginOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeLogin();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [loginOpen, closeLogin]);
  if (!loginOpen || user) return null;
  return (
    <div className="pro-panel" onClick={closeLogin}>
      <aside className="pro-panel__box" role="dialog" aria-modal="true" aria-label="Se connecter" onClick={(e) => e.stopPropagation()}>
        <div className="modal__head">
          <div>
            <h2 className="display-s">Se connecter</h2>
            <p className="body-s muted" style={{ margin: "6px 0 0" }}>Connectez-vous pour retrouver vos réservations.</p>
          </div>
          <button type="button" className="modal__close" aria-label="Fermer" onClick={closeLogin}>✕</button>
        </div>
        <LoginForm onDone={closeLogin} />
      </aside>
    </div>
  );
}
