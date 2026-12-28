export const kinds = [
  "people",
  "map",
  "paths",
  "mystery",
  "groups",
  "events",
  "items",
  "history",
  "tarot",
] as const;
export type Kind = (typeof kinds)[number];
export type Page =
  Kind | "home" | "reader" | "log" | "board" | "bonds" | "notes" | "settings";
export type Chapter = {
  number: number;
  volume: number;
  text?: string;
  source?: string;
  edition?: Edition;
};
export type Edition = {
  title: string;
  rows: [string, "" | "em" | "strong" | "note"][][];
  notes: string[];
  after: string[];
};
export type Fact = {
  at: number;
  property: string;
  value: string;
  until?: number;
  source: string;
  published: boolean;
};
export const bondKinds = [
  "Семья",
  "Дружба",
  "Учёба",
  "Служба",
  "Клуб Таро",
  "Вражда",
  "Дело",
  "Тайна",
] as const;
export type Bond = (typeof bondKinds)[number];
export type Link = {
  bond?: Bond;
  context?: string;
  anchor?: string;
  to: string;
  label: string;
  at: number;
  published: boolean;
};
export type Marker = { x: number; y: number; at: number; published: boolean };
export type Illustration = {
  src: string;
  at: number;
  credit: string;
  published: boolean;
};
export type Entry = {
  id: string;
  kind: Kind;
  name: string;
  at: number;
  published: boolean;
  source: string;
  facts: Fact[];
  links: Link[];
  markers: Marker[];
  images: Illustration[];
  occurred?: number;
};
export type Book = { chapters: Chapter[]; entries: Entry[] };
export type RecordView = Pick<
  Entry,
  "id" | "kind" | "name" | "at" | "source" | "occurred"
> & {
  fields: Record<string, string>;
  history: Pick<Fact, "at" | "property" | "value" | "source">[];
  links: {
    to: string;
    label: string;
    at: number;
    context?: string;
    anchor?: string;
    bond?: Bond;
  }[];
  marker?: { x: number; y: number };
  image?: {
    src: string;
    credit: string;
    url?: string;
    zoom?: number;
    x?: number;
    y?: number;
    whole?: boolean;
  };
  card?: string;
  portraitSource?: string;
  // Patterns that find this record in the text of the local edition. Each one works
  // from the chapter where the book connects this name with the record.
  mention?: [from: number, pattern: string][];
  changes: number[];
};
// A record keeps its earliest safe name. After the book names the stranger,
// the real name is shown. "Деррик" stays short, "Господин Посол" does not.
export const called = (r: Pick<RecordView, "name" | "fields">) => {
  const full = r.fields["Полное имя"];
  return full && !full.includes(r.name.split(" ")[0]) ? full : r.name;
};
export type Volume = {
  volume: number;
  start: number;
  end: number;
  // The full text of this volume lies on the reader's computer.
  local?: boolean;
  published?: boolean;
};
export type World = {
  limit: number;
  records: RecordView[];
  volumes: Volume[];
};
export const rangeOf = (volumes: Volume[], n: number) =>
  volumes.find((v) => n >= v.start && n <= v.end);
export const volumeOf = (w: World, n: number) =>
  rangeOf(w.volumes, n)?.volume || 1;
const numerals = [
  "",
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
];
export const roman = (volume: number) => numerals[volume] ?? String(volume);
export const last = (w: World) => w.volumes.at(-1)?.end || 1;
// Everything a reader would like to hear about after a chapter. Scenes are left out.
const milestones = ["Разгадка", "Ступень", "Статус"];
export function discoveries(w: World, from: number) {
  const known = w.records.filter((r) => r.kind !== "events");
  return {
    fresh: known.filter((r) => r.at > from),
    changed: known
      .filter((r) => r.at <= from)
      .flatMap((record) =>
        record.history
          .filter(
            (f) =>
              f.at > from &&
              (milestones.includes(f.property) ||
                /^Последовательность \d$/.test(f.property)),
          )
          .map((fact) => ({ record, fact })),
      ),
  };
}
export const journal = (w: World) =>
  w.records
    .flatMap((record) => record.changes.map((at) => ({ record, at })))
    .sort((a, b) => b.at - a.at);
// Places without real coordinates are drawn inside the fog and reveal nothing.
export const uncharted = (r: RecordView) =>
  r.fields["Место на карте"] === "Условное";
export const voyageLeg = "Участок маршрута";
export const crossing = "Сходятся на высших ступенях",
  possible = "Возможно, сходятся";
export const verdicts = [
  "Есть ответ",
  "Есть предположение",
  "Нет ответа",
] as const;
export const verdict = (r: RecordView) =>
  verdicts[r.fields["Разгадка"] ? 0 : r.fields["Предположение"] ? 1 : 2];
// The name of a path in the book. Before that it is called by its first step.
export const pathTitle = "Название пути";
export type Step = { rank: number; name: string; at: number; power?: string };
// Known steps of a path from the lowest rank up. Missing ranks stay missing.
export const steps = (r: RecordView): Step[] =>
  Object.entries(r.fields)
    .flatMap(([property, name]) => {
      const rank = /^Последовательность (\d)$/.exec(property)?.[1];
      if (!rank) return [];
      return {
        rank: Number(rank),
        name,
        // The chapter of the name that is shown now, not of an earlier one.
        at: r.history.filter((f) => f.property === property).at(-1)?.at ?? r.at,
        power: r.fields["Способности " + rank],
      };
    })
    .sort((a, b) => b.rank - a.rank);
export const climbers = (w: World, path: RecordView, rank: number) =>
  w.records.filter(
    (r) =>
      r.kind === "people" &&
      "Путь " + r.fields["Путь"] === path.name &&
      r.fields["Ступень"]?.startsWith(rank + " · "),
  );
export const radius = (r: RecordView) => {
  if (uncharted(r)) return 0;
  const type = r.fields["Тип"];
  if (type === "Государство")
    return r.fields["Знакомство"] === "Упомянуто" ? 212 : 275;
  if (type === "Река") return 60;
  return type === "Город" ? 106 : 86;
};
