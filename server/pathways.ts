import { pathTitle, type Book } from "../shared/model.ts";
import { editor } from "./edit.ts";

// A path is called by its first step until the book itself gives it a name.
// "taken" is the title of the official handbook that earlier versions showed at once.
const titles: [
  id: string,
  first: string,
  name: string,
  taken: string,
  known?: [at: number, title: string],
][] = [
  ["p1", "Наблюдатель", "Наблюдателя", "Визионера"],
  ["p2", "Моряк", "Моряка", "Тирана"],
  ["p3", "Провидец", "Провидца", "Шута"],
  ["p4", "Бессонный", "Бессонного", "Тьмы", [203, "Вечной Ночи"]],
  ["p5", "Ассасин", "Ассасина", "Демонессы", [125, "Демонессы"]],
  ["p6", "Жрец Тайн", "Жреца Тайн", "Отшельника"],
  ["p7", "Сборщик Трупов", "Сборщика Трупов", "Смерти", [191, "Смерти"]],
  ["p8", "Ученик", "Ученика", "Двери"],
  ["p9", "Мародёр", "Мародёра", "Ошибки"],
  ["p10", "Эрудит", "Эрудита", "Парагона"],
  ["p11", "Монстр", "Монстра", "Колеса Фортуны"],
  ["p12", "Проситель Тайн", "Просителя Тайн", "Повешенного"],
  ["p13", "Арбитр", "Арбитра", "Юстициара"],
  ["p14", "Воин", "Воина", "Сумеречного Великана", [138, "Великана"]],
  ["p15", "Бард", "Барда", "Солнца", [140, "Солнца"]],
  [
    "p16",
    "Адвокат",
    "Адвоката",
    "Чёрного Императора",
    [200, "Тёмного Императора"],
  ],
  ["p17", "Охотник", "Охотника", "Красного Жреца"],
  ["p18", "Преступник", "Преступника", "Бездны"],
  ["p19", "Заключённый", "Заключённого", "Прикованного"],
  ["p20", "Чтец", "Чтеца", "Белой Башни"],
  ["p21", "Аптекарь", "Аптекаря", "Луны"],
  ["p22", "Фермер", "Фермера", "Матери"],
];
const groups: [
  id: string,
  property: string,
  old: string,
  taken: string,
  value: string,
][] = [
  ["g12", "Путь", "Моряк", "Тирана. Начинается с Моряка", "Моряка"],
  [
    "g13",
    "Путь",
    "Эрудит. Относительно полный путь Жреца Тайн.",
    "Парагона, начинается с Эрудита. Есть и относительно полный путь Отшельника",
    "Эрудита. Есть и относительно полный путь Жреца Тайн",
  ],
  [
    "g14",
    "Путь",
    "Бард",
    "Солнца. Начинается с Барда",
    "Солнца. Начинается с Барда",
  ],
  ["g19", "Путь", "Чтец", "Белой Башни. Начинается с Чтеца", "Чтеца"],
  [
    "g17",
    "Пути",
    "Ученик и Ассасин",
    "Двери и Демонессы",
    "Ученика и Ассасина",
  ],
  [
    "g18",
    "Путь",
    "Жрец Тайн",
    "Отшельника. Начинается со Жреца Тайн",
    "Жреца Тайн",
  ],
];
export function pathways(input: Book): Book {
  const data = structuredClone(input);
  const { index, fact, drop } = editor(data);
  const rename = (id: string, property: string, old: string, value: string) => {
    for (const f of index.get(id)?.facts ?? [])
      if (f.property === property && f.value === old) f.value = value;
  };
  for (const [id, first, name, taken, known] of titles) {
    const path = index.get(id);
    if (path?.kind === "paths") {
      if ([first, "Путь " + taken].includes(path.name))
        path.name = "Путь " + name;
      if (known) fact(path, known[0], pathTitle, "Путь " + known[1]);
    }
    for (const e of data.entries)
      if (e.kind === "people")
        for (const old of [first, taken]) rename(e.id, "Путь", old, name);
  }
  for (const [id, property, old, taken, value] of groups)
    for (const was of [old, taken]) rename(id, property, was, value);
  rename(
    "p15",
    "Описание",
    "Путь Солнца. Полные формулы первых ступеней Клейн получает во время гадания.",
    "Полные формулы первых ступеней Клейн получает во время гадания.",
  );
  fact(
    index.get("p15"),
    140,
    "Ещё одна ступень",
    "Священник Света. Клейн не знает, шестая она или пятая.",
  );
  fact(index.get("p3"), 100, "Кому известен", "Тайный Орден · семья Антигон");

  // Chapter 58 shows the backs of the chairs earlier than was noted before.
  drop(index.get("t2"), 144, "Символ кресла", "Дракон");
  fact(index.get("t2"), 58, "Символ кресла", "Дракон");
  fact(index.get("t3"), 58, "Символ кресла", "Буря");
  fact(
    index.get("t1"),
    100,
    "Символ кресла",
    "Глаз без зрачка и искривлённые линии",
  );
  fact(
    index.get("a6"),
    58,
    "Наблюдение Клейна",
    "Аура стала насыщеннее, чем раньше. Возможно, это новый уровень.",
  );
  return data;
}
