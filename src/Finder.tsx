import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronRight, Search } from "lucide-react";
import { api, icons, titles, useApp } from "./core";
import { Portrait } from "./Archive";
import { localMatches, merge, nothing } from "./library";
import { called, kinds, type RecordView } from "../shared/model";
type Hit = { n: number; line: number; snippet: string; count?: number };
const fold = (s: string) => s.toLowerCase().replaceAll("ё", "е");
export default function Finder() {
  const { w, open, read } = useApp();
  const [q, query] = useState(""),
    [hits, found] = useState<Hit[]>([]),
    [more, extend] = useState(false);
  const word = fold(q.trim());
  const groups = useMemo(() => {
    if (word.length < 2) return [];
    // A match in the name matters more than one in the description.
    const score = (r: RecordView) => {
      const name = fold(called(r));
      if (name.startsWith(word)) return 3;
      if (name.includes(word)) return 2;
      return fold(Object.values(r.fields).join(" ")).includes(word) ? 1 : 0;
    };
    const list = w.records
      .map((r) => ({ r, s: score(r) }))
      .filter((e) => e.s)
      .sort((a, b) => b.s - a.s || a.r.at - b.r.at);
    return kinds
      .map((kind) => ({ kind, list: list.filter((e) => e.r.kind === kind) }))
      .filter((g) => g.list.length)
      .sort((a, b) => b.list[0].s - a.list[0].s);
  }, [w, word]);
  useEffect(() => {
    found([]);
    extend(false);
    if (word.length < 2) return;
    let active = true;
    const timer = setTimeout(async () => {
      const [book, own] = await Promise.all([
        w.volumes.some((v) => v.local || v.published)
          ? api<Hit[]>("search", { q: word, at: w.limit }).catch(() => [])
          : [],
        localMatches(w.limit, word, []).catch(() => nothing),
      ]);
      const merged = merge(Object.fromEntries(book.map((h) => [h.n, h])), own);
      if (active)
        found(
          Object.entries(merged)
            .map(([n, h]) => ({ ...h, n: +n }))
            .sort((a, b) => a.n - b.n),
        );
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [w, word]);
  const shown = more ? hits : hits.slice(0, 6);
  return (
    <div className="finder">
      <h2>Поиск</h2>
      <label className="search">
        <Search />
        <input
          autoFocus
          placeholder="Герой, место, тайна или фраза из книги"
          aria-label="Общий поиск"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
      </label>
      {word.length < 2 ? (
        <p>Ищет только среди того, что вы уже прочитали.</p>
      ) : (
        !groups.length && !hits.length && <p>Совпадений нет.</p>
      )}
      {groups.map(({ kind, list }) => {
        const Icon = icons[kind];
        return (
          <section key={kind}>
            <h3>{titles[kind]}</h3>
            {list.slice(0, 5).map(({ r }) => (
              <button key={r.id} className="relation" onClick={() => open(r)}>
                {r.kind === "people" || r.image ? <Portrait r={r} /> : <Icon />}
                <span>
                  {called(r)}
                  <small>
                    {r.fields["Роль"] ||
                      r.fields["Кратко"] ||
                      r.fields["Описание"]}
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
            {list.length > 5 && <small>и ещё {list.length - 5}</small>}
          </section>
        );
      })}
      {hits.length > 0 && (
        <section>
          <h3>В тексте глав · {hits.length}</h3>
          {shown.map((h) => (
            <button
              key={h.n}
              className="quoteHit"
              onClick={() => read(h.n, 0, h.line)}
            >
              <small>
                <BookOpen /> Глава {h.n}
                {h.count && h.count > 1 ? " · абзацев: " + h.count : ""}
              </small>
              {h.snippet}
            </button>
          ))}
          {!more && hits.length > 6 && (
            <button className="line" onClick={() => extend(true)}>
              Показать все главы
            </button>
          )}
        </section>
      )}
    </div>
  );
}
