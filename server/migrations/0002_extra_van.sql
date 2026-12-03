ALTER TABLE reservations ADD COLUMN extra_van INTEGER NOT NULL DEFAULT 0 CHECK (extra_van IN (0, 1));
