// Authentification : Web Crypto uniquement (fonctionne dans Cloudflare Workers et dans Node).
const enc = new TextEncoder();

export const SESSION_DAYS = 30;
export const COOKIE = "mbc_pro";
// Cloudflare Workers plafonne PBKDF2 à 100 000 itérations.
const ITERATIONS = 100_000;

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex) => new Uint8Array(hex.match(/../g)?.map((h) => parseInt(h, 16)) ?? []);

export const sha256 = async (value) => toHex(await crypto.subtle.digest("SHA-256", enc.encode(value)));

/** Comparaison en temps constant de deux chaînes. */
export function safeEqual(a, b) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return toHex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERATIONS}$${toHex(salt)}$${await derive(password, salt, ITERATIONS)}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, iterations, saltHex, hashHex] = String(stored).split("$");
  if (scheme !== "pbkdf2" || !iterations || !saltHex || !hashHex) return false;
  return safeEqual(await derive(password, fromHex(saltHex), Number(iterations)), hashHex);
}

// Sert à garder un temps de réponse comparable quand l'e-mail est inconnu.
let dummyHash;
export async function verifyAgainstDummy(password) {
  dummyHash ??= hashPassword("inconnu");
  await verifyPassword(password, await dummyHash);
}

/** Mot de passe provisoire lisible (sans caractères ambigus). */
export function temporaryPassword() {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => alphabet[b % alphabet.length]).join("");
}

export async function createSession(db, userId) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  await db.run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", await sha256(token), userId, expires);
  return { token, expires };
}

export async function userFromToken(db, token) {
  if (!token) return null;
  const hash = await sha256(token);
  const row = await db.get(
    `SELECT u.*, c.name AS company_name, s.expires_at FROM sessions s
     JOIN users u ON u.id = s.user_id JOIN companies c ON c.id = u.company_id
     WHERE s.token_hash = ?`,
    hash,
  );
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    await db.run("DELETE FROM sessions WHERE token_hash = ?", hash);
    return null;
  }
  return row;
}

export const destroySession = async (db, token) => db.run("DELETE FROM sessions WHERE token_hash = ?", await sha256(token));

/** Jeton aléatoire (64 caractères hexadécimaux) pour les liens envoyés par e-mail. */
export const newToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));

export const RESET_MINUTES = 60;
export const MIN_PASSWORD = 10;

export const CODE_MINUTES = 10;
export const MAX_CODE_ATTEMPTS = 5;

/** Code de connexion à 6 chiffres (double authentification par e-mail). */
export const newLoginCode = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");

/** Crée un défi de connexion (remplace le précédent de l'utilisateur) : l'identifiant va au navigateur, le code à l'e-mail. */
export async function createLoginChallenge(db, userId) {
  const id = newToken();
  const code = newLoginCode();
  await db.run("DELETE FROM login_challenges WHERE user_id = ?", userId);
  await db.run(
    "INSERT INTO login_challenges (id, user_id, code_hash, expires_at, attempts) VALUES (?, ?, ?, ?, 0)",
    id, userId, await sha256(`${id}:${code}`), Date.now() + CODE_MINUTES * 60_000,
  );
  return { id, code };
}

export const dropLoginChallenge = (db, id) => db.run("DELETE FROM login_challenges WHERE id = ?", id);

/**
 * Vérifie le code d'un défi. Renvoie { userId } si le code est bon (le défi est alors consommé),
 * { error: "invalid" } si le code est faux, { error: "expired" } si le défi est inconnu, expiré ou épuisé (5 essais).
 */
export async function verifyLoginChallenge(db, id, code) {
  if (typeof id !== "string" || typeof code !== "string") return { error: "expired" };
  const row = await db.get("SELECT user_id, code_hash, expires_at, attempts FROM login_challenges WHERE id = ?", id);
  if (!row) return { error: "expired" };
  if (row.expires_at < Date.now() || row.attempts >= MAX_CODE_ATTEMPTS) {
    await dropLoginChallenge(db, id);
    return { error: "expired" };
  }
  if (!safeEqual(await sha256(`${id}:${code.trim()}`), row.code_hash)) {
    await db.run("UPDATE login_challenges SET attempts = attempts + 1 WHERE id = ?", id);
    return { error: "invalid" };
  }
  // La suppression décide : un même code ne peut ouvrir qu'une session.
  return (await dropLoginChallenge(db, id)).changes === 1 ? { userId: row.user_id } : { error: "expired" };
}

/** Crée un jeton de réinitialisation à usage unique (remplace le précédent de l'utilisateur). */
export async function createResetToken(db, userId) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await db.run("DELETE FROM password_resets WHERE user_id = ?", userId);
  await db.run("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)", await sha256(token), userId, Date.now() + RESET_MINUTES * 60_000);
  return token;
}

/** Consomme un jeton : renvoie l'identifiant de l'utilisateur s'il est valide, sinon null. Le jeton ne sert qu'une fois. */
export async function consumeResetToken(db, token) {
  if (typeof token !== "string" || !token) return null;
  const hash = await sha256(token);
  const row = await db.get("SELECT user_id, expires_at FROM password_resets WHERE token_hash = ?", hash);
  if (!row) return null;
  // La suppression décide : si deux requêtes utilisent le même jeton en même temps, une seule passe.
  if ((await db.run("DELETE FROM password_resets WHERE token_hash = ?", hash)).changes !== 1) return null;
  return row.expires_at < Date.now() ? null : row.user_id;
}

export function parseCookies(header = "") {
  return Object.fromEntries(
    header.split(";").map((part) => {
      const i = part.indexOf("=");
      return i < 0 ? ["", ""] : [part.slice(0, i).trim(), decodeURIComponent(part.slice(i + 1).trim())];
    }),
  );
}

export function sessionCookie(token, expires, secure) {
  const flags = secure ? "; Secure; SameSite=None" : "; SameSite=Lax"; // SameSite=None exige HTTPS
  const maxAge = token ? Math.max(0, Math.floor((expires - Date.now()) / 1000)) : 0;
  return `${COOKIE}=${token ? encodeURIComponent(token) : ""}; Path=/; HttpOnly; Max-Age=${maxAge}${flags}`;
}

/** Limiteur d'échecs stocké en base (un Worker n'a pas de mémoire partagée entre requêtes). */
export function createLimiter(db, max = 5, windowMs = 15 * 60_000) {
  const fresh = async (key) => {
    const row = await db.get("SELECT count, until FROM rate_limits WHERE key = ?", key);
    return row && row.until > Date.now() ? row : null;
  };
  return {
    blocked: async (key) => ((await fresh(key))?.count ?? 0) >= max,
    fail: async (key) => {
      const row = await fresh(key);
      await db.run(
        "INSERT INTO rate_limits (key, count, until) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET count = excluded.count, until = excluded.until",
        key,
        (row?.count ?? 0) + 1,
        row?.until ?? Date.now() + windowMs,
      );
    },
    reset: (key) => db.run("DELETE FROM rate_limits WHERE key = ?", key),
  };
}
