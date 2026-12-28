import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { X } from "lucide-react";
import { useApp, Empty, titles } from "./core";
import { Portrait } from "./Archive";
import {
  bondKinds,
  called,
  roman,
  volumeOf,
  type Bond,
  type RecordView,
  type World,
} from "../shared/model";
type Tie = { a: string; b: string; bond: Bond; at: number };
// So many faces fit on a screen. A bigger circle gets a bigger sheet.
const crowd = 40;
type Node = { id: string; x: number; y: number };
export const latest = (r: RecordView, to: string) =>
  r.links
    .filter((l) => l.to === to)
    .sort((a, b) => a.at - b.at)
    .at(-1);
// Relations as they stood between two chapters.
function ties(w: World, from: number, to: number): Tie[] {
  const people = new Set(
    w.records.filter((r) => r.kind === "people").map((r) => r.id),
  );
  const pairs = new Map<string, Tie>();
  for (const r of w.records)
    if (people.has(r.id))
      for (const l of r.links) {
        if (!l.bond || !people.has(l.to) || l.at < from || l.at > to) continue;
        const [a, b] = [r.id, l.to].sort();
        const known = pairs.get(a + b);
        if (!known || known.at <= l.at)
          pairs.set(a + b, { a, b, bond: l.bond, at: l.at });
      }
  return [...pairs.values()];
}
// A small spring model. It starts from a fixed ring, so the picture is always the same.
function settle(ids: string[], links: Tie[], w: number, h: number): Node[] {
  const degree = (id: string) =>
    links.filter((l) => l.a === id || l.b === id).length;
  const order = [...ids].sort((a, b) => degree(b) - degree(a));
  const nodes = order.map((id, i) => {
    const angle = i * 2.4,
      r = Math.sqrt(i / ids.length) * 0.46;
    return {
      id,
      x: w / 2 + Math.cos(angle) * r * w,
      y: h / 2 + Math.sin(angle) * r * h,
      vx: 0,
      vy: 0,
      heavy: degree(id),
    };
  });
  const by = new Map(nodes.map((n) => [n.id, n]));
  const room = Math.sqrt((w * h) / Math.max(ids.length, 1));
  for (let step = 0; step < 420; step++) {
    const heat = 1 - step / 420;
    for (const [i, a] of nodes.entries()) {
      for (const b of nodes.slice(i + 1)) {
        const dx = a.x - b.x || 0.1,
          dy = a.y - b.y || 0.1,
          d = Math.hypot(dx, dy);
        const push =
          (room * room * 0.3) / (d * d) + (d < room * 0.72 ? 1.6 : 0);
        a.vx += (dx / d) * push;
        a.vy += (dy / d) * push;
        b.vx -= (dx / d) * push;
        b.vy -= (dy / d) * push;
      }
      a.vx += (w / 2 - a.x) * 0.0032 * (1 + a.heavy * 0.25);
      a.vy += (h / 2 - a.y) * 0.0032 * (1 + a.heavy * 0.25);
    }
    for (const l of links) {
      const a = by.get(l.a)!,
        b = by.get(l.b)!;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        d = Math.hypot(dx, dy) || 1,
        pull = (d - room * 1.05) * 0.012;
      a.vx += (dx / d) * pull;
      a.vy += (dy / d) * pull;
      b.vx -= (dx / d) * pull;
      b.vy -= (dy / d) * pull;
    }
    for (const n of nodes) {
      n.x = Math.min(w - 52, Math.max(52, n.x + n.vx * heat * 3));
      n.y = Math.min(h - 74, Math.max(48, n.y + n.vy * heat * 3));
      n.vx *= 0.55;
      n.vy *= 0.55;
    }
  }
  // Use the whole sheet.
  const fit = (key: "x" | "y", from: number, to: number) => {
    const all = nodes.map((n) => n[key]),
      min = Math.min(...all),
      span = Math.max(...all) - min;
    if (nodes.length > 4 && span)
      for (const n of nodes)
        n[key] = from + ((n[key] - min) / span) * (to - from);
  };
  fit("x", 70, w - 70);
  fit("y", 46, h - 84);
  // Faces with their names must not cover each other.
  const [broad, tall] = w < h ? [122, 134] : [112, 108];
  for (let pass = 0, moved = true; moved && pass < 400; pass++) {
    moved = false;
    for (const [i, a] of nodes.entries())
      for (const b of nodes.slice(i + 1)) {
        const dx = b.x - a.x,
          dy = b.y - a.y;
        const ox = broad - Math.abs(dx),
          oy = tall - Math.abs(dy);
        if (ox <= 0.5 || oy <= 0.5) continue;
        moved = true;
        const key = ox < oy ? "x" : "y",
          half = ((ox < oy ? ox : oy) / 2) * ((ox < oy ? dx : dy) < 0 ? -1 : 1);
        a[key] -= half;
        b[key] += half;
      }
    for (const n of nodes) {
      n.x = Math.min(w - 60, Math.max(60, n.x));
      n.y = Math.min(h - 84, Math.max(46, n.y));
    }
  }
  return nodes;
}
const color = (bond: Bond) => "var(--bond" + bondKinds.indexOf(bond) + ")";
export default function Bonds() {
  const { w, open } = useApp();
  const [narrow, set] = useState(
      () => matchMedia("(max-width: 760px)").matches,
    ),
    [off, hide] = useState<Bond[]>([]),
    [picked, pick] = useState("");
  useEffect(() => {
    const media = matchMedia("(max-width: 760px)");
    const change = () => set(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const volumes = w.volumes.filter((v) => v.start <= w.limit);
  const [wanted, choose] = useState<number>();
  const scope =
    wanted ?? (volumes.length > 1 ? volumeOf(w, Math.max(w.limit, 1)) : 0);
  const range = volumes.find((v) => v.volume === scope);
  const all = useMemo(
    () => ties(w, range?.start ?? 1, range?.end ?? Infinity),
    [w, range],
  );
  const people = useMemo(() => {
    const tied = new Set(all.flatMap((t) => [t.a, t.b]));
    return w.records.filter(
      (r) => r.kind === "people" && (!range || tied.has(r.id)),
    );
  }, [w, all, range]);
  const grow = Math.max(1, Math.sqrt(people.length / crowd));
  const width = Math.round((narrow ? 720 : 1440) * grow),
    height = Math.round((narrow ? 1320 : 830) * grow);
  const view = useRef<HTMLDivElement>(null),
    drag = useRef<{ x: number; y: number; left: number; top: number }>(null),
    dragged = useRef(false);
  const nodes = useMemo(
    () =>
      settle(
        people.map((p) => p.id),
        all,
        width,
        height,
      ),
    [people, all, narrow],
  );
  // The most connected hero is in the middle of the sheet.
  useLayoutEffect(() => {
    const el = view.current;
    if (!el) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
  }, [nodes]);
  function select(id: string) {
    pick(id);
    const el = view.current,
      n = nodes.find((n) => n.id === id);
    if (!el || !n || grow === 1) return;
    el.scrollTo({
      left: (n.x / width) * el.scrollWidth - el.clientWidth / 2,
      top: (n.y / height) * el.scrollHeight - el.clientHeight / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }
  if (!w.records.some((r) => r.kind === "people"))
    return (
      <main className="content">
        <div className="heading">
          <h1>{titles.bonds}</h1>
        </div>
        <Empty />
      </main>
    );
  const shown = all.filter((t) => !off.includes(t.bond));
  const near = new Set(
    shown.flatMap((t) =>
      t.a === picked ? [t.b] : t.b === picked ? [t.a] : [],
    ),
  );
  const chosen = people.find((p) => p.id === picked);
  const at = new Map(nodes.map((n) => [n.id, n]));
  const present = bondKinds.filter((k) => all.some((t) => t.bond === k));
  return (
    <main className="bonds">
      <div className="bondsBar">
        <h1>{titles.bonds}</h1>
        {volumes.length > 1 && (
          <select
            aria-label="Том"
            value={scope}
            onChange={(e) => {
              pick("");
              choose(+e.target.value);
            }}
          >
            {volumes.map((v) => (
              <option key={v.volume} value={v.volume}>
                Том {roman(v.volume)}
              </option>
            ))}
            <option value={0}>Все герои</option>
          </select>
        )}
        <div className="row" role="group" aria-label="Виды связей">
          {present.map((k) => (
            <button
              key={k}
              className="bondKind"
              aria-pressed={!off.includes(k)}
              style={{ color: color(k) }}
              onClick={() =>
                hide(off.includes(k) ? off.filter((b) => b !== k) : [...off, k])
              }
            >
              <i />
              {k}
            </button>
          ))}
        </div>
      </div>
      <div
        ref={view}
        className={"webView" + (grow > 1 ? " large" : "")}
        onPointerDown={(e) => {
          dragged.current = false;
          if (e.pointerType !== "mouse" || e.button) return;
          const el = view.current!;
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
          view.current!.scrollLeft = from.left - dx;
          view.current!.scrollTop = from.top - dy;
        }}
        onPointerUp={() => (drag.current = null)}
        onClickCapture={(e) => {
          if (!dragged.current) return;
          e.stopPropagation();
          dragged.current = false;
        }}
      >
        <div
          className={"web" + (chosen ? " focused" : "")}
          style={
            {
              aspectRatio: width + "/" + height,
              "--grow": grow,
            } as CSSProperties
          }
          onClick={(e) => {
            if (!(e.target as Element).closest("button")) pick("");
          }}
        >
          <svg viewBox={`0 0 ${width} ${height}`} aria-hidden>
            {shown.map((t) => {
              const a = at.get(t.a)!,
                b = at.get(t.b)!;
              const bend = (a.x - b.x) * 0.08,
                lift = (b.y - a.y) * 0.08;
              return (
                <path
                  key={t.a + t.b}
                  className={
                    picked && (t.a === picked || t.b === picked) ? "lit" : ""
                  }
                  stroke={color(t.bond)}
                  strokeDasharray={
                    t.bond === "Тайна" || t.bond === "Дело" ? "7 7" : undefined
                  }
                  d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 + lift} ${(a.y + b.y) / 2 + bend} ${b.x} ${b.y}`}
                />
              );
            })}
          </svg>
          {nodes.map((n) => {
            const r = people.find((p) => p.id === n.id)!;
            return (
              <button
                key={n.id}
                className={
                  "soul" +
                  (n.id === picked ? " on" : near.has(n.id) ? " near" : "")
                }
                style={{
                  left: (n.x / width) * 100 + "%",
                  top: (n.y / height) * 100 + "%",
                }}
                aria-pressed={n.id === picked}
                onClick={() => pick(n.id === picked ? "" : n.id)}
              >
                <Portrait r={r} />
                <span>{called(r)}</span>
              </button>
            );
          })}
        </div>
      </div>
      {chosen ? (
        <aside className="bondsCard">
          <button
            className="close icon"
            aria-label="Закрыть"
            onClick={() => pick("")}
          >
            <X />
          </button>
          <small>{chosen.fields["Роль"]}</small>
          <h2>{chosen.fields["Полное имя"] || chosen.name}</h2>
          {shown
            .filter((t) => t.a === picked || t.b === picked)
            .sort((a, b) => a.at - b.at)
            .map((t) => {
              const other = people.find(
                (p) => p.id === (t.a === picked ? t.b : t.a),
              )!;
              return (
                <button
                  key={other.id}
                  className="relation"
                  onClick={() => select(other.id)}
                >
                  <Portrait r={other} />
                  <span>
                    {called(other)}
                    <small style={{ color: color(t.bond) }}>
                      {
                        chosen.links.find(
                          (l) => l.to === other.id && l.at === t.at && l.bond,
                        )?.label
                      }{" "}
                      · гл. {t.at}
                    </small>
                  </span>
                </button>
              );
            })}
          <button className="line" onClick={() => open(chosen)}>
            Открыть досье
          </button>
        </aside>
      ) : (
        <p className="bondsNote">
          Нажмите на героя, чтобы увидеть, кем ему приходятся остальные.
          {grow > 1 ? " Схему можно двигать." : ""}
        </p>
      )}
    </main>
  );
}
