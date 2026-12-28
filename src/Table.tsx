import { useEffect, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import { useApp, Empty, Head } from "./core";
import { Mist } from "./Mist";
import { Portrait } from "./Archive";
import type { RecordView, World } from "../shared/model";
// Chapter 6: a long bronze table under a dome, ten high-backed chairs on each side
// and one at each end. Crimson constellations shine on their backs.
type Seat = { x: number; y: number; s: number; side: number };
type Room = {
  w: number;
  h: number;
  far: number;
  near: number;
  farHalf: number;
  nearHalf: number;
  small: number;
  large: number;
};
const wide: Room = {
  w: 1240,
  h: 800,
  far: 292,
  near: 716,
  farHalf: 128,
  nearHalf: 452,
  small: 0.74,
  large: 1.36,
};
const tall: Room = {
  w: 640,
  h: 1120,
  far: 316,
  near: 1010,
  farHalf: 96,
  nearHalf: 196,
  small: 0.86,
  large: 1.2,
};
function seats(r: Room): Seat[] {
  const result: Seat[] = [{ x: r.w / 2, y: r.far - 6, s: 1.75, side: 0 }];
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.55) / 10.1,
      u = t * (0.72 + 0.28 * t);
    const half = r.farHalf + (r.nearHalf - r.farHalf) * u,
      s = r.small + (r.large - r.small) * u;
    for (const side of [1, -1])
      result.push({
        x: r.w / 2 + side * (half + 21 * s),
        y: r.far + (r.near - r.far) * u + 16 * s,
        s,
        side,
      });
  }
  result.push({ x: r.w / 2, y: r.near + 66, s: 1.5, side: 0 });
  return result;
}
// Every guest keeps the same chair for good. The first seats are spread out and
// follow chapter 144, where Justice and the Hanged Man face each other.
const places = [
  0, 3, 4, 14, 13, 19, 20, 9, 10, 1, 2, 5, 6, 7, 8, 11, 12, 15, 16, 17, 18, 21,
];
function stars(seed: number) {
  let n = seed * 7919 + 17;
  const next = () => (n = (n * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: 6 }, (_, i) => [
    -15 + next() * 30,
    -96 + i * 12 + next() * 7,
  ]);
}
function Chair({
  seat,
  n,
  taken,
  back,
}: {
  seat: Seat;
  n: number;
  taken: boolean;
  back?: boolean;
}) {
  const points = stars(n + 1);
  return (
    <g
      transform={`translate(${seat.x} ${seat.y}) scale(${seat.s}) skewY(${seat.side * -7})`}
      className={"chair" + (taken ? " taken" : "")}
    >
      <path
        className="shape"
        d="M-26 6V-92Q-26-112-14-117L-9-126-4-119 0-134 4-119 9-126 14-117Q26-112 26-92V6Z"
      />
      <path className="rim" d="M-20 2V-90Q-20-106 0-110Q20-106 20-90V2" />
      {!back && (
        <g className="stars">
          <polyline points={points.map((p) => p.join(" ")).join(",")} />
          {points.map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 ? 1.5 : 2.3} />
          ))}
        </g>
      )}
    </g>
  );
}
// Portraits get smaller as the club grows, so all twenty-two chairs can be taken.
function diameter(count: number, narrow: boolean, head: boolean) {
  const size = narrow
    ? count > 12
      ? 58
      : count > 7
        ? 72
        : 98
    : count > 12
      ? 60
      : count > 7
        ? 78
        : 112;
  return head ? size * 1.26 : size;
}
function position(n: number, seat: Seat, room: Room, count: number, d: number) {
  if (n === 0) return { x: seat.x, y: seat.y - 150 };
  if (n === 21) return { x: seat.x, y: seat.y - 2 };
  // A crowded table uses two lanes: on the chair and one step behind it.
  const inner = count > 7 && (Math.floor((n - 1) / 2) & 1) === 0;
  const x = seat.x + seat.side * (inner ? 2 : 76) * seat.s,
    y = seat.y - (inner ? 58 : 74) * seat.s,
    edge = d / 2 + 10;
  return { x: Math.min(room.w - edge, Math.max(edge, x)), y };
}
const personOf = (w: World, r: RecordView) => {
  const link = r.links.find((l) => l.label === "Участник");
  return w.records.find((p) => p.id === link?.to);
};
function Member({
  r,
  n,
  seat,
  room,
  count,
  active,
  choose,
}: {
  r: RecordView;
  n: number;
  seat: Seat;
  room: Room;
  count: number;
  active: boolean;
  choose: () => void;
}) {
  const { w } = useApp();
  const person = personOf(w, r),
    d = diameter(count, room === tall, n === 0),
    { x, y } = position(n, seat, room, count, d);
  return (
    <button
      className={
        "member" +
        (n === 0 ? " head" : "") +
        (count > 7 ? " crowded" : "") +
        (active ? " on" : "")
      }
      style={{
        left: (x / room.w) * 100 + "%",
        top: (y / room.h) * 100 + "%",
        width: (d / room.w) * 100 + "%",
      }}
      aria-pressed={active}
      aria-label={r.name + (person ? " · " + person.name : "")}
      onClick={choose}
    >
      <span className="figure">
        <Portrait r={person ?? r} />
        {r.image && <img className="crest" src={r.image.src} alt="" />}
      </span>
      <span className="plate">
        <strong>{r.name}</strong>
        {person && <small>{person.name}</small>}
      </span>
    </button>
  );
}
function Spotlight({ r, close }: { r: RecordView; close: () => void }) {
  const { w, open } = useApp();
  const person = personOf(w, r),
    path = person?.fields["Путь"],
    rank = person?.fields["Ступень"],
    crest = r.fields["Символ кресла"];
  return (
    <section className="spotlight" aria-live="polite" key={r.id}>
      <button className="close icon" aria-label="Убрать" onClick={close}>
        <X />
      </button>
      <Portrait r={person ?? r} />
      <div>
        <small>За столом с главы {r.at}</small>
        <h2>{r.name}</h2>
        {person && <p>{person.name}</p>}
        {path && (
          <p>
            Путь {path}
            {rank ? " · " + rank : ""}
          </p>
        )}
        {crest && <p>На кресле: {crest}</p>}
        <button className="line" onClick={() => open(person ?? r)}>
          Открыть досье
        </button>
      </div>
    </section>
  );
}
function Hand({
  members,
  chosen,
  choose,
  narrow,
}: {
  narrow: boolean;
  members: RecordView[];
  chosen?: RecordView;
  choose: (id: string) => void;
}) {
  const total = members.length + (members.length < 22 ? 1 : 0),
    middle = (total - 1) / 2;
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = list.current!,
      card = el.querySelector<HTMLElement>(".on");
    if (card)
      el.scrollLeft =
        card.offsetLeft + card.offsetWidth / 2 - el.clientWidth / 2;
  }, [chosen?.id, narrow, total]);
  const fan = (i: number) =>
    ({
      "--turn": (i - middle) * Math.min(4, (narrow ? 10 : 22) / total) + "deg",
      "--drop": ((i - middle) / Math.max(middle, 1)) ** 2 * 26 + "px",
    }) as CSSProperties;
  return (
    <ul
      ref={list}
      className="hand"
      tabIndex={0}
      aria-label="Карты участников"
      onKeyDown={(e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const from = chosen ? members.indexOf(chosen) : step > 0 ? -1 : 0;
        const i = from + step + members.length;
        choose(members[i % members.length].id);
      }}
    >
      {members.map((r, i) => (
        <li key={r.id} style={fan(i)} className={r === chosen ? "on" : ""}>
          <button
            className="card"
            aria-label={"Карта · " + r.name}
            aria-pressed={r === chosen}
            onClick={() => choose(r === chosen ? "" : r.id)}
          >
            {r.card ? (
              <img src={r.card} alt="" draggable={false} />
            ) : (
              <span>{r.name}</span>
            )}
          </button>
        </li>
      ))}
      {members.length < 22 && (
        <li style={fan(total - 1)}>
          <span
            className="card face"
            title="Новые участники появятся по мере чтения"
          >
            <img src="/seal.svg" alt="" />
          </span>
        </li>
      )}
    </ul>
  );
}
const small = "(max-width: 760px)";
export default function Table() {
  const { w } = useApp();
  const [picked, choose] = useState("");
  const [narrow, set] = useState(() => matchMedia(small).matches);
  useEffect(() => {
    const media = matchMedia(small);
    const change = () => set(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const members = w.records
    .filter((r) => r.kind === "tarot")
    .sort(
      (a, b) =>
        a.at - b.at || a.id.localeCompare(b.id, undefined, { numeric: true }),
    )
    .slice(0, 22);
  if (!members.length)
    return (
      <main className="content">
        <Head page="tarot" />
        <Empty />
      </main>
    );
  const chosen = members.find((r) => r.id === picked);
  const room = narrow ? tall : wide,
    all = seats(room),
    taken = new Map(members.map((r, i) => [places[i], r]));
  const { far, near, farHalf, nearHalf } = room,
    c = room.w / 2;
  const top = `M${c - farHalf} ${far}H${c + farHalf}L${c + nearHalf} ${near}H${c - nearHalf}Z`;
  return (
    <main
      className="castle"
      onClick={(e) => {
        if (!(e.target as Element).closest("button, .spotlight")) choose("");
      }}
      onKeyDown={(e) => e.key === "Escape" && choose("")}
    >
      <Mist />
      <div className="content">
        <Head page="tarot" />
      </div>
      <div className="stage">
        <div className="hall" style={{ aspectRatio: room.w + "/" + room.h }}>
          <svg viewBox={`0 0 ${room.w} ${room.h}`} aria-hidden>
            <defs>
              <linearGradient id="bronze" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="#4d3d28" />
                <stop offset=".5" stopColor="#8a6b3f" />
                <stop offset="1" stopColor="#5c4527" />
              </linearGradient>
              <linearGradient id="wood" x1="0" x2="1">
                <stop stopColor="#1b1716" />
                <stop offset=".5" stopColor="#3a2e29" />
                <stop offset="1" stopColor="#191514" />
              </linearGradient>
              <linearGradient id="stone" x1="0" x2="1">
                <stop stopColor="#5d666a" stopOpacity=".1" />
                <stop offset=".4" stopColor="#99a3a5" stopOpacity=".42" />
                <stop offset="1" stopColor="#4c5558" stopOpacity=".08" />
              </linearGradient>
              <radialGradient id="shine">
                <stop stopColor="#e8c98a" stopOpacity=".34" />
                <stop offset="1" stopColor="#e8c98a" stopOpacity="0" />
              </radialGradient>
              {/* Chapter 136 calls the table eaten away by time. */}
              <filter id="patina">
                <feTurbulence
                  baseFrequency=".011 .034"
                  numOctaves="4"
                  seed="7"
                />
                <feColorMatrix values="0 0 0 0 .1  0 0 0 0 .15  0 0 0 0 .13  0 0 0 2.6 -1.05" />
                <feComposite in2="SourceGraphic" operator="in" />
              </filter>
            </defs>
            <g className="dome">
              {[1, 0.82, 0.62, 0.4].map((k) => (
                <path
                  key={k}
                  d={`M${c - room.w * 0.47 * k} 215Q${c} ${215 - 300 * (1.12 - k * 0.32)} ${c + room.w * 0.47 * k} 215`}
                />
              ))}
              {[-0.46, -0.3, -0.13, 0.13, 0.3, 0.46].map((k) => (
                <path
                  key={k}
                  d={`M${c} 12Q${c + room.w * k * 0.8} 60 ${c + room.w * k} 215`}
                />
              ))}
            </g>
            {[0.47, 0.345, 0.24].map((k, i) =>
              [-1, 1].map((side) => {
                const w0 = 58 - i * 15,
                  x = c + side * room.w * k - w0 / 2;
                return (
                  <g key={side * (i + 1)} className="pillar">
                    <rect
                      x={x}
                      y="205"
                      width={w0}
                      height={room.h * (0.72 - i * 0.16)}
                    />
                    <rect x={x - 7} y="196" width={w0 + 14} height="13" />
                  </g>
                );
              }),
            )}
            {all.slice(0, -1).map((seat, i) => (
              <Chair key={i} seat={seat} n={i} taken={taken.has(i)} />
            ))}
            <path
              className="edge"
              d={`M${c - nearHalf} ${near}H${c + nearHalf}V${near + 24}H${c - nearHalf}Z`}
            />
            <path className="top" d={top} />
            <path d={top} filter="url(#patina)" opacity=".75" />
            <path
              className="groove"
              d={`M${c - farHalf + 13} ${far + 9}H${c + farHalf - 13}L${c + nearHalf - 34} ${near - 17}H${c - nearHalf + 34}Z`}
            />
            <g
              transform={`translate(${c} ${(far + near) / 2 + 28}) scale(1 .52)`}
              className="seal"
            >
              <circle r="118" />
              <circle r="103" />
              {Array.from({ length: 22 }, (_, i) => (
                <path
                  key={i}
                  d="M0-117V-104"
                  transform={`rotate(${(i * 360) / 22})`}
                />
              ))}
              <path d="M-72 0Q0-62 72 0Q0 62-72 0Z" />
              <path d="M-46 24Q-14-44 8 4T58-22" />
              <circle r="20" />
            </g>
            <ellipse
              cx={c}
              cy={(far + near) / 2}
              rx={nearHalf * 0.8}
              ry={(near - far) * 0.42}
              fill="url(#shine)"
            />
            <Chair seat={all.at(-1)!} n={21} taken={taken.has(21)} back />
          </svg>
          {[...taken].map(([i, r]) => (
            <Member
              key={r.id}
              r={r}
              n={i}
              seat={all[i]}
              room={room}
              count={members.length}
              active={r === chosen}
              choose={() => choose(r === chosen ? "" : r.id)}
            />
          ))}
        </div>
        <Mist front />
        {chosen && <Spotlight r={chosen} close={() => choose("")} />}
      </div>
      <Hand members={members} chosen={chosen} choose={choose} narrow={narrow} />
      <p className="castleNote">
        Занято кресел: {members.length} из 22. Собрания по понедельникам в три
        часа дня.
      </p>
    </main>
  );
}
