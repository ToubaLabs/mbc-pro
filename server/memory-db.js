// Base SQLite en mémoire pour les tests : même schéma et même interface que D1 (voir db.js).
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function memoryDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  sqlite.exec(readFileSync(new URL("./migrations/0001_init.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0002_extra_van.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0003_password_resets.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0004_dispatch.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0005_client_info.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0006_hourly_custom_vehicle.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0007_login_challenges.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0008_days.sql", import.meta.url), "utf8"));
  sqlite.exec(readFileSync(new URL("./migrations/0009_reviews.sql", import.meta.url), "utf8"));
  return {
    get: async (sql, ...params) => sqlite.prepare(sql).get(...params) ?? null,
    all: async (sql, ...params) => sqlite.prepare(sql).all(...params),
    run: async (sql, ...params) => {
      const r = sqlite.prepare(sql).run(...params);
      return { lastId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
  };
}
