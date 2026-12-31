import { describe, it, expect } from "vitest";
import { project } from "../server/spoiler";
import { seed } from "../server/seed";
import { schema } from "../server/schema";
import { plate } from "../shared/plate";
import {
  climbers,
  crossing,
  discoveries,
  journal,
  steps,
  uncharted,
  verdict,
  voyageLeg,
} from "../shared/model";
describe("Spoiler Engine", () => {
  it("keeps Cattleya's affiliation a rumor until she confirms it herself", () => {
    const record = (id: string, at: number) =>
      project(seed, at).records.find((r) => r.id === id);
    const early = record("a66", 563)!;
    expect(early.fields["Принадлежность"]).toMatch(/Каттлею подозревали/);
    expect(early.links.some(({ to }) => to === "g18")).toBe(false);
    expect(record("t8", 563)).toBeUndefined();
    const confirmed = record("a66", 564)!;
    expect(confirmed.fields["Принадлежность"]).toMatch(
      /^Член Аскетического Ордена Моисея/,
    );
    expect(confirmed.links).toContainEqual(
      expect.objectContaining({ to: "g18", at: 564 }),
    );
    expect(confirmed.links).toContainEqual(
      expect.objectContaining({ to: "c564", at: 564 }),
    );
    expect(record("g18", 564)?.links).toContainEqual(
      expect.objectContaining({ to: "a66", at: 564 }),
    );
    expect(record("t8", 564)?.name).toBe("Отшельник");
  });
  it("charts Sonia Sea locations as their chapters unlock, with the lost lands beyond the sea", () => {
    const record = (id: string, at: number) =>
      project(seed, at).records.find((r) => r.id === id);
    for (const [id, at] of [
      ["b60", 8],
      ["b61", 60],
      ["b62", 456],
      ["b44", 497],
      ["b63", 556],
      ["b64", 573],
      ["b65", 574],
      ["b51", 601],
      ["b50", 602],
      ["b53", 698],
    ] as const) {
      expect(record(id, at - 1)).toBeUndefined();
      expect(record(id, at)?.marker).toBeDefined();
    }
    const tingen = record("b1", 1)!;
    expect(plate.west + tingen.marker!.x * plate.width).toBeCloseTo(2180);
    const east = (id: string) => record(id, 738)!.marker!.x;
    expect(east("b50")).toBeGreaterThan(east("b47"));
    expect(east("b51")).toBeGreaterThan(east("b50"));
    expect(east("b52")).toBeGreaterThan(east("b62"));
    expect(east("b15")).toBeGreaterThan(east("b52"));
    expect(uncharted(record("b15", 738)!)).toBe(true);
    expect(record("b58", 738)?.marker).toBeUndefined();
  });
  it("starts entirely closed", () => {
    expect(project(seed, 0).records).toEqual([]);
  });
  it("reveals locations and people on confirmation", () => {
    const w = project(seed, 1);
    expect(w.records.map((r) => r.kind)).toContain("map");
    expect(w.records.map((r) => r.kind)).toContain("people");
    expect(JSON.stringify(w)).not.toMatch(
      /Мелисса|Справедливость|Бенсон|Бэклунд/,
    );
  });
  it("projects version history and never exposes end chapters", () => {
    const book = structuredClone(seed);
    book.entries[0].facts[2].until = 4;
    const [old] = project(book, 1).records;
    expect(old.fields["Занятие"]).toBe("Выпускник университета");
    expect(JSON.stringify(old)).not.toMatch(/until|собеседован|Шут/);
    const [later] = project(book, 7).records;
    expect(later.fields["Занятие"]).toContain("собеседован");
    expect(later.history.length).toBeGreaterThan(old.history.length);
    expect(project(book, 1).records[0]).toEqual(old);
  });
  it("filters images, coordinates, relationships and unpublished nodes and facts", () => {
    const book = structuredClone(seed),
      e = book.entries[0];
    e.images.push({
      at: 2,
      src: "data:image/png;base64,AAAA",
      credit: "future",
      published: true,
    });
    e.markers.push({ at: 3, x: 0.8, y: 0.9, published: true });
    e.links.push({ at: 1, label: "secret", to: "a2", published: true });
    e.facts.push({
      at: 1,
      property: "secret",
      source: "secret",
      value: "secret",
      published: false,
    });
    book.entries[1].published = false;
    const [r] = project(book, 1).records;
    expect(r.marker).toBeUndefined();
    expect(r.image).toBeUndefined();
    expect(JSON.stringify(r)).not.toMatch(/future|secret|"a2"/);
    expect(project(book, 2).records[0].image?.credit).toBe("future");
  });
  it("does not disclose an event on its occurrence date", () => {
    const book = structuredClone(seed);
    book.entries.find((e) => e.id === "c7")!.occurred = 1;
    expect(JSON.stringify(project(book, 1))).not.toContain("Основание");
    expect(project(book, 7).records.find((e) => e.id === "c7")?.occurred).toBe(
      1,
    );
  });
  it("omits chapter contents from all world projections", () => {
    const book = structuredClone(seed);
    book.chapters[0].text = "hidden text";
    expect(JSON.stringify(project(book, 213))).not.toContain("hidden text");
  });
  it("never sends future discoveries or link targets", () => {
    for (let i = 0; i < 9; i++) {
      const w = project(seed, i),
        ids = new Set(w.records.map((r) => r.id));
      for (const { record, at } of journal(w)) {
        expect(at).toBeLessThanOrEqual(i);
        for (const l of record.links) expect(ids.has(l.to)).toBe(true);
      }
    }
  });
  it("rejects invalid imports and defaults to private", () => {
    expect(schema.parse(seed)).toEqual(seed);
    const invalid = structuredClone(seed);
    invalid.entries[1].links.push({
      to: "missing",
      at: 2,
      label: "X",
      published: true,
    });
    expect(schema.safeParse(invalid).success).toBe(false);
    const e = schema.parse({
      chapters: [{ number: 1, volume: 1 }],
      entries: [
        { id: "sample", name: "test", kind: "people", source: "draft", at: 1 },
      ],
    }).entries[0];
    expect(e.published).toBe(false);
  });
});
it("keeps the production output free of seed names and server files", async () => {
  const fs = await import("node:fs");
  if (!fs.existsSync("dist/index.html")) return;
  const interfaceLabels = new Set(["Название", "Предположение"]);
  for (const item of fs.readdirSync("dist", {
    recursive: true,
    encoding: "utf8",
  })) {
    if (!/\.(js|html|css|json|map)$/.test(item)) continue;
    const text = fs.readFileSync("dist/" + item, "utf8");
    // Whole words only: a short name may be a part of an ordinary one.
    for (const e of seed.entries)
      if (
        text.includes(e.name) &&
        !(e.kind === "events" && interfaceLabels.has(e.name))
      )
        expect(text).not.toMatch(
          new RegExp(
            "(?<![а-яё])" +
              e.name.replace(/[.*+?^\${}()|[\]\\]/g, "\\$&") +
              "(?![а-яё])",
            "i",
          ),
        );
  }
});

import { initial, volumeSeed } from "../server/seed";
import { profiles } from "../server/profiles";
import { mysticPaths } from "../server/paths";
import { lore } from "../server/lore";
import { pathways } from "../server/pathways";
import { bonds } from "../server/bonds";
import { second } from "../server/second";
import { punctual } from "../server/timing";
import { localWorld, pictured, crest } from "../server/local";
import { merge } from "../src/library";
import { fortune } from "../server/fortune";
import { upgrade } from "../server/volume";
import { catalog, ranges } from "../server/volumes";
import { splitVolume } from "../src/library";
import { readBackup, writeBackup } from "../src/backup";
import type { User } from "../src/core";
it("indexes all 213 scenes and keeps chapter links unique", () => {
  const events = seed.entries.filter((e) => e.kind === "events" && e.at <= 213);
  expect(events).toHaveLength(213);
  expect(new Set(events.map((e) => e.source)).size).toBe(213);
  for (let i = 0; i < 213; i++) {
    expect(events[i].at).toBe(i + 1);
    expect(events[i].source).toEqual(seed.chapters[i].source);
    expect(events[i].source).toMatch(/11022733006234505\/\d{17}$/);
  }
});
it("migrates schema-parsed legacy markers without overwriting edited coordinates", () => {
  const old = schema.parse(initial);
  old.entries.find((e) => e.id === "b4")!.markers[0].x = 0.15;
  old.chapters[12].text = "Imported";
  old.chapters[12].source = "Local";
  const upgraded = schema.parse(upgrade(old, initial, volumeSeed));
  expect(upgraded.entries.find((e) => e.id === "b1")!.markers[0].x).toBeCloseTo(
    780 / 1350,
  );
  expect(upgraded.entries.find((e) => e.id === "b3")!.markers).toEqual([]);
  expect(upgraded.entries.find((e) => e.id === "b4")!.markers[0].x).toBe(0.15);
  expect(upgraded.chapters[12].text).toBe("Imported");
});
it("prevents premature chapter citations", () => {
  const early = project(seed, 12);
  expect(JSON.stringify(early)).not.toContain("Nighthawk");
  const after = project(seed, 13);
  expect(
    after.records
      .find((r) => r.id === "c13")
      ?.links.some((l) => l.anchor === "Nighthawk"),
  ).toBe(true);
  expect(JSON.stringify(after)).not.toContain("Килангос");
});
it("restores a backup and rejects foreign or damaged files", () => {
  const user: User = {
    current: 8,
    done: 7,
    max: 7,
    asOf: 3,
    stars: ["a1"],
    marks: { 2: 140 },
    notes: [{ id: "n", chapter: 2, at: 2, text: "Теория", to: "a1" }],
    theme: "paper",
    size: 22,
    line: 1.6,
    width: 700,
    motion: "still",
    audio: false,
    hints: true,
    news: null,
  };
  const blank = { ...user, max: 0, done: 0, notes: [], theme: "dark" };
  expect(readBackup(writeBackup(user), blank, 213)).toEqual(user);
  const damaged = (change: object) =>
    writeBackup({ ...user, ...change } as User);
  for (const raw of [
    "not json",
    "null",
    '{"max":7}',
    damaged({ max: -1 }),
    damaged({ done: 8 }),
    damaged({ asOf: "3" }),
    damaged({ notes: [{ id: "n" }] }),
  ])
    expect(() => readBackup(raw, blank, 213)).toThrow();
  expect(readBackup(damaged({ theme: "x", size: 900 }), blank, 213)).toEqual({
    ...user,
    theme: "dark",
  });
});
it("trims a backup made for a longer edition", () => {
  const user = { current: 300, done: 290, max: 290, asOf: 250 } as User;
  const next = readBackup(
    writeBackup({ ...user, stars: [], marks: {}, notes: [] } as never),
    { theme: "dark", motion: "full", size: 20, line: 1.6, width: 700 } as User,
    213,
  );
  expect(next).toMatchObject({ current: 213, done: 213, max: 213, asOf: 213 });
});
it("grows the mystic paths only with confirmed chapters", () => {
  const tree = (n: number) =>
    Object.fromEntries(
      project(seed, n)
        .records.filter((r) => r.kind === "paths")
        .map((r) => [r.id, steps(r).map((s) => s.rank + s.name)]),
    );
  expect(tree(5)).toEqual({});
  expect(tree(6)).toEqual({ p1: ["9Наблюдатель"], p2: ["9Моряк"] });
  expect(tree(74).p3).toEqual(["9Провидец"]);
  expect(tree(75).p3).toEqual(["9Провидец", "8Клоун"]);
  // The eighth rank stays unknown to the reader through the whole volume.
  expect(tree(213).p6).toEqual(["9Жрец Тайн", "7Чернокнижник"]);
  expect(Object.keys(tree(213))).toHaveLength(20);
  for (const at of [6, 22, 66, 105, 138, 199, 213])
    for (const r of project(seed, at).records) {
      if (r.kind === "paths")
        for (const s of steps(r)) expect(s.at).toBeLessThanOrEqual(at);
      if (r.kind !== "people" || !r.fields["Ступень"]) continue;
      const w = project(seed, at);
      const path = w.records.find(
        (p) => p.name === "Путь " + r.fields["Путь"],
      )!;
      const rank = Number(r.fields["Ступень"][0]);
      expect(climbers(w, path, rank).map((p) => p.id)).toContain(r.id);
      expect(steps(path).map((s) => s.rank)).toContain(rank);
    }
});
it("places the Forsaken Land in the fog from its first mention", () => {
  const find = (n: number, id: string) =>
    project(seed, n).records.find((r) => r.id === id);
  expect(find(20, "b15")).toBeUndefined();
  expect(uncharted(find(21, "b15")!)).toBe(true);
  expect(JSON.stringify(find(136, "b15"))).not.toMatch(/Серебра|b13|Соня/);
  expect(find(136, "b13")).toBeUndefined();
  const city = find(137, "b13")!;
  expect(city.marker).toBeDefined();
  expect(city.links.map((l) => l.to)).toContain("b15");
});
it("keeps a guess a guess until the chapter with the answer", () => {
  const state = (id: string, n: number) => {
    const r = project(seed, n).records.find((e) => e.id === id);
    return r && verdict(r);
  };
  expect(state("d5", 97)).toBeUndefined();
  expect(state("d5", 209)).toBe("Нет ответа");
  expect(state("d5", 210)).toBe("Есть ответ");
  expect(state("d7", 150)).toBe("Нет ответа");
  expect(state("d7", 213)).toBe("Есть предположение");
  const before = JSON.stringify(project(seed, 209));
  expect(before).not.toMatch(/поглотил потусторонние черты|маршруты Клейна/);
});
it("shows crossings only after Azik names them", () => {
  const joined = (n: number) =>
    project(seed, n)
      .records.filter((r) => r.links.some((l) => l.label === crossing))
      .map((r) => r.id)
      .sort();
  expect(joined(202)).toEqual([]);
  expect(joined(203)).toEqual(["p14", "p4", "p7"]);
});
it("connects every new record and applies the update once", () => {
  for (const e of seed.entries)
    if (/^(d|g|i|h)\d+$/.test(e.id)) expect(e.links, e.id).not.toEqual([]);
  const base = lore(mysticPaths(profiles(volumeSeed)));
  expect(lore(base)).toEqual(base);
  expect(pathways(seed)).toEqual(seed);
  expect(bonds(seed)).toEqual(seed);
  const edited = structuredClone(base);
  const mirror = edited.entries.find((e) => e.id === "i9")!;
  mirror.facts[0].value = "Моя правка";
  expect(lore(edited)).toEqual(edited);
});
it("connects every character and changes a relation in its own chapter", () => {
  const w = project(seed, 213);
  for (const r of w.records.filter((e) => e.kind === "people"))
    expect(
      r.links.some((l) => l.bond),
      r.id,
    ).toBe(true);
  const about = (n: number) =>
    project(seed, n)
      .records.find((r) => r.id === "a35")!
      .links.filter((l) => l.to === "a36")
      .map((l) => l.bond);
  expect(about(209)).toEqual(["Дело"]);
  expect(about(210)).toEqual(["Дело", "Вражда"]);
  expect(JSON.stringify(project(seed, 211))).not.toContain("цель мести");
});
it("reports only what a chapter has opened", () => {
  const { fresh, changed } = discoveries(project(seed, 210), 209);
  expect(fresh.every((r) => r.at === 210 && r.kind !== "events")).toBe(true);
  expect(changed.map((c) => c.record.id)).toContain("d5");
  expect(changed.every((c) => c.fact.at === 210)).toBe(true);
  expect(discoveries(project(seed, 209), 209)).toEqual({
    fresh: [],
    changed: [],
  });
});
it("draws one card a day for a reader", () => {
  expect(fortune("me", "2026-12-27")).toEqual(fortune("me", "2026-12-27"));
  const month = Array.from(
    { length: 28 },
    (_, i) => fortune("me", "2026-02-" + String(i + 1).padStart(2, "0")).number,
  );
  expect(new Set(month).size).toBeGreaterThan(8);
});
it("calls paths by their titles and keeps names given by the editor", () => {
  const names = seed.entries
    .filter((e) => e.kind === "paths")
    .map((e) => e.name);
  expect(names.every((n) => n.startsWith("Путь "))).toBe(true);
  expect(new Set(names).size).toBe(22);
  const [bard] = project(seed, 158).records.filter((r) => r.id === "a32");
  expect(bard.fields["Путь"]).toBe("Солнца");
  expect(bard.fields["Ступень"]).toBe("9 · Бард");
  const own = lore(mysticPaths(profiles(volumeSeed)));
  own.entries.find((e) => e.id === "p2")!.name = "Дорога бурь";
  expect(pathways(own).entries.find((e) => e.id === "p2")!.name).toBe(
    "Дорога бурь",
  );
});
it("migrates to one volume and keeps edits and used chapters", () => {
  const old = profiles(volumeSeed);
  old.chapters = Array.from(
    { length: 543 },
    (_, i) => old.chapters[i] ?? { number: i + 1, volume: 2 },
  );
  const p4 = old.entries.find((e) => e.id === "p4")!;
  p4.facts[0].value = "Моя правка";
  const next = schema.parse(mysticPaths(old));
  expect(next.chapters).toHaveLength(213);
  expect(
    next.entries.find((e) => e.id === "p4")!.facts.map((f) => f.value),
  ).toContain("Моя правка");
  expect(mysticPaths(next)).toEqual(next);
  old.chapters[219].text = "Своя глава";
  old.chapters[219].source = "Личный перевод";
  expect(mysticPaths(old).chapters).toHaveLength(220);
});
it("checks boundaries of a multi-chapter TXT", () => {
  expect([
    ...splitVolume(
      "Глава 1. Вступление\r\nРаз\r\nChapter 2\nДва\nГлава 214\nЗа пределами",
      { start: 1, end: 213 },
    ),
  ]).toEqual([
    [1, "Раз"],
    [2, "Два"],
  ]);
  expect(() =>
    splitVolume("Глава 1\nТекст\nГлава 1\nДругой текст", { start: 1, end: 2 }),
  ).toThrow();
  const next = { start: 214, end: 216 };
  expect([...splitVolume("Глава 1\nРаз\nГлава 214\nДва", next)]).toEqual([
    [214, "Два"],
  ]);
  expect(() => splitVolume("Глава 1\nРаз", next)).toThrow("214–216");
});
it("opens the next volume without touching the first one", () => {
  const book = structuredClone(seed);
  book.chapters[4].text = "Своя глава";
  book.chapters[4].source = "Личный перевод";
  book.chapters = book.chapters.slice(0, 213);
  book.entries = book.entries.filter((e) => e.kind === "events" && e.at < 5);
  for (const e of book.entries) e.links = [];
  const next = schema.parse(catalog(book, [213, 5, 3]));
  expect(next.chapters.slice(0, 213)).toEqual(book.chapters);
  expect(next.entries).toEqual(book.entries);
  expect(project(next, 214).volumes).toEqual([
    { volume: 1, start: 1, end: 213 },
    { volume: 2, start: 214, end: 218 },
    { volume: 3, start: 219, end: 221 },
  ]);
  expect(catalog(next, [213, 5, 3])).toEqual(next);
  expect(catalog(seed)).toEqual(seed);
  expect(ranges(seed.chapters).map((v) => v.end)).toEqual([213, 482, 732, 738]);
});

it("adds volume II once and keeps local edits", () => {
  const scenes = seed.entries.filter(
    (e) => e.kind === "events" && e.at > 213 && e.at <= 482,
  );
  expect(scenes.map((e) => e.at)).toEqual(
    Array.from({ length: 269 }, (_, i) => 214 + i),
  );
  expect(second(seed)).toEqual(seed);
  expect(schema.parse(seed)).toEqual(seed);
  const edited = structuredClone(seed);
  const amon = edited.entries.find((e) => e.id === "a85")!;
  amon.name = "Незнакомец";
  amon.facts[0].value = "Моя правка";
  expect(second(edited)).toEqual(edited);
  // A corrected line replaces the wrong one in an installed base.
  const wrong = structuredClone(seed);
  const guild = wrong.entries.find((e) => e.id === "g32")!;
  const title = {
    ...guild.facts[0],
    at: 427,
    property: "Название",
    value: "Орден Сумеречных Отшельников.",
  };
  guild.facts.push(title);
  expect(second(wrong)).toEqual(seed);
  // The owner of the quill has no name yet in chapter 459.
  const ince = project(seed, 459).records.find((r) => r.id === "a13")!;
  expect(ince.history.some((f) => f.at === 459)).toBe(false);
  // The first volume alone does not receive anything from the second one.
  const short = structuredClone(seed);
  short.chapters = short.chapters.slice(0, 213);
  short.entries = [];
  expect(second(short).entries).toEqual([]);
});

it("updates the third-volume catalog without exposing subsequent stops", async () => {
  const { third } = await import("../server/third");
  const old = structuredClone(seed);
  old.chapters = old.chapters.slice(0, 482);
  old.entries = old.entries.filter((entry) => entry.at <= 482);
  for (const entry of old.entries) {
    entry.facts = entry.facts.filter((fact) => fact.at <= 482);
    entry.links = entry.links.filter((link) => link.at <= 482);
  }
  const edited = old.entries.find((entry) => entry.id === "b27")!;
  edited.name = "Моя подпись на карте";
  const next = schema.parse(third(catalog(old)));
  expect(next.chapters.slice(0, 482)).toEqual(old.chapters);
  expect(next.entries.find((entry) => entry.id === edited.id)?.name).toBe(
    edited.name,
  );
  expect(third(next)).toEqual(next);
  expect(
    next.entries
      .filter((e) => e.kind === "events" && e.at >= 483)
      .map((e) => e.at),
  ).toEqual(Array.from({ length: 256 }, (_, i) => 483 + i));

  const routes = (at: number) =>
    project(next, at).records.flatMap((r) =>
      r.links
        .filter((link) => link.label === voyageLeg)
        .map((link) => [r.id, link.to, link.at]),
    );
  expect(
    project(next, 482).records.find((r) => r.id === "a1")?.fields["Псевдоним"],
  ).not.toBe("Герман Воробей");
  expect(
    project(next, 483).records.find((r) => r.id === "a1")?.fields["Псевдоним"],
  ).toBe("Герман Воробей");
  expect(routes(496)).toEqual([]);
  expect(routes(497)).toEqual([["b36", "b44", 497]]);
  expect(routes(504)).not.toContainEqual(["b44", "b45", 505]);
  expect(routes(505)).toContainEqual(["b44", "b45", 505]);
  expect(routes(516)).not.toContainEqual(["b46", "b27", 517]);
  expect(routes(517)).toContainEqual(["b46", "b27", 517]);
  expect(routes(633)).not.toContainEqual(["b50", "b57", 634]);
  expect(routes(634)).toContainEqual(["b50", "b57", 634]);
  expect(routes(647)).toContainEqual(["b57", "b52", 647]);
  expect(routes(647)).not.toContainEqual(["b50", "b52", 647]);
});
it("projects Traveler's profile changes and clues only after their chapters", () => {
  const record = (id: string, at: number) =>
    project(seed, at).records.find((r) => r.id === id);
  expect(record("a1", 663)?.fields["Ступень"]).toBe("6 · Безликий");
  expect(record("a1", 664)?.fields["Ступень"]).toBe("5 · Кукловод");
  expect(record("a1", 731)?.fields["Псевдоним"]).toBe("Герман Воробей");
  expect(record("a1", 732)?.fields["Псевдоним"]).toBe("Дуэйн Дантес");
  expect(record("a6", 592)?.fields["Ступень"]).not.toMatch(/^6 ·/);
  expect(record("a6", 594)?.fields["Ступень"]).toMatch(/^6 ·/);
  expect(record("a144", 560)).toBeUndefined();
  expect(record("a144", 561)?.fields["Роль"]).toBe("Посланница Клейна");
  expect(record("d52", 505)).toBeUndefined();
  expect(record("d52", 732)?.fields["Разгадка"]).toBeUndefined();
  expect(verdict(record("d53", 548)!)).toBe("Есть предположение");
  expect(verdict(record("d53", 549)!)).toBe("Есть ответ");
  expect(record("d54", 703)?.history.some((f) => f.at === 704)).toBe(false);
  expect(record("d54", 704)?.fields["Предположение"]).toContain("Анкевельтом");
});

it("replaces a shipped route and preserves an edited dossier", async () => {
  const { reviseTraveler } = await import("../server/traveler-upgrade");
  const old = structuredClone(seed);
  for (const chapter of old.chapters.slice(732)) chapter.volume = 3;
  const bayam = old.entries.find((r) => r.id === "b27")!;
  bayam.name = "Моя подпись на карте";
  const oravi = old.entries.find((r) => r.id === "b50")!;
  oravi.links.push({ to: "b52", at: 647, label: voyageLeg, published: true });
  const updated = schema.parse(reviseTraveler(old));
  expect(updated.entries.find((r) => r.id === "b50")?.links).not.toContainEqual(
    expect.objectContaining({ to: "b52", label: voyageLeg }),
  );
  expect(updated.entries.find((r) => r.id === "b27")?.name).toBe(bayam.name);
  expect(ranges(updated.chapters).map((v) => v.end)).toEqual([213, 482, 732, 738]);
  expect(reviseTraveler(updated)).toEqual(updated);
});
it("keeps the secrets of volume II until their chapters", () => {
  const text = (n: number) => JSON.stringify(project(seed, n));
  for (const [n, secret] of [
    [222, "Ян Райт"],
    [235, "Бейкерленд"],
    [278, "Шерон"],
    [316, "Эмлин"],
    [355, '"id":"a85"'],
    [420, "Джейсон Патрик"],
    [427, "Локхарт"],
    [427, "Сумеречных Отшельников"],
    [470, "Трисси Чик"],
  ] as const) {
    // The first chapter is where the name may appear, not where it must.
    expect(text(n - 1), secret + " " + n).not.toContain(secret);
    expect(text(482)).toContain(secret);
  }
  const klein = (n: number) =>
    project(seed, n).records.find((r) => r.id === "a1")!.fields["Ступень"];
  expect([294, 295, 450, 451].map(klein)).toEqual([
    "8 · Клоун",
    "7 · Фокусник",
    "7 · Фокусник",
    "6 · Безликий",
  ]);
  const seats = (n: number) =>
    project(seed, n).records.filter((r) => r.kind === "tarot").length;
  expect([263, 264, 310, 311, 467, 468].map(seats)).toEqual([4, 5, 5, 6, 6, 7]);
});
it("gives every person of volume II a role, a relation and a known rank", () => {
  const w = project(seed, 482);
  for (const r of w.records) {
    if (/^(d|g|i|h)\d+$/.test(r.id)) expect(r.links, r.id).not.toEqual([]);
    if (r.kind !== "people") continue;
    expect(r.fields["Роль"], r.id).toBeTruthy();
    expect(r.fields["Кратко"], r.id).toBeTruthy();
    expect(
      r.links.some((l) => l.bond),
      r.id,
    ).toBe(true);
    if (!r.fields["Ступень"]) continue;
    const path = w.records.find((p) => p.name === "Путь " + r.fields["Путь"])!;
    expect(
      steps(path).map((s) => s.rank),
      r.id,
    ).toContain(Number(r.fields["Ступень"][0]));
  }
  for (const r of w.records.filter((e) => e.kind === "mystery" && e.at > 213))
    expect(r.fields["Описание"], r.id).toBeTruthy();
});

it("calls a path by its first step until the book names it", () => {
  const name = (id: string, n: number) =>
    project(seed, n).records.find((r) => r.id === id)?.name;
  expect(name("p1", 6)).toBe("Путь Наблюдателя");
  expect(name("p2", 482)).toBe("Путь Моряка");
  expect([190, 191].map((n) => name("p7", n))).toEqual([
    "Путь Сборщика Трупов",
    "Путь Смерти",
  ]);
  expect([257, 258, 292].map((n) => name("p18", n))).toEqual([
    "Путь Преступника",
    "Путь Дьявола",
    "Путь Бездны",
  ]);
  // Titles of the handbook that these two volumes never use.
  const all = JSON.stringify(project(seed, 482));
  expect(all).not.toMatch(/Визионер|Парагон|Юстициар|Прикованн|Белой Башн/);
  expect(all).not.toMatch(/Путь (Шута|Двери|Ошибки|Повешенного|Тирана|Луны)"/);
  // A base that already has the old titles gets the names of the book.
  const old = structuredClone(seed);
  old.entries.find((e) => e.id === "p1")!.name = "Путь Визионера";
  for (const f of old.entries.find((e) => e.id === "a5")!.facts)
    if (f.property === "Путь") f.value = "Визионера";
  expect(pathways(old)).toEqual(seed);
});
it("sends a name for the text only from its own chapter", () => {
  const names = (id: string, n: number) => {
    const w = project(seed, n);
    // The files of the reader are not a part of the test.
    w.volumes = [{ volume: 1, start: 1, end: 213 }];
    return JSON.stringify(
      localWorld(w).records.find((r) => r.id === id)?.mention ?? "",
    );
  };
  for (const [id, n, secret] of [
    ["a1", 215, "Шерлок"],
    ["a37", 227, "Райт"],
    ["a48", 235, "Бейкерленд"],
    ["a56", 278, "Шерон"],
    ["a98", 420, "Джейсон"],
    ["a100", 427, "Локхарт"],
  ] as const) {
    expect(names(id, n - 1), id).not.toContain(secret);
    if (names(id, n) !== '""') expect(names(id, n), id).toContain(secret);
  }
});
it("gives a crest only after the chair is described", () => {
  const open = (id: string, n: number) => {
    const r = project(seed, n).records.find((e) => e.id === id)!;
    return pictured(id, r.kind, r.fields[crest]);
  };
  expect(["t1", "t2", "t3"].map((id) => open(id, 7))).toEqual([
    false,
    false,
    false,
  ]);
  expect(["t1", "t2", "t3"].map((id) => open(id, 58))).toEqual([
    false,
    true,
    true,
  ]);
  expect(open("t1", 100)).toBe(true);
  expect(pictured("k1", "tarot", undefined)).toBe(true);
});
it("leads from a step to the chapter of its present name", () => {
  const step = (n: number) =>
    steps(project(seed, n).records.find((r) => r.id === "p10")!)[0];
  expect(step(216)).toMatchObject({ name: "Эрудит", at: 59 });
  expect(step(217)).toMatchObject({ name: "Учёный", at: 217 });
});
it("does not mix paragraphs of two editions", () => {
  const hit = (snippet: string) => ({ line: 4, snippet });
  const built = { 3: hit("встроенный"), 4: hit("встроенный") };
  // Chapter 3 has an own file without the phrase, chapter 5 has one with it.
  expect(merge(built, { hits: { 5: hit("свой") }, own: [3, 5] })).toEqual({
    4: hit("встроенный"),
    5: hit("свой"),
  });
});
it("opens a record together with its first mention", () => {
  const first = (id: string, n: number) =>
    [n - 1, n].map((at) => project(seed, at).records.some((r) => r.id === id));
  for (const [id, n] of [
    ["a6", 5],
    ["a21", 8],
    ["a28", 62],
    ["g8", 53],
    ["g9", 28],
    ["b8", 9],
  ] as const)
    expect(first(id, n), id).toEqual([false, true]);
  const alger = project(seed, 5).records.find((r) => r.id === "a6")!;
  expect(alger.fields["Полное имя"]).toBe("Алджер Уилсон");
  expect(JSON.stringify(alger)).not.toMatch(/Повешенн|Моряк/);
  expect(punctual(seed)).toEqual(seed);
});
