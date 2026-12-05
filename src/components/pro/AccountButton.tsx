"use client";
// Espace Pro (v1.3) — bouton de l'en-tête : « Se connecter » ou « Prénom · Pro » avec le menu du compte.
import LocalizedLink from "@/i18n/LocalizedLink";
import { useI18n } from "@/i18n/context";
import { localeHref } from "@/i18n/locales";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { usePro } from "@/lib/pro/session";

const UserIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
    <circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
  </svg>
);

export default function AccountButton() {
  const { user, ready, openLogin, logout } = usePro();
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  if (!ready) return <span className="account-btn account-btn--ghost" aria-hidden />;
  if (!user) {
    return (
      <button type="button" className="account-btn" onClick={openLogin} aria-label={t.account.signIn}>
        <UserIcon /><span className="hide-mobile">{t.account.signIn}</span>
      </button>
    );
  }
  return (
    <div className="account" ref={ref}>
      <button type="button" className="account-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <UserIcon /><span className="hide-mobile">{user.firstName} · Pro</span>
      </button>
      {open && (
        <div className="account__menu" role="menu">
          <div className="account__who">
            <span className="label">{user.firstName} {user.lastName}</span>
            <span className="caption muted">{user.company.name}</span>
          </div>
          <LocalizedLink role="menuitem" href="/mes-reservations/">{t.pro.menu.reservations}</LocalizedLink>
          <LocalizedLink role="menuitem" href="/reserver/">{t.pro.menu.book}</LocalizedLink>
          <button role="menuitem" type="button" onClick={async () => { await logout(); router.push(localeHref(locale, "/")); }}>{t.pro.menu.signOut}</button>
        </div>
      )}
    </div>
  );
}
