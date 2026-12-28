import {
  BookOpen,
  Headphones,
  Volume2,
  VolumeX,
  BookMarked,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApp, Fog } from "./core";
import { discoveries, last, rangeOf, roman } from "../shared/model";
import { Backdrop } from "./Backdrop";
function Rain() {
  const ctx = useRef<AudioContext | null>(null);
  const [on, set] = useState(false);
  useEffect(
    () => () => {
      void ctx.current?.close();
    },
    [],
  );
  function toggle() {
    if (ctx.current) {
      void ctx.current.close();
      ctx.current = null;
      set(false);
      return;
    }
    const a = new AudioContext();
    ctx.current = a;
    const buf = a.createBuffer(2, a.sampleRate * 7, a.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const s = buf.getChannelData(channel);
      let wind = 0;
      for (let i = 0; i < s.length; i++) {
        const v = Math.random() * 2 - 1;
        wind = 0.984 * wind + 0.016 * v;
        s[i] = wind * 0.5 + v * 0.025;
      }
    }
    const noise = a.createBufferSource(),
      gain = a.createGain();
    noise.buffer = buf;
    noise.loop = true;
    noise.connect(gain);
    gain.connect(a.destination);
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(0.42, a.currentTime + 1.6);
    noise.start();
    set(true);
  }
  return (
    <button aria-pressed={on} onClick={toggle}>
      {on ? <Volume2 /> : <VolumeX />}Звуки дождя
    </button>
  );
}
export default function Home() {
  const { u, w, go, modal } = useApp();
  const started = u.current || u.max;
  // The progress is counted within the volume that is open now.
  const { volume, start, end } = rangeOf(
    w.volumes,
    Math.min(u.current || u.max || 1, last(w)),
  )!;
  const size = end - start + 1,
    read = Math.min(Math.max(u.max - start + 1, 0), size);
  // Shown only until the reader has looked at the news.
  const found =
    u.news === null || u.asOf !== null ? null : discoveries(w, u.news);
  const news = found ? found.fresh.length + found.changed.length : 0;
  return (
    <main className="home">
      <Backdrop />
      <Fog />
      <div className="portal">
        <svg
          className="celestial"
          viewBox="0 0 310 66"
          fill="none"
          stroke="currentColor"
        >
          <path d="M5 38h102M203 38h102M99 38q28-1 35-11M211 38q-28-1-35-11M119 38l7-3 7 3-7 3zM191 38l-7-3-7 3 7 3z" />
          <circle cx="155" cy="36" r="26" strokeDasharray="1 4" />
          <path
            d="M149 18a20 20 0 1 0 25 25 20 20 0 0 1-25-25Z"
            fill="currentColor"
          />
          {[
            [155, 7, 3],
            [163, 27, 5],
            [178, 16, 2],
            [92, 38, 3],
            [218, 38, 3],
            [35, 38, 2],
            [275, 38, 2],
            [155, 62, 2],
          ].map(([x, y, r]) => (
            <path
              key={x + "-" + y}
              transform={"translate(" + x + " " + y + ") scale(" + r / 5 + ")"}
              d="M0 -7 1.5 -1.5 6 0 1.5 1.5 0 7 -1.5 1.5 -6 0 -1.5 -1.5Z"
              fill="currentColor"
            />
          ))}
        </svg>
        <h1>Повелитель тайн</h1>
        <div className="english">
          <i />
          Lord of the Mysteries
          <i />
        </div>
        {!started ? (
          <p>
            Читайте роман и открывайте его мир глава за главой. <br />
            Карта, персонажи и тайны без спойлеров.
          </p>
        ) : (
          <p>
            Открыта глава {u.current || "—"} <span>◆</span> Прочитана{" "}
            {u.done || "—"}. <br className="keep" />
            {w.volumes.length > 1
              ? "Том " + roman(volume) + " ·"
              : "Прогресс"}{" "}
            {read} из {size} ·{" "}
            {((read / size) * 100).toLocaleString("ru", {
              maximumFractionDigits: 1,
            })}
            %
          </p>
        )}
        <button className="primary start" onClick={() => go("reader")}>
          <BookOpen />
          {started ? "Продолжить чтение" : "Начать чтение"}
        </button>
        <button className="manual" onClick={() => modal("progress")}>
          <Headphones />
          {started ? "Изменить прогресс" : "Уже читаю или слушаю"}
          <ChevronRight />
        </button>
      </div>
      <div className="foot">
        <div className="footPair">
          <Rain />
          <button onClick={() => modal("fortune")}>
            <Sparkles />
            Гадание дня
          </button>
        </div>
        {news > 0 && (
          <button className="recent" onClick={() => modal("news")}>
            Новых открытий: {news}
          </button>
        )}
        <button onClick={() => go("log")}>
          <BookMarked />
          Журнал открытий
        </button>
      </div>
    </main>
  );
}
