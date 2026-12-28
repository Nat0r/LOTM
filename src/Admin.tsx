import { useState } from "react";
import { api, useApp, titles } from "./core";
import {
  kinds,
  type Entry,
  type Book,
  type World,
  type Kind,
} from "../shared/model";
type Draft = { book: Book; revision: number; plate?: string };
export default function Admin() {
  const { preview, go } = useApp();
  const [key, token] = useState(""),
    [draft, set] = useState<Draft>(),
    [id, pick] = useState(""),
    [raw, write] = useState(""),
    [info, status] = useState(""),
    [at, number] = useState(1),
    [kind, type] = useState<Kind>("people"),
    [source, cite] = useState(""),
    [n, chapter] = useState(1),
    [busy, toggle] = useState(false);
  const book = draft?.book;
  const entry = book?.entries.find((e) => e.id === id);
  const c = book?.chapters[n - 1];
  async function run(fn: () => Promise<void>) {
    toggle(true);
    status("");
    try {
      await fn();
    } catch (e) {
      status(String(e));
    } finally {
      toggle(false);
    }
  }
  function reload(data: Draft) {
    set({ ...data, plate: data.plate ?? draft?.plate });
    write(JSON.stringify(data.book, null, 2));
  }
  function change(update: Partial<Book>) {
    if (draft) reload({ ...draft, book: { ...draft.book, ...update } });
  }
  function edit(p: Partial<Entry>) {
    change({
      entries: book!.entries.map((e) => (e.id === id ? { ...e, ...p } : e)),
    });
  }
  function add() {
    const uid = crypto.randomUUID();
    const e: Entry = {
      id: uid,
      kind,
      name: "Новая запись",
      source,
      at,
      published: false,
      links: [],
      markers: [],
      facts: [],
      images: [],
    };
    change({ entries: [...book!.entries, e] });
    pick(uid);
  }
  const dirty = raw !== JSON.stringify(book, null, 2);
  return (
    <main className="content editor">
      <h1>Редактор архива</h1>
      {!book ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () =>
              reload(await api<Draft>("admin", undefined, key)),
            );
          }}
        >
          <label>
            Ключ администратора
            <input
              type="password"
              required
              value={key}
              onChange={(e) => token(e.target.value)}
            />
          </label>
          <p>Доступ настраивается владельцем сервера через ADMIN_TOKEN.</p>
          <button disabled={busy} className="primary">
            Войти
          </button>
        </form>
      ) : (
        <>
          <div className="row">
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (
                    !confirm(
                      "Сохранить текущую редакцию базы целиком и опубликовать проверенные записи?",
                    )
                  )
                    return;
                  reload(
                    await api<Draft>(
                      "admin",
                      { revision: draft.revision, book: JSON.parse(raw) },
                      key,
                    ),
                  );
                  status(
                    "Сохранено. Обновите страницу для загрузки новой версии.",
                  );
                })
              }
            >
              Проверить и сохранить
            </button>
            <button
              className="line"
              onClick={() => {
                set(undefined);
                token("");
                write("");
              }}
            >
              Выйти
            </button>
          </div>
          <p>
            Публикация каждой версии, связи и изображения подтверждается
            отдельно. Сохраните изменения перед просмотром.
          </p>
          <div className="row">
            <label>
              Глава раскрытия
              <input
                type="number"
                min={0}
                value={at}
                onChange={(e) => number(+e.target.value)}
              />
            </label>
            <button
              className="line"
              onClick={() =>
                run(async () => {
                  preview(
                    await api<World>("admin/preview/" + at, undefined, key),
                  );
                  go("home");
                })
              }
            >
              Просмотр опубликованного
            </button>
          </div>
          <fieldset disabled={dirty}>
            <label>
              Источник для новых сведений
              <input value={source} onChange={(e) => cite(e.target.value)} />
            </label>
            <div className="row">
              <select
                aria-label="Тип"
                value={kind}
                onChange={(e) => type(e.target.value as Kind)}
              >
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {titles[k]}
                  </option>
                ))}
              </select>
              <button className="line" onClick={add}>
                Добавить запись
              </button>
            </div>
            <label>
              Запись
              <select value={id} onChange={(e) => pick(e.target.value)}>
                <option value="">Выберите запись</option>
                {book.entries.map((e) => (
                  <option key={e.id} value={e.id}>
                    {titles[e.kind]} · {e.name}
                  </option>
                ))}
              </select>
            </label>
            {entry && (
              <section>
                <label>
                  Название
                  <input
                    value={entry.name}
                    onChange={(e) => edit({ name: e.target.value })}
                  />
                </label>
                <label>
                  Источник
                  <input
                    value={entry.source}
                    onChange={(e) => edit({ source: e.target.value })}
                  />
                </label>
                <label>
                  Открыть после главы
                  <input
                    type="number"
                    value={entry.at}
                    onChange={(e) => edit({ at: +e.target.value })}
                  />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={entry.published}
                    onChange={() => edit({ published: !entry.published })}
                  />
                  Запись проверена
                </label>
                {entry.facts.map((f, i) => {
                  function fact(change: Partial<typeof f>) {
                    edit({
                      facts: entry!.facts.map((item, k) =>
                        k === i ? { ...item, ...change } : item,
                      ),
                    });
                  }
                  return (
                    <div key={i} className="fact">
                      <input
                        aria-label="Свойство"
                        value={f.property}
                        onChange={(e) => fact({ property: e.target.value })}
                      />
                      <textarea
                        aria-label="Значение"
                        value={f.value}
                        onChange={(e) => fact({ value: e.target.value })}
                      />
                      <label>
                        Глава
                        <input
                          type="number"
                          min={1}
                          value={f.at}
                          onChange={(e) => fact({ at: +e.target.value })}
                        />
                      </label>
                      <input
                        aria-label="Источник факта"
                        placeholder="Источник"
                        value={f.source}
                        onChange={(e) => fact({ source: e.target.value })}
                      />
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={f.published}
                          onChange={() => fact({ published: !f.published })}
                        />
                        Проверено
                      </label>
                    </div>
                  );
                })}
                <button
                  className="line"
                  onClick={() =>
                    edit({
                      facts: [
                        ...entry.facts,
                        {
                          property: "Описание",
                          value: "",
                          at,
                          source,
                          published: false,
                        },
                      ],
                    })
                  }
                >
                  Добавить версию факта
                </button>
                <label>
                  Иллюстрация или карта · до 2 МБ
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 2000000 || !source) {
                        status(
                          "Укажите источник и выберите изображение до 2 МБ.",
                        );
                        return;
                      }
                      const reader = new FileReader();
                      reader.onload = () =>
                        edit({
                          images: [
                            ...entry.images,
                            {
                              at,
                              credit: source,
                              published: false,
                              src: String(reader.result),
                            },
                          ],
                        });
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {entry.images.map((image, i) => (
                  <label className="check" key={i}>
                    <input
                      type="checkbox"
                      checked={image.published}
                      onChange={() =>
                        edit({
                          images: entry.images.map((f, k) =>
                            k === i ? { ...f, published: !f.published } : f,
                          ),
                        })
                      }
                    />
                    <img width={80} src={image.src} alt="" />
                    Глава {image.at} · {image.credit}
                  </label>
                ))}
                {entry.kind === "map" && (
                  <>
                    <p>
                      Нажмите на схему, чтобы добавить маркер на выбранной
                      главе. Для замены карты добавьте отдельную запись с полем
                      «Слой» со значением «Подложка» и изображением 3∶2.
                    </p>
                    <div
                      className="plot"
                      onClick={(e) => {
                        const b = e.currentTarget.getBoundingClientRect();
                        edit({
                          markers: [
                            ...entry.markers,
                            {
                              at,
                              x: (e.clientX - b.left) / b.width,
                              y: (e.clientY - b.top) / b.height,
                              published: false,
                            },
                          ],
                        });
                      }}
                    >
                      <img
                        src={
                          book.entries
                            .find((e) =>
                              e.facts.some(
                                (f) =>
                                  f.property === "Слой" &&
                                  f.value === "Подложка",
                              ),
                            )
                            ?.images.at(-1)?.src || draft.plate
                        }
                        alt="Схема"
                      />
                      {entry.markers.map((m, i) => (
                        <b
                          key={i}
                          style={{
                            left: m.x * 100 + "%",
                            top: m.y * 100 + "%",
                          }}
                        />
                      ))}
                    </div>
                    {entry.markers.map((m, i) => (
                      <label key={i} className="check">
                        <input
                          type="checkbox"
                          checked={m.published}
                          onChange={() =>
                            edit({
                              markers: entry.markers.map((f, k) =>
                                k === i ? { ...f, published: !f.published } : f,
                              ),
                            })
                          }
                        />
                        Маркер · Глава {m.at}
                      </label>
                    ))}
                  </>
                )}
              </section>
            )}
            <details>
              <summary>Главы и тексты</summary>
              <label>
                Номер
                <input
                  type="number"
                  value={n}
                  min={1}
                  max={book.chapters.length}
                  onChange={(e) => chapter(+e.target.value)}
                />
              </label>
              {c && (
                <>
                  <label>
                    Источник и права
                    <input
                      value={c.source || ""}
                      onChange={(e) =>
                        change({
                          chapters: book.chapters.map((t) =>
                            t === c
                              ? { ...t, source: e.target.value || undefined }
                              : t,
                          ),
                        })
                      }
                    />
                  </label>
                  <textarea
                    aria-label="Текст главы"
                    value={c.text || ""}
                    onChange={(e) =>
                      change({
                        chapters: book.chapters.map((t) =>
                          t === c ? { ...t, text: e.target.value } : t,
                        ),
                      })
                    }
                  />
                </>
              )}
              <button
                className="line"
                onClick={() => {
                  const number = book.chapters.length + 1;
                  change({
                    chapters: [
                      ...book.chapters,
                      { number, volume: book.chapters.at(-1)!.volume },
                    ],
                  });
                  chapter(number);
                }}
              >
                Добавить главу
              </button>
            </details>
          </fieldset>
          <details open={dirty}>
            <summary>JSON · импорт, экспорт и связи</summary>
            <input
              type="file"
              accept=".json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) write(await f.text());
              }}
            />
            <textarea
              aria-label="База JSON"
              value={raw}
              onChange={(e) => write(e.target.value)}
            />
            {dirty && (
              <p>
                Поля формы приостановлены. Проверьте и сохраните JSON либо
                отмените правки.
              </p>
            )}
            <div className="row">
              <button className="line" onClick={() => reload(draft)}>
                Отменить правки JSON
              </button>
              <button
                className="line"
                onClick={() => {
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(
                    new Blob([raw], { type: "application/json" }),
                  );
                  a.download = "atlas.json";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                }}
              >
                Скачать JSON
              </button>
            </div>
          </details>
        </>
      )}
      {info && <div role="status">{info}</div>}
    </main>
  );
}
