export function paragraphs(s: string) {
  return s
    .split(/\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}
export function splitVolume(
  text: string,
  { start, end }: { start: number; end: number },
) {
  const matches = [
    ...text.matchAll(
      /^[ \t]*(?:#{1,4}\s*)?(?:глава|chapter)[ \t№]+(\d{1,4})(?=[\s.:,)—–-]|$)[^\n]*/gimu,
    ),
  ];
  const chapters = new Map<number, string>();
  let last = 0;
  for (const [i, m] of matches.entries()) {
    const n = Number(m[1]);
    if (n < start || n > end) continue;
    if (n <= last)
      throw Error("Проверьте порядок глав и уберите повторное оглавление.");
    const body = text
      .slice(m.index! + m[0].length, matches[i + 1]?.index)
      .trim();
    if (!body) throw Error("После заголовка главы " + n + " нет текста.");
    chapters.set(n, body);
    last = n;
  }
  if (!chapters.size)
    throw Error(
      matches.length
        ? "В файле нет глав с номерами " + start + "–" + end + "."
        : "Нужны заголовки «Глава 1», «Глава 2» или «Chapter 1» на отдельных строках.",
    );
  return chapters;
}
export function fromFb2(s: string) {
  const xml = new DOMParser().parseFromString(s, "application/xml");
  if (xml.querySelector("parsererror"))
    throw Error("Не удалось разобрать FB2.");
  const result: string[] = [];
  for (const section of xml.querySelectorAll("body:not([name]) section")) {
    const title =
      section.querySelector(":scope > title")?.textContent?.trim() || "";
    if (!/^(?:Глава|Chapter)\s+\d+/i.test(title)) continue;
    result.push(
      title,
      ...[...section.querySelectorAll("p")]
        .filter((p) => !p.closest("title"))
        .map((p) => p.textContent || ""),
    );
  }
  return result.join("\n");
}
async function db() {
  return new Promise<IDBDatabase>((ok, no) => {
    const req = indexedDB.open("fog-lotm", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("text");
    req.onsuccess = () => ok(req.result);
    req.onerror = no;
  });
}
export async function ownText(n: number): Promise<string | undefined> {
  const connection = await db();
  return new Promise((ok, no) => {
    const t = connection.transaction("text", "readonly"),
      found = t.objectStore("text").get(n);
    t.oncomplete = () => {
      connection.close();
      ok(found.result);
    };
    t.onabort = () => {
      connection.close();
      no(t.error);
    };
  });
}
export async function saveBook(chapters: Map<number, string>) {
  const connection = await db();
  return new Promise<void>((ok, no) => {
    const t = connection.transaction("text", "readwrite");
    const store = t.objectStore("text");
    t.oncomplete = () => {
      connection.close();
      ok();
    };
    t.onabort = () => {
      connection.close();
      no(Error("Не удалось сохранить том в браузере"));
    };
    chapters.forEach((value, n) => store.put(value, n));
  });
}
export type Hit = { line: number; snippet: string };
// Hits in the reader's own files and all chapters that have such a file.
export type Own = { hits: Record<number, Hit>; own: number[] };
export const nothing: Own = { hits: {}, own: [] };
// The reader shows the own file instead of the built-in text, so a paragraph number
// of the built-in text would point to a stranger there.
export function merge<T extends Hit>(
  book: Record<number, T>,
  { hits, own }: Own,
): Record<number, T | Hit> {
  const result: Record<number, T | Hit> = { ...book };
  for (const n of own) delete result[n];
  return { ...result, ...hits };
}
export async function localMatches(
  limit: number,
  name: string,
  keys: string[],
): Promise<Own> {
  if (!limit) return { hits: {}, own: [] };
  const connection = await db();
  const pattern = [name, ...keys]
    .filter(Boolean)
    .map((s) => s.toLowerCase().replaceAll("ё", "е"));
  const hits: Record<number, Hit> = {},
    own: number[] = [];
  return new Promise<Own>((ok, no) => {
    const t = connection.transaction("text", "readonly");
    const cursor = t
      .objectStore("text")
      .openCursor(IDBKeyRange.bound(1, limit));
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) return;
      own.push(Number(item.key));
      const parts = paragraphs(item.value);
      for (const [line, part] of parts.entries()) {
        const lower = part.toLowerCase().replaceAll("ё", "е");
        const pos = pattern
          .map((k) => lower.indexOf(k))
          .find((i) => i >= 0 && (i === 0 || !/[а-яa-z]/i.test(lower[i - 1])));
        if (pos !== undefined) {
          const start = Math.max(pos - 65, 0),
            end = pos + 100;
          hits[Number(item.key)] = {
            line,
            snippet:
              (start ? "…" : "") +
              part.slice(start, end) +
              (part.length > end ? "…" : ""),
          };
          break;
        }
      }
      item.continue();
    };
    t.oncomplete = () => {
      connection.close();
      ok({ hits, own });
    };
    t.onabort = () => {
      connection.close();
      no(t.error);
    };
  });
}
