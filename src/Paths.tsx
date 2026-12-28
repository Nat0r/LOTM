import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { BookOpen, Expand, Search, Shrink } from "lucide-react";
import { useApp, Empty, Fog, titles } from "./core";
import { Portrait } from "./Archive";
import {
  climbers,
  crossing,
  possible,
  steps,
  type RecordView,
  type Step,
} from "../shared/model";
// Ranks between two known steps are shown as gaps.
function ladder(r: RecordView): (Step | number)[] {
  const known = steps(r);
  if (!known.length) return [];
  const top = known.at(-1)!.rank;
  return Array.from(
    { length: 9 - top + 1 },
    (_, i) => known.find((s) => s.rank === 9 - i) ?? 9 - i,
  );
}
function Climbers({ r, rank }: { r: RecordView; rank: number }) {
  const { w, open } = useApp();
  const people = climbers(w, r, rank);
  if (!people.length) return null;
  return (
    <span className="climbers">
      {people.map((p) => (
        <button
          key={p.id}
          title={p.name}
          aria-label={p.name}
          onClick={() => open(p)}
        >
          <Portrait r={p} />
        </button>
      ))}
    </span>
  );
}
type Cross = { a: string; b: string; sure: boolean };
function crossings(paths: RecordView[]): Cross[] {
  const ids = new Set(paths.map((p) => p.id));
  return paths.flatMap((p) =>
    p.links
      .filter(
        (l) =>
          (l.label === crossing || l.label === possible) &&
          ids.has(l.to) &&
          p.id < l.to,
      )
      .map((l) => ({ a: p.id, b: l.to, sure: l.label === crossing })),
  );
}
// Related paths stand side by side, the tallest ones grow in the middle.
function arrange(paths: RecordView[], pairs: Cross[]) {
  const groups: RecordView[][] = [];
  const placed = new Set<string>();
  const near = (id: string) =>
    pairs.flatMap((c) => (c.a === id ? [c.b] : c.b === id ? [c.a] : []));
  for (const p of paths) {
    if (placed.has(p.id)) continue;
    const ids = [p.id];
    placed.add(p.id);
    for (const id of ids)
      for (const next of near(id))
        if (!placed.has(next)) {
          placed.add(next);
          ids.push(next);
        }
    ids.sort((a, b) => near(b).length - near(a).length);
    const row: string[] = [];
    ids.forEach((id, i) => (i % 2 ? row.unshift(id) : row.push(id)));
    groups.push(row.map((id) => paths.find((r) => r.id === id)!));
  }
  const height = (g: RecordView[]) =>
    Math.max(...g.map((r) => ladder(r).length));
  const result: RecordView[][] = [];
  groups
    .sort((a, b) => height(b) - height(a))
    .forEach((g, i) => (i % 2 ? result.unshift(g) : result.push(g)));
  return result.flat();
}
const column = 124,
  row = 104,
  crown = 92,
  side = 90;
export default function Paths() {
  const { w, open } = useApp();
  const [q, query] = useState(""),
    [whole, show] = useState(false),
    [view, measure] = useState({ w: 0, h: 0 });
  const box = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number; left: number; top: number }>(null),
    dragged = useRef(false);
  const all = useMemo(
    () =>
      w.records.filter((r) => r.kind === "paths").sort((a, b) => a.at - b.at),
    [w],
  );
  const pairs = useMemo(() => crossings(all), [all]);
  const order = useMemo(() => arrange(all, pairs), [all, pairs]);
  const total = all.reduce((n, r) => n + steps(r).length, 0);
  const top = Math.min(
    pairs.length ? 4 : 9,
    ...all.map((r) => 9 - ladder(r).length + 1),
  );
  const y = (rank: number) => crown + (rank - top) * row;
  const bud = y(9) + 104,
    height = bud + 214;
  const zoom0 = view.h ? Math.min(1, Math.max(0.74, view.h / height)) : 1;
  // Chapter 7 says that there are twenty-two paths in all.
  const hidden = w.limit >= 7 ? Math.max(0, 22 - order.length) : 0,
    lead = Math.ceil(hidden / 2),
    slots = order.length + hidden;
  const natural = side * 2 + slots * column;
  const zoom = whole
    ? Math.min(zoom0, view.w / natural, view.h / height)
    : zoom0;
  const width = Math.max(natural, view.w / zoom);
  const middle = width / 2;
  const slotX = (slot: number) => middle + (slot - (slots - 1) / 2) * column;
  const x = (i: number) => slotX(i + lead);
  const veils = Array.from({ length: hidden }, (_, i) =>
    slotX(i < lead ? i : i + order.length),
  );
  const spot = new Map(order.map((r, i) => [r.id, x(i)]));
  const word = q.trim().toLowerCase();
  const matches = (r: RecordView) =>
    [
      r.name,
      r.fields["Кому известен"],
      ...steps(r).flatMap((s) => [
        s.name,
        ...climbers(w, r, s.rank).map((p) => p.name),
      ]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(word);
  const found = word ? order.filter(matches) : order;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      measure({ w: el.clientWidth, h: el.clientHeight }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [!all.length]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !view.w) return;
    const target = word && found.length ? spot.get(found[0].id)! : middle;
    el.scrollLeft = target * zoom - el.clientWidth / 2;
    if (!word) el.scrollTop = el.scrollHeight;
  }, [zoom, word, order.length, view.w]);
  if (!all.length)
    return (
      <main className="content">
        <div className="heading">
          <h1>{titles.paths}</h1>
        </div>
        <Empty />
      </main>
    );
  return (
    <main className="grove">
      <div className="groveBar">
        <div>
          <h1>{titles.paths}</h1>
          <small>
            Открыто путей: {all.length}
            {w.limit >= 7 ? " из 22" : ""} · ступеней: {total}
          </small>
        </div>
        <label className="search">
          <Search />
          <input
            placeholder="Путь, ступень или персонаж"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </label>
        <button className="line" onClick={() => show(!whole)}>
          {whole ? <Expand /> : <Shrink />}
          {whole ? "Крупнее" : "Всё дерево"}
        </button>
      </div>
      <Fog />
      <div
        ref={box}
        className="groveView"
        tabIndex={0}
        aria-label="Дерево путей"
        onPointerDown={(e) => {
          dragged.current = false;
          if (e.pointerType !== "mouse" || e.button) return;
          const el = box.current!;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: el.scrollLeft,
            top: el.scrollTop,
          };
        }}
        onPointerMove={(e) => {
          const from = drag.current;
          if (!from) return;
          if (!e.buttons) {
            drag.current = null;
            return;
          }
          const dx = e.clientX - from.x,
            dy = e.clientY - from.y;
          if (Math.abs(dx) + Math.abs(dy) > 5) dragged.current = true;
          box.current!.scrollLeft = from.left - dx;
          box.current!.scrollTop = from.top - dy;
        }}
        onPointerUp={() => (drag.current = null)}
        onClickCapture={(e) => {
          if (!dragged.current) return;
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        <div
          className="tree"
          style={{ width, height, zoom } as CSSProperties}
          data-crossings={pairs.length}
        >
          <svg width={width} height={height} aria-hidden>
            <defs>
              <linearGradient
                id="bark"
                gradientUnits="userSpaceOnUse"
                x1="0"
                x2="0"
                y1={height}
                y2={bud}
              >
                <stop stopColor="#2c2318" />
                <stop offset=".45" stopColor="#6d5531" />
                <stop offset="1" stopColor="#c9a566" />
              </linearGradient>
              <linearGradient
                id="mistline"
                gradientUnits="objectBoundingBox"
                x1="0"
                x2="0"
                y1="1"
                y2="0"
              >
                <stop stopColor="#a88c5a" />
                <stop offset="1" stopColor="#a88c5a" stopOpacity="0" />
              </linearGradient>
            </defs>
            {veils.map((at) => (
              <path
                key={at}
                className="limb hiddenLimb"
                d={`M${middle} ${height}C${middle} ${bud + 126} ${at} ${bud + 152} ${at} ${bud}V${y(9) - 40}`}
              />
            ))}
            {order.map((r, i) => {
              const at = x(i),
                foot = 13 - Math.abs(i + lead - (slots - 1) / 2) * 0.5;
              const bend = bud + 126;
              return (
                <path
                  key={r.id}
                  className={found.includes(r) ? "limb" : "limb dim"}
                  fill="url(#bark)"
                  d={
                    `M${middle - foot} ${height}` +
                    `C${middle - foot} ${bend} ${at - 3} ${bend + 26} ${at - 1.6} ${bud}` +
                    `L${at + 1.6} ${bud}` +
                    `C${at + 3} ${bend + 26} ${middle + foot} ${bend} ${middle + foot} ${height}Z`
                  }
                />
              );
            })}
            {order.map((r, i) => {
              const at = x(i),
                line = ladder(r),
                last = 9 - line.length + 1,
                joined = pairs.some((c) => c.a === r.id || c.b === r.id);
              return (
                <g
                  key={r.id}
                  className={found.includes(r) ? "stem" : "stem dim"}
                >
                  <path d={`M${at} ${bud}V${y(9)}`} />
                  {line.slice(1).map((s, k) => {
                    const known =
                      typeof s !== "number" && typeof line[k] !== "number";
                    return (
                      <path
                        key={k}
                        className={known ? "" : "unknown"}
                        d={`M${at} ${y(9 - k)}V${y(8 - k)}`}
                      />
                    );
                  })}
                  {joined && last > 4 && (
                    <path className="unknown" d={`M${at} ${y(last)}V${y(4)}`} />
                  )}
                  <rect
                    x={at - 1}
                    y={y(joined ? Math.min(last, 4) : last) - 96}
                    width="2"
                    height="72"
                    fill="url(#mistline)"
                  />
                </g>
              );
            })}
            {pairs.map(({ a, b, sure }) => {
              const from = spot.get(a)!,
                to = spot.get(b)!;
              return (
                <g key={a + b} className={sure ? "cross" : "cross guess"}>
                  <title>
                    {sure
                      ? "Пути сходятся на высших ступенях"
                      : "Предположение: пути могут сходиться"}
                  </title>
                  {[
                    [from, to],
                    [to, from],
                  ].map(([p, n]) => (
                    <path
                      key={p}
                      d={`M${p} ${y(5)}C${p} ${y(5) - 62} ${n} ${y(4) + 62} ${n} ${y(4)}`}
                    />
                  ))}
                </g>
              );
            })}
          </svg>
          {veils.map((at, i) => (
            <div
              key={at}
              className={"veil" + (word ? " dim" : "")}
              style={{ left: at, top: bud, animationDelay: -i * 1.7 + "s" }}
              role="img"
              aria-label="Путь скрыт туманом"
            >
              <i />
              <i />
              <i />
              <b>?</b>
              <span>Скрыт туманом</span>
            </div>
          ))}
          {order.map((r, i) => {
            const dim = found.includes(r) ? "" : " dim";
            return (
              <section
                key={r.id}
                className={"branch" + dim}
                style={{ left: x(i) }}
                aria-label={r.name}
              >
                <button
                  className="bud"
                  style={{ top: bud }}
                  title={r.fields["Кому известен"] || r.name}
                  aria-label={"Открыть · " + r.name}
                  onClick={() => open(r)}
                >
                  {r.image ? (
                    <img src={r.image.src} alt="" draggable={false} />
                  ) : (
                    <span className="glyph">
                      {r.name.split(" ").at(-1)![0]}
                    </span>
                  )}
                  <span className="budName">{r.name}</span>
                </button>
                {ladder(r).map((s) =>
                  typeof s === "number" ? (
                    <div className="rung gap" key={s} style={{ top: y(s) }}>
                      <span
                        className="medal"
                        aria-label={"Ступень " + s + " скрыта"}
                      >
                        ?
                      </span>
                    </div>
                  ) : (
                    <div
                      className={"rung" + (s.at === w.limit ? " fresh" : "")}
                      key={s.rank}
                      style={{ top: y(s.rank) }}
                    >
                      <button
                        className="rungLink"
                        title={s.power}
                        aria-label={
                          "Последовательность " + s.rank + " · " + s.name
                        }
                        onClick={() => open(r)}
                      >
                        <span className="medal">{s.rank}</span>
                        <span className="rungName">{s.name}</span>
                      </button>
                      <Climbers r={r} rank={s.rank} />
                    </div>
                  ),
                )}
              </section>
            );
          })}
        </div>
      </div>
      {!found.length && <p className="groveNote">Совпадений нет.</p>}
      {pairs.length > 0 && found.length > 0 && (
        <p className="groveNote">
          <i /> пути сходятся <i className="guess" /> предположение Клейна
        </p>
      )}
    </main>
  );
}
export function Ladder({ r }: { r: RecordView }) {
  const { read } = useApp();
  return (
    <ol className="ladder">
      {ladder(r).map((s) =>
        typeof s === "number" ? (
          <li className="gap" key={s}>
            <span className="medal">?</span>
            <div>
              <small>Последовательность {s}</small>
              <p>Название пока неизвестно.</p>
            </div>
          </li>
        ) : (
          <li key={s.rank}>
            <span className="medal">{s.rank}</span>
            <div>
              <small>Последовательность {s.rank}</small>
              <h3>{s.name}</h3>
              {s.power && <p>{s.power}</p>}
              <Climbers r={r} rank={s.rank} />
              <button className="rungChapter" onClick={() => read(s.at, 0)}>
                <BookOpen />
                Глава {s.at}
              </button>
            </div>
          </li>
        ),
      )}
    </ol>
  );
}
