import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { seed, initial, volumeSeed } from "./seed.ts";
import { profiles } from "./profiles.ts";
import { mysticPaths } from "./paths.ts";
import { lore } from "./lore.ts";
import { pathways } from "./pathways.ts";
import { bonds } from "./bonds.ts";
import { second } from "./second.ts";
import { third } from "./third.ts";
import { sonia } from "./sonia.ts";
import { reviseTraveler } from "./traveler-upgrade.ts";
import { punctual } from "./timing.ts";
import { catalog } from "./volumes.ts";
import { upgrade } from "./volume.ts";
import { schema } from "./schema.ts";
import type { Book } from "../shared/model.ts";
const path = process.env.DB_PATH || "data/atlas.sqlite";
mkdirSync(dirname(path), { recursive: true });
const db = new DatabaseSync(path);
db.exec(readFileSync(new URL("./001.sql", import.meta.url), "utf8"));
if (
  !db
    .prepare("PRAGMA table_info(reading_progress)")
    .all()
    .some((row) => row.name === "visible")
) {
  db.exec(readFileSync(new URL("./002.sql", import.meta.url), "utf8"));
}
const work = "lotm";
const contentVersion = 16;
const rows = (table: "entries" | "chapters") =>
  db
    .prepare(
      "SELECT payload FROM " +
        table +
        " WHERE work=? ORDER BY " +
        (table === "chapters" ? "number" : "rowid"),
    )
    .all(work)
    .map((r) => JSON.parse(String(r.payload)));
let revision = Number(
  db.prepare("SELECT revision FROM works WHERE id=?").get(work)?.revision || 0,
);
export let book: Book;
function save(input: unknown, install = false) {
  const data = schema.parse(input);
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      "INSERT INTO works VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision",
    ).run(work, "Lord of Mysteries", revision + 1);
    db.prepare("DELETE FROM chapters WHERE work=?").run(work);
    db.prepare("DELETE FROM entries WHERE work=?").run(work);
    const insert = db.prepare("INSERT INTO chapters VALUES(?,?,?,?)");
    for (const c of data.chapters)
      insert.run(work, c.number, c.volume, JSON.stringify(c));
    const write = db.prepare("INSERT INTO entries VALUES(?,?,?,?,?)");
    for (const e of data.entries)
      write.run(work, e.id, e.kind, e.at, JSON.stringify(e));
    if (install)
      db.prepare(
        "INSERT INTO content_versions(work,version) VALUES(?,?) ON CONFLICT(work) DO UPDATE SET version=excluded.version",
      ).run(work, contentVersion);
    db.exec("COMMIT");
    book = data;
    revision++;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
db.exec(
  "CREATE TABLE IF NOT EXISTS content_versions(work TEXT PRIMARY KEY, version INTEGER NOT NULL)",
);
if (revision) {
  book = schema.parse({ entries: rows("entries"), chapters: rows("chapters") });
  const version = Number(
    db.prepare("SELECT version FROM content_versions WHERE work=?").get(work)
      ?.version ?? 1,
  );
  if (version < contentVersion) {
    let next = book;
    if (version < 2) next = upgrade(next, initial, volumeSeed);
    if (version < 3) next = profiles(next);
    if (version < 4) next = mysticPaths(next);
    next = catalog(next);
    if (version < 5) next = lore(next);
    if (version < 11) next = punctual(second(bonds(pathways(next))));
    if (version < 14) next = third(next);
    if (version < 13) next = sonia(next);
    if (version < 16) next = reviseTraveler(next);
    save(next, true);
  }
} else save(seed, true);
export function maximum(guest: string) {
  return Math.min(
    book.chapters.length,
    Number(
      db
        .prepare(
          "SELECT visible FROM reading_progress WHERE work=? AND guest=?",
        )
        .get(work, guest)?.visible || 0,
    ),
  );
}
export function confirm(guest: string, n: number, visible: number) {
  db.prepare(
    "INSERT INTO reading_progress VALUES(?,?,?,?,?) ON CONFLICT(work,guest) DO UPDATE SET confirmed=max(confirmed,excluded.confirmed), touched=excluded.touched, visible=excluded.visible",
  ).run(work, guest, n, Date.now(), visible);
}
db.prepare("DELETE FROM reading_progress WHERE touched<?").run(
  Date.now() - 1000 * 86400 * 365,
);
