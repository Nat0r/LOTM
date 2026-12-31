import type { Book, Chapter, Volume } from "../shared/model.ts";

// Volumes the atlas knows about. Chapter numbers continue from volume to volume.
// To open the next one, add its length here and raise contentVersion.
// Only the first six chapters of volume IV are currently available.
export const lengths = [213, 269, 250, 6];
export const travelerEnd = lengths[0] + lengths[1] + lengths[2];

export function ranges(chapters: Pick<Chapter, "number" | "volume">[]) {
  const list: Volume[] = [];
  for (const c of chapters) {
    const v = list.at(-1);
    if (v && v.volume === c.volume) v.end = c.number;
    else list.push({ volume: c.volume, start: c.number, end: c.number });
  }
  return list;
}
// Adds chapters that are missing from the book and leaves the existing ones alone.
export function catalog(input: Book, sizes = lengths): Book {
  const numbers = sizes.flatMap((size, i) => Array<number>(size).fill(i + 1));
  const missing = numbers
    .map((volume, i): Chapter => ({ number: i + 1, volume }))
    .slice(input.chapters.length);
  return { ...input, chapters: [...input.chapters, ...missing] };
}
