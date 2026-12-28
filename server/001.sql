CREATE TABLE IF NOT EXISTS works(id TEXT PRIMARY KEY, title TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS chapters(work TEXT REFERENCES works, number INTEGER, volume INTEGER, payload TEXT NOT NULL CHECK(json_valid(payload)), PRIMARY KEY(work,number));
CREATE TABLE IF NOT EXISTS entries(work TEXT REFERENCES works, id TEXT, kind TEXT, reveal INTEGER, payload TEXT NOT NULL CHECK(json_valid(payload)), PRIMARY KEY(work,id));
CREATE INDEX IF NOT EXISTS by_chapter ON entries(work,reveal);
CREATE TABLE IF NOT EXISTS reading_progress(work TEXT REFERENCES works, guest TEXT, confirmed INTEGER NOT NULL, touched INTEGER NOT NULL, PRIMARY KEY(work,guest));
