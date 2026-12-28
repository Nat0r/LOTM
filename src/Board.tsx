import { useMemo, useRef, useState, type ReactNode } from "react";
import { Feather, RotateCcw } from "lucide-react";
import { useApp, Empty, titles } from "./core";
import { Portrait } from "./Archive";
import { called, verdict, verdicts, type RecordView } from "../shared/model";
type Point = { x: number; y: number };
type Pinned = { key: string; className: string; body: ReactNode };
const store = "board";
function saved(): Record<string, Record<string, Point>> {
  try {
    return JSON.parse(localStorage.getItem(store) || "{}");
  } catch {
    return {};
  }
}
const width = 1240,
  height = 740;
// Clues hang on the left, people and things on the right, conclusions below.
function spread(count: number, side: "left" | "right" | "bottom"): Point[] {
  return Array.from({ length: count }, (_, i) => {
    if (side === "bottom")
      return { x: width / 2 + (i - (count - 1) / 2) * 330, y: 548 };
    const rows = Math.ceil(count / 2),
      two = count > 2;
    const column = two ? i % 2 : 0,
      line = two ? Math.floor(i / 2) : i,
      total = two ? rows : count;
    const gap = side === "right" ? 222 : 186;
    const x = (two ? (column ? 300 : 122) : 190) + (line % 2 ? 14 : -8);
    return {
      x: side === "left" ? x : width - x,
      y: Math.max(
        22,
        230 + (line - (total - 1) / 2) * gap + (column ? 26 : -8),
      ),
    };
  });
}
export default function Board() {
  const { w, u, open, read, modal } = useApp();
  const cases = w.records
    .filter((r) => r.kind === "mystery")
    .sort((a, b) => b.changes.at(-1)! - a.changes.at(-1)! || b.at - a.at);
  const [picked, pick] = useState(""),
    [moved, move] = useState(saved);
  const drag = useRef<{ key: string; dx: number; dy: number }>(null),
    board = useRef<HTMLDivElement>(null);
  const r = cases.find((c) => c.id === picked) ?? cases[0];
  const cards = useMemo(() => {
    if (!r) return [];
    const facts = (name: string) =>
      r.history.filter((f) => f.property === name);
    const clues = facts("Улика"),
      answer = facts("Разгадка").at(-1),
      guess = facts("Предположение").at(-1),
      notes = u.notes.filter((n) => n.to === r.id && n.at <= w.limit);
    const linked = r.links
      .map((l) => ({ l, e: w.records.find((e) => e.id === l.to)! }))
      .filter(({ e }) => e.kind !== "events");
    const others = (e: RecordView) =>
      cases.filter((c) => c !== r && c.links.some((l) => l.to === e.id));
    const left = spread(clues.length, "left"),
      right = spread(linked.length, "right"),
      results = [
        ...(answer ? [{ kind: "answer", title: "Ответ", ...answer }] : []),
        ...(guess ? [{ kind: "guess", title: "Предположение", ...guess }] : []),
      ],
      bottom = spread(results.length + notes.length, "bottom");
    const list: (Pinned & { home: Point })[] = [
      {
        key: "question",
        className: "question",
        home: { x: width / 2, y: 176 },
        body: (
          <>
            <span className={"verdict v" + verdicts.indexOf(verdict(r))}>
              {verdict(r)}
            </span>
            <h2>{r.name}</h2>
            <p>{r.fields["Описание"]}</p>
            <button onClick={() => open(r)}>Открыть дело</button>
          </>
        ),
      },
      ...clues.map((f, i) => ({
        key: "clue" + f.at,
        className: "paper",
        home: left[i],
        body: (
          <>
            <p>{f.value}</p>
            <button onClick={() => read(f.at, 0)}>Глава {f.at}</button>
          </>
        ),
      })),
      ...linked.map(({ l, e }, i) => ({
        key: e.id,
        className: "photo",
        home: right[i],
        body: (
          <>
            <button className="photoFace" onClick={() => open(e)}>
              <Portrait r={e} />
              <strong>{called(e)}</strong>
            </button>
            <small>{l.label}</small>
            {others(e)
              .slice(0, 1)
              .map((c) => (
                <button
                  key={c.id}
                  className="alsoIn"
                  title={"Другое дело: " + c.name}
                  onClick={() => pick(c.id)}
                >
                  Ещё в деле: {c.name}
                </button>
              ))}
          </>
        ),
      })),
      ...results.map((f, i) => ({
        key: f.kind,
        className: "paper " + f.kind,
        home: bottom[i],
        body: (
          <>
            <small>{f.title}</small>
            <p>{f.value}</p>
            <button onClick={() => read(f.at, 0)}>Глава {f.at}</button>
          </>
        ),
      })),
      ...notes.map((n, i) => ({
        key: n.id,
        className: "paper theory",
        home: bottom[results.length + i],
        body: (
          <>
            <small>Ваша теория</small>
            <p>{n.text}</p>
          </>
        ),
      })),
    ];
    return list;
  }, [w, r, u.notes]);
  if (!r)
    return (
      <main className="content">
        <div className="heading">
          <h1>{titles.board}</h1>
        </div>
        <Empty />
      </main>
    );
  const place = (c: { key: string; home: Point }) =>
    moved[r.id]?.[c.key] ?? c.home;
  const centre = place(cards[0]);
  const keep = (next: typeof moved) => {
    move(next);
    try {
      localStorage.setItem(store, JSON.stringify(next));
    } catch {
      // The arrangement is a convenience and may be lost.
    }
  };
  return (
    <main className="boardRoom">
      <div className="boardBar">
        <h1>{titles.board}</h1>
        <select
          aria-label="Дело"
          value={r.id}
          onChange={(e) => pick(e.target.value)}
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
        {moved[r.id] && (
          <button
            className="line"
            onClick={() => {
              const next = { ...moved };
              delete next[r.id];
              keep(next);
            }}
          >
            <RotateCcw />
            Разложить заново
          </button>
        )}
      </div>
      <div className="boardScroll">
        <div
          ref={board}
          className="cork"
          key={r.id}
          style={{ width, height }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const box = board.current!.getBoundingClientRect();
            const x = Math.min(
                width - 60,
                Math.max(60, e.clientX - box.left - d.dx),
              ),
              y = Math.min(
                height - 50,
                Math.max(30, e.clientY - box.top - d.dy),
              );
            move({ ...moved, [r.id]: { ...moved[r.id], [d.key]: { x, y } } });
          }}
          onPointerUp={() => {
            if (drag.current) keep(moved);
            drag.current = null;
          }}
        >
          <svg width={width} height={height} aria-hidden>
            {cards.slice(1).map((c) => {
              const p = place(c);
              const sag = 14 + Math.abs(p.x - centre.x) * 0.05;
              return (
                <path
                  key={c.key}
                  d={`M${centre.x} ${centre.y}Q${(centre.x + p.x) / 2} ${(centre.y + p.y) / 2 + sag} ${p.x} ${p.y}`}
                />
              );
            })}
          </svg>
          {cards.map((c, i) => {
            const p = place(c);
            return (
              <article
                key={c.key}
                className={"pinned " + c.className}
                style={{
                  left: p.x,
                  top: p.y,
                  rotate: i ? ((i * 37) % 7) - 3 + "deg" : undefined,
                }}
                onPointerDown={(e) => {
                  if (
                    e.pointerType !== "mouse" ||
                    e.button ||
                    (e.target as Element).closest("button")
                  )
                    return;
                  const box = board.current!.getBoundingClientRect();
                  drag.current = {
                    key: c.key,
                    dx: e.clientX - box.left - p.x,
                    dy: e.clientY - box.top - p.y,
                  };
                  board.current!.setPointerCapture(e.pointerId);
                  e.preventDefault();
                }}
              >
                {c.body}
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
