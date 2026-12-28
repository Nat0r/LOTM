import { useEffect, useState } from "react";
import { BookOpen, ArrowUpRight, Search } from "lucide-react";
import type { RecordView } from "../shared/model";
import { rangeOf, roman, volumeOf } from "../shared/model";
import { api, useApp } from "./core";
import { localMatches, merge, nothing, type Hit } from "./library";
export function References({ r }: { r: RecordView }) {
  const { w, read } = useApp();
  const [take, count] = useState(3),
    [q, query] = useState(""),
    [local, set] = useState<Record<number, Hit>>({});
  const events = w.records.filter((e) => e.kind === "events");
  const links = events.flatMap((e) =>
    e.links
      .filter((l) => l.to === r.id && l.anchor)
      .map((l) => ({ ...l, event: e })),
  );
  const mentions = new Map(links.map((l) => [l.at, l]));
  const facts = new Map(r.history.map((f) => [f.at, f]));
  useEffect(() => {
    let active = true;
    set({});
    const keys = new Set(links.map((l) => l.anchor!));
    const first = r.name.split(" ")[0];
    if (r.kind === "people" && first.length >= 4 && first !== "Старый")
      keys.add(first);
    if (r.kind !== "events")
      Promise.all([
        localMatches(w.limit, r.name, [...keys]).catch(() => nothing),
        w.volumes.some((v) => v.local || v.published)
          ? api<Record<number, Hit>>("matches", {
              id: r.id,
              at: w.limit,
            }).catch(() => ({}))
          : Promise.resolve({}),
      ])
        .then(([h, fromVolume]) => {
          if (active) set(merge(fromVolume, h));
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [r, w]);
  const timeline = [
    ...new Set([
      r.at,
      ...facts.keys(),
      ...mentions.keys(),
      ...Object.keys(local).map(Number),
    ]),
  ]
    .filter((n) => n <= w.limit)
    .sort((a, b) => a - b);
  const items = timeline
    .map((n) => {
      const m = mentions.get(n),
        f = facts.get(n);
      const event =
        r.kind === "events" && n === r.at
          ? r
          : m?.event || events.find((e) => e.at === n);
      const scene =
        m?.context ||
        (f && f.property !== "Описание"
          ? f.property + " · " + f.value
          : event?.fields["Описание"] || f?.value);
      const source = m?.event.source || f?.source || event?.source || r.source;
      return {
        n,
        title: event?.name,
        scene,
        anchor: m?.anchor,
        source,
        hit: local[n],
        onlyLocal: !m && !f && n !== r.at,
      };
    })
    .filter(
      (t) =>
        !q.trim() ||
        [t.n, t.title, t.scene, t.anchor, t.hit?.snippet]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    );
  return (
    <section className="references">
      <h3>{r.kind === "events" ? "Где читать" : "Упоминания по главам"}</h3>
      {r.kind !== "events" && (
        <small>Выборочный указатель по прочитанным главам</small>
      )}
      {timeline.length > 5 && (
        <label className="search">
          <Search />
          <input
            placeholder="Номер главы или фраза"
            value={q}
            onChange={(e) => {
              query(e.target.value);
              count(3);
            }}
          />
        </label>
      )}
      {items
        .slice(0, take)
        .map(({ n, scene, title, anchor, source, hit, onlyLocal }) => (
          <div className="reference" key={n}>
            <div className="refhead">
              Том {roman(volumeOf(w, n))} · Глава {n}
              {hit ? " · Абзац " + (hit.line + 1) : ""}
            </div>
            {title && r.kind !== "events" && <b>{title}</b>}
            {scene && r.kind !== "events" && !onlyLocal && <p>{scene}</p>}
            {hit ? (
              <blockquote>{hit.snippet}</blockquote>
            ) : (
              anchor && <small>В оригинале · {anchor}</small>
            )}
            {onlyLocal && <small>Совпадение в вашем файле</small>}
            <div className="refbuttons">
              <button onClick={() => read(n, 0, hit?.line)}>
                <BookOpen />
                {hit ? "К абзацу" : "Открыть главу"}
              </button>
              {!rangeOf(w.volumes, n)?.local &&
                !rangeOf(w.volumes, n)?.published &&
                source.startsWith("https://www.webnovel.com/") &&
                !onlyLocal && (
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      source +
                      (anchor ? "#:~:text=" + encodeURIComponent(anchor) : "")
                    }
                  >
                    WebNovel
                    <ArrowUpRight />
                  </a>
                )}
            </div>
          </div>
        ))}
      {!items.length && <p>Совпадений нет.</p>}
      {items.length > take && (
        <button className="line" onClick={() => count(take + 10)}>
          Ещё упоминания · {items.length - take}
        </button>
      )}
    </section>
  );
}
