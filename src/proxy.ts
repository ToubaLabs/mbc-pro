import { NextResponse, type NextRequest } from "next/server";

// Domaines de production : seuls à être indexables, sans en-tête X-Robots-Tag.
const PROD_HOSTS = new Set(["monacoblackcar.mc", "www.monacoblackcar.mc"]);

const GOOGLE_VERIFICATION_FILE = "google3594ec2ef9037732.html";

// Tout autre domaine (copie, preprod, previews de PR, *.workers.dev, localhost) reste hors des moteurs de recherche.
// Ne s'exécute que sur Cloudflare Workers : l'export statique /out exige la même règle côté hébergeur (voir README).
export function proxy(request: NextRequest) {
  // Validation Search Console : les assets Cloudflare redirigent /xxx.html vers /xxx (puis 404), le fichier est donc servi ici, sans redirection.
  if (request.nextUrl.pathname === `/${GOOGLE_VERIFICATION_FILE}`) {
    return new Response(`google-site-verification: ${GOOGLE_VERIFICATION_FILE}`, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  const host = (request.headers.get("host") ?? request.nextUrl.hostname).split(":")[0].toLowerCase();
  const response = NextResponse.next();
  if (!PROD_HOSTS.has(host)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
