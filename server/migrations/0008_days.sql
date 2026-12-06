-- Mise à disposition de plus de 96 heures : durée comptée en jours (5 jours et plus), prix sur demande. `hours` reste vide dans ce cas.
ALTER TABLE reservations ADD COLUMN days INTEGER;
