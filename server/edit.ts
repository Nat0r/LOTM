import type { Book, Entry, Kind } from "../shared/model.ts";
import { cite } from "./volume.ts";
// Shared helpers for content updates. They add missing data and keep local edits.
export function editor(data: Book) {
  const index = new Map(data.entries.map((e) => [e.id, e]));
  function create(id: string, kind: Kind, at: number, name: string) {
    const known = index.get(id);
    if (known) return known.kind === kind ? known : undefined;
    const entry: Entry = {
      id,
      kind,
      at,
      name,
      source: cite(at),
      published: true,
      facts: [],
      links: [],
      markers: [],
      images: [],
    };
    data.entries.push(entry);
    index.set(id, entry);
    return entry;
  }
  function fact(
    e: Entry | undefined,
    at: number,
    property: string,
    value: string,
  ) {
    if (
      !e ||
      at < e.at ||
      e.facts.some((f) => f.at === at && f.property === property)
    )
      return;
    e.facts.push({
      at,
      property,
      value,
      source: cite(at),
      published: true,
    });
  }
  function drop(
    e: Entry | undefined,
    at: number,
    property: string,
    value: string,
  ) {
    if (e)
      e.facts = e.facts.filter(
        (f) => f.at !== at || f.property !== property || f.value !== value,
      );
  }
  // Opens an entry earlier when the first mention was found in the text.
  function advance(id: string, from: number, at: number) {
    const e = index.get(id);
    if (e?.at !== from) return;
    e.at = at;
    e.source = cite(at);
  }
  function tie(a: string, b: string, at: number, label: string, back: string) {
    for (const [from, to, text] of [
      [a, b, label],
      [b, a, back],
    ]) {
      const e = index.get(from),
        target = index.get(to);
      if (!e || !target || Math.max(e.at, target.at) > at) continue;
      if (!e.links.some((l) => l.to === to))
        e.links.push({ to, at, label: text, published: true });
    }
  }
  return { index, create, fact, drop, advance, tie };
}
