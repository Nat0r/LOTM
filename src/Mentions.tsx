import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "./core";
import { Portrait } from "./Archive";
import type { RecordView } from "../shared/model";
// Names of opened records inside the text. Nothing unopened is ever marked.
const marked = ["people", "groups", "map", "items"];
const generic = ["Старый", "Император", "Мадам", "Город", "Артефакт"];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function pattern(r: RecordView, chapter: number) {
  if (r.mention)
    return r.mention
      .filter(([from]) => from <= chapter)
      .map(([, source]) => source)
      .join("|");
  const [first] = r.name.split(" ");
  const short =
    r.kind === "people" && first.length > 3 && !generic.includes(first);
  return escape(r.name) + (short ? "|" + escape(first) : "");
}
export type Finder = (text: string) => { text: string; id?: string }[];
// Holmes in chapter 102 is not Klein, although Klein takes this name later.
export function useFinder(chapter: number): Finder {
  const { w, u } = useApp();
  return useMemo(() => {
    const plain: Finder = (text) => [{ text }];
    if (!u.hints) return plain;
    const known = w.records
      .filter((r) => marked.includes(r.kind))
      .map((r) => ({ id: r.id, source: pattern(r, chapter) }))
      .filter((k) => k.source)
      // Longer patterns first: a church before the goddess in its name.
      .sort((a, b) => b.source.length - a.source.length);
    if (!known.length) return plain;
    const all = new RegExp(
      "(?<![а-яА-ЯёЁa-zA-Z\\d-])(?:" +
        known.map((k) => "(" + k.source + ")").join("|") +
        ")(?![а-яА-ЯёЁa-zA-Z\\d])",
      "g",
    );
    return (text) => {
      const parts: ReturnType<Finder> = [];
      let end = 0;
      for (const m of text.matchAll(all)) {
        if (!m[0]) continue;
        const i = m.slice(1).findIndex((group) => group !== undefined);
        if (m.index > end) parts.push({ text: text.slice(end, m.index) });
        parts.push({ text: m[0], id: known[i].id });
        end = m.index + m[0].length;
      }
      if (end < text.length) parts.push({ text: text.slice(end) });
      return parts;
    };
  }, [w, u.hints, chapter]);
}
export function Marked({ text, find }: { text: string; find: Finder }) {
  return find(text).map((part, i) =>
    part.id ? (
      <span key={i} className="mention" data-id={part.id}>
        {part.text}
      </span>
    ) : (
      part.text
    ),
  );
}
export type Spot = { id: string; box: DOMRect };
export function Peek({ spot, close }: { spot: Spot; close: () => void }) {
  const { w, open } = useApp();
  const card = useRef<HTMLDivElement>(null);
  const [place, set] = useState({ left: 0, top: -999 });
  const r = w.records.find((e) => e.id === spot.id);
  useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const { offsetWidth: width, offsetHeight: height } = el;
    const left = spot.box.left + spot.box.width / 2 - width / 2;
    const below = spot.box.bottom + 12;
    set({
      left: Math.max(12, Math.min(left, innerWidth - width - 12)),
      top:
        below + height > innerHeight - 12
          ? Math.max(12, spot.box.top - height - 12)
          : below,
    });
  }, [spot, r]);
  useEffect(() => {
    const away = (e: Event) => {
      if (!(e.target instanceof Node && card.current?.contains(e.target)))
        close();
    };
    // The tap itself may nudge the page, only a later scroll closes the card.
    const opened = performance.now();
    const scroll = (e: Event) => performance.now() - opened > 350 && away(e);
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", away);
    document.addEventListener("scroll", scroll, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("scroll", scroll, true);
      document.removeEventListener("keydown", key);
    };
  }, [close]);
  if (!r) return null;
  const about = r.fields["Кратко"] || r.fields["Описание"];
  return (
    <div className="peek" ref={card} style={place} role="note">
      {(r.kind === "people" || r.image) && <Portrait r={r} />}
      <div>
        <small>
          {[r.fields["Роль"], r.fields["Ступень"]].filter(Boolean).join(" · ") ||
            "С главы " + r.at}
        </small>
        <strong>{r.fields["Полное имя"] || r.name}</strong>
        <p>{about}</p>
        <button onClick={() => open(r)}>Открыть досье</button>
      </div>
    </div>
  );
}
