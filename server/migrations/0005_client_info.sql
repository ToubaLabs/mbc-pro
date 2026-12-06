-- Informations du client final saisies par l'établissement : nom, téléphone, vol ou train, instructions pour le chauffeur.
-- Les courses créées avant cette migration n'ont pas ces informations (colonnes vides).
ALTER TABLE reservations ADD COLUMN client_first_name TEXT;
ALTER TABLE reservations ADD COLUMN client_last_name TEXT;
ALTER TABLE reservations ADD COLUMN client_phone TEXT;
ALTER TABLE reservations ADD COLUMN flight TEXT;
ALTER TABLE reservations ADD COLUMN notes TEXT;
