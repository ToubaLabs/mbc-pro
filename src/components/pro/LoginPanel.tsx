"use client";
// Espace Pro (v1.3) — panneau « Se connecter » qui glisse depuis la droite (Figma page 18, écrans L1 et L2).
import { useEffect } from "react";
import { useI18n } from "@/i18n/context";
import { usePro } from "@/lib/pro/session";
import LoginForm from "./LoginForm";

export default function LoginPanel() {
  const { loginOpen, closeLogin, user } = usePro();
  const { t } = useI18n();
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
      <aside className="pro-panel__box" role="dialog" aria-modal="true" aria-label={t.pro.panelTitle} onClick={(e) => e.stopPropagation()}>
        <div className="modal__head">
          <div>
            <h2 className="display-s">{t.pro.panelTitle}</h2>
            <p className="body-s muted" style={{ margin: "6px 0 0" }}>{t.pro.panelIntro}</p>
          </div>
          <button type="button" className="modal__close" aria-label={t.pro.close} title={t.pro.close} onClick={closeLogin}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <LoginForm onDone={closeLogin} />
      </aside>
    </div>
  );
}
