-- Mise à disposition (tarif horaire, durée en heures) et véhicule libre demandé par l'établissement (prix sur devis, enregistré à 0).
ALTER TABLE reservations ADD COLUMN service TEXT NOT NULL DEFAULT 'transfer' CHECK (service IN ('transfer', 'hourly'));
ALTER TABLE reservations ADD COLUMN hours INTEGER;
ALTER TABLE reservations ADD COLUMN custom_vehicle INTEGER NOT NULL DEFAULT 0 CHECK (custom_vehicle IN (0, 1));
