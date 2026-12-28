import { isDeepStrictEqual } from "node:util";
import { readFileSync } from "node:fs";
import type { Book, Entry, Kind } from "../shared/model.ts";
import { lengths } from "./volumes.ts";

const lines = (name: string) =>
  readFileSync(new URL(name, import.meta.url), "utf8")
    .trimEnd()
    .split(/\r?\n/)
    .map((s) => s.split("\t"));
const chapters = lines("./volume1.tsv");
const references = lines("./references.tsv");
if (
  chapters.length !== lengths[0] ||
  chapters.some(([n, id], i) => Number(n) !== i + 1 || !/^\d{17}$/.test(id))
)
  throw Error("Некорректный индекс первого тома");
export const official = (n: number) =>
  chapters[n - 1]
    ? "https://www.webnovel.com/book/11022733006234505/" + chapters[n - 1][1]
    : undefined;
// Later volumes have no index of the original, a record names its chapter instead.
export function cite(n: number) {
  let volume = 1,
    end = 0;
  for (const size of lengths) if (n > (end += size)) volume++;
  return official(n) ?? "Том " + volume + ", глава " + n;
}
// Fan atlas Plate I. Crop 1400 × 100 to 2750 × 1000, north at top.
export function locate(x: number, y: number, at: number) {
  return { x: (x - 1400) / 1350, y: (y - 100) / 900, published: true, at };
}
export function extendVolume(base: Book): Book {
  const { chapters: catalog, entries } = structuredClone(base);
  for (const c of catalog)
    if (official(c.number) && !c.text) c.source = official(c.number);
  const byId = new Map(entries.map((r) => [r.id, r]));
  function create(
    id: string,
    kind: Kind,
    at: number,
    name: string,
    description: string,
  ) {
    const entry: Entry = {
      id,
      kind,
      at,
      name,
      source: official(at)!,
      published: true,
      facts: [],
      links: [],
      markers: [],
      images: [],
    };
    entries.push(entry);
    byId.set(id, entry);
    fact(id, at, "Описание", description);
    return entry;
  }
  function fact(id: string, at: number, property: string, value: string) {
    byId.get(id)!.facts.push({
      at,
      property,
      value,
      source: official(at)!,
      published: true,
    });
  }
  function link(
    id: string,
    to: string,
    at: number,
    label: string,
    anchor?: string,
  ) {
    const links = byId.get(id)!.links;
    const prev = links.find((l) => l.to === to && l.at === at);
    if (prev) {
      if (anchor) prev.anchor = anchor;
      return;
    }
    links.push({
      to,
      at,
      label,
      published: true,
      ...(anchor ? { anchor } : {}),
    });
  }
  const anchors = new Map<string, string>();
  for (const [id, n, key, kind, name, info, x, y, type] of references) {
    anchors.set(id, key);
    if (!kind) continue;
    const e = create(id, kind as Kind, +n, name, info);
    if (type && x && y) {
      e.markers.push(locate(+x, +y, +n));
      fact(id, +n, "Тип", type);
      fact(id, +n, "Знакомство", "Упомянуто");
    }
  }
  for (const [id, x, y] of [
    ["b1", 2180, 560],
    ["b2", 2108, 624],
    ["b4", 2214, 612],
  ] as const) {
    const e = byId.get(id)!;
    e.markers = [locate(x, y, e.at)];
  }
  byId.get("b3")!.markers = [];
  for (const [n, , name, info, hits] of chapters) {
    const id = "c" + n;
    if (!byId.has(id)) create(id, "events", +n, name, info);
    for (const to of hits?.trim().split(" ").filter(Boolean) ?? []) {
      link(id, to, +n, "Упоминание", anchors.get(to));
    }
  }
  for (const [to, n, description] of lines("./contexts.tsv")) {
    const mention = byId.get("c" + n)!.links.find((l) => l.to === to);
    if (!mention) throw Error("Missing citation " + to + " " + n);
    mention.context = description;
  }
  fact("a6", 8, "Полное имя", "Алджер Уилсон");
  fact("a9", 13, "Служба", "Ночные Ястребы");
  fact("a16", 97, "Полное имя", "Леонард Митчелл");
  fact("a32", 139, "Полное имя", "Деррик Берг");
  fact("a32", 158, "Псевдоним", "Солнце");
  fact("a1", 57, "Путь", "Провидец");
  fact("p3", 78, "Следующая ступень", "Клоун");
  fact("p3", 166, "Последовательность 8", "Клоун");
  fact("p5", 66, "Последовательность 8", "Подстрекатель");
  fact("a1", 201, "Ступень", "Клоун");
  fact(
    "g11",
    60,
    "История",
    "Алджер относит историю семьи к временам до Четвёртой эпохи.",
  );
  fact("a15", 151, "Гипотеза", "Азик предполагает, что живёт уже очень долго.");
  fact("a15", 179, "Местоположение", "Бэклунд");
  fact("a13", 213, "Местоположение", "Бэклунд");
  fact(
    "g1",
    143,
    "Интерес",
    "Клейн задумывается об отношении церкви к пути Провидца.",
  );
  fact(
    "i4",
    161,
    "Свойство",
    "В соборе Морса команда следит за продолжительностью очищающего воздействия.",
  );
  for (const [a, b, n, rel, back] of [
    ["a9", "g2", 13, "Служит в команде", "Участник"],
    ["g2", "g1", 13, "Принадлежность", "Команда"],
    ["a9", "g3", 17, "Приглашает в компанию", "Сотрудник"],
    ["b11", "g3", 17, "Упомянуто в конторе", "Место дежурства"],
    ["b12", "b11", 211, "В подвале", "Расположение"],
    ["b12", "b1", 31, "Город", "Собор"],
    ["b14", "b1", 30, "Город", "Улица"],
    ["g4", "b1", 48, "Город", "Клуб"],
    ["a1", "p3", 57, "Путь", "Провидец"],
    ["a5", "a21", 64, "Собака", "Хозяйка"],
    ["a32", "b13", 137, "Место", "Житель"],
    ["a32", "t4", 158, "Клуб Таро", "Участник"],
    ["a15", "b4", 179, "Местоположение", "В городе"],
    ["a13", "b4", 213, "Местоположение", "В городе"],
    ["g10", "t1", 7, "Участник", "Собрания"],
    ["g10", "t2", 7, "Участница", "Собрания"],
    ["g10", "t3", 7, "Участник", "Собрания"],
    ["g10", "t4", 158, "Участник", "Собрания"],
  ] as const) {
    link(a, b, n, rel);
    link(b, a, n, back);
  }
  return { entries, chapters: catalog };
}

// Upgrade only the original records and preserve local edits and custom IDs.
export function upgrade(old: Book, initial: Book, latest: Book): Book {
  const data = structuredClone(old);
  const original = new Map(initial.entries.map((e) => [e.id, e]));
  const index = new Map(data.entries.map((e) => [e.id, e]));
  const same = isDeepStrictEqual;
  for (const fresh of latest.entries) {
    const before = original.get(fresh.id),
      current = index.get(fresh.id);
    if (!before) {
      if (current)
        throw Error("Совпадение ID с локальной записью: " + fresh.id);
      data.entries.push(fresh);
    } else if (current) {
      if (same(before.markers, current.markers))
        current.markers = fresh.markers;
      for (const f of fresh.facts.slice(before.facts.length)) {
        if (
          !current.facts.some(
            (old) => old.at === f.at && old.property === f.property,
          )
        )
          current.facts.push(f);
      }
      for (const l of fresh.links) {
        const found = current.links.find(
          (prev) => prev.to === l.to && prev.at === l.at,
        );
        if (!found) current.links.push(l);
        else if (l.anchor) {
          found.anchor = l.anchor;
          found.context = l.context;
        }
      }
    }
  }
  for (const c of data.chapters)
    if (!c.text && !c.source && official(c.number))
      c.source = official(c.number);
  const ids = new Map(data.entries.map((e) => [e.id, e.at]));
  for (const e of data.entries)
    e.links = e.links.filter((l) => (ids.get(l.to) ?? Infinity) <= l.at);
  return data;
}
