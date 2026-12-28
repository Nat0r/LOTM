import { useEffect, useState } from "react";
import { useApp } from "./core";
import { volumeOf } from "../shared/model";

// Every volume has its own view. A volume without one keeps the previous view.
const scenes = [1, 2, 3];
const key = "scene";
function Picture({ n, arrive }: { n: number; arrive?: () => void }) {
  return (
    <picture className={arrive && "arrive"} onAnimationEnd={arrive}>
      <source
        media="(max-width: 650px)"
        srcSet={"/scenes/" + n + "-tall.webp"}
      />
      <img src={"/scenes/" + n + "-wide.webp"} alt="" />
    </picture>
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
  useEffect(() => localStorage.setItem(key, String(scene)), [scene]);
  return (
    <div className="backdrop" data-scene={scene} aria-hidden>
      {from !== scene && <Picture n={from} />}
      <Picture
        key={scene}
        n={scene}
        arrive={from === scene ? undefined : () => leave(scene)}
      />
    </div>
  );
}
