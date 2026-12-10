import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, describe, it } from "node:test";
import { configFrom, createHandler } from "./app.js";
import { createResetToken, hashPassword } from "./auth.js";
import { memoryDb } from "./memory-db.js";
import { priceFor } from "./pricing.js";
import { bookingPrice } from "../src/data/routes.ts";
import { whatsappUrl } from "./messages.js";

const BASE = "https://api.test";
const ORIGIN = "http://localhost:3000";
const sent = [];
const mails = [];
let mailOk = true;
const db = memoryDb();
const config = { ...configFrom({ ALLOWED_ORIGINS: ORIGIN, ADMIN_PASSWORD: "secret-admin" }), secureCookies: false };
const handler = createHandler({
  db,
  notifier: { team: async (m) => void sent.push(m), mail: async (m) => (mailOk ? (mails.push(m), true) : false) },
  config,
});
const pending = [];
const ctx = { waitUntil: (p) => void pending.push(p) };
const settle = () => Promise.all(pending.splice(0));

const future = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
const trip = {
  from: "Aéroport Nice Côte d'Azur", to: "Monaco", date: future, time: "10:00", passengers: 2, bags: 2, vehicle: "Mercedes Classe S", price: 1,
  client: { firstName: "Alice", lastName: "Martin", phone: "+33 6 12 34 56 78" }, flight: "AF7652", notes: "Accueil avec pancarte",
};

const call = async (path, { method = "GET", body, cookie, origin = ORIGIN, headers = {}, h = handler } = {}) => {
  const res = await h(
    new Request(BASE + path, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(origin ? { Origin: origin } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    }),
    ctx,
  );
  const text = await res.text();
  return { res, status: res.status, data: text && res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text };
};
const login = async (email, password = "motdepasse") => {
  const r = await call("/pro/login", { method: "POST", body: { email, password } });
  return { ...r, cookie: r.res.headers.get("set-cookie")?.split(";")[0] };
};
const basic = { Authorization: `Basic ${btoa(":secret-admin")}` };
const form = (path, body = "", headers = basic) =>
  handler(new Request(BASE + path, { method: "POST", headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded" }, body }), ctx);

before(async () => {
  const company = async (name) => (await db.run("INSERT INTO companies (name) VALUES (?)", name)).lastId;
  const passwordHash = await hashPassword("motdepasse");
  const user = (companyId, first, email) =>
    db.run(
      "INSERT INTO users (company_id, first_name, last_name, email, phone, role, password_hash, created_at) VALUES (?, ?, 'Test', ?, '+377 6 12 34 56 78', 'admin', ?, ?)",
      companyId, first, email, passwordHash, new Date().toISOString(),
    );
  const a = await company("Hôtel A");
  const b = await company("Hôtel B");
  await user(a, "Camille", "camille@hotel-a.mc");
  await user(a, "Jean", "jean@hotel-a.mc");
  await user(b, "Bob", "bob@hotel-b.mc");
});

describe("prix", () => {
  it("lit la grille du site et ignore les trajets sur devis", () => {
    assert.equal(priceFor("Aéroport Nice", "Monaco", "Mercedes Classe S"), 220);
    assert.equal(priceFor("Paris", "Lyon", "Mercedes Classe S"), undefined);
  });
  it("ajoute le tarif du van pour le trajet, ou reste sur devis si nécessaire", () => {
    assert.equal(bookingPrice("Monaco", "Èze", "mercedes-classe-s", true), 500);
    assert.equal(bookingPrice("Monaco", "Nice", "mercedes-classe-s-berline", true), 440);
    assert.equal(bookingPrice("Monaco", "Nice", "mercedes-classe-v", true), 440);
    assert.equal(bookingPrice("Paris", "Lyon", "mercedes-classe-s-berline", true), undefined);
  });
});

describe("avis publics", () => {
  const review = { name: "Marie", rating: 5, message: "Excellent service, merci !", consent: true };
  const headers = { "cf-connecting-ip": "198.51.100.10" };

  it("publie immédiatement et retourne l'avis sans informations techniques", async () => {
    const result = await call("/reviews", { method: "POST", body: review, headers });
    assert.equal(result.status, 201);
    assert.deepEqual(Object.keys(result.data).sort(), ["createdAt", "id", "message", "name", "rating"]);
    const list = await call("/reviews");
    assert.equal(list.status, 200);
    assert.deepEqual(list.data.reviews[0], result.data);
  });

  it("refuse les champs invalides, l'absence de consentement et les origines interdites", async () => {
    for (const patch of [{ name: " " }, { rating: 0 }, { rating: 5.5 }, { message: "court" }, { consent: false }]) {
      assert.equal((await call("/reviews", { method: "POST", body: { ...review, ...patch }, headers })).status, 400);
    }
    assert.equal((await call("/reviews", { method: "POST", body: review, headers, origin: "https://evil.example" })).status, 403);
    assert.equal((await call("/reviews", { method: "POST", body: review, headers, origin: "" })).status, 403);
    assert.equal((await call("/reviews?before=abc")).status, 400);
  });

  it("limite atomiquement les publications par adresse IP", async () => {
    const requests = Array.from({ length: 5 }, () => call("/reviews", {
      method: "POST", body: review, headers: { "cf-connecting-ip": "198.51.100.20" },
    }));
    const statuses = (await Promise.all(requests)).map((r) => r.status).sort();
    assert.deepEqual(statuses, [201, 201, 201, 429, 429]);
  });

  it("protège la suppression et échappe le contenu dans l'administration", async () => {
    const result = await call("/reviews", {
      method: "POST", body: { ...review, name: "<script>", message: "<script>alert(1)</script>" },
      headers: { "cf-connecting-ip": "198.51.100.30" },
    });
    const id = result.data.id;
    const dashboard = await call("/admin", { headers: basic });
    assert.match(dashboard.data, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.doesNotMatch(dashboard.data, /<script>alert\(1\)<\/script>/);
    assert.equal((await form(`/admin/reviews/${id}/delete`, "", {})).status, 401);
    assert.equal((await form(`/admin/reviews/${id}/delete`)).status, 303);
    assert.ok(!(await call("/reviews")).data.reviews.some((r) => r.id === id));
  });

  it("pagine les avis sans répéter la page précédente", async () => {
    for (let i = 0; i < 21; i++) {
      await db.run("INSERT INTO reviews (site, name, rating, message, created_at) VALUES (?, ?, ?, ?, ?)", ORIGIN, `Test ${i}`, 5, "Excellent service", new Date().toISOString());
    }
    const first = (await call("/reviews")).data;
    assert.equal(first.reviews.length, 20);
    assert.equal(first.hasMore, true);
    const second = (await call(`/reviews?before=${first.reviews.at(-1).id}`)).data;
    assert.ok(second.reviews.length > 0);
    assert.ok(second.reviews.every((r) => r.id < first.reviews.at(-1).id));
  });

  it("sépare les avis de préproduction et de production tout en réunissant les deux domaines publics", async () => {
    const origins = "https://monacoblackcar.mc,https://www.monacoblackcar.mc,https://v2.monacoblackcar.mc";
    const h = createHandler({ db, notifier: {}, config: { ...configFrom({ ALLOWED_ORIGINS: origins }), secureCookies: false } });
    const sentReview = await call("/reviews", { method: "POST", h, origin: "https://v2.monacoblackcar.mc", headers: { "cf-connecting-ip": "198.51.100.40" }, body: review });
    assert.equal(sentReview.status, 201);
    assert.ok(!(await call("/reviews", { h, origin: "https://monacoblackcar.mc" })).data.reviews.some((r) => r.id === sentReview.data.id));
    const production = await call("/reviews", { method: "POST", h, origin: "https://monacoblackcar.mc", headers: { "cf-connecting-ip": "198.51.100.41" }, body: review });
    assert.ok((await call("/reviews", { h, origin: "https://www.monacoblackcar.mc" })).data.reviews.some((r) => r.id === production.data.id));
  });

  it("autorise les sites mbcapps pour les avis sans ouvrir l'API Pro", async () => {
    const vars = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8")).vars;
    const h = createHandler({ db, notifier: {}, config: { ...configFrom(vars), secureCookies: false } });
    for (const origin of ["https://monaco-black-car.mbcapps.workers.dev", "https://prod.mbcapps.workers.dev", "https://pr-123-monaco-black-car.mbcapps.workers.dev"]) {
      const options = await call("/reviews", { method: "OPTIONS", h, origin });
      assert.equal(options.res.headers.get("access-control-allow-origin"), origin);
      const created = await call("/reviews", { method: "POST", h, origin, headers: { "cf-connecting-ip": `test-${origin}` }, body: review });
      assert.equal(created.status, 201);
      assert.ok((await call("/reviews", { h, origin })).data.reviews.some((r) => r.id === created.data.id));
      assert.equal((await call("/pro/me", { method: "OPTIONS", h, origin })).res.headers.get("access-control-allow-origin"), null);
    }
    const untrusted = "https://pr-123-monaco-black-car.mbcapps.workers.dev.evil.example";
    assert.equal((await call("/reviews", { method: "POST", h, origin: untrusted, body: review })).status, 403);
  });
});

describe("connexion", () => {
  it("refuse un mauvais mot de passe sans renvoyer 401", async () => {
    assert.equal((await login("camille@hotel-a.mc", "faux")).status, 403);
  });
  it("connecte, pose un cookie HttpOnly et renvoie l'utilisateur sur /pro/me", async () => {
    const r = await login("camille@hotel-a.mc");
    assert.equal(r.status, 200);
    assert.match(r.res.headers.get("set-cookie"), /HttpOnly/);
    assert.equal((await call("/pro/me", { cookie: r.cookie })).data.company.name, "Hôtel A");
    assert.equal((await call("/pro/me")).status, 401);
  });
  it("bloque après 5 échecs", async () => {
    for (let i = 0; i < 5; i++) await login("inconnu2@x.fr", "faux");
    assert.equal((await login("inconnu2@x.fr")).status, 429);
  });
  it("répond 204 à « mot de passe oublié » que l'adresse existe ou non, sans envoyer d'e-mail à une adresse inconnue", async () => {
    mails.length = 0;
    assert.equal((await call("/pro/password/forgot", { method: "POST", body: { email: "inconnu@x.fr" } })).status, 204);
    await settle();
    assert.equal(mails.length, 0);
  });
  it("envoie au client un lien de réinitialisation vers le site d'origine", async () => {
    mails.length = 0;
    assert.equal((await call("/pro/password/forgot", { method: "POST", body: { email: "Jean@hotel-a.mc" } })).status, 204);
    await settle();
    assert.equal(mails.length, 1);
    assert.equal(mails[0].to, "jean@hotel-a.mc");
    assert.match(mails[0].text, new RegExp(`${ORIGIN}/connexion/\\?reset=[0-9a-f]{64}`));
  });
  it("prévient l'équipe quand l'e-mail ne peut pas partir", async () => {
    sent.length = 0;
    mailOk = false;
    await call("/pro/password/forgot", { method: "POST", body: { email: "bob@hotel-b.mc" } });
    await settle();
    mailOk = true;
    assert.match(sent.at(-1).subject, /Mot de passe oublié/);
  });
  it("limite les demandes de réinitialisation à 3 par quart d'heure et par adresse", async () => {
    mails.length = 0;
    await db.run("INSERT INTO users (company_id, first_name, last_name, email, phone, role, password_hash, created_at) VALUES (1, 'Lim', 'Ite', 'limite2@hotel-a.mc', '+377 1', 'membre', 'x', ?)", new Date().toISOString());
    for (let i = 0; i < 5; i++) await call("/pro/password/forgot", { method: "POST", body: { email: "limite2@hotel-a.mc" } });
    await settle();
    assert.equal(mails.length, 3);
  });
  it("change le mot de passe avec le lien, une seule fois, et ferme les sessions ouvertes", async () => {
    mails.length = 0;
    const old = await login("camille@hotel-a.mc");
    await call("/pro/password/forgot", { method: "POST", body: { email: "camille@hotel-a.mc" } });
    await settle();
    const token = /reset=([0-9a-f]{64})/.exec(mails[0].text)[1];

    const short = await call("/pro/password/reset", { method: "POST", body: { token, password: "court" } });
    assert.equal(short.status, 400);
    const ok = await call("/pro/password/reset", { method: "POST", body: { token, password: "nouveau-mot-de-passe" } });
    assert.equal(ok.status, 204);

    assert.equal((await call("/pro/me", { cookie: old.cookie })).status, 401);
    assert.equal((await login("camille@hotel-a.mc")).status, 403);
    assert.equal((await login("camille@hotel-a.mc", "nouveau-mot-de-passe")).status, 200);
    const again = await call("/pro/password/reset", { method: "POST", body: { token, password: "autre-mot-de-passe" } });
    assert.equal(again.status, 400);
    await db.run("UPDATE users SET password_hash = ? WHERE email = 'camille@hotel-a.mc'", await hashPassword("motdepasse"));
  });
  it("refuse un lien expiré ou inventé", async () => {
    assert.equal((await call("/pro/password/reset", { method: "POST", body: { token: "0".repeat(64), password: "nouveau-mot-de-passe" } })).status, 400);
    const { id } = await db.get("SELECT id FROM users WHERE email = 'jean@hotel-a.mc'");
    const token = await createResetToken(db, id);
    await db.run("UPDATE password_resets SET expires_at = ?", Date.now() - 1);
    assert.equal((await call("/pro/password/reset", { method: "POST", body: { token, password: "nouveau-mot-de-passe" } })).status, 400);
  });
  it("répond au CORS pour le site autorisé uniquement", async () => {
    const ok = await call("/pro/me", { method: "OPTIONS" });
    assert.equal(ok.res.headers.get("access-control-allow-origin"), ORIGIN);
    assert.equal(ok.res.headers.get("access-control-allow-credentials"), "true");
    assert.equal((await call("/pro/me", { method: "OPTIONS", origin: "https://evil.example" })).res.headers.get("access-control-allow-origin"), null);
  });
  it("autorise le Worker de production et ses previews Cloudflare sans ouvrir d'autres domaines", async () => {
    const origins = [
      "https://mbcapps-pro.monacoblackcar.workers.dev",
      "https://pr-123-mbcapps-pro.monacoblackcar.workers.dev",
    ];
    const previewHandler = createHandler({
      db,
      notifier: { team: async () => {} },
      config: configFrom({
        ALLOWED_ORIGINS: "https://mbcapps-pro.monacoblackcar.workers.dev,https://*-mbcapps-pro.monacoblackcar.workers.dev",
      }),
    });

    for (const origin of origins) {
      const response = await previewHandler(new Request(`${BASE}/pro/me`, { method: "OPTIONS", headers: { Origin: origin } }), ctx);
      assert.equal(response.headers.get("access-control-allow-origin"), origin);
    }

    const evilOrigin = "https://pr-123-mbcapps-pro.monacoblackcar.workers.dev.evil.example";
    const response = await previewHandler(new Request(`${BASE}/pro/me`, { method: "OPTIONS", headers: { Origin: evilOrigin } }), ctx);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  });
});

describe("réservations", () => {
  let cookieA;
  let ref;
  before(async () => { cookieA = (await login("camille@hotel-a.mc")).cookie; });

  it("recalcule le prix côté serveur et prévient l'équipe", async () => {
    const r = await call("/pro/reservations", { method: "POST", cookie: cookieA, body: trip });
    assert.equal(r.status, 201);
    assert.equal(r.data.price, 220);
    assert.equal(r.data.status, "en_attente");
    ref = r.data.ref;
    assert.match(sent.at(-1).subject, /Nouvelle demande Pro MBC-\d+ — Hôtel A/);
  });
  it("refuse une date passée, un trajet sur devis et un véhicule inconnu", async () => {
    const post = (patch) => call("/pro/reservations", { method: "POST", cookie: cookieA, body: { ...trip, ...patch } });
    assert.equal((await post({ date: "2020-01-01" })).status, 422);
    assert.equal((await post({ from: "Paris", to: "Lyon" })).status, 422);
    assert.equal((await post({ vehicle: "Tracteur" })).status, 422);
    assert.equal((await post({ time: "25:00" })).status, 400);
  });
  it("enregistre les informations du client et refuse un client incomplet ou un téléphone sans indicatif", async () => {
    // Établissement dédié, pour ne pas fausser les décomptes des autres tests.
    const company = (await db.run("INSERT INTO companies (name) VALUES ('Hôtel Z')")).lastId;
    await db.run(
      "INSERT INTO users (company_id, first_name, last_name, email, phone, role, password_hash, created_at) VALUES (?, 'Zed', 'Test', 'zed@hotel-z.mc', '+377 1', 'membre', ?, ?)",
      company, await hashPassword("motdepasse"), new Date().toISOString(),
    );
    const cookieZ = (await login("zed@hotel-z.mc")).cookie;
    const post = (patch) => call("/pro/reservations", { method: "POST", cookie: cookieZ, body: { ...trip, ...patch } });
    const created = await post({ client: { firstName: "Léa", lastName: "Durand", phone: "0033 6 12 34 56 78" } });
    assert.equal(created.status, 201);
    assert.deepEqual(created.data.client, { firstName: "Léa", lastName: "Durand", phone: "+33612345678" });
    assert.equal(created.data.flight, "AF7652");
    assert.equal(created.data.notes, "Accueil avec pancarte");
    assert.equal((await post({ client: undefined })).status, 400);
    assert.equal((await post({ client: { firstName: "", lastName: "Durand", phone: "+33612345678" } })).status, 400);
    assert.equal((await post({ client: { firstName: "Léa", lastName: "Durand", phone: "06 12 34 56 78" } })).status, 400);
    assert.equal((await post({ notes: "x".repeat(501) })).status, 400);
    assert.ok((await post({ flight: undefined, notes: undefined })).data.flight === undefined);
  });
  it("exige une connexion et une origine autorisée", async () => {
    assert.equal((await call("/pro/reservations", { method: "POST", body: trip })).status, 401);
    assert.equal((await call("/pro/reservations", { method: "POST", cookie: cookieA, body: trip, origin: "https://evil.example" })).status, 403);
  });
  it("partage les courses dans l'établissement, pas entre établissements", async () => {
    const jean = (await login("jean@hotel-a.mc")).cookie;
    const bob = (await login("bob@hotel-b.mc")).cookie;
    assert.equal((await call("/pro/reservations?scope=upcoming", { cookie: jean })).data.length, 1);
    assert.equal((await call("/pro/reservations?scope=upcoming", { cookie: bob })).data.length, 0);
  });
  it("interdit à un autre établissement de modifier la course", async () => {
    const bob = (await login("bob@hotel-b.mc")).cookie;
    assert.equal((await call(`/pro/reservations/${ref}`, { method: "PATCH", cookie: bob, body: trip })).status, 404);
  });
  it("modifie une course : retour en attente", async () => {
    const r = await call(`/pro/reservations/${ref}`, { method: "PATCH", cookie: cookieA, body: { ...trip, time: "11:30" } });
    assert.equal(r.status, 200);
    assert.equal(r.data.time, "11:30");
  });

  describe("administration", () => {
    it("exige le mot de passe admin", async () => {
      assert.equal((await call("/admin", { origin: null })).status, 401);
      assert.equal((await call("/admin", { origin: null, headers: basic })).status, 200);
    });
    it("valide la course, prépare la confirmation WhatsApp, puis la marque envoyée", async () => {
      assert.equal((await form(`/admin/reservations/${ref}/validate`, "driver=Marc+B.&plate=DS-428-MC")).status, 303);
      const mine = await call("/pro/reservations?scope=upcoming", { cookie: cookieA });
      assert.equal(mine.data[0].status, "confirmee");
      assert.equal(mine.data[0].driver.name, "Marc B.");
      assert.ok((await call("/admin", { origin: null, headers: basic })).data.includes("https://wa.me/377612345678?text="));
      await form(`/admin/reservations/${ref}/sent`);
      assert.ok(!(await call("/admin", { origin: null, headers: basic })).data.includes("https://wa.me/"));
    });
    it("crée un utilisateur avec un mot de passe provisoire qui permet de se connecter", async () => {
      await form("/admin/companies", "name=Hôtel C&billing_address=Monaco");
      const created = await form("/admin/users", "company_id=3&first_name=Zoe&last_name=Test&email=zoe@hotel-c.mc&phone=%2B377+6+00+00+00+00&role=membre");
      const password = /<code>(.*?)<\/code>/.exec(await created.text())?.[1];
      assert.ok(password);
      assert.equal((await login("zoe@hotel-c.mc", password)).status, 200);
    });
    it("refuse un envoi de formulaire venant d'un autre site", async () => {
      assert.equal((await form(`/admin/reservations/${ref}/cancel`, "", { ...basic, Origin: "https://evil.example" })).status, 403);
    });
    it("accepte « Origin: null » (page no-referrer) seulement si le navigateur indique le même site", async () => {
      assert.equal((await form(`/admin/reservations/${ref}/cancel`, "", { ...basic, Origin: "null", "Sec-Fetch-Site": "cross-site" })).status, 403);
      assert.equal((await form(`/admin/reservations/${ref}/cancel`, "", { ...basic, Origin: "n'importe quoi" })).status, 403);
      assert.equal((await form(`/admin/reservations/${ref}/sent`, "", { ...basic, Origin: "null", "Sec-Fetch-Site": "same-origin" })).status, 303);
    });
    it("n'autorise plus la modification d'une course annulée", async () => {
      await form(`/admin/reservations/${ref}/cancel`);
      assert.equal((await call(`/pro/reservations/${ref}`, { method: "PATCH", cookie: cookieA, body: trip })).status, 409);
    });
  });
  it("enregistre et modifie un van distinct avec son tarif calculé côté serveur", async () => {
    const features = await call("/pro/features", { cookie: cookieA });
    assert.equal(features.data.extraVan, true);
    const r = await call("/pro/reservations", { method: "POST", cookie: cookieA, body: { ...trip, bags: 4, extraVan: true, price: 1 } });
    assert.equal(r.status, 201);
    assert.equal(r.data.extraVan, true);
    assert.equal(r.data.qty, undefined);
    assert.equal(r.data.price, 440);
    assert.match(sent.at(-1).message, /Mercedes Classe S \+ Mercedes Classe V \(440 € TTC au total\)/);
    assert.match((await call("/admin", { origin: null, headers: basic })).data, /Mercedes Classe S \+ Mercedes Classe V · 440 €/);
    const updated = await call(`/pro/reservations/${r.data.ref}`, { method: "PATCH", cookie: cookieA, body: { ...trip, extraVan: false } });
    assert.equal(updated.data.price, 220);
    assert.equal(updated.data.extraVan, false);
    const invalid = await call("/pro/reservations", { method: "POST", cookie: cookieA, body: { ...trip, extraVan: true, qty: 2 } });
    assert.equal(invalid.status, 400);
  });
});

describe("dispatch", () => {
  const dispatchHandler = createHandler({
    db,
    notifier: { team: async (m) => void sent.push(m), mail: async (m) => (mailOk ? (mails.push(m), true) : false) },
    config: { ...configFrom({ ALLOWED_ORIGINS: ORIGIN, ADMIN_PASSWORD: "secret-admin", DISPATCH_EMAIL: "dispatch@mbc.mc, dispatch2@mbc.mc" }), secureCookies: false },
  });
  let cookie;
  before(async () => { cookie = (await login("camille@hotel-a.mc")).cookie; });

  const book = async (path = "/pro/reservations", method = "POST") => {
    mails.length = 0;
    sent.length = 0;
    const r = await call(path, { method, cookie, body: trip, h: dispatchHandler });
    await settle();
    return r.data;
  };
  const linkOf = (mail) => /(https:\/\/api\.test\/dispatch\/\S+)/.exec(mail.text)[1];
  const open = (link, init) => dispatchHandler(new Request(link, init), ctx);
  const confirm = (link, fields = "") =>
    open(link.split("?")[0] + "/confirm", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `t=${new URL(link).searchParams.get("t")}&${fields}` });

  it("alerte les adresses du dispatch avec un lien de confirmation, sans passer par Formspree", async () => {
    await book();
    assert.equal(mails.length, 1);
    assert.deepEqual(mails[0].to, ["dispatch@mbc.mc", "dispatch2@mbc.mc"]);
    assert.match(mails[0].subject, /Nouvelle course MBC-\d+ — Hôtel A/);
    assert.match(mails[0].text, /Client : Alice Martin, \+33612345678/);
    assert.match(mails[0].text, /Vol \/ train : AF7652/);
    assert.match(mails[0].text, /Instructions : Accueil avec pancarte/);
    assert.match(linkOf(mails[0]), /\/dispatch\/MBC-\d+\?t=[0-9a-f]{64}$/);
    assert.equal(sent.length, 0);
  });
  it("n'agit qu'au clic sur le bouton : ouvrir le lien ne confirme rien", async () => {
    const r = await book();
    const link = linkOf(mails[0]);
    const page = await open(link);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Confirmer la course/);
    assert.equal((await call("/pro/reservations?scope=upcoming", { cookie })).data.find((x) => x.ref === r.ref).status, "en_attente");
  });
  it("confirme et attribue en un clic, prévient l'établissement, et le lien ne sert qu'une fois", async () => {
    const r = await book();
    const link = linkOf(mails[0]);
    mails.length = 0;
    const ok = await confirm(link, "driver=Marc+B.&plate=DS-428-MC");
    assert.equal(ok.status, 200);
    await settle();
    const mine = (await call("/pro/reservations?scope=upcoming", { cookie })).data.find((x) => x.ref === r.ref);
    assert.equal(mine.status, "confirmee");
    assert.equal(mine.driver.name, "Marc B.");
    assert.equal(mine.plate, "DS-428-MC");
    assert.equal(mails.length, 1);
    assert.equal(mails[0].to, "camille@hotel-a.mc");
    assert.match(mails[0].text, /confirmée/);
    assert.equal((await confirm(link)).status, 410);
    assert.equal((await open(link)).status, 410);
  });
  it("refuse un jeton incorrect et invalide le lien après une modification", async () => {
    const r = await book();
    const link = linkOf(mails[0]);
    assert.equal((await confirm(link.replace(/t=.+$/, `t=${"0".repeat(64)}`))).status, 410);
    await book(`/pro/reservations/${r.ref}`, "PATCH");
    assert.equal((await open(link)).status, 410);
    assert.equal((await open(linkOf(mails[0]))).status, 200);
  });
  it("prévient l'équipe par Formspree quand l'e-mail du dispatch ne peut pas partir", async () => {
    mailOk = false;
    await book();
    mailOk = true;
    assert.match(sent.at(-1).subject, /Nouvelle demande Pro/);
  });
});

describe("mise à disposition et véhicule libre", () => {
  let cookie;
  before(async () => {
    const company = (await db.run("INSERT INTO companies (name) VALUES ('Hôtel Y')")).lastId;
    await db.run(
      "INSERT INTO users (company_id, first_name, last_name, email, phone, role, password_hash, created_at) VALUES (?, 'Yan', 'Test', 'yan@hotel-y.mc', '+377 1', 'membre', ?, ?)",
      company, await hashPassword("motdepasse"), new Date().toISOString(),
    );
    cookie = (await login("yan@hotel-y.mc")).cookie;
  });
  const post = (patch) => call("/pro/reservations", { method: "POST", cookie, body: { ...trip, ...patch } });

  it("calcule la mise à disposition au tarif horaire, lieu de fin facultatif", async () => {
    const r = await post({ service: "hourly", hours: 4, to: "" });
    assert.equal(r.status, 201);
    assert.equal(r.data.service, "hourly");
    assert.equal(r.data.hours, 4);
    assert.equal(r.data.price, 520);
    assert.equal(r.data.to, r.data.from);
    assert.equal((await post({ service: "hourly", hours: 4, extraVan: true })).data.price, 1000);
    assert.equal((await post({ service: "hourly", hours: 15 })).data.price, 1950);
  });
  it("refuse une durée hors limites ou manquante", async () => {
    assert.equal((await post({ service: "hourly", hours: 2 })).status, 400);
    assert.equal((await post({ service: "hourly", hours: 25 })).status, 400);
    assert.equal((await post({ service: "hourly" })).status, 400);
    assert.equal((await post({ service: "nimporte" })).status, 400);
    assert.equal((await post({ service: "hourly", days: 5 })).status, 400);
  });
  it("accepte jusqu'à 24 h de mise à disposition", async () => {
    const r = await post({ service: "hourly", hours: 24 });
    assert.equal(r.status, 201);
    assert.equal(r.data.price, 3120);
  });
  it("enregistre un véhicule libre sans prix en ligne, et le signale à l'équipe", async () => {
    mails.length = 0;
    const r = await post({ customVehicle: "Ineos Grenadier", vehicle: undefined });
    assert.equal(r.status, 201);
    assert.equal(r.data.vehicle, "Ineos Grenadier");
    assert.equal(r.data.customVehicle, true);
    assert.equal(r.data.price, null);
    assert.equal((await post({ customVehicle: "Sprinter", extraVan: true })).status, 400);
    assert.match((await call("/admin", { origin: null, headers: basic })).data, /Ineos Grenadier.*prix sur demande/s);
  });
});

describe("double authentification par e-mail", () => {
  const twoFactorHandler = createHandler({
    db,
    notifier: { team: async () => {}, mail: async (m) => (mailOk ? (mails.push(m), true) : false) },
    config: { ...configFrom({ ALLOWED_ORIGINS: ORIGIN, ADMIN_PASSWORD: "secret-admin", RESEND_API_KEY: "re_test", MAIL_FROM: "MBC <no-reply@mbc.mc>" }), secureCookies: false },
  });
  const start = async (email = "jean@hotel-a.mc") => {
    mails.length = 0;
    return call("/pro/login", { method: "POST", body: { email, password: "motdepasse" }, h: twoFactorHandler });
  };
  const verify = (challengeId, code) => call("/pro/login/verify", { method: "POST", body: { challengeId, code }, h: twoFactorHandler });
  const codeOf = () => /\b(\d{6})\b/.exec(mails[0].text)[1];

  it("n'ouvre pas de session avec le mot de passe seul : un code part par e-mail", async () => {
    const r = await start();
    assert.equal(r.status, 200);
    assert.equal(r.data.status, "code");
    assert.equal(r.res.headers.get("set-cookie"), null);
    assert.equal(r.data.sentTo, "j•••@hotel-a.mc");
    assert.equal(mails.length, 1);
    assert.equal(mails[0].to, "jean@hotel-a.mc");
    assert.match(codeOf(), /^\d{6}$/);
  });
  it("ouvre la session avec le bon code, une seule fois", async () => {
    const r = await start();
    const code = codeOf();
    const ok = await verify(r.data.challengeId, code);
    assert.equal(ok.status, 200);
    assert.equal(ok.data.user.email, "jean@hotel-a.mc");
    assert.match(ok.res.headers.get("set-cookie"), /HttpOnly/);
    assert.equal((await verify(r.data.challengeId, code)).status, 400);
  });
  it("refuse un mauvais code, puis bloque le défi après 5 essais même avec le bon code", async () => {
    const r = await start();
    const code = codeOf();
    const wrong = code === "000000" ? "111111" : "000000";
    assert.equal((await verify(r.data.challengeId, wrong)).status, 403);
    for (let i = 0; i < 4; i++) await verify(r.data.challengeId, wrong);
    assert.equal((await verify(r.data.challengeId, code)).status, 400);
  });
  it("refuse un code expiré ou un défi inconnu", async () => {
    const r = await start();
    const code = codeOf();
    await db.run("UPDATE login_challenges SET expires_at = ?", Date.now() - 1);
    assert.equal((await verify(r.data.challengeId, code)).status, 400);
    assert.equal((await verify("0".repeat(64), "123456")).status, 400);
  });
  it("se connecte avec le mot de passe seul si le code ne peut pas être envoyé", async () => {
    mailOk = false;
    const r = await start("bob@hotel-b.mc");
    mailOk = true;
    assert.equal(r.status, 200);
    assert.equal(r.data.status, "ok");
    assert.match(r.res.headers.get("set-cookie"), /HttpOnly/);
    assert.equal((await db.get("SELECT COUNT(*) AS n FROM login_challenges WHERE user_id = (SELECT id FROM users WHERE email = 'bob@hotel-b.mc')")).n, 0);
  });
});

describe("messages", () => {
  it("construit un lien wa.me avec des chiffres uniquement", () => {
    assert.match(whatsappUrl("+377 6 12 34 56 78", "Bonjour"), /^https:\/\/wa\.me\/377612345678\?text=Bonjour$/);
  });
});
