import { useEffect, useState, type CSSProperties } from "react";
import { calm, useApp, useMedia } from "./core";
import { volumeOf } from "../shared/model";

// Every volume has its own view. A volume without one keeps the previous view.
// Lamps are measured on the pictures: left %, top %, size of the glow in % of the width.
type Lamp = [x: number, y: number, size: number];
type View = { ratio: number; lamps: Lamp[]; moon: Lamp };
const views: Record<number, { wide: View; tall: View }> = {
  1: {
    wide: {
      ratio: 1.778,
      moon: [83.4, 10.9, 24],
      lamps: [
        [10.4, 26.4, 17],
        [19.5, 68.3, 6],
        [26.8, 73.2, 3.6],
        [78.9, 73.4, 4],
        [91.8, 72, 4],
      ],
    },
    tall: {
      ratio: 0.5625,
      moon: [84, 10.1, 52],
      lamps: [
        [10.6, 63, 30],
        [22.2, 77.4, 8],
        [92.8, 76.5, 8],
      ],
    },
  },
  2: {
    wide: {
      ratio: 1.777,
      moon: [78.6, 10.3, 24],
      lamps: [
        [9.8, 23.8, 18],
        [36.6, 81, 4],
        [65.2, 81.2, 4],
        [88.2, 32.2, 7],
      ],
    },
    tall: {
      ratio: 0.4737,
      moon: [84.4, 9.2, 52],
      lamps: [
        [7.4, 59.8, 32],
        [30.2, 81, 8],
        [69.8, 81, 8],
        [94.4, 58.6, 14],
      ],
    },
  },
  3: {
    wide: {
      ratio: 1.778,
      moon: [85.5, 11.4, 24],
      lamps: [[11.3, 43.8, 18]],
    },
    tall: {
      ratio: 0.5625,
      moon: [82, 9.3, 50],
      lamps: [[9.7, 70.4, 32]],
    },
  },
};
const scenes = Object.keys(views).map(Number);
const key = "scene";
function Scene({ n, arrive }: { n: number; arrive?: () => void }) {
  const tall = useMedia("(max-width: 650px)"),
    { ratio, lamps, moon } = views[n][tall ? "tall" : "wide"];
  const glow = ([x, y, size]: Lamp, i = 0) =>
    ({
      left: x + "%",
      top: y + "%",
      width: size + "%",
      animationDelay: -i * 1.7 + "s",
      animationDuration: 6.5 + ((i * 7) % 5) + "s",
    }) as CSSProperties;
  return (
    <div
      className={"view" + (arrive ? " arrive" : "")}
      style={{ "--ratio": ratio } as CSSProperties}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) arrive?.();
      }}
    >
      <img
        src={"/scenes/" + n + (tall ? "-tall" : "-wide") + ".webp"}
        alt=""
        decoding="async"
        fetchPriority="high"
      />
      <i className="moonlight" style={glow(moon)} />
      {lamps.map((lamp, i) => (
        <i key={i} className="lamplight" style={glow(lamp, i)} />
      ))}
    </div>
  );
}
export function Backdrop() {
  const { u, w } = useApp();
  const volume = volumeOf(w, u.current || 1);
  const scene = scenes.findLast((n) => n <= volume) ?? scenes[0];
  // The view of the previous volume dissolves on the first visit after a change.
  const [from, leave] = useState(() => {
    const seen = Number(localStorage.getItem(key));
    return scenes.includes(seen) ? seen : scene;
  });
  const still = calm(u);
  useEffect(() => localStorage.setItem(key, String(scene)), [scene]);
  useEffect(() => {
    // Without animations nothing would report that the change is over.
    if (still) leave(scene);
  }, [still, scene]);
  const changing = from !== scene && !still;
  return (
    <div
      className={"backdrop" + (changing ? " changing" : "")}
      data-scene={scene}
      aria-hidden
    >
      {changing && <Scene n={from} />}
      <Scene
        key={scene}
        n={scene}
        arrive={changing ? () => leave(scene) : undefined}
      />
    </div>
  );
}
