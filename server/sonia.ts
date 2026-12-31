import type { Book } from "../shared/model.ts";
import { plate } from "../shared/plate.ts";
import { addVolumeContent } from "./second.ts";
import { editor } from "./edit.ts";

// Positions follow the regional and world plates, aligned with the existing
// coastline. The eastern land and the city inside it are still conjecture.
const positions: [string, number, number][] = [
  ["b13", 3286, 625],
  ["b15", 3180, 508],
  ["b27", 2393, 813],
  ["b36", 2216, 664],
  ["b39", 2485, 587],
  ["b44", 2246, 723],
  ["b45", 2258, 747],
  ["b46", 2302, 790],
  ["b47", 2392, 775],
  ["b48", 2452, 800],
  ["b50", 2494, 744],
  ["b51", 2614, 760],
  ["b52", 2815, 639],
  ["b53", 2366, 646],
  ["b54", 2415, 824],
  ["b57", 2642, 682],
  ["b59", 2293, 595],
  ["b60", 2221, 675],
  ["b61", 2423, 450],
  ["b62", 2574, 631],
  ["b63", 2512, 687],
  ["b64", 2358, 809],
  ["b65", 2344, 865],
  ["b66", 2321, 480],
];

// First named in the supplied edition. Long Tail has no verified name in I–III.
export function sonia(input: Book): Book {
  const book = structuredClone(input);
  const { advance } = editor(book);
  advance("b36", 404, 8);
  advance("b39", 221, 5);
  const { entries, chapters } = addVolumeContent(book, {
    retired: [],
    markers: [],
    ranks: [],
    scenes: [],
    entries: [
      ["b60", "map", 8, "Дубовый остров"],
      ["b61", "map", 60, "Остров Соня"],
      ["b62", "map", 456, "Гаргас"],
      ["b63", "map", 556, "Остров Динос"],
      ["b64", "map", 573, "Остров Галагос"],
      ["b65", "map", 574, "Остров Дилинус"],
      ["b66", "map", 490, "Роллс"],
    ],
    facts: [
      ["b36", 8, "Тип", "Порт"],
      [
        "b36",
        8,
        "Описание",
        "Гавань, у которой расположена база королевского флота.",
      ],
      ["b39", 5, "Тип", "Море"],
      [
        "b39",
        5,
        "Описание",
        "В море Соня показан парусный корабль, который идёт через шторм.",
      ],
      ["b60", 8, "Тип", "Остров"],
      [
        "b60",
        8,
        "Описание",
        "На Дубовом острове у гавани Притц находится база королевского флота.",
      ],
      ["b61", 60, "Тип", "Остров"],
      [
        "b61",
        60,
        "Описание",
        "Остров в море Соня. Элджер рассказывает о корабле, который плавал в его окрестностях.",
      ],
      ["b62", 456, "Тип", "Остров"],
      [
        "b62",
        456,
        "Описание",
        "Рыбаки острова Гаргас рассказывают, что видели корабль в шторме.",
      ],
      ["b62", 490, "Тип", "Архипелаг"],
      ["b63", 556, "Тип", "Остров"],
      ["b63", 556, "Описание", "На острове Динос находится Сонный собор."],
      ["b64", 573, "Тип", "Остров"],
      ["b64", 573, "Описание", "Из Баяма можно купить билет до Галагоса."],
      ["b65", 574, "Тип", "Остров"],
      [
        "b65",
        574,
        "Описание",
        "Герман предлагает купить билеты до острова Дилинус.",
      ],
      ["b66", 490, "Тип", "Порт"],
      ["b66", 490, "Описание", "Город на восточном побережье Фейсака."],
    ],
    ties: [
      ["c5", "b39", 5, "Упоминание", "Первое упоминание"],
      ["c8", "b36", 8, "Упоминание", "Первое упоминание"],
      ["c8", "b60", 8, "Упоминание", "Первое упоминание"],
      ["c60", "b61", 60, "Упоминание", "Первое упоминание"],
      ["c456", "b62", 456, "Упоминание", "Первое упоминание"],
      ["c556", "b63", 556, "Упоминание", "Первое упоминание"],
      ["c573", "b64", 573, "Упоминание", "Первое упоминание"],
      ["c574", "b65", 574, "Упоминание", "Первое упоминание"],
      ["c490", "b66", 490, "Упоминание", "Первое упоминание"],
      ["b47", "b64", 573, "Остров", "Архипелаг"],
      ["b57", "b62", 634, "Архипелаг", "Столица"],
    ],
  });
  const pins = new Map(positions.map(([id, x, y]) => [id, { x, y }]));
  const defaults = new Map([
    ["b13", { x: 0.9, y: 0.48 }],
    ["b15", { x: 0.915, y: 0.35 }],
    ["b39", { x: (2470 - 1400) / 1350, y: (600 - 100) / 900 }],
  ]);
  for (const entry of entries) {
    const target = pins.get(entry.id);
    const previous = defaults.get(entry.id);
    const x = target && (target.x - plate.west) / plate.width;
    const y = target && (target.y - plate.north) / plate.height;
    if (x !== undefined && y !== undefined && !entry.markers.length) {
      entry.markers.push({ x, y, at: entry.at, published: true });
      continue;
    }
    for (const marker of entry.markers) {
      const defaultChapter = entry.id === "b39" ? 221 : entry.at;
      if (
        x !== undefined &&
        y !== undefined &&
        previous &&
        marker.at === defaultChapter &&
        marker.x === previous.x &&
        marker.y === previous.y
      ) {
        marker.x = x;
        marker.y = y;
        marker.at = entry.at;
      } else {
        // Preserve the geographic position of every existing marker on the wider plate.
        marker.x *= 1350 / plate.width;
      }
    }
  }
  return { entries, chapters };
}
