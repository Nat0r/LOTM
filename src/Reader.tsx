import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Maximize2,
  Minimize2,
  Check,
  Type,
  Upload,
  ExternalLink,
  NotebookPen,
  History,
  Trash2,
} from "lucide-react";
import { useApp, api, Dialog, fullscreen } from "./core";
import {
  type Chapter,
  type Edition,
  last,
  rangeOf,
  roman,
} from "../shared/model";
import { Cast } from "./Archive";
import { Marked, Peek, useFinder, type Finder, type Spot } from "./Mentions";
function EditionText({
  edition,
  line,
  find,
}: {
  edition: Edition;
  line?: number;
  find: Finder;
}) {
  const [note, show] = useState<number>();
  return (
    <>
      {edition.rows.map((row, i) =>
        row.length === 1 && row[0][0] === "***" ? (
          <div className="sceneBreak" aria-label="Смена сцены" key={i}>
            ✧
          </div>
        ) : (
          <p key={i} className={line === i ? "highlight" : undefined}>
            {row.map(([s, style], j) =>
              style === "note" ? (
                <sup key={j}>
                  <button
                    aria-label={"Сноска " + s}
                    onClick={() => show(Number(s))}
                  >
                    {s}
                  </button>
                </sup>
              ) : style === "em" ? (
                <em key={j}>
                  <Marked text={s} find={find} />
                </em>
              ) : style === "strong" ? (
                <strong key={j}>
                  <Marked text={s} find={find} />
                </strong>
              ) : (
                <Marked key={j} text={s} find={find} />
              ),
            )}
          </p>
        ),
      )}
      {edition.after.length > 0 && (
        <details className="translator">
          <summary>От переводчика</summary>
          {edition.after.map((v, i) => (
            <p key={i}>{v}</p>
          ))}
        </details>
      )}
      {note !== undefined && (
        <Dialog close={() => show(undefined)}>
          <h2>Примечание {note}</h2>
          <p>{edition.notes[note - 1]}</p>
        </Dialog>
      )}
    </>
  );
}
const demos = [
  "На закате в читальный зал принесли посылку. Сургуч на бечёвке ещё хранил тепло, хотя курьер успел промокнуть до нитки. В книге поступлений я оставил для неё целую строку. К утру мне предстояло выяснить, что туда вписать.",
  "Под бечёвкой нашлась вторая записка. Слова расплылись, и только оттиск печати сохранился в точности. Я поднёс бумагу к огню. На обороте медленно проступил план нашего квартала.",
  "Старый переплётчик узнал печать с первого взгляда. Он снял фартук, запер дверь мастерской и достал из ящика ключ. «Нам придётся дождаться отлива», — сказал он.",
  "Мы вышли к реке, когда городские фонари ещё горели. За последним причалом начиналась узкая лестница. Вчера её нижние ступени скрывала вода.",
  "В стене набережной обнаружилась дверь. На медной табличке стояли часы работы библиотеки, которую снесли ещё при моём деде.",
  "Полки тянулись так далеко, что за последними рядами терялся свет фонаря. У каждой книги вместо названия на корешке была проставлена дата.",
  "Я развернул свёрток и вынул тонкий том. Переплётчик указал на пустое место рядом с летописью города. На соседнем корешке стояло завтрашнее число.",
];
const demo = (n: number) =>
  demos[n - 1]
    ? demos[n - 1] +
      "\n\n" +
      [
        "Ветер гнал по стеклу крупные капли. Чернила в моей ручке кончились, и я спустился за новой склянкой. Когда я вернулся, на столе рядом с посылкой лежал влажный лист бумаги.",
        "Красный кружок охватывал четыре дома и узкую полоску берега. Там, у самой реки, много лет стояла мастерская. До рассвета оставалось два часа.",
        "Часы в углу отбили пять. Впервые за всю ночь я услышал, как по мостовой проехала почтовая карета. Переплётчик молча подал мне пальто.",
        "Я сверил рисунок с изгибом берега. Карандашная черта уходила под мост и обрывалась у каменной опоры.",
        "Ключ легко повернулся. За дверью было сухо и пахло кедровым маслом. В глубине коридора горела лампа под зелёным абажуром.",
        "Я провёл пальцем по одному из тиснёных корешков. Из книги выпала моя собственная читательская карточка.",
        "На обратном пути я заметил в книге поступлений заполненную строку. Почерк был мой. Подпись принадлежала человеку, которого я ещё не встречал.",
      ][n - 1]
    : "";
async function library(
  n: number,
  value?: string | null,
): Promise<string | undefined> {
  const db = await new Promise<IDBDatabase>((ok, no) => {
    const req = indexedDB.open("fog-lotm", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("text");
    req.onsuccess = () => ok(req.result);
    req.onerror = no;
  });
  return new Promise((ok, no) => {
    const t = db.transaction(
        "text",
        value === undefined ? "readonly" : "readwrite",
      ),
      s = t.objectStore("text");
    const op =
      value === undefined
        ? s.get(n)
        : value === null
          ? s.delete(n)
          : s.put(value, n);
    t.oncomplete = () => {
      db.close();
      ok(op.result);
    };
    t.onabort = no;
  });
}
import { paragraphs, splitVolume, fromFb2, saveBook } from "./library";
type Jump = { jump?: { n: number; line: number } };
export default function Reader({ jump }: Jump) {
  const { u, patch, w } = useApp();
  const n = Math.min(u.current || u.max + 1, last(w));
  useEffect(() => {
    if (u.current !== n) patch({ current: n });
  }, []);
  return <ChapterView key={n} n={n} jump={jump} />;
}
function ChapterView({ n, jump }: { n: number } & Jump) {
  const { w, u, read, patch, progress, busy, modal, notify, open } = useApp();
  const scene = w.records.find((e) => e.kind === "events" && e.at === n);
  const focusLine = jump?.n === n && w.limit >= n ? jump.line : undefined;
  const [settings, set] = useState(false),
    [chapter, load] = useState<Chapter>(),
    [file, local] = useState<string>(),
    [error, fail] = useState(false),
    [wide, focus] = useState(false),
    [spot, peek] = useState<Spot>();
  const find = useFinder(n);
  const hide = useCallback(() => peek(undefined), []);
  const scroller = useRef<HTMLDivElement>(null),
    swipe = useRef<{ x: number; y: number; at: number }>(null);
  const range = rangeOf(w.volumes, n)!,
    vol = range.volume;
  const edition = !file ? chapter?.edition : undefined;
  const text = file || chapter?.text || (edition ? "" : demo(n));
  const bookmark = n in u.marks;
  const posKey = "pos:" + n;
  const previous = () => n > 1 && read(n - 1),
    next = () => n < last(w) && read(n + 1);
  const unread = u.asOf === null && n > u.max;
  // Turning the page with the button means that the chapter has been read.
  async function forward() {
    if (
      unread &&
      (n === u.max + 1 ||
        confirm(
          "Главы " +
            (u.max + 1) +
            "–" +
            n +
            " ещё не отмечены. Отметить их прочитанными?",
        ))
    )
      await progress(n, null, undefined, true);
    next();
  }
  useEffect(() => {
    let alive = true;
    Promise.all([
      api<Chapter>("read", { number: n }),
      library(n).catch(() => undefined),
    ])
      .then(([c, f]) => {
        if (alive) {
          load(c);
          local(f);
        }
      })
      .catch(() => fail(true));
    return () => {
      alive = false;
    };
  }, [n]);
  useEffect(() => {
    if (!chapter) return;
    const el = scroller.current!;
    const frame = requestAnimationFrame(() => {
      const mark = el.querySelector(".highlight");
      if (mark) mark.scrollIntoView({ block: "center" });
      else el.scrollTop = Number(localStorage.getItem(posKey) || 0);
    });
    const bar = el.parentElement!;
    let waiting = 0;
    const save = () => {
      waiting ||= requestAnimationFrame(() => {
        waiting = 0;
        localStorage.setItem(posKey, String(Math.round(el.scrollTop)));
        const way = el.scrollHeight - el.clientHeight;
        bar.style.setProperty(
          "--scrolled",
          way > 0 ? (el.scrollTop / way).toFixed(4) : "0",
        );
      });
    };
    save();
    el.addEventListener("scroll", save, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", save);
    };
  }, [chapter, file, jump]);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (
        document.querySelector("dialog") ||
        e.ctrlKey ||
        e.altKey ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement
      )
        return;
      if (e.key === "ArrowLeft") previous();
      if (e.key === "ArrowRight") next();
      if (e.key === "Escape") focus(false);
    };
    const changed = () => focus(!!document.fullscreenElement);
    document.addEventListener("keydown", keys);
    document.addEventListener("fullscreenchange", changed);
    return () => {
      document.removeEventListener("keydown", keys);
      document.removeEventListener("fullscreenchange", changed);
    };
  });
  async function importFile(f?: File, whole = false) {
    if (!f) return;
    try {
      if (
        f.type.startsWith("image/") ||
        !(whole ? /\.(txt|fb2)$/i : /\.txt$/i).test(f.name)
      )
        throw Error(
          "Для чтения поддерживаются только текстовые файлы TXT и FB2.",
        );
      if (whole) {
        if (f.size > 32000000)
          throw Error("Максимальный размер файла тома — 32 МБ");
        const raw = await f.text();
        const chapters = splitVolume(
          f.name.toLowerCase().endsWith(".fb2") ? fromFb2(raw) : raw,
          range,
        );
        if (
          !confirm(
            "Том " +
              roman(vol) +
              ". Найдено глав — " +
              chapters.size +
              ". Сохранить их в браузере? Локальные тексты с теми же номерами будут заменены.",
          )
        )
          return;
        await saveBook(chapters);
        for (const i of chapters.keys()) localStorage.removeItem("pos:" + i);
        if (chapters.has(n)) local(chapters.get(n));
        else read(chapters.keys().next().value!);
        notify("Импортировано глав · " + chapters.size);
        return;
      }
      if (f.size > 4000000) throw Error();
      const s = (await f.text()).trim();
      if (!s || s.includes("\0")) throw Error();
      if (file && !confirm("Заменить ваш текст этой главы?")) return;
      await library(n, s);
      localStorage.removeItem(posKey);
      local(s);
      notify("Текст сохранён в этом браузере");
    } catch (e) {
      if (whole && e instanceof Error) {
        notify(e.message);
        return;
      }
      notify(
        "Нужен непустой TXT в UTF-8 до 4 МБ и доступ к хранилищу браузера.",
      );
    }
  }
  function mark() {
    const marks = { ...u.marks };
    if (bookmark) delete marks[n];
    else marks[n] = scroller.current!.scrollTop;
    patch({ marks });
    notify(bookmark ? "Закладка удалена" : "Позиция добавлена в закладки");
  }
  return (
    <main className={"reader " + u.theme + (wide ? " wide" : "")}>
      <div className="toolbar">
        {w.volumes.length > 1 && (
          <select
            aria-label="Том"
            value={vol}
            onChange={(e) =>
              read(w.volumes.find((v) => v.volume === +e.target.value)!.start)
            }
          >
            {w.volumes.map((v) => (
              <option key={v.volume} value={v.volume}>
                Том {roman(v.volume)}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Глава"
          value={n}
          onChange={(e) => read(+e.target.value)}
        >
          {Array.from({ length: range.end - range.start + 1 }, (_, i) => (
            <option key={i} value={i + range.start}>
              Глава {i + range.start}
            </option>
          ))}
        </select>
        <button
          aria-label="Вид текста"
          title="Вид текста"
          onClick={() => set(true)}
        >
          <Type />
        </button>
        <button
          aria-label="Закладка"
          title="Закладка"
          aria-pressed={bookmark}
          onClick={mark}
        >
          <Bookmark fill={bookmark ? "currentColor" : "none"} />
        </button>
        <button
          aria-label="Добавить заметку"
          title="Добавить заметку"
          onClick={() => modal("note")}
        >
          <NotebookPen />
        </button>
        <button
          aria-label="На весь экран"
          title="На весь экран"
          onClick={() => {
            focus(!wide);
            fullscreen();
          }}
        >
          {wide ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <div
        ref={scroller}
        className="scroll"
        tabIndex={0}
        onTouchStart={(e) => {
          const t = e.touches[0];
          // The edges belong to the gestures of the phone itself.
          swipe.current =
            e.touches.length === 1 &&
            t.clientX > 28 &&
            t.clientX < innerWidth - 28
              ? { x: t.clientX, y: t.clientY, at: e.timeStamp }
              : null;
        }}
        onTouchEnd={(e) => {
          const from = swipe.current,
            t = e.changedTouches[0];
          swipe.current = null;
          if (!from || getSelection()?.toString()) return;
          const dx = t.clientX - from.x;
          if (
            Math.abs(dx) < 110 ||
            Math.abs(t.clientY - from.y) > 45 ||
            e.timeStamp - from.at > 550
          )
            return;
          if (dx > 0) previous();
          else next();
        }}
      >
        <article style={{ maxWidth: u.width }}>
          <div className="eyebrow">
            {"Том " + roman(vol) + (edition ? " · Глава " + n : "")}
          </div>
          <h1>{edition ? edition.title : "Глава " + n}</h1>
          <div className="orn">✧</div>
          {!chapter ? (
            <p>
              {error
                ? "Не удалось открыть главу. Проверьте соединение."
                : "Открываем книгу…"}
            </p>
          ) : (
            <>
              {scene && !edition && (
                <div className="sceneIntro">
                  <small>Указатель сцен · {scene.name}</small>
                  <p>{scene.fields["Описание"]}</p>
                  <button onClick={() => open(scene)}>
                    Связанные записи <ArrowRight />
                  </button>
                </div>
              )}
              {!edition && (
                <small>
                  {file
                    ? "Ваш локальный текст"
                    : chapter.text
                      ? "Источник · " + chapter.source
                      : text
                        ? "Демонстрационный текст · «Архивариус» · Не из романа"
                        : chapter.source?.startsWith(
                              "https://www.webnovel.com/",
                            )
                          ? "Эта глава доступна на WebNovel. Для чтения здесь загрузите свой файл."
                          : "Текст главы не загружен"}
                </small>
              )}
              <div
                lang="ru"
                className={edition ? "prose edition" : "prose"}
                style={{ fontSize: u.size, lineHeight: u.line }}
                onClick={(e) => {
                  const el = (e.target as Element).closest<HTMLElement>(
                    ".mention",
                  );
                  if (el && !getSelection()?.toString())
                    peek({
                      id: el.dataset.id!,
                      box: el.getBoundingClientRect(),
                    });
                }}
              >
                {edition ? (
                  <EditionText edition={edition} line={focusLine} find={find} />
                ) : (
                  paragraphs(text).map((p, i) => (
                    <p
                      className={
                        file && i === focusLine ? "highlight" : undefined
                      }
                      key={i}
                    >
                      <Marked text={p} find={find} />
                    </p>
                  ))
                )}
              </div>
              {scene && <Cast scene={scene} />}
              {edition && scene && (
                <button className="line" onClick={() => open(scene)}>
                  Связанные записи <ArrowRight />
                </button>
              )}
              {edition && chapter.source && (
                <small className="sources">{chapter.source}</small>
              )}
              {!edition && (
                <div className="sources">
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      chapter.source?.startsWith("https://www.webnovel.com/")
                        ? chapter.source
                        : "https://www.webnovel.com/book/11022733006234505"
                    }
                  >
                    <ExternalLink />
                    Оригинал на WebNovel
                  </a>
                  <label className="file">
                    <Upload />
                    Загрузить TXT
                    <input
                      type="file"
                      accept=".txt,text/plain"
                      onChange={(e) => {
                        void importFile(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <label className="file">
                    <Upload />
                    Загрузить том {roman(vol)}
                    <input
                      aria-label={"Загрузить том " + roman(vol)}
                      type="file"
                      accept=".txt,.fb2"
                      onChange={(e) => {
                        void importFile(e.target.files?.[0], true);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {file && (
                    <button
                      aria-label="Удалить текст"
                      onClick={async () => {
                        if (
                          confirm("Удалить ваш текст этой главы из браузера?")
                        ) {
                          await library(n, null);
                          local(undefined);
                        }
                      }}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              )}
              {!edition && !file && !chapter.text && (
                <small>
                  Том {roman(vol)} · TXT или FB2 в UTF-8 с заголовками «Глава{" "}
                  {range.start}», «Глава {range.start + 1}» и далее.
                </small>
              )}
              <div className="chapterEnd">
                <button
                  className="primary"
                  disabled={busy || (u.done === n && u.asOf === null)}
                  onClick={() => {
                    if (
                      (n <= u.max + 1 && u.asOf === null) ||
                      confirm(
                        "Открыть все сведения по главу " +
                          Math.max(u.max, n) +
                          " включительно?",
                      )
                    )
                      void progress(n);
                  }}
                >
                  <Check />
                  {u.done === n && u.asOf === null
                    ? "Глава прочитана"
                    : "Отметить главу прочитанной"}
                </button>
                {n < u.max && u.asOf !== n && (
                  <button onClick={() => progress(u.done, n)}>
                    <History />
                    Показать мир после этой главы
                  </button>
                )}
              </div>
              <div className="arrows">
                <button disabled={n === 1} onClick={previous}>
                  <ArrowLeft />
                  Назад
                </button>
                <button
                  disabled={n === last(w) || busy}
                  title={unread ? "Эта глава отметится прочитанной" : undefined}
                  onClick={() => void forward()}
                >
                  Следующая глава
                  <ArrowRight />
                </button>
              </div>
            </>
          )}
        </article>
      </div>
      {spot && <Peek spot={spot} close={hide} />}
      {settings && (
        <Dialog close={() => set(false)}>
          <h2>Вид текста</h2>
          <div className="row">
            {["dark", "paper", "light"].map((theme, i) => (
              <button
                className="line"
                key={theme}
                aria-pressed={theme === u.theme}
                onClick={() => patch({ theme })}
              >
                {["Тёмная", "Бумага", "Светлая"][i]}
              </button>
            ))}
          </div>
          {(
            [
              ["size", "Кегль", 15, 32, 1],
              ["line", "Интервал", 1.25, 2.4, 0.05],
              ["width", "Ширина", 480, 1000, 10],
            ] as const
          ).map(([field, label, min, max, step]) => (
            <label key={field}>
              {label} · {u[field]}
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={u[field]}
                onChange={(e) => patch({ [field]: +e.target.value })}
              />
            </label>
          ))}
          <label className="check">
            <input
              type="checkbox"
              checked={u.hints}
              onChange={() => patch({ hints: !u.hints })}
            />
            Карточки по нажатию на имя в тексте
          </label>
          <p>
            Клавиши ← и → и быстрый жест в сторону листают главы и ничего не
            отмечают. Кнопка «Следующая глава» отмечает текущую прочитанной.
          </p>
        </Dialog>
      )}
    </main>
  );
}
