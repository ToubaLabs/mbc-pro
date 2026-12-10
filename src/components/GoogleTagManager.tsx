"use client";

import { useEffect } from "react";

const GTM_ID = "GTM-TLNWJ6WZ";
const CONSENT_KEY = "mbc-consent";

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export default function GoogleTagManager() {
  useEffect(() => {
    window.dataLayer = window.dataLayer || [];

    window.dataLayer.push([
      "consent",
      "default",
      {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        wait_for_update: 500,
      },
    ]);

    const updateConsent = (value: string | null) => {
      const granted = value === "oui";
      window.dataLayer?.push([
        "consent",
        "update",
        {
          analytics_storage: granted ? "granted" : "denied",
          ad_storage: granted ? "granted" : "denied",
          ad_user_data: granted ? "granted" : "denied",
          ad_personalization: granted ? "granted" : "denied",
        },
      ]);

      if (!granted) return;

      if (document.getElementById("gtm-script")) return;

      window.dataLayer?.push({
        "gtm.start": new Date().getTime(),
        event: "gtm.js",
      });

      const script = document.createElement("script");
      script.id = "gtm-script";
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
      document.head.appendChild(script);
    };

    let stored: string | null = null;
    try {
      stored = localStorage.getItem(CONSENT_KEY);
    } catch {
      stored = null;
    }
    updateConsent(stored);

    const handleConsent = (event: Event) => {
      const customEvent = event as CustomEvent<"oui" | "non">;
      updateConsent(customEvent.detail);
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY) updateConsent(event.newValue);
    };

    window.addEventListener("mbc-consent", handleConsent);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("mbc-consent", handleConsent);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return null;
}
