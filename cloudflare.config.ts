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
      // Les index.txt (contenu des pages demandé par la navigation du site) aussi : le Worker ne les connaît pas
      // et répondait 404, ce qui affichait brièvement la page 404 avant la bonne page.
      // Le fichier de validation Search Console doit rester accessible tel quel en .html (le Worker le redirigerait vers une 404).
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*index.txt", "!/google*.html"],
    },
    env: {
      ASSETS: bindings.assets(),
      NEXT_PUBLIC_PRO_API: bindings.text(
        process.env.NEXT_PUBLIC_PRO_API ?? "https://v2-api.monacoblackcar.mc",
      ),
    },
  }),
});
