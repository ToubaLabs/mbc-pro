# API de l'espace Pro (Cloudflare Worker + D1)

API de l'espace Pro, écrite pour **Cloudflare Workers** avec la base **D1**. Elle n'a aucune dépendance au runtime (Web Crypto, `fetch`) ; seul `wrangler` sert au développement et au déploiement. Elle lit la grille de prix du site (`src/data/routes.ts`, `vehicles.ts`) : le prix est **recalculé côté serveur**, celui envoyé par le navigateur est ignoré.

## Mettre en ligne (une seule fois)

Depuis le dossier `server/` :

```bash
npm install
npx wrangler login                              # connexion au compte Cloudflare
npx wrangler d1 create mbc-pro                  # crée la base ; recopier "database_id" dans wrangler.jsonc (d1_databases)
npm run db:migrate                              # crée les tables
npx wrangler secret put ADMIN_PASSWORD          # mot de passe de /admin (solide)
npm run deploy                                  # publie, affiche l'adresse https://mbc-pro-api.<compte>.workers.dev
```

Le workflow `.github/workflows/deploy-api-main.yml` est actuellement désactivé (`if: false`). Une fois réactivé et configuré, il teste l'API, applique les migrations D1 et déploie `mbc-pro-api` sur chaque push à `main` touchant l'API ou sa grille de prix. Il transmet à l'API la variable GitHub Actions `SITE_URL_PREPROD` (à définir à `https://v2-preprod.monacoblackcar.mc`). Il peut aussi être lancé manuellement depuis l'onglet **Actions**. Il utilise les secrets Actions `CLOUDFLARE_API_TOKEN_API` (token dédié à l'API, avec accès D1 et Workers Scripts) et `CLOUDFLARE_ACCOUNT_ID`.

Pour activer le van supplémentaire sur l'espace Pro, appliquer la migration `0002_extra_van.sql` sur la bonne base D1, puis déployer l'API avant le site. Les anciennes réservations et leurs prix restent inchangés. Tant que l'API ne prend pas en charge le van, le site refuse explicitement la réservation avec van.

Ensuite :
1. Dans `wrangler.jsonc` > `vars`, vérifier `SITE_URL` et `ALLOWED_ORIGINS` (les sites autorisés à appeler l'API), puis redéployer si besoin.
2. Ouvrir `https://<adresse-de-l-api>/admin` (identifiant libre, mot de passe : `ADMIN_PASSWORD`), créer un établissement puis un utilisateur : un mot de passe provisoire s'affiche **une seule fois**, à transmettre au client.
3. Côté site, définir `NEXT_PUBLIC_PRO_API=https://<adresse-de-l-api>` dans Vercel, puis redéployer le site.

Pour un domaine à vous (ex. `api.monacoblackcar.mc`), l'ajouter dans le tableau de bord Cloudflare (Workers > mbc-pro-api > Settings > Domains & Routes).

## Développer en local

```bash
npm run db:migrate:local                        # base D1 locale (dossier .wrangler/, ignoré par git)
npx wrangler dev --var LOCAL_DEV:1 --var ADMIN_PASSWORD:choisir-un-mot-de-passe
NEXT_PUBLIC_PRO_API=http://localhost:8787 npm run dev   # depuis la racine : le site branché sur l'API
npm test                                        # tests (SQLite en mémoire, sans Cloudflare)
```

`LOCAL_DEV` pose un cookie `SameSite=Lax` utilisable en HTTP local ; en production le cookie est `Secure; SameSite=None`.

## Variables

| Nom | Où | Rôle | Défaut |
|---|---|---|---|
| `ADMIN_PASSWORD` | secret | Mot de passe de `/admin`. **Sans lui, `/admin` est désactivé.** | — |
| `ALLOWED_ORIGINS` | `vars` | Origines autorisées à appeler l'API (CORS), séparées par des virgules. `*` correspond à un seul label d'hôte. | `SITE_URL` |
| `SITE_URL` | `vars` | Adresse publique du site | `https://monacoblackcar.mc` |
| `FORMSPREE_ENDPOINT` | `vars` | Formulaire Formspree qui reçoit les e-mails à l'équipe | celui de la page Contact |

## Routes

Le site (`src/lib/pro/api.ts`) appelle uniquement ces routes. La session est un cookie `HttpOnly` posé par l'API. Les erreurs renvoient `{ "message": "Texte affiché au client" }` ; `401` = non connecté. Les routes `/pro/reservations*` sont limitées à l'établissement de l'utilisateur connecté.

| Méthode | Route | Entrée | Réponse |
|---|---|---|---|
| GET | `/pro/me` | — | utilisateur (`ProUser`), ou `401` |
| GET | `/pro/features` | — | fonctionnalités de l'API : `{ extraVan: true }` |
| POST | `/pro/login` | `{ email, password }` | `{ status: "ok", user }` + cookie. Mauvais identifiants : `403` (jamais `401`, le site le lirait comme « non connecté ») ; 5 échecs par quart d'heure : `429` |
| POST | `/pro/password/forgot` | `{ email }` | `204` toujours, même si l'adresse est inconnue |
| POST | `/pro/logout` | — | `204` |
| GET | `/pro/reservations?scope=upcoming\|past` | — | liste (à venir : date croissante ; passées : décroissante) |
| POST | `/pro/reservations` | `{ from, to, date, time, passengers, bags, vehicle, qty?, extraVan? }` | réservation `en_attente` (`201`) ; `extraVan: true` ajoute un Mercedes Classe V à son tarif pour le trajet |
| PATCH | `/pro/reservations/:ref` | idem | réservation repassée en `en_attente` ; refusé (`409`) si `terminee` ou `annulee` |
| GET | `/health` | — | `{ "ok": true }` |

Statuts : `en_attente` → (validation dans `/admin`) → `confirmee` → `terminee`, ou `annulee`. Types exacts : `src/lib/pro/types.ts`.

## Comment les notifications fonctionnent

Le site n'a ni service d'e-mail ni API WhatsApp : il n'a qu'un formulaire Formspree et des liens `wa.me`. L'API réutilise exactement ces deux outils, donc **rien n'est envoyé automatiquement au client**.

| Événement | Ce qui se passe |
|---|---|
| Demande créée ou modifiée | E-mail à l'équipe (Formspree). La course passe « en attente ». |
| Validation (page `/admin`) | La course devient « confirmée ». Elle apparaît dans « Confirmations à envoyer » avec deux boutons : **WhatsApp** (lien `wa.me` vers le numéro du client) et **E-mail** (`mailto:`), messages déjà rédigés. L'équipe envoie depuis son téléphone **+33 6 49 83 14 34**, puis clique « Marquer comme envoyé ». |
| Annulation (page `/admin`) | Même principe avec le message d'annulation (gratuite jusqu'à 24 h avant). |
| Mot de passe oublié | E-mail à l'équipe, qui génère un nouveau mot de passe dans `/admin`. |

**Pas de code de vérification par e-mail** à la connexion : il exigerait d'envoyer un e-mail à une adresse précise. Pour envoyer automatiquement e-mails et WhatsApp, il faudra un vrai service (Brevo ou Resend, WhatsApp Business) : seuls `notify.js` et `messages.js` sont à adapter.

## Fichiers

- `worker.js` : point d'entrée du Worker.
- `app.js` : routes `/pro/*`, CORS, sessions.
- `admin.js` : page d'administration (HTML).
- `reservations.js` : validation, prix, statuts.
- `auth.js` : mots de passe (PBKDF2), sessions, limiteur.
- `notify.js`, `messages.js` : e-mail à l'équipe, textes des messages.
- `db.js` : accès D1 ; `memory-db.js` : SQLite en mémoire pour les tests.
- `migrations/0001_init.sql` : schéma.
- `app.test.js` : tests.
