ALTER TABLE reading_progress ADD COLUMN visible INTEGER NOT NULL DEFAULT 0;
PRAGMA user_version=2;
