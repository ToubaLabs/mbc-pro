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

Pour les avis publics, appliquer toutes les migrations, dont `0009_reviews.sql`, puis déployer cette API avant le site. Le site utilise `NEXT_PUBLIC_PRO_API` à la compilation ; sans API configurée ou disponible, il affiche une erreur et aucun avis n'est simulé. Les visiteurs peuvent publier un nom, une note et un texte après avoir accepté leur publication immédiate. Les avis ne sont pas vérifiés ; la limite de trois publications par adresse IP sur 24 heures réduit les abus sans les empêcher totalement. Les avis peuvent être supprimés dans `/admin` (secret `ADMIN_PASSWORD` requis). L'API doit autoriser l'origine du site via `ALLOWED_ORIGINS`. Les avis de `monacoblackcar.mc` et `www.monacoblackcar.mc` sont communs ; chaque autre origine autorisée possède ses propres avis, afin de séparer la préproduction de la production. Le déploiement automatique de l'API étant désactivé, migration et déploiement doivent être effectués séparément avant la mise en ligne du site.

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
| `REVIEW_ALLOWED_ORIGINS` | `vars` | Origines autorisées pour `/reviews` seulement ; inclut les domaines du site `mbcapps` sans leur ouvrir l'API Pro. | `ALLOWED_ORIGINS`, puis `SITE_URL` |
| `SITE_URL` | `vars` | Adresse publique du site | `https://monacoblackcar.mc` |
| `FORMSPREE_ENDPOINT` | `vars` | Formulaire Formspree qui reçoit les e-mails à l'équipe | celui de la page Contact |
| `RESEND_API_KEY` | secret | Clé API [Resend](https://resend.com) pour envoyer le lien de réinitialisation de mot de passe aux clients. Sans elle, l'équipe est prévenue par Formspree et génère le mot de passe dans `/admin`. | — |
| `MAIL_FROM` | `vars` | Expéditeur de ces e-mails (domaine vérifié chez Resend) | `Monaco Black Car <no-reply@monacoblackcar.mc>` (`wrangler.jsonc`) |
| `TWO_FACTOR` | `vars` | `off` désactive la double authentification par e-mail. Sans cette variable, elle est **active dès que `RESEND_API_KEY` et `MAIL_FROM` sont définis** (sans service d'e-mail, la connexion reste mot de passe seul). | — |
| `DISPATCH_EMAIL` | `vars` | Adresse(s) du service Dispatch, séparées par des virgules : alertée à chaque demande de course, avec un lien de confirmation en un clic. Fixée à `info@monacoblackcar.mc` (adresse de contact du site, supposée identique à celle qui reçoit les e-mails Formspree) dans `wrangler.jsonc` : à corriger si le dispatch utilise une autre boîte. Sans elle, ou si l'envoi échoue, l'équipe est prévenue par Formspree. | — |

### Activer l'envoi d'e-mails (mot de passe oublié)

1. Créer un compte Resend (offre gratuite), puis **Domains → Add domain** `monacoblackcar.mc` et ajouter chez l'hébergeur DNS les enregistrements SPF/DKIM demandés ; attendre « Verified ».
2. Créer une clé API (droit « Sending access ») et la poser : `npx wrangler secret put RESEND_API_KEY` (depuis `server/`).
3. Appliquer les migrations `0003` à `0008` (`npm run db:migrate`) puis déployer l'API (`npm run deploy`), **avant** le site : le site envoie désormais les informations du client, que l'API exige, et gère le code de double authentification.

## Routes

Le site (`src/lib/pro/api.ts`) appelle uniquement ces routes. La session est un cookie `HttpOnly` posé par l'API. Les erreurs renvoient `{ "message": "Texte affiché au client" }` ; `401` = non connecté. Les routes `/pro/reservations*` sont limitées à l'établissement de l'utilisateur connecté.

| Méthode | Route | Entrée | Réponse |
|---|---|---|---|
| GET | `/pro/me` | — | utilisateur (`ProUser`), ou `401` |
| GET | `/pro/features` | — | fonctionnalités de l'API : `{ extraVan: true }` |
| POST | `/pro/login` | `{ email, password }` | Double authentification active : `{ status: "code", challengeId, sentTo }` (code à 6 chiffres envoyé par e-mail, valable 10 min, 5 codes par quart d'heure) et **aucun cookie** ; sinon `{ status: "ok", user }` + cookie. Mauvais identifiants : `403` (jamais `401`, le site le lirait comme « non connecté ») ; 5 échecs par quart d'heure : `429`. Si le code ne peut pas être envoyé (service d'e-mail en panne), la connexion se fait avec le mot de passe seul (`{ status: "ok", … }`) |
| POST | `/pro/login/verify` | `{ challengeId, code }` | `{ status: "ok", user }` + cookie. Code faux : `403` ; code expiré, inconnu ou 5 essais épuisés : `400`. Le code ne sert qu'une fois |
| POST | `/pro/password/forgot` | `{ email }` | `204` toujours, même si l'adresse est inconnue. Si le compte existe, un e-mail avec un lien `…/connexion/?reset=<jeton>` part au client (3 demandes par quart d'heure et par adresse) |
| POST | `/pro/password/reset` | `{ token, password }` | `204`, nouveau mot de passe (10 caractères minimum) ; `400` si le lien est invalide, expiré (1 h) ou déjà utilisé. Les sessions ouvertes sont fermées |
| POST | `/pro/logout` | — | `204` |
| GET | `/pro/reservations?scope=upcoming\|past` | — | liste (à venir : date croissante ; passées : décroissante) |
| POST | `/pro/reservations` | `{ from, to, date, time, passengers, bags, vehicle, qty?, extraVan?, service?, hours?, customVehicle?, client: { firstName, lastName, phone }, flight?, notes? }` | réservation `en_attente` (`201`) ; `extraVan: true` ajoute un Mercedes Classe V à son tarif pour le trajet. `service: "hourly"` + `hours` (3 à 24) = mise à disposition au tarif horaire du véhicule × durée (la durée en jours n'est plus acceptée : `400`) (`to` facultatif, par défaut le lieu de départ). `customVehicle` (80 caractères max) = véhicule libre : pas de tarif en ligne, la course est « sur demande » (`price: null` dans les réponses). `client` est obligatoire (téléphone avec indicatif pays, enregistré au format `+33612345678`) ; `flight` (40 caractères max) = vol ou train ; `notes` (500 max) = instructions pour le chauffeur |
| PATCH | `/pro/reservations/:ref` | idem | réservation repassée en `en_attente` ; refusé (`409`) si `terminee` ou `annulee` |
| GET | `/health` | — | `{ "ok": true }` |
| GET | `/reviews?before=<id>` | curseur optionnel | avis publics, 20 par page, `{ reviews, hasMore }` |
| POST | `/reviews` | `{ name, rating, message, consent: true }` | avis publié (`201`) ; origine autorisée et limite par IP requises |
| GET | `/dispatch/MBC-25001?t=<jeton>` | — | Page de confirmation du dispatch (lien de l'e-mail d'alerte) : détail de la course, chauffeur et plaque facultatifs, bouton « Confirmer la course ». N'agit pas à l'ouverture (les aperçus de messagerie ouvrent les liens). `410` si le lien n'est plus valable |
| POST | `/dispatch/MBC-25001/confirm` | formulaire `t`, `driver`, `plate` | Course « confirmée » et attribuée ; e-mail de confirmation envoyé à l'utilisateur qui l'a réservée. Le jeton est à usage unique et invalidé par toute modification de la course |

Statuts : `en_attente` → (validation dans `/admin`) → `confirmee` → `terminee`, ou `annulee`. Types exacts : `src/lib/pro/types.ts`.

## Comment les notifications fonctionnent

Le site n'a pas d'API WhatsApp : l'API utilise Formspree (e-mails à l'équipe) et des liens `wa.me`, donc les confirmations de course ne sont **pas envoyées automatiquement au client**. Seul l'e-mail de réinitialisation de mot de passe part directement au client, via Resend.

| Événement | Ce qui se passe |
|---|---|
| Demande créée ou modifiée | La course passe « en attente ». Si `DISPATCH_EMAIL` est défini, le dispatch reçoit un e-mail (Resend) avec le détail et un lien **Confirmer la course** ; sinon, ou si l'envoi échoue, e-mail à l'équipe (Formspree). |
| Confirmation par le dispatch (lien de l'e-mail) | La course devient « confirmée » avec chauffeur et plaque si saisis ; l'établissement reçoit automatiquement un e-mail de confirmation et voit le statut changer sur « Mes réservations » (actualisation toutes les 30 s). Si l'e-mail ne part pas, la course reste dans « Confirmations à envoyer » de `/admin`. |
| Validation (page `/admin`) | La course devient « confirmée ». Elle apparaît dans « Confirmations à envoyer » avec deux boutons : **WhatsApp** (lien `wa.me` vers le numéro du client) et **E-mail** (`mailto:`), messages déjà rédigés. L'équipe envoie depuis son téléphone **+33 6 49 83 14 34**, puis clique « Marquer comme envoyé ». |
| Annulation (page `/admin`) | Même principe avec le message d'annulation (gratuite jusqu'à 1 h avant). |
| Mot de passe oublié | E-mail automatique au client (Resend) avec un lien valable 1 h, à usage unique, pour choisir un nouveau mot de passe. Si Resend n'est pas configuré ou échoue, l'équipe reçoit un e-mail (Formspree) et génère un mot de passe dans `/admin`. |

**Pas de WhatsApp automatique.** Resend est déjà branché pour la double authentification, la réinitialisation de mot de passe et les alertes dispatch ; pour envoyer aussi par WhatsApp (WhatsApp Business), il restera à adapter `notify.js` et `messages.js`.

## Fichiers

- `worker.js` : point d'entrée du Worker.
- `app.js` : routes `/pro/*`, CORS, sessions.
- `admin.js` : page d'administration (HTML).
- `reservations.js` : validation, prix, statuts.
- `auth.js` : mots de passe (PBKDF2), sessions, limiteur.
- `notify.js`, `messages.js` : e-mail à l'équipe (Formspree), e-mail client (Resend), textes des messages.
- `db.js` : accès D1 ; `memory-db.js` : SQLite en mémoire pour les tests.
- `migrations/0001_init.sql` : schéma ; `0002_extra_van.sql`, `0003_password_resets.sql`, `0004_dispatch.sql`, `0005_client_info.sql`, `0006_hourly_custom_vehicle.sql`, `0007_login_challenges.sql`, `0008_days.sql` : évolutions.
- `dispatch.js` : confirmation en un clic par le dispatch.
- `app.test.js` : tests.
