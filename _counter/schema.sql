CREATE TABLE IF NOT EXISTS country_views (
  country TEXT PRIMARY KEY CHECK(country GLOB '[A-Z][A-Z]'),
  views INTEGER NOT NULL CHECK(views >= 1)
) WITHOUT ROWID;
