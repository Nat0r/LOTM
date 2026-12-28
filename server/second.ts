import { readFileSync } from "node:fs";
import type { Bond, Book, Entry, Kind } from "../shared/model.ts";
import { editor } from "./edit.ts";
import { locate } from "./volume.ts";

// Volume II. Every line opens with the chapter that states it, a guess stays a guess.
// The records live in volume2.json, one per line, so they are easy to correct.
export type VolumeContent = {
  // Lines of an earlier edition that turned out to be wrong. Edited ones stay.
  retired: [id: string, at: number, property: string, value: string][];
  entries: [id: string, kind: Kind, at: number, name: string][];
  // Coordinates of the source atlas, see docs/CONTENT.md.
  markers: [id: string, x: number, y: number][];
  // "who" takes part in the scene, for "key" people it is a turning point.
  scenes: [at: number, name: string, text: string, who: string, key: string][];
  facts: [id: string, at: number, property: string, value: string][];
  ranks: [id: string, at: number, path: string, rank: number, name: string][];
  // Who b is to a, and the other way round.
  ties: [
    a: string,
    b: string,
    at: number,
    label: string,
    back: string,
    bond?: Bond,
  ][];
};
const volume: VolumeContent = JSON.parse(
  readFileSync(new URL("./volume2.json", import.meta.url), "utf8"),
);
const ids = (list: string) => list.split(" ").filter(Boolean);

export function second(input: Book): Book {
  return addVolumeContent(input, volume);
}

export function addVolumeContent(input: Book, volume: VolumeContent): Book {
  const data = structuredClone(input);
  const { index, create, fact, drop } = editor(data);
  const last = data.chapters.length;
  function link(
    from: Entry | undefined,
    to: string,
    at: number,
    label: string,
    bond?: Bond,
  ) {
    const target = index.get(to);
    if (!from || !target || Math.max(from.at, target.at) > at) return;
    if (from.links.some((l) => l.to === to && l.at === at)) return;
    from.links.push({
      to,
      at,
      label,
      ...(bond ? { bond } : {}),
      published: true,
    });
  }
  for (const [id, ...line] of volume.retired) drop(index.get(id), ...line);
  for (const [id, kind, at, name] of volume.entries)
    if (at <= last) create(id, kind, at, name);
  for (const [id, x, y] of volume.markers) {
    const e = index.get(id);
    if (e?.kind === "map" && !e.markers.length)
      e.markers.push(locate(x, y, e.at));
  }
  for (const [at, name, text, who, key] of volume.scenes) {
    if (at > last) continue;
    const scene = create("c" + at, "events", at, name);
    if (text) fact(scene, at, "Описание", text);
    for (const id of ids(who)) link(scene, id, at, "Упоминание");
    for (const id of ids(key))
      link(index.get(id), "c" + at, at, "Ключевое событие");
  }
  for (const [id, at, property, value] of volume.facts)
    if (at <= last) fact(index.get(id), at, property, value);
  for (const [id, at, path, rank, name] of volume.ranks) {
    const title = index.get(path)?.name.replace(/^Путь /, "");
    if (at > last || !title) continue;
    const person = index.get(id);
    const current = person?.facts
      .filter((f) => f.property === "Путь" && f.at <= at)
      .at(-1);
    if (current?.value !== title) fact(person, at, "Путь", title);
    fact(person, at, "Ступень", rank + " · " + name);
  }
  for (const [a, b, at, label, back, bond] of volume.ties) {
    if (at > last) continue;
    link(index.get(a), b, at, label, bond);
    link(index.get(b), a, at, back, bond);
  }
  return data;
}
