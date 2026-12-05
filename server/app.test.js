import assert from "node:assert/strict";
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
const trip = { from: "Aéroport Nice Côte d'Azur", to: "Monaco", date: future, time: "10:00", passengers: 2, bags: 2, vehicle: "Mercedes Classe S", price: 1 };

const call = async (path, { method = "GET", body, cookie, origin = ORIGIN, headers = {} } = {}) => {
  const res = await handler(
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

describe("messages", () => {
  it("construit un lien wa.me avec des chiffres uniquement", () => {
    assert.match(whatsappUrl("+377 6 12 34 56 78", "Bonjour"), /^https:\/\/wa\.me\/377612345678\?text=Bonjour$/);
  });
});
