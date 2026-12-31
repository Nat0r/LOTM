import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import type { Book, Entry } from "../shared/model.ts";
import { third } from "./third.ts";
import { travelerEnd } from "./volumes.ts";

type Header = Pick<Entry, "name" | "at" | "source">;
type Retirement = {
  headers: [id: string, previous: Header, corrected: Header][];
  facts: [id: string, previous: Entry["facts"][number]][];
  links: [id: string, previous: Entry["links"][number]][];
  markers: [
    id: string,
    previous: Entry["markers"][number],
    corrected: Entry["markers"][number],
  ][];
};
const retired: Retirement = JSON.parse(
  readFileSync(new URL("./traveler-retired.json", import.meta.url), "utf8"),
);

// Replace the shipped versions and keep user-edited values and guest progress.
export function reviseTraveler(input: Book): Book {
  const book = structuredClone(input);
  const index = new Map(book.entries.map((entry) => [entry.id, entry]));
  for (const [id, previous, corrected] of retired.headers) {
    const entry = index.get(id);
    if (!entry) continue;
    if (entry.name === previous.name) entry.name = corrected.name;
    if (entry.at === previous.at) {
      entry.at = corrected.at;
      if (entry.source === previous.source) entry.source = corrected.source;
    }
  }
  for (const kind of ["facts", "links"] as const) {
    for (const [id, previous] of retired[kind]) {
      const entry = index.get(id);
      if (!entry) continue;
      const rows = entry[kind];
      const row = rows.findIndex((value) => isDeepStrictEqual(value, previous));
      if (row !== -1) rows.splice(row, 1);
    }
  }
  for (const [id, previous, corrected] of retired.markers) {
    const marker = index
      .get(id)
      ?.markers.find((value) => isDeepStrictEqual(value, previous));
    if (marker) Object.assign(marker, corrected);
  }
  for (const chapter of book.chapters)
    if (chapter.number > travelerEnd && chapter.volume === 3)
      chapter.volume = 4;
  return third(book);
}
