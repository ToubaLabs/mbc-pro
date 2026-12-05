-- Jetons de réinitialisation de mot de passe (lien envoyé par e-mail). Seul le hash du jeton est stocké ; un seul jeton actif par utilisateur.
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
