"use client";
// Espace Pro (v1.3) — session du client Pro, partagée par tout le site.
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { proApi } from "./api";
import type { ProUser } from "./types";

type Session = {
  user: ProUser | null;
  /** false tant qu'on ne sait pas encore si le visiteur est connecté */
  ready: boolean;
  setUser: (u: ProUser | null) => void;
  logout: () => Promise<void>;
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
};

const Ctx = createContext<Session>({
  user: null, ready: true, setUser: () => {}, logout: async () => {}, loginOpen: false, openLogin: () => {}, closeLogin: () => {},
});

export function ProProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ProUser | null>(null);
  const [ready, setReady] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  useEffect(() => { proApi.me().then(setUser).catch(() => setUser(null)).finally(() => setReady(true)); }, []);
  const logout = useCallback(async () => { await proApi.logout().catch(() => {}); setUser(null); }, []);
  return (
    <Ctx.Provider value={{ user, ready, setUser, logout, loginOpen, openLogin: () => setLoginOpen(true), closeLogin: () => setLoginOpen(false) }}>
      {children}
    </Ctx.Provider>
  );
}

export const usePro = () => useContext(Ctx);

/** Masque son contenu quand un client Pro est connecté (ex. bouton flottant « Réserver sur WhatsApp »). */
export function HideForPro({ children }: { children: React.ReactNode }) {
  const { user } = usePro();
  return user ? null : <>{children}</>;
}
