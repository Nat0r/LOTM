import "./analytics";
import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Menu,
  ChevronDown,
  Settings,
  Clock3,
  Check,
  Headphones,
  ChevronRight,
  X,
  Plus,
  Minus,
  Search,
  Library,
} from "lucide-react";
import {
  useMedia,
  Context,
  Dialog,
  useApp,
  icons,
  titles,
  pages,
  local,
  storeKey,
  api,
  motionOf,
  type User,
  type Modal,
} from "./core";
import {
  type World,
  type Page,
  type RecordView,
  kinds,
  discoveries,
  last,
} from "../shared/model";
import Home from "./Home";
import News from "./News";
import Finder from "./Finder";
import Fortune from "./Fortune";
import { Archive, Dossier, NoteForm, Notes, Preferences } from "./Archive";
import "./styles.css";
import "./interior.css";
import "./volume.css";
import "./portraits.css";
import "./paths.css";
import "./table.css";
import "./discover.css";
// Every room is loaded when its door is opened.
const Atlas = lazy(() => import("./Atlas"));
const Reader = lazy(() => import("./Reader"));
const Paths = lazy(() => import("./Paths"));
const Table = lazy(() => import("./Table"));
const Board = lazy(() => import("./Board"));
const Bonds = lazy(() => import("./Bonds"));
function Nav({ page }: { page: Page }) {
  const { go, modal, u } = useApp();
  return (
    <header>
      <button className="brand" onClick={() => go("home")}>
        <img src="/seal.svg" alt="" />
        <span>
          Над серым туманом<small>Above the Fog</small>
        </span>
      </button>
      <nav>
        {(["home", "reader", "map", "people", "notes"] as Page[]).map((p) =>
          p === "people" ? (
            <button
              key={p}
              className={inArchive(page) ? "active" : ""}
              onClick={() => modal("archive")}
            >
              Архив
              <ChevronDown />
            </button>
          ) : (
            <button
              key={p}
              className={page === p ? "active" : ""}
              onClick={() => go(p)}
            >
              {titles[p]}
            </button>
          ),
        )}
      </nav>
      <div className="actions">
        <button
          aria-label="Поиск"
          title="Поиск · Ctrl+K"
          onClick={() => modal("search")}
        >
          <Search />
        </button>
        <button
          aria-label="Прогресс чтения"
          title="Прогресс чтения"
          onClick={() => modal("progress")}
        >
          <Clock3 />
          {u.max > 0 && <span>{u.asOf ?? u.max}</span>}
        </button>
        <b />
        <button
          aria-label="Настройки"
          title="Настройки"
          onClick={() => go("settings")}
        >
          <Settings />
        </button>
        <button
          aria-label="Меню"
          className="mobile"
          onClick={() => modal("menu")}
        >
          <Menu />
        </button>
      </div>
    </header>
  );
}
const inArchive = (page: Page) =>
  page !== "map" &&
  (["log", "board", "bonds"].includes(page) || kinds.some((k) => k === page));
// Thumbs reach the lower edge of a phone, the header stays for search and progress.
function Dock({ page }: { page: Page }) {
  const { go, modal } = useApp();
  // The same width as in interior.css, where the upper menu folds away.
  if (!useMedia("(max-width: 940px)")) return null;
  return (
    <nav className="dock" aria-label="Разделы">
      {(["home", "reader", "map", "people", "notes"] as Page[]).map((p) => {
        const archive = p === "people",
          Icon = archive ? Library : icons[p];
        const here = archive ? inArchive(page) : page === p;
        return (
          <button
            key={p}
            className={here ? "active" : ""}
            aria-current={here ? "page" : undefined}
            onClick={() => (archive ? modal("archive") : go(p))}
          >
            <Icon />
            <span>{archive ? "Архив" : titles[p]}</span>
          </button>
        );
      })}
    </nav>
  );
}
function Navigation({ all }: { all: boolean }) {
  const { go } = useApp();
  return (
    <>
      <h2>{all ? "Навигация" : "Архив мира"}</h2>
      <div className="navlist">
        {(all
          ? pages
          : pages.filter(
              (p) =>
                !["home", "reader", "map", "notes", "settings"].includes(p),
            )
        ).map((p) => {
          const Icon = icons[p];
          return (
            <button key={p} onClick={() => go(p)}>
              <Icon />
              {titles[p]}
              <ChevronRight />
            </button>
          );
        })}
      </div>
    </>
  );
}
function Progress() {
  const { w, u, progress, busy } = useApp();
  const [past, set] = useState(u.asOf !== null),
    [n, number] = useState(String(u.asOf ?? u.max)),
    [audio, toggle] = useState(u.audio);
  const cap = past ? u.max : last(w);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void progress(
          past ? u.done : +n,
          past || +n < u.max ? +n : null,
          audio,
        );
      }}
    >
      <h2>Прогресс чтения</h2>
      <p>
        Открыта глава {u.current || "—"} · Прочитана {u.done || "—"}
        <br />
        Подтверждённая граница — {u.max}
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={past}
          onChange={() => {
            set(!past);
            number(String(u.max));
          }}
        />
        Исторический просмотр
      </label>
      <label>
        {past ? "Показать мир после главы" : "Прочитано по главу включительно"}
        <input
          type="number"
          min={0}
          required
          max={cap}
          value={n}
          onChange={(e) => number(e.target.value)}
        />
      </label>
      <p>
        {past
          ? "Открытия более поздних глав будут скрыты. Прогресс сохранится."
          : "Подтверждение откроет сведения до выбранной главы. Выбор более ранней главы включит исторический просмотр."}
      </p>
      <label className="check">
        <input
          type="checkbox"
          checked={audio}
          onChange={() => toggle(!audio)}
        />
        <Headphones />
        Режим аудиокниги
      </label>
      <button className="primary" disabled={busy}>
        <Check />
        {past ? "Показать срез" : "Подтвердить прогресс"}
      </button>
    </form>
  );
}
const route = () => pages.find((p) => p === location.hash.slice(1)) || "home";
function App() {
  const [page, setPage] = useState(route),
    [u, setUser] = useState(local),
    [w, setWorld] = useState<World>();
  const [popup, modal] = useState<Modal>(null),
    [detail, show] = useState<string>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [msg, notify] = useState(""),
    [found, reveal] = useState<number>();
  const timer = useRef(0);
  function patch(p: Partial<User>) {
    setUser((old) => ({ ...old, ...p }));
  }
  useEffect(() => {
    try {
      const data = JSON.stringify(u);
      if (localStorage.getItem(storeKey) !== data)
        localStorage.setItem(storeKey, data);
    } catch {
      notify("Браузер не смог сохранить изменения");
    }
  }, [u]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.code !== "KeyK") return;
      e.preventDefault();
      modal("search");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    function hash() {
      notify("");
      reveal(undefined);
      setPage(route());
      show(undefined);
      modal(null);
      window.scrollTo(0, 0);
    }
    // Another tab can be showing the atlas next to the reader.
    let changeId = 0;
    async function sync(e: StorageEvent) {
      if (e.key !== storeKey || !e.newValue) return;
      const incoming = local(),
        id = ++changeId;
      const limit = incoming.asOf ?? incoming.max;
      try {
        const next = await api<World>("world?at=" + limit);
        if (id !== changeId || e.newValue !== localStorage.getItem(storeKey))
          return;
        setWorld(next);
        setUser(incoming);
        reveal(undefined);
        show((id) => (next.records.some((r) => r.id === id) ? id : undefined));
      } catch {
        notify("Не удалось обновить архив из соседней вкладки");
      }
    }
    window.addEventListener("storage", sync);
    window.addEventListener("hashchange", hash);
    void start();
    // The book is what most people open next.
    const early = window.setTimeout(() => void import("./Reader"), 2500);
    return () => {
      clearTimeout(early);
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("storage", sync);
    };
  }, []);
  useEffect(() => {
    if (!msg && found === undefined) return;
    timer.current = window.setTimeout(() => {
      notify("");
      reveal(undefined);
    }, 7000);
    return () => clearTimeout(timer.current);
  }, [msg, found]);
  async function start() {
    const load = (confirmed: number, asOf: number | null) =>
      api<World>("confirm", { confirmed, asOf: asOf ?? confirmed });
    wait(true);
    try {
      setWorld(await load(u.max, u.asOf));
    } catch (e) {
      // Progress saved for a longer edition is trimmed to the current book.
      try {
        const end = last(await api<World>("world"));
        if (u.max <= end) throw e;
        const cut = (n: number) => Math.min(n, end);
        const asOf = u.asOf === null ? null : cut(u.asOf);
        setWorld(await load(end, asOf));
        patch({ max: end, done: cut(u.done), current: cut(u.current), asOf });
      } catch {
        fail(String(e));
      }
    } finally {
      wait(false);
    }
  }
  async function update(
    n: number,
    asOf: number | null,
    audio = u.audio,
    quiet = audio,
  ) {
    if (busy) return;
    wait(true);
    const max = Math.max(n, u.max);
    try {
      const next = await api<World>("confirm", {
        confirmed: max,
        asOf: asOf ?? max,
      });
      setWorld(next);
      const { fresh, changed } = discoveries(next, u.max);
      const opened =
        asOf === null && n > u.max && fresh.length + changed.length > 0;
      patch({
        max,
        asOf,
        done: n,
        audio,
        news: opened ? (u.news ?? u.max) : u.news,
      });
      const keepDetail = next.records.some((r) => r.id === detail);
      modal(opened && !quiet && !keepDetail ? "news" : null);
      if (!keepDetail) show(undefined);
      reveal(opened && (quiet || keepDetail) ? u.max : undefined);
      notify(
        asOf !== null
          ? "Архив после главы " + asOf
          : opened
            ? ""
            : quiet && n > u.max
              ? "Глава " + n + " отмечена прочитанной"
              : "Прогресс сохранён",
      );
    } catch {
      notify("Не удалось сохранить прогресс. Повторите попытку.");
    } finally {
      wait(false);
    }
  }
  // A file opened from the news leads back to them when it is closed.
  const [back, keep] = useState(false);
  const seen = () => {
    if (popup === "news" || back) patch({ news: null });
    keep(false);
  };
  function go(p: Page) {
    seen();
    show(undefined);
    modal(null);
    if (location.hash !== "#" + p) location.hash = p;
  }
  const [jump, setJump] = useState<{ n: number; line: number }>();
  function read(n: number, pos?: number, line?: number) {
    setJump(line === undefined ? undefined : { n, line });
    if (pos !== undefined) localStorage.setItem("pos:" + n, String(pos));
    patch({ current: n });
    go("reader");
  }
  function open(r?: RecordView) {
    if (r && popup === "news") keep(true);
    if (!r && back) {
      keep(false);
      show(undefined);
      modal("news");
      return;
    }
    show(r?.id);
    modal(null);
  }
  if (!w)
    return (
      <div className="empty">
        {error ? (
          <>
            <p>Не удалось загрузить атлас. {error}</p>
            <button className="line" onClick={() => location.reload()}>
              Повторить
            </button>
          </>
        ) : (
          <img src="/seal.svg" alt="Загрузка" />
        )}
      </div>
    );
  const selected = w.records.find((r) => r.id === detail);
  const newItems = found === undefined ? [] : discoveries(w, found).fresh;
  const answers = found === undefined ? [] : discoveries(w, found).changed;
  const banner = u.asOf !== null || u.audio;
  return (
    <Context.Provider
      value={{
        u,
        w,
        go,
        read,
        patch,
        modal,
        open,
        busy,
        notify,
        progress: (n, a = null, b, quiet) => update(n, a, b, quiet),
      }}
    >
      <div
        className={
          "app " + page + "Page " + motionOf(u) + (banner ? " banner" : "")
        }
      >
        <Nav page={page} />
        {banner && (
          <div className="strip">
            {u.asOf !== null && !u.audio ? (
              <>
                <span>Исторический просмотр · {u.asOf}</span>
                <button onClick={() => update(u.done, null)}>Вернуться</button>
              </>
            ) : (
              <>
                <Headphones />
                {u.asOf !== null && (
                  <button
                    title="Вернуться к текущей главе"
                    onClick={() => update(u.done, null)}
                  >
                    Срез · Вернуться
                  </button>
                )}
                <button
                  aria-label="Назад по аудиокниге"
                  disabled={busy || !w.limit}
                  onClick={() => update(u.done, w.limit - 1)}
                >
                  <Minus />
                </button>
                <button onClick={() => modal("progress")}>
                  Прослушано {w.limit}
                </button>
                <button
                  aria-label="Следующая прослушана"
                  disabled={busy || w.limit >= last(w)}
                  onClick={() =>
                    w.limit + 1 < u.max
                      ? update(u.done, w.limit + 1)
                      : update(w.limit + 1, null)
                  }
                >
                  <Plus />
                </button>
              </>
            )}
          </div>
        )}
        <Suspense
          fallback={
            <div className="empty opening">
              <img src="/seal.svg" alt="" />
              Туман расступается…
            </div>
          }
        >
          {page === "home" ? (
            <Home />
          ) : page === "reader" ? (
            <Reader jump={jump} />
          ) : page === "map" ? (
            <Atlas />
          ) : page === "settings" ? (
            <Preferences />
          ) : page === "paths" ? (
            <Paths />
          ) : page === "tarot" ? (
            <Table />
          ) : page === "board" ? (
            <Board />
          ) : page === "bonds" ? (
            <Bonds />
          ) : page === "notes" ? (
            <Notes />
          ) : (
            <Archive key={page} page={page} />
          )}
        </Suspense>
        {page !== "reader" && <Dock page={page} />}
        {selected && !popup && (
          <Dialog key={selected.id} side close={() => open()}>
            <Dossier r={selected} />
          </Dialog>
        )}
        {popup && (
          <Dialog
            key={popup}
            look={
              { news: "news", search: "finderBox", fortune: "fortune" }[
                popup as string
              ] ?? ""
            }
            close={() => {
              if (popup === "news") patch({ news: null });
              modal(null);
            }}
          >
            {popup === "news" ? (
              <News from={u.news ?? w.limit} />
            ) : popup === "search" ? (
              <Finder />
            ) : popup === "fortune" ? (
              <Fortune />
            ) : popup === "progress" ? (
              <Progress />
            ) : popup === "note" ? (
              <NoteForm record={selected} />
            ) : (
              <Navigation all={popup === "menu"} />
            )}
          </Dialog>
        )}
        {(msg || newItems.length + answers.length > 0) && (
          <aside className={"toast" + (msg ? "" : " unlocked")} role="status">
            <button
              className="close"
              aria-label="Скрыть"
              onClick={() => {
                notify("");
                reveal(undefined);
              }}
            >
              <X />
            </button>
            {msg || (
              <>
                <strong>Серый туман рассеивается…</strong>
                {[...newItems, ...answers.map((a) => a.record)]
                  .slice(0, 3)
                  .map((record, i) => (
                    <button
                      key={record.id + i}
                      onClick={() => {
                        open(record);
                        reveal(undefined);
                      }}
                    >
                      {record.name}
                    </button>
                  ))}
                <button
                  onClick={() => {
                    modal("news");
                    reveal(undefined);
                  }}
                >
                  Что нового <ChevronRight />
                </button>
              </>
            )}
          </aside>
        )}
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
