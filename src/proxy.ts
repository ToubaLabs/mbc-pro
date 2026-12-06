import { NextResponse, type NextRequest } from "next/server";

// Domaines de production : seuls à être indexables, sans en-tête X-Robots-Tag.
const PROD_HOSTS = new Set(["monacoblackcar.mc", "www.monacoblackcar.mc"]);

// Tout autre domaine (copie, preprod, previews de PR, *.workers.dev, localhost) reste hors des moteurs de recherche.
// Ne s'exécute que sur Cloudflare Workers : l'export statique /out exige la même règle côté hébergeur (voir README).
export function proxy(request: NextRequest) {
  const host = (request.headers.get("host") ?? request.nextUrl.hostname).split(":")[0].toLowerCase();
  const response = NextResponse.next();
  if (!PROD_HOSTS.has(host)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
