import sharp from "sharp";
import { readFileSync } from "node:fs";
import type { World } from "../shared/model.ts";
import { radius, uncharted } from "../shared/model.ts";
import { plate } from "../shared/plate.ts";
// Simplified geographical samples from The Fool's Archives, plate I.
// Source and cartography credits in docs/CONTENT.md. No source artwork or labels.
type Point = [number, number];
const {
  land,
  rivers,
  peaks,
}: { land: Point[][]; rivers: Point[][]; peaks: Point[] } = JSON.parse(
  readFileSync(new URL("./terrain.json", import.meta.url), "utf8"),
);
const palette = [
  "#dec69a",
  "#d1b98e",
  "#bda27e",
  "#c5b790",
  "#c2a277",
  "#b29e7b",
  "#d8af86",
  "#b5b69a",
];
const paths = land.map((points) => "M" + points.join("L") + "Z");
const islands: [string, Point[][]][] = [
  [
    "b44",
    [
      [
        [2242, 716],
        [2249, 716],
        [2251, 721],
        [2248, 730],
        [2241, 731],
        [2239, 725],
      ],
    ],
  ],
  [
    "b46",
    [
      [
        [2296, 792],
        [2300, 787],
        [2307, 786],
        [2308, 792],
        [2304, 797],
        [2296, 796],
      ],
    ],
  ],
  [
    "b48",
    [
      [
        [2446, 797],
        [2452, 795],
        [2458, 798],
        [2459, 803],
        [2452, 809],
        [2448, 805],
      ],
    ],
  ],
  [
    "b54",
    [
      [
        [2370, 841],
        [2377, 837],
        [2383, 839],
        [2378, 843],
        [2371, 846],
        [2367, 844],
      ],
    ],
  ],
  [
    "b57",
    [
      [
        [2622, 675],
        [2627, 669],
        [2638, 669],
        [2648, 676],
        [2652, 683],
        [2648, 689],
        [2633, 691],
        [2622, 684],
      ],
    ],
  ],
  [
    "b60",
    [
      [
        [2218, 671],
        [2222, 670],
        [2225, 674],
        [2225, 679],
        [2220, 680],
        [2218, 676],
      ],
    ],
  ],
  [
    "b63",
    [
      [
        [2503, 684],
        [2508, 681],
        [2513, 683],
        [2520, 681],
        [2523, 684],
        [2517, 687],
        [2515, 695],
        [2508, 696],
        [2503, 693],
      ],
    ],
  ],
  [
    "b64",
    [
      [
        [2359, 803],
        [2366, 803],
        [2365, 809],
        [2360, 816],
        [2354, 821],
        [2350, 816],
        [2351, 810],
      ],
    ],
  ],
];
const islandPaths = islands.map(
  ([id, shapes]) =>
    [id, shapes.map((shape) => "M" + shape.join("L") + "Z").join("")] as const,
);
const mountains = peaks
  .map(
    ([x, y], i) =>
      '<g transform="translate(' +
      x +
      " " +
      y +
      ") scale(" +
      (0.7 + (i % 4) * 0.11) +
      ')"><use href="#mount"/></g>',
  )
  .join("");
const water = rivers
  .map((r) => {
    let path = "M" + r[0];
    for (let i = 1; i < r.length - 1; i++) {
      const a = r[i],
        b = r[i + 1];
      path += "Q" + a + " " + [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    }
    return '<path d="' + path + "L" + r.at(-1) + '"/>';
  })
  .join("");
const width = plate.width * 2,
  height = plate.height * 2;
const frame = `x="${plate.west}" y="${plate.north}" width="${plate.width}" height="${plate.height}"`;
const sheet = (known: string) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${plate.west} ${plate.north} ${plate.width} ${plate.height}">
<defs>
<pattern id="waves" width="21" height="4" patternUnits="userSpaceOnUse"><path d="M0 2q5-1 10 0t11 0" fill="none" stroke="#483825" stroke-opacity=".45" stroke-width=".28"/></pattern>
<pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M0 50V0h50" fill="none" stroke="#493721" stroke-width=".5" stroke-dasharray="2 1" opacity=".58"/><circle r="1.1" fill="#604021"/></pattern>
<pattern id="grain" width="11" height="13" patternUnits="userSpaceOnUse"><path d="M2 5l2 -.5M7 11h2M4 8l1 0M10 1h.5M1 3h.5" stroke="#674222" stroke-width=".38" opacity=".33"/></pattern>
<g id="mount" stroke="#54442d" stroke-linejoin="round" stroke-width=".6"><path d="M-10 5l5-6 3-2 2-4 4 5 1-.7 5 8" fill="#e1cf9f"/>
<path d="M0-7L-3.5 0l1-.3-4 5 6-4 4 3-3-7Z" fill="#75613e" stroke="none"/><path d="M-9 5l5-5m-3 5L-4 2m.5 3 2-2m4-3 4 4m-1-5 4 6" fill="none" stroke-width=".38"/></g>
<g id="land">${paths.map((d, i) => '<path d="' + d + '" fill="' + (palette[i] || "#cbb88d") + '"/>').join("")}${known}</g>
</defs>
<rect ${frame} fill="#839d97"/>
<rect ${frame} fill="url(#waves)"/>
${[14, 10, 6, 3, 1.3].map((v, i) => '<use href="#land" stroke-linejoin="round" stroke="' + (i % 2 ? "#aac0ae" : "#62573b") + '" stroke-opacity="' + (i === 4 ? 1 : 0.54) + '" stroke-width="' + v + '"/>').join("")}
<use href="#land" stroke="#6b4c32" stroke-width=".72" stroke-dasharray="3 1"/>
<rect ${frame} fill="url(#grid)"/>
<rect ${frame} fill="url(#grain)"/>
<g fill="none" stroke-width="2.4" stroke="#efdfae">${water}</g>
<g fill="none" stroke-width="1.45" stroke="#506e6b">${water}</g>${mountains}
</svg>`);
const plates = new Map<string, Promise<Buffer>>();
const drawn = new Map<string, Promise<Buffer>>();
export function layer(world?: World) {
  const places = world?.records.filter(
    (r) => r.kind === "map" && r.marker && !uncharted(r),
  );
  const ids = new Set(places?.map((r) => r.id));
  const known = islandPaths
    .filter(([id]) => !world || ids.has(id))
    .map(([, d]) => `<path d="${d}" fill="#cbb88d"/>`)
    .join("");
  const areas = places?.map((r) => [
    r.marker!.x * width,
    r.marker!.y * height,
    (radius(r) * height) / 1024,
  ]);
  const key = JSON.stringify([known, areas]);
  let pending = drawn.get(key);
  if (pending) return pending;
  let base = plates.get(known);
  if (!base) {
    if (plates.size >= 6) plates.delete(plates.keys().next().value!);
    base = sharp(sheet(known)).png().toBuffer();
    plates.set(known, base);
    base.catch(() => plates.delete(known));
  }
  pending = base.then(async (png) => {
    const image = sharp(png);
    // Redact the map in the pixels themselves before sending anything to a reader.
    if (areas)
      image.composite([
        {
          input: Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
              areas
                .map(
                  ([x, y, r]) =>
                    '<circle cx="' +
                    x +
                    '" cy="' +
                    y +
                    '" r="' +
                    r +
                    '" fill="white"/>',
                )
                .join("") +
              "</svg>",
          ),
          blend: "dest-in",
        },
      ]);
    return image.webp({ quality: 90, effort: 1 }).toBuffer();
  });
  if (drawn.size >= 10) drawn.delete(drawn.keys().next().value!);
  drawn.set(key, pending);
  pending.catch(() => drawn.delete(key));
  return pending;
}
