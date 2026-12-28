import { readFileSync } from "node:fs";
import { voyageLeg, type Book } from "../shared/model.ts";
import { addVolumeContent, type VolumeContent } from "./second.ts";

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
  const book = addVolumeContent(input, volume);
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
