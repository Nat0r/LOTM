import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Request } from "express";
import { z } from "zod";
import {
  rangeOf,
  type Edition,
  type RecordView,
  type Volume,
  type World,
} from "../shared/model.ts";
import { travelerNames } from "./third.ts";
import { portraitSources } from "./portrait-sources.ts";
import { travelerEnd } from "./volumes.ts";

// Public material is installed separately from the reader's own files.
const publishedDir = process.env.PUBLISHED_CONTENT_DIR || "data/published";
// SECURE_COOKIE means an HTTPS proxy, whose requests can look like local ones.
const localOnly =
  (process.env.HOST || "127.0.0.1") === "127.0.0.1" &&
  process.env.SECURE_COOKIE !== "1" &&
  process.env.DB_PATH !== ":memory:" &&
  process.env.LOCAL_LIBRARY !== "0";
export function onDevice(req: Request) {
  return (
    localOnly &&
    ["127.0.0.1", "localhost"].includes(req.hostname) &&
    req.socket.remoteAddress === "127.0.0.1" &&
    !req.headers["x-forwarded-for"] &&
    !req.headers.forwarded &&
    req.get("sec-fetch-site") !== "cross-site"
  );
}
// Re-read a file after it changes so an import does not need a server restart.
function watched<T>(file: string, fallback: T): () => T {
  let stamp = 0,
    value = fallback;
  return () => {
    const info = statSync(file, { throwIfNoEntry: false });
    if (!info) {
      stamp = 0;
      value = fallback;
    } else if (info.mtimeMs !== stamp) {
      stamp = info.mtimeMs;
      try {
        value = JSON.parse(readFileSync(file, "utf8"));
      } catch (err) {
        console.error("Не удалось прочитать " + file, err);
      }
    }
    return value;
  };
}
// One file per volume. Its chapters go in order, without their numbers.
const shelf = new Map<number, () => Edition[]>();
const editionsForPublication = new Map<number, () => unknown>();
const travelerPublication = watched<unknown>(
  fileURLToPath(new URL("./editions/volume-3.json", import.meta.url)),
  null,
);
const chapterFormat = z
  .object({
    title: z.string().min(1).max(400),
    rows: z
      .array(
        z.array(z.tuple([z.string(), z.enum(["", "em", "strong", "note"])])),
      )
      .min(1),
    notes: z.array(z.string()),
    after: z.array(z.string()),
  })
  .refine(({ rows, notes }) =>
    rows.every(
      (row) =>
        row.length > 0 &&
        row.every(
          ([value, style]) =>
            style !== "note" ||
            (/^[1-9]\d*$/.test(value) && Number(value) <= notes.length),
        ),
    ),
  );
const publicationFormat = z.object({
  start: z.number().int().positive(),
  source: z.string().trim().min(1).max(400),
  chapters: z.array(chapterFormat),
});
type Publication = z.infer<typeof publicationFormat>;
const validatedPublications = new WeakMap<object, Publication | null>();
function publicationFile(volume: number) {
  if (!editionsForPublication.has(volume))
    editionsForPublication.set(
      volume,
      watched<unknown>(join(publishedDir, "volume-" + volume + ".json"), null),
    );
  return editionsForPublication.get(volume)!();
}
function verifiedPublication(file: unknown, volume: number) {
  if (!file || typeof file !== "object") return;
  if (!validatedPublications.has(file)) {
    const parsed = publicationFormat.safeParse(file);
    validatedPublications.set(file, parsed.success ? parsed.data : null);
    if (!parsed.success)
      console.error("Некорректный файл опубликованного тома " + volume);
  }
  return validatedPublications.get(file);
}
// Older installations shipped chapters 483–738 as one file. Keep its absolute
// chapter numbers when reading either side of the canonical volume boundary.
function oldTravelerSlice<T>(list: T[], { volume, start, end }: Volume) {
  if (list.length !== 256) return [];
  if (volume === 3 && start === 483 && end === travelerEnd)
    return list.slice(0, travelerEnd - 482);
  if (volume === 4 && start === travelerEnd + 1 && end <= 738)
    return list.slice(start - 483, end - 482);
  return [];
}
function publication(v: Volume) {
  const { volume, start, end } = v;
  const result = verifiedPublication(publicationFile(volume), volume);
  if (
    result &&
    result.start === start &&
    result.chapters.length === end - start + 1
  )
    return result;
  if (volume !== 3 && volume !== 4) return;
  for (const file of [publicationFile(3), travelerPublication()]) {
    const legacy = verifiedPublication(file, 3);
    if (legacy?.start !== 483) continue;
    const chapters = oldTravelerSlice(legacy.chapters, v);
    if (chapters.length) return { start, source: legacy.source, chapters };
  }
}
function personalFile(volume: number) {
  if (!shelf.has(volume))
    shelf.set(volume, watched("data/volume-" + volume + ".json", []));
  return shelf.get(volume)!();
}
function personalEditions(v: Volume) {
  if (!localOnly) return [];
  const list = personalFile(v.volume);
  // A file of another length would shift the chapters, so it is not used.
  if (list.length === v.end - v.start + 1) return list;
  if (v.volume === 3 || v.volume === 4)
    return oldTravelerSlice(personalFile(3), v);
  return [];
}
function editions(v: Volume, personal: boolean) {
  const local = personal ? personalEditions(v) : [];
  return local.length ? local : (publication(v)?.chapters ?? []);
}
export function edition(volumes: Volume[], n: number, personal = true) {
  const v = rangeOf(volumes, n);
  return v && editions(v, personal)[n - v.start];
}
export function publishedSource(
  volumes: Volume[],
  n: number,
  personal: boolean,
) {
  const v = rangeOf(volumes, n);
  if (v && !(personal && personalEditions(v).length))
    return publication(v)?.source;
}
const plain = new WeakMap<Edition, string[]>();
export const rowsOf = paragraphs;
function paragraphs(c: Edition) {
  let list = plain.get(c);
  if (!list) {
    list = c.rows.map((row) =>
      row.map(([s, k]) => (k === "note" ? "" : s)).join(""),
    );
    plain.set(c, list);
  }
  return list;
}
// Chapters with available text in reading order.
function pages(volumes: Volume[], from: number, to: number, personal: boolean) {
  return volumes
    .filter((v) => v.end >= from && v.start <= to)
    .flatMap((v) =>
      editions(v, personal).map((c, i) => ({ n: v.start + i, c })),
    )
    .filter(({ n }) => n >= from && n <= to)
    .map(({ n, c }) => ({ n, text: paragraphs(c) }));
}
type Picture = {
  format: "png" | "jpeg" | "webp";
  url?: string;
  whole?: boolean;
  credit: string;
  zoom: number;
  x: number;
  y: number;
};
const pictures = watched<Record<string, Picture>>(
  "data/portraits/index.json",
  {},
);
const publicPictures = watched<Record<string, unknown>>(
  join(publishedDir, "portraits", "index.json"),
  {},
);
const bundledPictures = watched<Record<string, unknown>>(
  "gallery/index.json",
  {},
);
const publicPicture = z.object({
  at: z.number().int().nonnegative(),
  format: z.enum(["png", "jpeg", "webp"]),
  credit: z.string().trim().min(1).max(400),
  url: z.url({ protocol: /^https$/ }).optional(),
  zoom: z.number().min(1).max(5).default(1),
  x: z.number().min(0).max(100).default(50),
  y: z.number().min(0).max(100).default(35),
  whole: z.boolean().optional(),
});
function picture(
  id: string,
  limit: number,
  personal: boolean,
  local: Record<string, Picture> = personal && localOnly ? pictures() : {},
  shared = publicPictures(),
  bundled = bundledPictures(),
) {
  if (!/^[a-z]\d+$/.test(id)) return;
  const own = local?.[id];
  if (own && ["jpeg", "png", "webp"].includes(own.format)) {
    const file = join("data/portraits", id + "." + own.format);
    if (statSync(file, { throwIfNoEntry: false })?.isFile())
      return { entry: own, file };
  }
  // An owner-installed version can have a later reveal than the bundled art.
  const overridden = shared?.[id] !== undefined;
  const source = overridden ? shared[id] : bundled?.[id];
  if (!source) return;
  const sharedEntry = publicPicture.safeParse(source);
  if (!sharedEntry.success || sharedEntry.data.at > limit) return;
  const entry = sharedEntry.data;
  const directory = overridden ? join(publishedDir, "portraits") : "gallery";
  const file = join(directory, id + "." + entry.format);
  if (statSync(file, { throwIfNoEntry: false })?.isFile())
    return { entry, file };
}
// A crest on a chair is shown only after the book describes it. The card of the same
// guest ("k") is another picture and comes with the guest.
export const crest = "Символ кресла";
export const pictured = (id: string, kind: string, described: unknown) =>
  kind !== "tarot" || id.startsWith("k") || !!described;
export function portrait(id: string, limit: number, personal = true) {
  const asset = picture(id, limit, personal);
  if (!asset) return;
  return {
    format: asset.entry.format,
    bytes: readFileSync(asset.file),
  };
}
const terms: Record<string, string> = {
  Килангос: "Квилангос",
  Глейнта: "Глейни",
  Глейнт: "Глейни",
  Бэклунд: "Баклунд",
  Гавейн: "Гавэйн",
  Алджер: "Элджер",
  Шэрон: "Шарон",
  Розелль: "Розель",
  Розелля: "Розеля",
  Розеллю: "Розелю",
  Розеллем: "Розелем",
  Мегоз: "Мегоуз",
  Дакстер: "Декстер",
  Сезимир: "Цезимир",
  "на Хаус-стрит": "на улице Хоус",
  "На Хаус-стрит": "На улице Хоус",
  "Хаус-стрит": "Улица Хоус",
  Наблюдател: "Зрител",
  Карающие: "Уполномоченные Каратели",
};
function translate(text: string) {
  for (const [a, b] of Object.entries(terms)) text = text.replaceAll(a, b);
  return text;
}
export function localWorld(w: World, personal = true) {
  for (const v of w.volumes) {
    if (personal && personalEditions(v).length) v.local = true;
    if (publication(v)) v.published = true;
  }
  const texts = w.volumes.some(
    (v) => v.start <= w.limit && (v.local || v.published),
  );
  const gallery = personal && localOnly ? pictures() : {};
  const shared = publicPictures();
  const bundled = bundledPictures();
  for (const r of w.records) {
    if (texts && (aliases[r.id] || travelerNames.has(r.id)))
      r.mention = named(r.id)
        .filter(([from]) => from <= w.limit)
        .map(([from, alias]) => [from, inflected(alias)]);
    if (texts) {
      r.name = translate(r.name);
      for (const [k, v] of Object.entries(r.fields)) r.fields[k] = translate(v);
      for (const f of r.history) f.value = translate(f.value);
      for (const l of r.links) {
        l.label = translate(l.label);
        if (l.context) l.context = translate(l.context);
      }
    }
    const img = picture(
      r.id,
      w.limit,
      personal,
      gallery,
      shared,
      bundled,
    )?.entry;
    if (r.kind === "tarot") {
      const cardId = r.id.replace("t", "k");
      if (picture(cardId, w.limit, personal, gallery, shared, bundled))
        r.card = "/api/portrait/" + cardId;
    }
    const early = !pictured(r.id, r.kind, r.fields[crest]);
    if (!r.image && img && !early) {
      const { url, credit, x, y, zoom, whole } = img;
      const src = "/api/portrait/" + r.id;
      r.image = { src, credit, url, x, y, zoom, whole };
    }
    const source = r.kind === "people" && portraitSources.get(r.id);
    if (!r.image && source && source[0] <= w.limit)
      r.portraitSource = "https://lordofmysteries.wiki.gg/images/" + source[1];
  }
  return w;
}
// A plain line works in every chapter. A name that the book connects with the record
// later stands with its chapter: neither the client nor an earlier text gets it.
type Alias = string | [from: number, alias: string][];
const named = (id: string): [from: number, alias: string][] => {
  const alias = aliases[id];
  const existing: [number, string][] =
    typeof alias === "string" ? [[1, alias]] : (alias ?? []);
  return [...existing, ...(travelerNames.get(id) ?? [])];
};
const aliases: Record<string, Alias> = {
  a1: [
    [1, "Клейн"],
    [215, "Шерлок|Мориарти"],
  ],
  a2: "Чжоу Минжуй|Чжоу Минжу",
  a3: "Бенсон",
  a4: "Мелисс",
  a5: "Одри",
  a6: "Элджер|Алджер",
  a8: "Уэлч",
  a9: "Данн",
  a10: "Дейли",
  a11: "Розанн",
  a12: "Нил",
  a13: "Зангвилл",
  a14: "Розел|Розелл",
  a15: "Азик",
  a16: "Леонард",
  a17: "Фрай|Фра",
  a18: "Бибер",
  a19: "Анжелик",
  a20: "Анн",
  a21: "Сьюзи",
  a22: "Элизабет",
  a23: "Гавэйн|Гавейн",
  a24: "Арапис",
  a25: "Глейни|Глейнт|Глайнт",
  a26: "Форс|Фос Уолл",
  a27: "Сио",
  a28: "Ланевус",
  a29: "Мегоуз|Мегоз",
  a30: "Гудериан|Декстер|Дэкстер",
  a31: "Трисси",
  a32: "Деррик",
  a33: "Квилангос|Цилан|Килангос",
  a34: "Крестет|Цезимир",
  a35: "Мейнард",
  a36: "Шарон",
  b1: "Тинген",
  b2: "Лоэн|Лоен",
  b4: "Баклунд|Бэклунд",
  b5: "Фейнапоттер",
  b6: "Фейсак",
  b7: "Интис",
  b8: "Хорнакис",
  b9: "Тассок|Туссок",
  b11: "[Вв]рат[а-я]* Чанис",
  b12: "[Сс]обор[а-я]* Святой Селен",
  b13: "Город[а-я]* Серебр",
  b14: "улиц[а-я]+ Нарцисс|Даффодил",
  b15: "(?:Забыт|Покинут)[а-я]+ (?:Богами )?Зем[а-я]+(?: Богов)?|[Зз]ем[а-я]+, забыт[а-я]+ [Бб]ог",
  g1: "Церк[а-я]+ (?:Богини )?Вечной Ноч",
  g2: "Ночн[а-я]+ Ястреб",
  g3: "Терновник",
  g4: "Гадальн[а-я]+ [Кк]луб|Клуб[а-я]* [Гг]адани",
  g5: "Психологическ[а-я]+ Алхимик|Алхимик[а-я]* Психолог",
  g6: "Уполномоченн[а-я]+ Карател",
  g7: "Разум[а-я]* Машин|Механизм[а-я]* Коллективного Разум",
  g8: "[Оо]рден[а-я]* Аврор",
  g9: "[Тт]айн[а-я]+ [Оо]рден",
  g10: "Клуб[а-я]* Таро",
  g11: "семь[а-яё]+ Антигон",
  g12: "Церк[а-я]+ Повелителя (?:Бурь|Штормов)",
  g13: "Церк[а-я]+ Бога (?:Пара и Машин|Мастерств)",
  g14: "Церк[а-я]+ Вечного П[а-я]+ Солнц",
  g15: "Церк[а-я]+ Бога (?:Битв|Войн)",
  g16: "Сект[а-я]+ Демонесс",
  g17: "Орден[а-я]* Теософи",
  g18: "Аскетическ[а-я]+ Орден[а-я]* Моисе",
  g19: "Церк[а-я]+ Бога Знани[а-я]+ и Мудрост",
  i2: "0-08",
  i3: "2-049",
  i4: "3-0782",
  i5: "медн[а-я]+ свист(?:ок|к)",
  i6: "(?:[Аа]мулет|[Шш]арм)[а-я]* Пылающего Солнц",
  i7: "(?:дневник|тетрад)[а-я]* семьи Антигон",
  i8: "Ползуч[а-я]+ [Гг]олод",
  i9: "3-0271|[Сс]пиритическ[а-я]+ [Зз]еркал",
  i10: "прах[а-я]* [Сс]вятой Селен",
  i11: "[Пп]охитител[а-я]* [Кк]ровеносных [Сс]осуд",
  i12: "3-0625|Кукл[а-я]+ Несчасть",
  i14: "Син[а-я]+ Мстител",
  a37: [
    [222, "Ян"],
    [227, "Ян[а-я]* Райт"],
  ],
  a38: "Стелин|Старлинг|Миссис Саммер",
  a39: "Люк|Мистер[а-я]* Саммер",
  a40: "Юрген|Купер",
  a41: "Дорис",
  a42: "Эзреал",
  a43: "Мерсо",
  a44: "Дур",
  a45: "Заратул",
  a46: "Каспар|Калинин",
  a47: "Леппард",
  a48: [
    [228, "[Гг]осподин[а-я]* [Пп]осол"],
    [235, "Жан[а-я]* Мадан|Бейкерленд"],
  ],
  a49: "Мистер[а-я]* «?А»?(?![а-яё])",
  a50: "(?:[Чч]еловек|[Мм]ужчин)[а-я]* в [Зз]олотой [Мм]аске",
  a51: "Марик",
  a52: "(?:Ок|Глаз)[а-я]* Мудрост",
  a53: "Аптекар",
  a54: "Мэри",
  a55: "Канс",
  a56: [
    [246, "Телохранительниц"],
    [278, "Шерон"],
  ],
  a57: "Росаго",
  a58: "Картер",
  a59: "Бернадетт",
  a60: "Талим",
  a61: "Майк",
  a62: "Капим",
  a63: "Изенгард|Стэнтон",
  a64: "Рафтер",
  a65: "Трейси",
  a66: "Каттле",
  a67: "Королев[а-я]+ Тайн",
  a68: "Наст(?=[а ,.])",
  a69: "Лови",
  a70: "Адол",
  a71: "Капуски",
  a72: "Утравск(?:ий|ого|ому|им|и)?",
  a73: "Хибберт",
  a74: "(?:Граф|Эрл)[а-я]* Холл",
  a75: "Эмлин",
  a77: "Горамик|Гайдн",
  a78: "Аарон|Церес",
  a79: "(?<!Старого )Уилл|Осептин",
  a80: "(?<!Эдвард )Стив",
  a81: "Оселек|Эскаланте",
  a82: "Бернард|Икансер",
  a83: "Колер",
  a85: "Амон",
  a86: "Колиан",
  a87: "Лив",
  a88: "(?<!залив )Дейзи",
  a89: "Лоуренс",
  a90: "Дарк",
  a91: "Снейк",
  a92: "Дориан",
  a93: "Соэст",
  a94: "Фрэмис|Кейдж",
  a95: "Стюарт",
  a96: "Каслан",
  a98: [
    [414, "Апостол[а-я]* Желани"],
    [420, "Джейсон[а-я]* (?:Патрик|Бери)"],
  ],
  a99: "Паллас|Герцог[а-я]* Неган",
  a100: [[427, "Локхарт"]],
  a101: "Эдессак",
  a102: "Ниббс",
  a103: "Джек",
  a105: "Стивенсон",
  a106: "Леди Отчаяни",
  a107: "Адам",
  a108: "Георг[а-я]* III",
  a109: "Карлсон",
  b16: "Шервуд",
  b17: "Минск-[Сс]трит",
  b18: "Район[а-я]* Императриц",
  b19: "Хиллстон",
  b20: "Восточн[а-я]+ [Рр]айон",
  b21: "Мост[а-я]* Баклунд|Баклунд-Бридж",
  b22: "Северн[а-я]+ [Рр]айон",
  b23: "Собор[а-я]* Святого Самуил",
  b24: "Сент-Джордж",
  b25: "Западн[а-я]+ [Рр]айон",
  b26: "Храбр[а-я]+ [Сс]ердц",
  b27: "Баям|Город[а-я]* Щедрост",
  b28: "Квилег",
  b30: "Золот[а-я]+ Роз",
  b31: "Церк[а-я]+ Урожа",
  b32: "Королевск[а-я]+ [Мм]узе",
  b33: "[Кк]ладбищ[а-я]* Гримм",
  b34: "Собор[а-я]* Безмятежност",
  b36: "Притц-Харбор",
  b37: "Ленбург",
  b38: "Балам",
  b39: "[Мм]ор[а-я]+ Сон[яи]",
  b60: [[8, "Дубовый остров|Дубовом острове|Дубового острова"]],
  b61: [[60, "[Оо]стров[а-я]* Сон[яи]"]],
  b62: [[456, "Гаргас|Гаргасовых островов"]],
  b63: [[556, "Динос"]],
  b64: [[573, "Галагос"]],
  b65: [[574, "Дилинус"]],
  b66: [[490, "Роллс"]],
  b41: "Красн[а-я]+ Роз",
  g20: "МИ-9",
  g21: "Школ[а-я]+ Изучения Жизн",
  g22: "Сект[а-я]+ Освящения Кров",
  g23: "Школ[а-я]+ (?:Мысли )?Роз",
  g24: "Нуминозн[а-я]+ Епископат",
  g25: "Церк[а-я]+ Матер[а-я]+[ -]Земл",
  g26: "Красн[а-я]+ Перчат[а-я]+",
  g27: "Тюдор",
  g28: "Паунд",
  g29: "Авраам",
  g30: "Сангвин",
  g31: "[Сс]емь[а-яё]+ Амон",
  g32: [[427, "Орден[а-я]* Сумеречн[а-я]+ Отшельник"]],
  g33: "Август(?:ов|ами|ы)?(?![а-я])",
  g34: "Роз[а-я]+ Искуплени",
  g35: "Совет[а-я]* Шест",
  g36: "Змангер",
  i16: "Голос[а-я]* Скверн",
  i18: "Топор[а-я]* Бур",
  i19: "[Мм]астер-ключ",
  i20: [[316, "Свеч[а-я]+ [Мм]ентального [Уу]жас"]],
  i21: "3-1328",
  i22: "[Кк]арт[а-я]+ Т[её]много Императора",
  i23: "Книг[а-я]+ Тайн",
  i24: "Ал[а-я]+ Корон[а-я]+",
  i26: "Брош[а-я]+ «?Солнца»?",
  i27: "[Яя]довит[а-я]+ [Фф]лакон",
  i28: [
    [351, "Аррод"],
    [424, "2-111"],
  ],
  i30: "Черв[а-я]+ Времен",
  i32: "1-42",
  i36: "0-17",
  i37: "1-63",
  i39: "2-081",
  i41: "[Чч]еловекоподобн[а-я]+ [Тт]ен",
};
const inflected = (alias: string) =>
  "(?:" + alias + ")(?:ами|ями|ому|ой|ом|ей|ью|ем|ии|ов|[аяуюеиыйь])?";
const folded = (s: string) => s.toLowerCase().replaceAll("ё", "е");
// The first matching paragraph of every chapter the reader has confirmed.
export function searchText(
  volumes: Volume[],
  q: string,
  limit: number,
  personal = true,
) {
  const word = folded(q);
  return pages(volumes, 1, limit, personal).flatMap(({ n, text }) => {
    let count = 0,
      first: { line: number; snippet: string } | undefined;
    for (const [line, p] of text.entries()) {
      const pos = folded(p).indexOf(word);
      if (pos < 0) continue;
      count++;
      const start = Math.max(0, pos - 60),
        end = pos + word.length + 90;
      first ??= {
        line,
        snippet:
          (start ? "…" : "") +
          p.slice(start, end) +
          (p.length > end ? "…" : ""),
      };
    }
    return first ? [{ n, count, ...first }] : [];
  });
}
export function matches(
  volumes: Volume[],
  record: RecordView,
  limit: number,
  personal = true,
) {
  const result: Record<
    number,
    { line: number; snippet: string; edition: true }
  > = {};
  // A name of a later chapter does not find its owner in the earlier ones.
  const names = named(record.id);
  for (const { n, text } of pages(volumes, record.at, limit, personal)) {
    const open = names.filter(([from]) => from <= n).map(([, alias]) => alias);
    if (names.length && !open.length) continue;
    const re = open.length
      ? new RegExp(
          "(?<![а-яА-ЯёЁ])" + inflected(open.join("|")) + "(?![а-яА-ЯёЁ])",
        )
      : null;
    for (const [line, p] of text.entries()) {
      const pos = re ? p.search(re) : p.indexOf(record.name);
      if (pos < 0) continue;
      const start = Math.max(0, pos - 60),
        end = pos + 98;
      result[n] = {
        line,
        snippet:
          (start ? "…" : "") +
          p.slice(start, end) +
          (p.length > end ? "…" : ""),
        edition: true,
      };
      break;
    }
  }
  return result;
}
