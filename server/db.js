/**
 * Accès base de données. Les deux adaptateurs exposent la même interface asynchrone :
 *   get(sql, ...params)  → une ligne ou null
 *   all(sql, ...params)  → toutes les lignes
 *   run(sql, ...params)  → { lastId, changes }
 * En production c'est D1 ; les tests utilisent SQLite en mémoire (memory-db.js).
 */
export function d1(binding) {
  const stmt = (sql, params) => binding.prepare(sql).bind(...params);
  return {
    get: async (sql, ...params) => (await stmt(sql, params).first()) ?? null,
    all: async (sql, ...params) => (await stmt(sql, params).all()).results,
    run: async (sql, ...params) => {
      const { meta } = await stmt(sql, params).run();
      return { lastId: meta.last_row_id, changes: meta.changes };
    },
  };
}
