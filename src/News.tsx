import { ArrowRight, BookMarked } from "lucide-react";
import { useApp, icons, titles } from "./core";
import { Portrait } from "./Archive";
import { discoveries, last, type Kind } from "../shared/model";
const order: Kind[] = [
  "people",
  "tarot",
  "paths",
  "map",
  "groups",
  "items",
  "mystery",
  "history",
];
export default function News({ from }: { from: number }) {
  const { w, u, go, open, read } = useApp();
  const { fresh, changed } = discoveries(w, from);
  const answered = changed.filter((c) => c.fact.property === "Разгадка"),
    rest = changed.filter((c) => c.fact.property !== "Разгадка");
  const next = Math.min(u.max + 1, last(w));
  return (
    <div className="newsBody">
      <small>
        {w.limit - from > 1
          ? "Главы " + (from + 1) + "–" + w.limit
          : "Глава " + w.limit}
      </small>
      <h2>Серый туман рассеялся</h2>
      {answered.length > 0 && (
        <section>
          <h3>Тайна раскрыта</h3>
          {answered.slice(0, 6).map(({ record, fact }) => (
            <button
              key={record.id}
              className="newsAnswer"
              onClick={() => open(record)}
            >
              <strong>{record.name}</strong>
              <span>{fact.value}</span>
            </button>
          ))}
        </section>
      )}
      {order.map((kind) => {
        const list = fresh.filter((r) => r.kind === kind);
        if (!list.length) return null;
        const Icon = icons[kind],
          cap = kind === "people" ? 10 : 8;
        return (
          <section key={kind}>
            <h3>{titles[kind]}</h3>
            <div className="newsGrid">
              {list.slice(0, cap).map((r, i) => (
                <button
                  key={r.id}
                  className="newsCard"
                  style={{ animationDelay: 0.25 + i * 0.07 + "s" }}
                  onClick={() => open(r)}
                >
                  {r.kind === "people" || r.image ? (
                    <Portrait r={r} />
                  ) : (
                    <span className="newsIcon">
                      <Icon />
                    </span>
                  )}
                  <span>{r.name}</span>
                </button>
              ))}
              {list.length > cap && (
                <button className="newsMore" onClick={() => go(kind)}>
                  Ещё {list.length - cap}
                  <ArrowRight />
                </button>
              )}
            </div>
          </section>
        );
      })}
      {rest.length > 0 && (
        <section>
          <h3>Перемены</h3>
          {rest.slice(-8).map(({ record, fact }) => (
            <button
              key={record.id + fact.property + fact.at}
              className="newsChange"
              onClick={() => open(record)}
            >
              <strong>{record.name}</strong>
              <span>
                {fact.property === "Статус" ? "" : fact.property + ": "}
                {fact.value}
              </span>
            </button>
          ))}
        </section>
      )}
      <div className="row">
        <button className="primary" onClick={() => read(next)}>
          Читать дальше
          <ArrowRight />
        </button>
        <button className="line" onClick={() => go("log")}>
          <BookMarked />
          Журнал открытий
        </button>
      </div>
    </div>
  );
}
