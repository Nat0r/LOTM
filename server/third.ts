import { readFileSync } from "node:fs";
import { voyageLeg, type Book } from "../shared/model.ts";
import { addVolumeContent, type VolumeContent } from "./second.ts";
import { cite } from "./volume.ts";

type TravelerContent = VolumeContent & {
  aliases: [id: string, from: number, pattern: string][];
  voyages: [at: number, from: string, to: string][];
};

const volume: TravelerContent = JSON.parse(
  readFileSync(new URL("./volume3.json", import.meta.url), "utf8"),
);

export const travelerNames = new Map<string, [number, string][]>();
for (const [id, at, name] of volume.aliases) {
  const entries = travelerNames.get(id) ?? [];
  entries.push([at, name]);
  travelerNames.set(id, entries);
}

export function third(input: Book): Book {
  // The card is chosen the chapter before the first full gathering.
  const entries = input.entries.map((entry) =>
    entry.id === "t8" && entry.at === 565
      ? { ...entry, at: 564, source: cite(564) }
      : entry,
  );
  const book = addVolumeContent({ ...input, entries }, volume);
  const obsolete = [
    ["t8", "a66", "Участник"],
    ["a66", "t8", "Клуб Таро"],
  ];
  for (const [id, to, label] of obsolete) {
    const entry = book.entries.find((r) => r.id === id);
    if (entry)
      entry.links = entry.links.filter(
        (link) => link.to !== to || link.at !== 565 || link.label !== label,
      );
  }
  const formerFollower = book.entries
    .find((entry) => entry.id === "a67")
    ?.links.find(
      (link) =>
        link.to === "a66" &&
        link.at === 292 &&
        link.label === "Изгнанная подчинённая",
    );
  if (formerFollower) formerFollower.label = "Бывшая подчинённая";
  const places = new Map(
    book.entries
      .filter((entry) => entry.kind === "map")
      .map((entry) => [entry.id, entry]),
  );
  for (const [at, from, to] of volume.voyages) {
    const departure = places.get(from);
    const arrival = places.get(to);
    if (!departure || !arrival || Math.max(departure.at, arrival.at) > at)
      continue;
    if (
      departure.links.some(
        (link) => link.to === to && link.at === at && link.label === voyageLeg,
      )
    )
      continue;
    departure.links.push({ to, at, label: voyageLeg, published: true });
  }
  return book;
}
