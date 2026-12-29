import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { X } from "lucide-react";
import { calm, useApp, useMedia, Empty, Head } from "./core";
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
// Viewed from the World's end, the women are on the left (565). Justice and
// Hanged Man face each other (6); Sun and Magician are two seats from Hanged Man
// and Justice respectively (145, 312). Hermit sits beside Magician (565).
// The Moon is on the men's side; his exact chair is inferred.
const places = new Map([
  ["t1", 0],
  ["t2", 2],
  ["t3", 1],
  ["t4", 5],
  ["t5", 21],
  ["t6", 6],
  ["t7", 9],
  ["t8", 8],
]);
function stars(seed: number) {
  let n = seed * 7919 + 17;
  const next = () => (n = (n * 48271) % 2147483647) / 2147483647;
  return Array.from({ length: 6 }, (_, i) => [
    -15 + next() * 30,
    -96 + i * 12 + next() * 7,
  ]);
}
function Chair({ seat, back }: { seat: Seat; back?: boolean }) {
  const shape =
    "M-26 6V-92Q-26-112-14-117L-9-126-4-119 0-134 4-119 9-126 14-117Q26-112 26-92V6Z";
  // The far side of the chair is visible past its back.
  const depth = seat.side ? seat.side * -7 : 0;
  return (
    <g
      transform={`translate(${seat.x} ${seat.y}) scale(${seat.s}) skewY(${seat.side * -7})`}
      className="chair"
    >
      <path className="shade" d="M-34 8Q0 22 34 8L26-2H-26Z" />
      {!back && (
        <path
          className="flank"
          d={shape}
          transform={`translate(${depth} -3)`}
        />
      )}
      <path className="shape" d={shape} />
      <path className="rim" d="M-20 2V-90Q-20-106 0-110Q20-106 20-90V2Z" />
      <path className="carving" d="M-14 0V-84Q-14-97 0-101Q14-97 14-84V0" />
      <path
        className="carving"
        d="M0-126V-112M-21-101Q-24-96-24-88M21-101Q24-96 24-88"
      />
      <circle className="boss" cy="-116" r="2.6" />
    </g>
  );
}
// Lights over the hall. They live in their own picture: the heavy one below is
// painted once and never again.
function Constellation({ seat, n }: { seat: Seat; n: number }) {
  const points = stars(n + 1);
  return (
    <g
      transform={`translate(${seat.x} ${seat.y}) scale(${seat.s}) skewY(${seat.side * -7})`}
      style={{ animationDelay: (n % 5) * -0.9 + "s" }}
    >
      <polyline points={points.map((p) => p.join(" ")).join(",")} />
      {points.map(([x, y], i) => (
        <g key={i}>
          <circle className="halo" cx={x} cy={y} r={i % 3 ? 3.6 : 5.4} />
          <circle cx={x} cy={y} r={i % 3 ? 1.3 : 2} />
        </g>
      ))}
    </g>
  );
}
const Hall = memo(function Hall({ narrow }: { narrow: boolean }) {
  const room = narrow ? tall : wide,
    all = seats(room);
  const { far, near, farHalf, nearHalf } = room,
    c = room.w / 2,
    edge = narrow ? 30 : 38;
  const top = `M${c - farHalf} ${far}H${c + farHalf}L${c + nearHalf} ${near}H${c - nearHalf}Z`;
  // A straight line on the table: k across, t along it.
  const on = (k: number, t: number) =>
    `${c + k * (farHalf + (nearHalf - farHalf) * t)} ${far + (near - far) * t}`;
  const frame = (k: number, a: number, b: number) =>
    `M${on(-k, a)}L${on(k, a)}L${on(k, b)}L${on(-k, b)}Z`;
  const centre = `translate(${c} ${(far + near) / 2 + 28}) scale(1 .5)`;
  const seal = (
    <>
      <circle r="150" />
      <circle r="143" strokeDasharray="2 9" />
      <circle r="118" />
      <circle r="103" />
      {Array.from({ length: 24 }, (_, i) => (
        <path
          key={i}
          d={i % 2 ? "M0-117V-104" : "M-4-117L0-104 4-117"}
          transform={`rotate(${i * 15})`}
        />
      ))}
      <path d="M-72 0Q0-62 72 0Q0 62-72 0Z" />
      <path d="M-46 24Q-14-44 8 4T58-22" />
      <circle r="20" />
    </>
  );
  return (
    <svg viewBox={`0 0 ${room.w} ${room.h}`} aria-hidden>
      <defs>
        <linearGradient id="wood" x1="0" x2="1">
          <stop stopColor="#14100f" />
          <stop offset=".5" stopColor="#382b25" />
          <stop offset="1" stopColor="#120e0d" />
        </linearGradient>
        <linearGradient id="cloth" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#231518" />
          <stop offset="1" stopColor="#0b0809" />
        </linearGradient>
        <linearGradient id="stone" x1="0" x2="1">
          <stop stopColor="#23292b" />
          <stop offset=".3" stopColor="#7f898a" />
          <stop offset=".5" stopColor="#59625f" />
          <stop offset="1" stopColor="#1b2022" />
        </linearGradient>
        <linearGradient id="sink" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fff" stopOpacity="0" />
          <stop offset=".07" stopColor="#fff" />
          <stop offset=".38" stopColor="#fff" stopOpacity=".7" />
          <stop offset=".86" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="mistline" maskContentUnits="objectBoundingBox">
          <rect width="1" height="1" fill="url(#sink)" />
        </mask>
        {/* Light falls from the dome to the middle of the table, the ends are dark. */}
        <radialGradient id="lit" cx=".5" cy=".42" r=".62">
          <stop stopColor="#ffdf9f" stopOpacity=".36" />
          <stop offset=".45" stopColor="#c08a45" stopOpacity=".1" />
          <stop offset="1" stopColor="#c08a45" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gloom" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#1a2023" stopOpacity=".86" />
          <stop offset=".3" stopColor="#15110d" stopOpacity=".34" />
          <stop offset=".68" stopColor="#0f0b08" stopOpacity=".3" />
          <stop offset="1" stopColor="#0b0806" stopOpacity=".78" />
        </linearGradient>
        <linearGradient id="lip" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#8a6a3e" />
          <stop offset=".12" stopColor="#3f2f1d" />
          <stop offset=".55" stopColor="#5b4427" />
          <stop offset="1" stopColor="#110c08" />
        </linearGradient>
        {/* The beam has no edges: bright along its axis, gone at the sides and below. */}
        <linearGradient id="beam" x1="0" x2="1">
          <stop offset=".12" stopColor="#dfe6dc" stopOpacity="0" />
          <stop offset=".5" stopColor="#f3efd9" stopOpacity=".5" />
          <stop offset=".88" stopColor="#dfe6dc" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="oculus">
          <stop stopColor="#eef4ef" stopOpacity=".6" />
          <stop offset="1" stopColor="#c8d3d0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="underneath">
          <stop stopColor="#000" stopOpacity=".72" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <clipPath id="plateau">
          <path d={top} />
        </clipPath>
      </defs>
      <ellipse className="oculus" cx={c} cy="30" rx={room.w * 0.24} ry="60" />
      <g className="dome">
        {[1, 0.82, 0.62, 0.4].map((k) => (
          <path
            key={k}
            strokeWidth={1.4 + k * 2.2}
            d={`M${c - room.w * 0.47 * k} 215Q${c} ${215 - 300 * (1.12 - k * 0.32)} ${c + room.w * 0.47 * k} 215`}
          />
        ))}
        {[-0.46, -0.3, -0.13, 0.13, 0.3, 0.46].map((k) => (
          <path
            key={k}
            strokeWidth={1 + Math.abs(k) * 4.4}
            d={`M${c} 12Q${c + room.w * k * 0.8} 60 ${c + room.w * k} 215`}
          />
        ))}
      </g>
      {/* Far columns first: thinner, higher from the floor and paler in the fog. */}
      {[0.24, 0.345, 0.47].map((k, i) =>
        [-1, 1].map((side) => {
          const w0 = [24, 40, 62][i],
            x = c + side * room.w * k,
            head = 214 - i * 9,
            height = room.h * [0.4, 0.56, 0.78][i];
          return (
            <g
              key={side * (i + 1)}
              className="pillar"
              opacity={[0.3, 0.5, 0.86][i]}
            >
              <g mask="url(#mistline)">
                <path
                  className="shaftStone"
                  d={`M${x - w0 / 2} ${head}H${x + w0 / 2}L${x + w0 * 0.56} ${head + height}H${x - w0 * 0.56}Z`}
                />
                {[-0.3, -0.1, 0.1, 0.3].map((f) => (
                  <path
                    key={f}
                    className="flute"
                    strokeWidth={w0 * 0.055}
                    d={`M${x + f * w0} ${head + 8}V${head + height}`}
                  />
                ))}
              </g>
              <path
                className="capital"
                d={`M${x - w0 * 0.72} ${head - w0 * 0.34}H${x + w0 * 0.72}L${x + w0 * 0.66} ${head - w0 * 0.2}Q${x + w0 * 0.5} ${head - w0 * 0.1} ${x + w0 * 0.52} ${head + 3}H${x - w0 * 0.52}Q${x - w0 * 0.5} ${head - w0 * 0.1} ${x - w0 * 0.66} ${head - w0 * 0.2}Z`}
              />
              <path
                className="flute"
                strokeWidth="1.4"
                d={`M${x - w0 * 0.54} ${head + 7}H${x + w0 * 0.54}`}
              />
            </g>
          );
        }),
      )}
      {all.slice(0, -1).map((seat, i) => (
        <Chair key={i} seat={seat} />
      ))}
      <ellipse
        cx={c}
        cy={near + edge + 6}
        rx={nearHalf * 1.16}
        ry="46"
        fill="url(#underneath)"
      />
      <path
        className="lip"
        d={`M${c - nearHalf} ${near}H${c + nearHalf}L${c + nearHalf - 9} ${near + edge}H${c - nearHalf + 9}Z`}
      />
      <g className="lipCarving">
        <path d={`M${c - nearHalf + 6} ${near + 9}H${c + nearHalf - 6}`} />
        <path
          strokeDasharray="1 13"
          strokeWidth={edge * 0.36}
          d={`M${c - nearHalf + 18} ${near + edge * 0.58}H${c + nearHalf - 18}`}
        />
        <path
          d={`M${c - nearHalf + 9} ${near + edge - 5}H${c + nearHalf - 9}`}
        />
      </g>
      <g clipPath="url(#plateau)">
        <image
          href="/textures/bronze.webp"
          x={c - nearHalf}
          y={far}
          width={nearHalf * 2}
          height={near - far}
          preserveAspectRatio="none"
        />
        <path d={top} fill="url(#gloom)" />
        <ellipse
          cx={c}
          cy={far + (near - far) * 0.5}
          rx={nearHalf * 0.86}
          ry={(near - far) * 0.5}
          fill="url(#lit)"
        />
        {/* Every engraved line is a dark cut with a bright lower edge. */}
        {["cut", "burr"].map((kind) => (
          <g
            key={kind}
            className={kind}
            transform={kind === "burr" ? "translate(0 1.6)" : undefined}
          >
            <path d={frame(0.94, 0.035, 0.955)} />
            <path d={frame(0.9, 0.055, 0.925)} />
            <path d={frame(0.82, 0.1, 0.86)} strokeDasharray="14 5 3 5" />
            {[-1, 1].flatMap((side) =>
              [0.08, 0.89].map((t) => (
                <path
                  key={side + "-" + t}
                  d={`M${on(side * 0.9, t)}L${on(side * 0.68, t)}M${on(side * 0.86, t + 0.03)}Q${on(side * 0.76, t + 0.012)} ${on(side * 0.7, t + 0.035)}`}
                />
              )),
            )}
            <g transform={centre}>{seal}</g>
          </g>
        ))}
      </g>
      <path className="bevel" d={top} />
      <g className="lightfall" mask="url(#mistline)">
        {[0.3, 0.62, 1].map((k) => (
          <path
            key={k}
            d={`M${c - room.w * 0.07 * k} 0H${c + room.w * 0.07 * k}L${c + nearHalf * 0.92 * k} ${near}H${c - nearHalf * 0.92 * k}Z`}
          />
        ))}
      </g>
    </svg>
  );
});
// Portraits get smaller as the club grows, so all twenty-two chairs can be taken.
function diameter(count: number, narrow: boolean, head: boolean) {
  const size = narrow
    ? count > 12
      ? 58
      : count > 9
        ? 72
        : 72
    : count > 12
      ? 60
      : count > 9
        ? 78
        : 74;
  return head ? size * 1.26 : size;
}
function position(n: number, seat: Seat, room: Room, count: number, d: number) {
  if (n === 0) return { x: seat.x, y: seat.y - 150 };
  if (n === 21) return { x: seat.x, y: seat.y - 76 * seat.s };
  if (count <= 9) return { x: seat.x, y: seat.y - 78 * seat.s };
  // Closely spaced seats need two lanes to keep adjacent portraits clickable.
  const inner = (Math.floor((n - 1) / 2) & 1) === 0;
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
  late,
  choose,
}: {
  // Seconds before the fog over a new guest opens.
  late?: number;
  r: RecordView;
  n: number;
  seat: Seat;
  room: Room;
  count: number;
  active: boolean;
  choose: () => void;
}) {
  const { w } = useApp();
  const tight = count <= 9 && (r.id === "t6" || r.id === "t8");
  const person = personOf(w, r),
    d = tight
      ? room === tall
        ? 53
        : 44
      : diameter(count, room === tall, n === 0),
    { x, y } = position(n, seat, room, count, d);
  return (
    <button
      className={
        "member" +
        (n === 0 ? " head" : "") +
        (n === 21 ? " tail" : "") +
        (seat.side < 0 ? " on-left" : seat.side > 0 ? " on-right" : "") +
        (tight ? " tight" : "") +
        (count > 9 ? " crowded" : "") +
        (late !== undefined ? " arriving" : "") +
        (active ? " on" : "")
      }
      style={
        {
          "--late": (late ?? 0) + "s",
          left: (x / room.w) * 100 + "%",
          top: (y / room.h) * 100 + "%",
          width: (d / room.w) * 100 + "%",
        } as CSSProperties
      }
      aria-pressed={active}
      aria-label={r.name + (person ? " · " + person.name : "")}
      data-seat={n}
      onClick={choose}
    >
      <span className="figure">
        <Portrait r={person ?? r} />
        {r.image && <img className="crest" src={r.image.src} alt="" />}
        {late !== undefined && (
          <span className="shroud">
            <i />
            <i />
          </span>
        )}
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
  late,
}: {
  late: Map<string, number>;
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
        <li
          key={r.id}
          style={
            {
              ...fan(i),
              "--late": (late.get(r.id) ?? 0) + "s",
            } as CSSProperties
          }
          className={
            (r === chosen ? "on" : "") + (late.has(r.id) ? " turning" : "")
          }
        >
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
            <i className="sheen" />
            {late.has(r.id) && (
              <span className="cover">
                <img src="/seal.svg" alt="" />
              </span>
            )}
          </button>
        </li>
      ))}
      {members.length < 22 && (
        <li style={fan(total - 1)}>
          <span className="card face" title="Эту карту ещё скрывает туман">
            <img src="/seal.svg" alt="" />
          </span>
        </li>
      )}
    </ul>
  );
}
const key = "seats";
// Guests whose arrival has already been shown on this device.
function met(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
const ceremony = 5.2;
export default function Table() {
  const { w, u } = useApp();
  const [picked, choose] = useState("");
  const narrow = useMedia("(max-width: 760px)");
  const members = w.records
    .filter((r) => r.kind === "tarot")
    .sort(
      (a, b) =>
        a.at - b.at || a.id.localeCompare(b.id, undefined, { numeric: true }),
    )
    .slice(0, 22);
  // The first visit after somebody has joined: fog, a silhouette, the card, the name.
  const still = calm(u);
  const [late, settle] = useState(() => {
    const known = met(),
      fresh = still ? [] : members.filter((r) => !known.includes(r.id));
    const pause = fresh.length > 3 ? 0.55 : 1.1;
    return new Map(fresh.map((r, i) => [r.id, 0.5 + i * pause]));
  });
  const ids = members.map((r) => r.id).join(" ");
  useEffect(() => {
    if (!ids) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify([...new Set([...met(), ...ids.split(" ")])]),
      );
    } catch {
      // Without a storage the arrival is simply shown again.
    }
  }, [ids]);
  useEffect(() => {
    if (!late.size) return;
    const [id, begin] = [...late].at(-1)!;
    // The door to the file of the newest guest opens last.
    const timer = window.setTimeout(
      () => {
        settle(new Map());
        choose((now) => now || id);
      },
      (begin + ceremony) * 1000,
    );
    return () => clearTimeout(timer);
  }, [late]);
  const skip = () => late.size && settle(new Map());
  const room = narrow ? tall : wide,
    all = useMemo(() => seats(room), [room]);
  if (!members.length)
    return (
      <main className="content">
        <Head page="tarot" />
        <Empty />
      </main>
    );
  const chosen = members.find((r) => r.id === picked);
  const reserved = new Set(places.values());
  const spare = [...all.keys()].filter((i) => !reserved.has(i)).values();
  const taken = new Map(
    members.map((r) => [places.get(r.id) ?? spare.next().value!, r]),
  );
  return (
    <main
      className="castle"
      onClick={(e) => {
        if (!(e.target as Element).closest("button, .spotlight")) choose("");
      }}
      onPointerDown={skip}
      onKeyDown={(e) => {
        skip();
        if (e.key === "Escape") choose("");
      }}
    >
      <Mist />
      <div className="content">
        <Head page="tarot" />
      </div>
      <div className="stage">
        <div className="hall" style={{ aspectRatio: room.w + "/" + room.h }}>
          <Hall narrow={narrow} />
          <svg
            className="heavens"
            viewBox={`0 0 ${room.w} ${room.h}`}
            aria-hidden
          >
            {all.slice(0, -1).map((seat, i) => (
              <g key={i} className={taken.has(i) ? "taken" : ""}>
                <Constellation seat={seat} n={i} />
              </g>
            ))}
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
              late={late.get(r.id)}
              choose={() => choose(r === chosen ? "" : r.id)}
            />
          ))}
          <svg
            className="nearest"
            viewBox={`0 0 ${room.w} ${room.h}`}
            aria-hidden
          >
            <Chair seat={all.at(-1)!} back />
          </svg>
        </div>
        <Mist front />
        {chosen && <Spotlight r={chosen} close={() => choose("")} />}
      </div>
      <Hand
        members={members}
        chosen={chosen}
        choose={choose}
        narrow={narrow}
        late={late}
      />
      <p className="castleNote">
        {late.size
          ? "Туман над столом приходит в движение…"
          : "Собрания по понедельникам, в три часа дня."}
      </p>
    </main>
  );
}
