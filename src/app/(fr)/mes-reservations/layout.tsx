import type { Metadata } from "next";

// Espace Pro (v1.3) : page privée, non indexée par les moteurs de recherche.
export const metadata: Metadata = { title: "Mes réservations", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
