import {
  pathTitle,
  type Book,
  type RecordView,
  type World,
} from "../shared/model.ts";
import { ranges } from "./volumes.ts";
// No spreading of source records here. Never expose a future end date.
export function project(book: Book, limit: number): World {
  const open = (x: { at: number; published: boolean }) =>
    x.published && x.at <= limit;
  const order = (a: { at: number }, b: { at: number }) => a.at - b.at;
  const known = book.entries.filter(open);
  const ids = new Set(known.map((e) => e.id));
  const records = known.map((e): RecordView => {
    const facts = e.facts.filter(open).sort(order);
    const links = e.links.filter((l) => open(l) && ids.has(l.to));
    const images = e.images.filter(open).sort(order);
    const markers = e.markers.filter(open).sort(order);
    const image = images.at(-1),
      marker = markers.at(-1);
    const latest = new Map(facts.map((f) => [f.property, f]));
    const title = e.kind === "paths" && latest.get(pathTitle)?.value;
    latest.delete(pathTitle);
    return {
      id: e.id,
      kind: e.kind,
      name: title || e.name,
      at: e.at,
      source: e.source,
      occurred: e.occurred,
      fields: Object.fromEntries(
        [...latest.values()]
          .filter((f) => !f.until || limit < f.until)
          .map((f) => [f.property, f.value]),
      ),
      history: facts.map(({ at, property, value, source }) => ({
        at,
        property,
        value,
        source,
      })),
      links: links.map(({ to, label, at, context, anchor, bond }) => ({
        to,
        label,
        at,
        context,
        anchor,
        bond,
      })),
      marker: marker && { x: marker.x, y: marker.y },
      image: image && { src: image.src, credit: image.credit },
      changes: [
        ...new Set([
          e.at,
          ...[...facts, ...links, ...images, ...markers].map((f) => f.at),
        ]),
      ].sort((a, b) => a - b),
    };
  });
  // People follow a path under the name that is known by now.
  const paths = new Map(
    records.flatMap((r, i) =>
      r.kind === "paths" ? [[known[i].name, r.name]] : [],
    ),
  );
  for (const r of records) {
    const name = r.kind === "people" && paths.get("Путь " + r.fields["Путь"]);
    if (name) r.fields["Путь"] = name.replace(/^Путь /, "");
  }
  return { limit, records, volumes: ranges(book.chapters) };
}
