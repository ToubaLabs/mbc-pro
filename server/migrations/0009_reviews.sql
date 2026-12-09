CREATE TABLE reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site TEXT NOT NULL,
  name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX reviews_site_id ON reviews(site, id);
