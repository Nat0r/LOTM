import { References } from "./References";
import { Ladder } from "./Paths";
import { latest } from "./Bonds";
import { useState } from "react";
import {
  Star,
  Search,
  Plus,
  ChevronRight,
  Trash2,
  Pencil,
  Bookmark,
  Clock3,
  ArrowUpRight,
  Feather,
  Download,
  Upload,
} from "lucide-react";
import { useApp, icons, Head, Empty, Dialog, storeKey } from "./core";
import { readBackup, writeBackup } from "./backup";
import { type Note } from "./core";
import {
  type RecordView,
  type Kind,
  verdict,
  verdicts,
  called,
  journal,
  volumeOf,
  roman,
  last,
} from "../shared/model";
// Eras go in historical order. Anything outside of them comes last.
const eras = ["Перв", "Втор", "Трет", "Четв", "Пят"];
const eraOf = (r: RecordView) => r.fields["Эпоха"] || "Прочее";
const eraOrder = (name: string) => {
  const i = eras.findIndex((k) => name.startsWith(k));
  return i < 0 ? eras.length : i;
};
function Verdict({ r }: { r: RecordView }) {
  const state = verdict(r);
  return <span className={"verdict v" + verdicts.indexOf(state)}>{state}</span>;
}
// Every clue stays in the file, not just the latest one.
function CaseFile({ r }: { r: RecordView }) {
  const { read } = useApp();
  const clues = r.history.filter((f) => f.property === "Улика");
  const last = (property: string) =>
    r.history.filter((f) => f.property === property).at(-1);
  const answer = last("Разгадка"),
    guess = last("Предположение");
  const block = (title: string, f: { at: number; value: string }) => (
    <section className={title === "Ответ" ? "caseAnswer" : "caseGuess"}>
      <small>{title}</small>
      <p>{f.value}</p>
      <button onClick={() => read(f.at, 0)}>Глава {f.at}</button>
    </section>
  );
  return (
    <div className="caseFile">
      {answer && block("Ответ", answer)}
      {guess &&
        block(answer ? "Прежнее предположение" : "Предположение", guess)}
      {clues.length > 0 && (
        <>
          <h3>Улики</h3>
          {clues.map((f) => (
            <div className="clue" key={f.at + f.value}>
              <button onClick={() => read(f.at, 0)}>Гл. {f.at}</button>
              <p>{f.value}</p>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
function Shelf({ r, at }: { r: RecordView; at: number }) {
  const { open } = useApp();
  const Glyph = icons[r.kind];
  const text = r.fields["Разгадка"] || r.fields["Предположение"];
  return (
    <div className={"entry shelf " + r.kind + (r.image ? "" : " plain")}>
      <button className="entryLink" onClick={() => open(r)}>
        {r.kind !== "mystery" &&
          (r.image ? (
            <Portrait r={r} />
          ) : (
            <div className="glyph">
              <Glyph />
            </div>
          ))}
        <div className="shelfCopy">
          <small>
            Глава {at}
            {r.kind === "mystery" && <Verdict r={r} />}
          </small>
          <h3>{r.name}</h3>
          <p>{r.fields["Описание"]}</p>
          {r.kind === "items" && r.fields["Свойства"] && (
            <p className="trait">
              <b>Свойства</b> {r.fields["Свойства"]}
            </p>
          )}
          {r.kind === "mystery" && text && (
            <p className="trait">
              <b>{r.fields["Разгадка"] ? "Ответ" : "Предположение"}</b> {text}
            </p>
          )}
        </div>
      </button>
      <StarButton id={r.id} />
    </div>
  );
}
export function StarButton({ id }: { id: string }) {
  const { u, patch } = useApp();
  const active = u.stars.includes(id);
  return (
    <button
      className="icon"
      aria-label="Избранное"
      aria-pressed={active}
      onClick={() =>
        patch({
          stars: active ? u.stars.filter((k) => k !== id) : [...u.stars, id],
        })
      }
    >
      <Star fill={active ? "currentColor" : "none"} />
    </button>
  );
}
export function Portrait({ r }: { r: RecordView }) {
  const img = r.image;
  return (
    <span
      className={"portrait" + (img ? (img.whole ? " whole" : "") : " missing")}
    >
      {img ? (
        <img
          src={img.src}
          alt=""
          loading="lazy"
          decoding="async"
          style={{
            objectPosition: (img.x ?? 50) + "% " + (img.y ?? 30) + "%",
            transform: "scale(" + (img.zoom ?? 1) + ")",
            transformOrigin: (img.x ?? 50) + "% " + (img.y ?? 30) + "%",
          }}
        />
      ) : (
        <span className="glyph">
          {r.name
            .split(" ")
            .map((s) => s[0])
            .join("")}
        </span>
      )}
    </span>
  );
}
const fullName = (r: RecordView) => r.fields["Полное имя"] || r.name;
export function Cast({ scene }: { scene: RecordView }) {
  const { w, open } = useApp();
  const people = w.records.filter(
    (r) => r.kind === "people" && scene.links.some((l) => l.to === r.id),
  );
  if (!people.length) return null;
  return (
    <section className="cast" aria-label="Персонажи главы">
      <small>В этой главе</small>
      <div>
        {people.map((r) => (
          <button key={r.id} onClick={() => open(r)}>
            <Portrait r={r} />
            {called(r)}
          </button>
        ))}
      </div>
    </section>
  );
}
function PersonIntro({ r }: { r: RecordView }) {
  return (
    <>
      <div className="profileIntro">
        <Portrait r={r} />
        <div>
          <small>С главы {r.at}</small>
          <h2>{fullName(r)}</h2>
          <div className="profileRole">{r.fields["Роль"]}</div>
          <StarButton id={r.id} />
          {r.portraitSource && (
            <div className="pictureCredit">
              <a target="_blank" rel="noreferrer" href={r.portraitSource}>
                Открыть иллюстрацию <ArrowUpRight size={14} />
              </a>
            </div>
          )}
        </div>
      </div>
      <p className="biography">{r.fields["Кратко"] || r.fields["Описание"]}</p>
    </>
  );
}
function Moments({ r }: { r: RecordView }) {
  const { w, open, read } = useApp();
  const events = r.links
    .filter((l) => l.label === "Ключевое событие")
    .map((l) => ({ l, e: w.records.find((t) => t.id === l.to)! }))
    .sort((a, b) => a.l.at - b.l.at);
  if (!events.length) return null;
  return (
    <section className="moments">
      <h3>Ключевые события</h3>
      {events.map(({ l, e }) => (
        <div key={l.to} className="moment">
          <button
            onClick={() => read(l.at, 0)}
            aria-label={"Открыть главу " + l.at}
          >
            Гл. {l.at}
          </button>
          <button onClick={() => open(e)}>
            {l.context || e.name}
            <ChevronRight />
          </button>
        </div>
      ))}
    </section>
  );
}
export function Archive({ page }: { page: Kind | "log" }) {
  const { w, u, open } = useApp();
  const [q, query] = useState(""),
    [star, toggle] = useState(false),
    [vol, volume] = useState(""),
    [ch, chapter] = useState(""),
    [rel, link] = useState(""),
    [state, filter] = useState("");
  const log = page === "log",
    timeline = page === "events" || log;
  const pool = log
    ? journal(w)
    : w.records
        .filter((r) => r.kind === page)
        .map((record) => ({ record, at: record.at }))
        .sort(
          (a, b) =>
            // The latest favourite goes first. The timeline keeps its order.
            (timeline
              ? 0
              : u.stars.indexOf(b.record.id) - u.stars.indexOf(a.record.id)) ||
            a.at - b.at,
        );
  const records = pool.filter(
    ({ record: r, at }) =>
      (!star || u.stars.includes(r.id)) &&
      (!vol || volumeOf(w, at) === +vol) &&
      (!ch || at === +ch) &&
      (!rel || r.links.some((l) => l.to === rel)) &&
      (!state || verdict(r) === state) &&
      [r.name, ...Object.values(r.fields)]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const Icon = icons[page];
  return (
    <main className="content">
      <Head page={page} />
      {!pool.length ? (
        <Empty />
      ) : (
        <>
          <div className="filters">
            <label className="search">
              <Search />
              <input
                placeholder="Поиск по архиву"
                value={q}
                onChange={(e) => query(e.target.value)}
              />
            </label>
            <button
              className="line"
              aria-pressed={star}
              onClick={() => toggle(!star)}
            >
              <Star />
              Избранное
            </button>
            {timeline && (
              <>
                {w.volumes.length > 1 && (
                  <select
                    aria-label="Фильтр по тому"
                    value={vol}
                    onChange={(e) => volume(e.target.value)}
                  >
                    <option value="">Все тома</option>
                    {w.volumes
                      .filter((v) => v.start <= w.limit)
                      .map((v) => (
                        <option key={v.volume} value={v.volume}>
                          Том {roman(v.volume)}
                        </option>
                      ))}
                  </select>
                )}
                <select
                  aria-label="Фильтр по главе"
                  value={ch}
                  onChange={(e) => chapter(e.target.value)}
                >
                  <option value="">Все главы</option>
                  {[...new Set(pool.map((t) => t.at))].map((n) => (
                    <option key={n} value={n}>
                      Глава {n}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Связи"
                  value={rel}
                  onChange={(e) => link(e.target.value)}
                >
                  <option value="">Герои, места и группы</option>
                  {w.records
                    .filter((r) => ["map", "people", "groups"].includes(r.kind))
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </>
            )}
            {page === "mystery" && (
              <div className="verdicts" role="group" aria-label="Статус">
                {verdicts.map((s) => (
                  <button
                    key={s}
                    className="line"
                    aria-pressed={state === s}
                    onClick={() => filter(state === s ? "" : s)}
                  >
                    {s} · {pool.filter((e) => verdict(e.record) === s).length}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!records.length && <p>Совпадений нет.</p>}
          {page === "history" ? (
            [...new Set(records.map(({ record }) => eraOf(record)))]
              .sort((a, b) => eraOrder(a) - eraOrder(b))
              .map((name) => (
                <section className="era" key={name}>
                  <h2>{name}</h2>
                  <div className="shelves history">
                    {records
                      .filter(({ record }) => eraOf(record) === name)
                      .map(({ record, at }) => (
                        <Shelf key={record.id} r={record} at={at} />
                      ))}
                  </div>
                </section>
              ))
          ) : (
            <div className={timeline ? "timeline" : "shelves " + page}>
              {records.map(({ record: r, at }) => {
                const Glyph = log ? icons[r.kind] : Icon;
                if (page === "people")
                  return (
                    <div key={r.id} className="entry character">
                      <button className="entryLink" onClick={() => open(r)}>
                        <Portrait r={r} />
                        <span className="openedAt">Глава {at}</span>
                        <div className="characterCopy">
                          <small>
                            {[r.fields["Роль"], r.fields["Ступень"]]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                          <h3>{fullName(r)}</h3>
                          <p>{r.fields["Кратко"] || r.fields["Описание"]}</p>
                        </div>
                      </button>
                      <StarButton id={r.id} />
                    </div>
                  );
                if (!timeline) return <Shelf key={r.id} r={r} at={at} />;
                return (
                  <div key={r.id + at} className="entry">
                    <button className="entryLink" onClick={() => open(r)}>
                      <div className="glyph">
                        <Glyph />
                      </div>
                      <div>
                        <small>
                          Глава {at}
                          {log &&
                            (at === r.at ? " · Новая запись" : " · Обновление")}
                        </small>
                        <h3>{r.name}</h3>
                        {!log && <p>{r.fields["Описание"]}</p>}
                      </div>
                    </button>
                    <StarButton id={r.id} />
                  </div>
                );
              })}
            </div>
          )}
          {!log && w.limit < last(w) && !q && !star && (
            <div className="fogEnd">Остальное пока скрывает серый туман</div>
          )}
        </>
      )}
    </main>
  );
}
export function Dossier({ r }: { r: RecordView }) {
  const { w, u, open, go, modal } = useApp();
  const person = r.kind === "people";
  const related = w.records.filter((e) =>
    r.links.some((l) => l.to === e.id && l.label !== "Ключевое событие"),
  );
  const notes = u.notes.filter((n) => n.to === r.id && n.at <= w.limit);
  const history = [...r.history].reverse();
  return (
    <div className={person ? "dossier profile" : "dossier"} key={r.id}>
      {person ? (
        <PersonIntro r={r} />
      ) : (
        <>
          <small>Открыто после главы {r.at}</small>
          <h2>
            {r.name} <StarButton id={r.id} />
          </h2>
          {r.image && (
            <figure className={r.image.whole ? "whole" : ""}>
              <img src={r.image.src} loading="lazy" alt={r.name} />
              <figcaption>
                {r.image.url ? (
                  <a target="_blank" rel="noreferrer" href={r.image.url}>
                    {r.image.credit}
                  </a>
                ) : (
                  r.image.credit
                )}
              </figcaption>
            </figure>
          )}
          {r.occurred && <p>Произошло в главе {r.occurred}</p>}
          {r.kind === "mystery" && <Verdict r={r} />}
          <p>{r.fields["Описание"]}</p>
          {r.kind === "mystery" && <CaseFile r={r} />}
          {r.kind === "paths" && <Ladder r={r} />}
          {r.kind === "paths" && <div className="obscure">Дальше — туман</div>}
          {r.kind !== "mystery" && <References r={r} />}
        </>
      )}
      <dl>
        {Object.entries(r.fields)
          .filter(
            ([k]) =>
              k !== "Описание" &&
              (r.kind !== "mystery" ||
                !["Улика", "Предположение", "Разгадка"].includes(k)) &&
              (r.kind !== "paths" ||
                !/^(Последовательность|Способности) \d$/.test(k)) &&
              (!person || !["Кратко", "Роль", "Полное имя"].includes(k)),
          )
          .sort(([a], [b]) =>
            person
              ? ["Занятие", "Принадлежность"].indexOf(b) -
                ["Занятие", "Принадлежность"].indexOf(a)
              : 0,
          )
          .map(([k, v]) => (
            <div
              key={k}
              className={k.startsWith("Последовательность") ? "step" : ""}
            >
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
      {person && <Moments r={r} />}
      {related.length > 0 && (
        <>
          <h3>{person ? "Связи" : "Связанные записи"}</h3>
          {related.map((e) => {
            const Glyph = icons[e.kind];
            return (
              <button key={e.id} className="relation" onClick={() => open(e)}>
                {e.kind === "people" || e.image ? (
                  <Portrait r={e} />
                ) : (
                  <Glyph />
                )}
                <span>
                  {called(e)}
                  <small>{latest(r, e.id)?.label}</small>
                </span>
                <ChevronRight />
              </button>
            );
          })}
        </>
      )}
      {person && <References r={r} />}
      <details>
        <summary>История изменений</summary>
        {history.map((f, i) => (
          <p key={i}>
            <small>
              Глава {f.at} · {f.property}
            </small>
            <br />
            {f.value}
          </p>
        ))}
      </details>
      {person && r.image && (
        <div className="pictureCredit">
          {r.image.url ? (
            <a target="_blank" rel="noreferrer" href={r.image.url}>
              {r.image.credit}
              <ArrowUpRight />
            </a>
          ) : (
            r.image.credit
          )}
        </div>
      )}
      {/^(https:\/\/www\.webnovel\.com\/|Том \d+, глава \d+$)/.test(
        r.source,
      ) ? null : (
        <p>{r.source}</p>
      )}
      {notes.map((n) => (
        <p className="quote" key={n.id}>
          {n.text}
        </p>
      ))}
      <button className="line" onClick={() => modal("note")}>
        <Feather />
        {r.kind === "mystery" ? "Записать теорию" : "Добавить заметку"}
      </button>
      {notes.length > 0 && (
        <button className="muted" onClick={() => go("notes")}>
          Все заметки
        </button>
      )}
    </div>
  );
}
export function NoteForm({
  record,
  note,
  close,
}: {
  record?: RecordView;
  note?: Note;
  close?: () => void;
}) {
  const { w, u, patch, modal, notify } = useApp();
  const [text, change] = useState(note?.text || ""),
    [to, link] = useState(note?.to || record?.id || ""),
    [chapter, number] = useState(
      note?.chapter ?? (record ? w.limit : u.current || u.done || 1),
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        patch({
          notes: [
            {
              id: note?.id || crypto.randomUUID(),
              chapter,
              to,
              text: text.trim(),
              at: Math.max(w.limit, chapter - 1),
            },
            ...u.notes.filter((n) => n.id !== note?.id),
          ],
        });
        if (close) close();
        else modal(null);
        notify("Заметка сохранена");
      }}
    >
      <h2>{note ? "Редактировать" : "Новая заметка"}</h2>
      <label>
        Глава
        <input
          type="number"
          min={1}
          required
          max={last(w)}
          value={chapter || ""}
          onChange={(e) => number(+e.target.value)}
        />
      </label>
      <label>
        Связать с записью
        <select value={to} onChange={(e) => link(e.target.value)}>
          <option value="">Без связи</option>
          {w.records.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <textarea
        placeholder="Ваши мысли и теории…"
        value={text}
        onChange={(e) => change(e.target.value)}
        required
        maxLength={10000}
      />
      <button className="primary" disabled={!text.trim()}>
        Сохранить
      </button>
    </form>
  );
}
export function Notes() {
  const { u, w, patch, modal, open, read } = useApp();
  const [edit, set] = useState<Note>();
  const notes = u.notes.filter((n) => u.asOf === null || n.at <= w.limit);
  const marks = Object.keys(u.marks)
    .map(Number)
    .filter((n) => u.asOf === null || n <= w.limit);
  return (
    <main className="content narrow">
      <Head page="notes" />
      <button className="primary" onClick={() => modal("note")}>
        <Plus />
        Новая заметка
      </button>
      {marks.length > 0 && <h2>Закладки</h2>}
      {marks.map((n) => (
        <div className="mark" key={n}>
          <button onClick={() => read(n, u.marks[n])}>
            <Bookmark />
            Глава {n}
          </button>
          <button
            aria-label="Удалить закладку"
            onClick={() => {
              const marks = { ...u.marks };
              delete marks[n];
              patch({ marks });
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {!notes.length && <p>Здесь появятся ваши записи и теории.</p>}
      {notes.map((n) => {
        const r = w.records.find((r) => r.id === n.to);
        return (
          <section className="note" key={n.id}>
            <div className="row">
              <button onClick={() => read(n.chapter)}>Глава {n.chapter}</button>
              {r && <button onClick={() => open(r)}>{r.name}</button>}
              <button aria-label="Изменить" onClick={() => set(n)}>
                <Pencil />
              </button>
              <button
                aria-label="Удалить"
                onClick={() => {
                  if (confirm("Удалить заметку?"))
                    patch({ notes: u.notes.filter((t) => t.id !== n.id) });
                }}
              >
                <Trash2 />
              </button>
            </div>
            <p>{n.text}</p>
          </section>
        );
      })}
      {edit && (
        <Dialog close={() => set(undefined)}>
          <NoteForm note={edit} close={() => set(undefined)} />
        </Dialog>
      )}
    </main>
  );
}
function Backup() {
  const { u, w, notify } = useApp();
  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([writeBackup(u)], { type: "application/json" }),
    );
    a.download =
      "above-the-fog-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      const next = readBackup(await file.text(), u, last(w));
      if (
        !confirm(
          "В копии: прогресс до главы " +
            next.max +
            ", заметок " +
            next.notes.length +
            ", закладок " +
            Object.keys(next.marks).length +
            ". Заменить текущий прогресс и заметки?",
        )
      )
        return;
      localStorage.setItem(storeKey, JSON.stringify(next));
      location.reload();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Не удалось прочитать файл");
    }
  }
  return (
    <>
      <h3>Резервная копия</h3>
      <p>
        Прогресс, заметки, закладки, избранное и настройки в одном файле. Тексты
        глав в копию не входят.
      </p>
      <div className="row">
        <button className="line" onClick={download}>
          <Download />
          Скачать копию
        </button>
        <label className="file line">
          <Upload />
          Восстановить
          <input
            aria-label="Восстановить из копии"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void restore(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </>
  );
}
export function Preferences() {
  const { u, patch, modal, w } = useApp();
  const texts = w.volumes
    .filter((v) => v.local || v.published)
    .map((v) => roman(v.volume));
  return (
    <main className="content narrow">
      <Head page="settings" />
      <h3>Чтение и аудиокнига</h3>
      <p>
        Прогресс и заметки хранятся в этом браузере.{" "}
        {texts.length
          ? "Доступен полный текст · Том " + texts.join(", ") + "."
          : "В архиве есть указатель сцен по главам 1–" + last(w) + "."}
      </p>
      <button className="line" onClick={() => modal("progress")}>
        <Clock3 />
        Настроить прогресс
      </button>
      <Backup />
      <h3>Серый туман</h3>
      <label>
        Анимация
        <select
          value={u.motion}
          onChange={(e) => patch({ motion: e.target.value })}
        >
          <option value="auto">По возможностям устройства</option>
          <option value="full">Плавное движение</option>
          <option value="still">Без движения</option>
          <option value="lite">Облегчённый режим</option>
        </select>
      </label>
      <p>Системная настройка уменьшенного движения имеет приоритет.</p>
    </main>
  );
}
