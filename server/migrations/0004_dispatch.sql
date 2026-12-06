-- Confirmation en un clic par le dispatch : hash du jeton contenu dans le lien de l'e-mail d'alerte (un seul jeton actif par course).
ALTER TABLE reservations ADD COLUMN dispatch_token_hash TEXT;
