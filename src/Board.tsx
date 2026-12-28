import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  BookOpen,
  Feather,
  FolderOpen,
  List,
  Maximize2,
  Minimize2,
  Minus,
  NotebookPen,
  Pin,
  Plus,
  RotateCcw,
  Scan,
  X,
} from "lucide-react";
import { api, calm, useApp, useMedia, Empty, titles } from "./core";
import { Portrait } from "./Archive";
import { ownText, paragraphs } from "./library";
import {
  arrange,
  bounds,
  place,
  size,
  type Box,
  type Kind,
  type Point,
} from "./boardLayout";
import { passage } from "../shared/passage";
import {
  called,
  verdict,
  verdicts,
  type RecordView,
  type World,
} from "../shared/model";
import "./board.css";
type Item = {
  key: string;
  kind: Kind;
  text: string;
  at?: number;
  property?: string;
  title?: string;
  record?: RecordView;
};
type Shape = Record<string, Record<string, Point>>;
const store = "board",
  opened = "board:seen",
  look = "board:view";
function stored<T>(key: string, empty: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "") as T;
  } catch {
    return empty;
  }
}
function remember(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The arrangement is a convenience and may be lost.
  }
}
const labels: Record<Kind, string> = {
  question: "Дело",
  clue: "Улика",
  photo: "Связано с делом",
  answer: "Ответ",
  guess: "Предположение",
  theory: "Ваша теория",
};
function collect(
  w: World,
  r: RecordView,
  notes: { id: string; text: string }[],
) {
  const facts = (name: string) => r.history.filter((f) => f.property === name);
  const items: Item[] = [
    {
      key: "question",
      kind: "question",
      text: r.fields["Описание"],
      record: r,
    },
  ];
  for (const f of facts("Улика"))
    items.push({
      key: "clue" + f.at,
      kind: "clue",
      text: f.value,
      at: f.at,
      property: f.property,
    });
  for (const l of r.links) {
    const e = w.records.find((e) => e.id === l.to)!;
    if (e.kind !== "events")
      items.push({ key: e.id, kind: "photo", text: l.label, record: e });
  }
  for (const [kind, name] of [
    ["answer", "Разгадка"],
    ["guess", "Предположение"],
  ] as const) {
    const f = facts(name).at(-1);
    if (f)
      items.push({
        key: kind,
        kind,
        text: f.value,
        at: f.at,
        property: f.property,
        title: kind === "answer" ? "Ответ" : "Предположение",
      });
  }
  for (const n of notes)
    items.push({
      key: n.id,
      kind: "theory",
      text: n.text,
      title: "Ваша теория",
    });
  return items;
}
// Which papers speak about which faces: by the name or by the scene of the chapter.
function threads(w: World, items: Item[]): [string, string][] {
  const photos = items.filter((i) => i.kind === "photo");
  const pairs: [string, string][] = [];
  for (const paper of items) {
    if (paper.kind === "photo" || paper.kind === "question") continue;
    const scene = w.records.find(
      (e) => e.kind === "events" && e.at === paper.at,
    );
    const text = paper.text.toLowerCase();
    for (const { key, record } of photos) {
      const named = called(record!)
        .toLowerCase()
        .split(/[\s«»]+/)
        .some((s) => s.length > 3 && text.includes(s.slice(0, s.length - 1)));
      if (named || scene?.links.some((l) => l.to === key))
        pairs.push([paper.key, key]);
    }
  }
  return pairs;
}
const rope = (a: Point, b: Point) => {
  const sag = 12 + Math.hypot(a.x - b.x, a.y - b.y) * 0.055;
  return `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + sag} ${b.x} ${b.y}`;
};
type Camera = { x: number; y: number; k: number };
const near = 1.9,
  far = 0.16,
  // Width of the wooden frame around the cork.
  rim = 28;
export default function Board() {
  const { w, u, open, read, modal, go, notify } = useApp();
  const cases = w.records
    .filter((r) => r.kind === "mystery")
    .sort((a, b) => b.changes.at(-1)! - a.changes.at(-1)! || b.at - a.at);
  const phone = useMedia("(max-width: 760px)");
  const [picked, choose] = useState(""),
    [moved, move] = useState<Shape>(() => stored<Shape>(store, {})),
    [selected, select] = useState(""),
    [heights, measure] = useState<Record<string, number>>({}),
    [fresh, mark] = useState<string[]>([]),
    [view, show] = useState<string>(() => stored(look, "")),
    [full, enlarge] = useState(false);
  const room = useRef<HTMLElement>(null),
    frame = useRef<HTMLDivElement>(null),
    world = useRef<HTMLDivElement>(null),
    camera = useRef<Camera>({ x: 0, y: 0, k: 1 }),
    touched = useRef(false),
    pointers = useRef(new Map<number, Point>()),
    grip = useRef<{ key: string; from: Point; at: Point; far: boolean }>(null);
  const r = cases.find((c) => c.id === picked) ?? cases[0];
  // A phone starts with a string of notes, the whole board is one tap away.
  const listed = (view || (phone ? "list" : "board")) === "list";
  const items = useMemo(
    () =>
      r
        ? collect(
            w,
            r,
            u.notes.filter((n) => n.to === r.id && n.at <= w.limit),
          )
        : [],
    [w, r, u.notes],
  );
  const pairs = useMemo(() => threads(w, items), [w, items]);
  const boxes = useMemo<Box[]>(
    () =>
      items.map((i) => ({
        key: i.key,
        kind: i.kind,
        height: heights[i.key] ?? size(i.kind, i.text),
      })),
    [items, heights],
  );
  const homes = useMemo(() => arrange(boxes), [boxes]);
  const at = (key: string) => place(moved[r?.id]?.[key], homes[key]);
  const own = moved[r?.id];
  // The board itself grows with the case, so it is never crowded and never empty.
  const area = useMemo(
    () => bounds(boxes, homes, grip.current ? undefined : own),
    [boxes, homes, own],
  );
  const related = useMemo(() => {
    if (!selected) return undefined;
    const set = new Set([selected, "question"]);
    for (const [a, b] of pairs) {
      if (a === selected) set.add(b);
      if (b === selected) set.add(a);
    }
    return set;
  }, [pairs, selected]);
  const active = items.find((i) => i.key === selected);
  function apply(next: Camera, smooth = false) {
    camera.current = next;
    const el = world.current;
    if (!el) return;
    el.style.transition = smooth && !calm(u) ? "transform 0.45s ease" : "none";
    el.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.k})`;
  }
  function fit(smooth = false) {
    const box = frame.current;
    if (!box || !box.clientWidth) return;
    const k = Math.min(
      1.12,
      (box.clientWidth - 24) / (area.w + rim * 2),
      (box.clientHeight - 24) / (area.h + rim * 2),
    );
    touched.current = false;
    apply(
      {
        k,
        x: (box.clientWidth - area.w * k) / 2 - area.x * k,
        y: (box.clientHeight - area.h * k) / 2 - area.y * k,
      },
      smooth,
    );
  }
  function zoom(times: number, centre?: Point, smooth = false) {
    const box = frame.current!,
      { x, y, k } = camera.current;
    const c = centre ?? { x: box.clientWidth / 2, y: box.clientHeight / 2 };
    const next = Math.min(near, Math.max(far, k * times));
    touched.current = true;
    apply(
      {
        k: next,
        x: c.x - ((c.x - x) / k) * next,
        y: c.y - ((c.y - y) / k) * next,
      },
      smooth,
    );
  }
  const local = (e: { clientX: number; clientY: number }) => {
    const box = frame.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  // Papers have different lengths. Their real heights are known after the first paint.
  useLayoutEffect(() => {
    const el = world.current;
    if (!el || listed) return;
    const check = () => {
      const next = Object.fromEntries(
        [...el.querySelectorAll<HTMLElement>("[data-key]")].map((c) => [
          c.dataset.key!,
          c.offsetHeight,
        ]),
      );
      measure((old) =>
        Object.keys(next).every((k) => Math.abs((old[k] ?? 0) - next[k]) < 3)
          ? old
          : { ...old, ...next },
      );
    };
    check();
    let alive = true;
    void document.fonts.ready.then(() => alive && check());
    return () => {
      alive = false;
    };
  }, [items, listed]);
  useLayoutEffect(() => {
    if (!listed && !touched.current) fit();
  }, [area, listed]);
  useEffect(() => {
    const box = frame.current;
    if (!box || listed) return;
    const observer = new ResizeObserver(() => {
      if (!touched.current) fit();
    });
    observer.observe(box);
    // React listens to the wheel passively, but the page must not scroll here.
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (
        e.shiftKey ||
        (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey)
      ) {
        const c = camera.current;
        touched.current = true;
        apply({ ...c, x: c.x - (e.deltaX || e.deltaY), y: c.y });
      } else
        zoom(
          Math.exp(-Math.max(-90, Math.min(90, e.deltaY)) * 0.0022),
          local(e),
        );
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      box.removeEventListener("wheel", wheel);
    };
  }, [area, listed]);
  // Papers that were not here at the last visit are pinned before the reader's eyes.
  useEffect(() => {
    if (!r) return;
    const seen = stored<Record<string, string[]>>(opened, {}),
      keys = items.map((i) => i.key);
    mark(seen[r.id] ? keys.filter((k) => !seen[r.id].includes(k)) : []);
    remember(opened, {
      ...seen,
      [r.id]: [...new Set([...(seen[r.id] ?? []), ...keys])],
    });
    select("");
    touched.current = false;
  }, [r?.id, items.length]);
  useEffect(() => {
    const change = () => enlarge(document.fullscreenElement === room.current);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  if (!r)
    return (
      <main className="content">
        <div className="heading">
          <h1>{titles.board}</h1>
        </div>
        <Empty />
      </main>
    );
  const keep = (next: Shape) => {
    move(next);
    remember(store, next);
  };
  async function passageOf(i: Item) {
    if (!i.at) return;
    const mine = await ownText(i.at).catch(() => undefined);
    const line = mine
      ? passage(i.text, paragraphs(mine))
      : (
          await api<{ line?: number }>("passage", {
            id: r.id,
            at: i.at,
            property: i.property,
          }).catch(() => ({ line: undefined }))
        ).line;
    if (line === undefined) notify("Точный абзац не нашёлся, открыта глава");
    read(i.at, 0, line);
  }
  const chapter = (i: Item) =>
    i.at && <button onClick={() => read(i.at!, 0)}>Глава {i.at}</button>;
  const body = (i: Item) =>
    i.kind === "question" ? (
      <>
        <span className={"verdict v" + verdicts.indexOf(verdict(r))}>
          {verdict(r)}
        </span>
        <h2>{r.name}</h2>
        <p>{i.text}</p>
        <button onClick={() => open(r)}>Открыть дело</button>
      </>
    ) : i.kind === "photo" ? (
      <>
        <span className="photoFace">
          <Portrait r={i.record!} />
          <strong>{called(i.record!)}</strong>
        </span>
        <small>{i.text}</small>
      </>
    ) : (
      <>
        {i.title && <small>{i.title}</small>}
        <p>{i.text}</p>
        {chapter(i)}
      </>
    );
  const other = (e: RecordView) =>
    cases.filter((c) => c !== r && c.links.some((l) => l.to === e.id));
  const centre = at("question");
  const card = (i: Item, n: number) => {
    const p = at(i.key),
      late = fresh.indexOf(i.key);
    return (
      <article
        key={r.id + i.key}
        data-key={i.key}
        tabIndex={0}
        className={
          "pinned " +
          { clue: "paper", question: "question", photo: "photo" }[
            i.kind as string
          ] +
          (["answer", "guess", "theory"].includes(i.kind)
            ? " paper " + i.kind
            : "") +
          (late >= 0 ? " fresh" : "") +
          (selected === i.key ? " chosen" : "") +
          (related && !related.has(i.key) ? " dim" : "")
        }
        style={
          {
            left: p.x,
            top: p.y,
            "--tilt": n ? ((n * 37) % 7) - 3 + "deg" : "0deg",
            "--late": (late >= 0 ? 0.5 + late * 0.45 : n * 0.045) + "s",
            "--stain": ((n * 131) % 400) + "px " + ((n * 77) % 400) + "px",
          } as CSSProperties
        }
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.target !== e.currentTarget) return;
          select(selected === i.key ? "" : i.key);
        }}
      >
        {body(i)}
        {late >= 0 && <em className="newMark">новое</em>}
      </article>
    );
  };
  return (
    <main className={"boardRoom" + (listed ? " asList" : "")} ref={room}>
      <div className="boardBar">
        <h1>{titles.board}</h1>
        <select
          aria-label="Дело"
          value={r.id}
          onChange={(e) => choose(e.target.value)}
        >
          {verdicts.map((v) => (
            <optgroup key={v} label={v}>
              {cases
                .filter((c) => verdict(c) === v)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        <button
          className="line"
          onClick={() => {
            open(r);
            modal("note");
          }}
        >
          <Feather />
          Своя теория
        </button>
        {!listed && own && (
          <button
            className="line"
            onClick={() => {
              const next = { ...moved };
              delete next[r.id];
              touched.current = false;
              keep(next);
            }}
          >
            <RotateCcw />
            Разложить заново
          </button>
        )}
        {phone && (
          <button
            className="line"
            onClick={() => {
              const next = listed ? "board" : "list";
              touched.current = false;
              remember(look, next);
              show(next);
            }}
          >
            {listed ? <Pin /> : <List />}
            {listed ? "Доска" : "Список"}
          </button>
        )}
      </div>
      {listed ? (
        <div className="stringOfNotes">{items.map(card)}</div>
      ) : (
        <div
          ref={frame}
          className="boardView"
          onPointerDown={(e) => {
            if (e.button || (e.target as Element).closest("button, a")) return;
            const p = local(e),
              c = (e.target as Element).closest<HTMLElement>("[data-key]");
            pointers.current.set(e.pointerId, p);
            frame.current!.setPointerCapture(e.pointerId);
            grip.current =
              pointers.current.size === 1
                ? {
                    key: c?.dataset.key ?? "",
                    from: p,
                    at: c ? at(c.dataset.key!) : camera.current,
                    far: false,
                  }
                : null;
            if (e.pointerType === "mouse") e.preventDefault();
          }}
          onPointerMove={(e) => {
            const old = pointers.current.get(e.pointerId);
            if (!old) return;
            const p = local(e);
            pointers.current.set(e.pointerId, p);
            const all = [...pointers.current.values()];
            if (all.length > 1) {
              // Two fingers: the distance scales, the middle point carries the board.
              const still = all.find((q) => q !== p)!,
                before = Math.hypot(old.x - still.x, old.y - still.y) || 1,
                now = Math.hypot(p.x - still.x, p.y - still.y) || 1;
              const c = camera.current;
              apply({
                ...c,
                x: c.x + (p.x - old.x) / 2,
                y: c.y + (p.y - old.y) / 2,
              });
              zoom(now / before, {
                x: (p.x + still.x) / 2,
                y: (p.y + still.y) / 2,
              });
              return;
            }
            const g = grip.current;
            if (!g) return;
            const dx = p.x - g.from.x,
              dy = p.y - g.from.y;
            g.far ||= Math.hypot(dx, dy) > 5;
            if (!g.far) return;
            const { k } = camera.current;
            if (g.key)
              move((m) => ({
                ...m,
                [r.id]: {
                  ...m[r.id],
                  [g.key]: { x: g.at.x + dx / k, y: g.at.y + dy / k },
                },
              }));
            else {
              touched.current = true;
              apply({ k, x: g.at.x + dx, y: g.at.y + dy });
            }
          }}
          onPointerUp={(e) => {
            const g = grip.current;
            pointers.current.delete(e.pointerId);
            grip.current = null;
            if (!g) return;
            if (g.far && g.key) {
              touched.current = true;
              // A new object lets the board grow around the paper.
              keep({ ...moved, [r.id]: { ...moved[r.id] } });
            } else if (!g.far) select(g.key === selected ? "" : g.key);
          }}
          onPointerCancel={(e) => {
            pointers.current.delete(e.pointerId);
            grip.current = null;
          }}
          onDoubleClick={(e) => {
            if (!(e.target as Element).closest("[data-key], button"))
              zoom(1.5, local(e), true);
          }}
        >
          <div className="cork" ref={world} key={r.id}>
            <div
              className="woodFrame"
              style={{
                left: area.x - rim,
                top: area.y - rim,
                width: area.w + rim * 2,
                height: area.h + rim * 2,
              }}
            >
              <b className="corkFace" />
              <i />
              <i />
              <i />
              <i />
              <span className="chalk" aria-hidden>
                Дело № {Number(r.id.replace(/\D/g, "")) || 1}
              </span>
            </div>
            <svg className={related ? "hushed" : ""} aria-hidden>
              {items.slice(1).map((i) => {
                const d = rope(centre, at(i.key)),
                  late = fresh.indexOf(i.key);
                return (
                  <g
                    key={i.key}
                    className={
                      "thread" +
                      (late >= 0 ? " fresh" : "") +
                      (selected === i.key || selected === "question"
                        ? " lit"
                        : "")
                    }
                    style={
                      {
                        "--late": 0.5 + late * 0.45 + "s",
                      } as CSSProperties
                    }
                  >
                    <path className="fall" d={d} />
                    <path className="yarn" d={d} pathLength={1} />
                    <path className="twist" d={d} />
                  </g>
                );
              })}
              {pairs
                .filter(([a, b]) => a === selected || b === selected)
                .map(([a, b]) => (
                  <g key={a + b} className="thread lit side">
                    <path className="fall" d={rope(at(a), at(b))} />
                    <path
                      className="yarn"
                      d={rope(at(a), at(b))}
                      pathLength={1}
                    />
                  </g>
                ))}
            </svg>
            {items.map(card)}
          </div>
          <div className="lens">
            <button
              aria-label="Приблизить"
              onClick={() => zoom(1.35, undefined, true)}
            >
              <Plus />
            </button>
            <button
              aria-label="Отдалить"
              onClick={() => zoom(0.74, undefined, true)}
            >
              <Minus />
            </button>
            <button
              aria-label="Показать целиком"
              title="Показать целиком"
              onClick={() => fit(true)}
            >
              <Scan />
            </button>
            {document.fullscreenEnabled && (
              <button
                aria-label="На весь экран"
                title="На весь экран"
                onClick={() => {
                  if (full) void document.exitFullscreen();
                  else void room.current!.requestFullscreen().catch(() => {});
                }}
              >
                {full ? <Minimize2 /> : <Maximize2 />}
              </button>
            )}
          </div>
          {active && active.kind !== "question" && (
            <aside
              className="evidence"
              key={active.key}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                className="close icon"
                aria-label="Закрыть улику"
                onClick={() => select("")}
              >
                <X />
              </button>
              <small>
                {labels[active.kind]}
                {active.at ? " · глава " + active.at : ""}
              </small>
              {active.record ? (
                <h3>{called(active.record)}</h3>
              ) : (
                <p className="evidenceText">{active.text}</p>
              )}
              {active.record && (
                <p>
                  {active.record.fields["Кратко"] ||
                    active.record.fields["Описание"]}
                </p>
              )}
              {related && related.size > 2 && (
                <div className="alongside">
                  <small>Связано нитью</small>
                  {[...related]
                    .filter((k) => k !== selected && k !== "question")
                    .map((k) => items.find((i) => i.key === k)!)
                    .map((i) => (
                      <button key={i.key} onClick={() => select(i.key)}>
                        {i.record
                          ? called(i.record)
                          : labels[i.kind] + (i.at ? " · гл. " + i.at : "")}
                      </button>
                    ))}
                </div>
              )}
              <div className="row">
                {active.at && (
                  <button
                    className="line"
                    onClick={() => void passageOf(active)}
                  >
                    <BookOpen />К абзацу
                  </button>
                )}
                {active.record && (
                  <button className="line" onClick={() => open(active.record)}>
                    <FolderOpen />
                    Открыть досье
                  </button>
                )}
                {active.kind === "theory" && (
                  <button className="line" onClick={() => go("notes")}>
                    <NotebookPen />
                    Все заметки
                  </button>
                )}
              </div>
              {active.record &&
                other(active.record)
                  .slice(0, 3)
                  .map((c) => (
                    <button
                      key={c.id}
                      className="alsoIn"
                      title={"Другое дело: " + c.name}
                      onClick={() => choose(c.id)}
                    >
                      Ещё в деле: {c.name}
                    </button>
                  ))}
            </aside>
          )}
        </div>
      )}
    </main>
  );
}
