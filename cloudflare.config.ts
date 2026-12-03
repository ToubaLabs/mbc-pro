import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: process.env.CLOUDFLARE_WORKER_NAME ?? "monaco-black-car",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-15",
    assets: {
      notFoundHandling: "none",
      // Les pages prérendues passent par le Worker pour que src/proxy.ts puisse ajouter X-Robots-Tag hors production.
      // Les fichiers JS/CSS hachés restent servis directement par les assets.
      runWorkerFirst: ["/*", "!/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      NEXT_PUBLIC_PRO_API: bindings.text(
        process.env.NEXT_PUBLIC_PRO_API ?? "https://v2-api.monacoblackcar.mc",
      ),
    },
  }),
});
