// Finds the paragraph a short note was written about. The note retells the chapter in
// other words, so stems are compared, and rare long words weigh more than common ones.
const stems = (text: string) =>
  (
    text
      .toLowerCase()
      .replaceAll("ё", "е")
      .match(/[а-яa-z\d-]{4,}/g) ?? []
  ).map((w) => w.slice(0, Math.max(4, w.length - 3)));
export function passage(note: string, paragraphs: string[]) {
  const wanted = [...new Set(stems(note))];
  if (wanted.length < 2) return undefined;
  const found = paragraphs.map((p) => new Set(stems(p)));
  const weight = new Map(
    wanted.map((w) => {
      const seen = found.filter((p) => p.has(w)).length;
      return [w, seen ? Math.log(1 + paragraphs.length / seen) : 0];
    }),
  );
  let best = -1,
    top = 0;
  for (const [i, words] of found.entries()) {
    const hits = wanted.filter((w) => words.has(w));
    if (hits.length < 2) continue;
    // A long paragraph has more words to match by chance.
    const score =
      hits.reduce((n, w) => n + weight.get(w)!, 0) /
      Math.sqrt(12 + words.size * 0.35);
    if (score > top) {
      top = score;
      best = i;
    }
  }
  return best < 0 ? undefined : best;
}
