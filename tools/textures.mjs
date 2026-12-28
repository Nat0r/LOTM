// Paints the materials of the site into public/textures. They used to be SVG filters
// that every phone had to compute again. Usage: node tools/textures.mjs
import { mkdirSync, statSync } from "node:fs";
import sharp from "sharp";
const folder = "public/textures/";
mkdirSync(folder, { recursive: true });
const svg = (w, h, body) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`,
  );
const noise = (id, frequency, octaves, seed, matrix, stitch = true) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="${octaves}" seed="${seed}"${stitch ? ' stitchTiles="stitch"' : ""}/><feColorMatrix values="${matrix}"/></filter>`;
const fill = (id, extra = "") =>
  `<rect width="100%" height="100%" filter="url(#${id})"${extra}/>`;
// A surface lit from one side: the noise is a height map.
const relief = (id, frequency, octaves, seed, scale, light, azimuth = 235) =>
  `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="${octaves}" seed="${seed}" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0"/><feDiffuseLighting surfaceScale="${scale}" lighting-color="${light}"><feDistantLight azimuth="${azimuth}" elevation="58"/></feDiffuseLighting></filter>`;
const random = (seed) => {
  let n = seed;
  return () => (n = (n * 48271) % 2147483647) / 2147483647;
};
async function save(name, image, quality, alphaQuality = 92) {
  await image
    .webp({ quality, alphaQuality, effort: 6 })
    .toFile(folder + name + ".webp");
  console.log(
    name,
    Math.round(statSync(folder + name + ".webp").size / 1024) + " КБ",
  );
}
// Fog. Two different clouds, so that the layers never move as one sheet.
for (const [name, seed, frequency] of [
  ["mist", 41, ".0045 .011"],
  ["haze", 12, ".0032 .009"],
])
  await save(
    name,
    sharp(
      svg(
        1200,
        480,
        noise(
          "f",
          frequency,
          5,
          seed,
          "0 0 0 0 .78 0 0 0 0 .81 0 0 0 0 .81 2.1 0 0 0 -.68",
          false,
        ) + fill("f"),
      ),
    )
      .resize(640)
      .blur(1.1),
    40,
    78,
  );
// Cork of the board.
const speck = random(77);
await save(
  "cork",
  sharp(
    svg(
      512,
      512,
      relief("r", ".09", 4, 5, 2.4, "#a9784c") +
        noise(
          "d",
          ".22",
          2,
          9,
          "0 0 0 0 .09 0 0 0 0 .05 0 0 0 0 .03 0 3.4 0 0 -1.9",
        ) +
        noise(
          "l",
          ".16",
          2,
          21,
          "0 0 0 0 .78 0 0 0 0 .58 0 0 0 0 .37 0 3 0 0 -1.95",
        ) +
        fill("r") +
        fill("d", ' opacity=".75"') +
        fill("l", ' opacity=".3"') +
        Array.from({ length: 150 }, () => {
          const s = 0.8 + speck() * 2.4;
          return `<ellipse cx="${speck() * 512}" cy="${speck() * 512}" rx="${s * 1.7}" ry="${s}" fill="#1e120a" opacity="${0.2 + speck() * 0.35}" transform="rotate(${speck() * 30 - 15})"/>`;
        }).join(""),
    ),
  ),
  58,
);
// Dark oiled wood of the frame. The grain runs along the picture.
await save(
  "wood",
  sharp(
    svg(
      768,
      96,
      relief("r", ".004 .11", 4, 3, 2.6, "#94603a", 270) +
        noise(
          "d",
          ".006 .19",
          3,
          8,
          "0 0 0 0 .07 0 0 0 0 .035 0 0 0 0 .02 0 2.8 0 0 -1.35",
        ) +
        fill("r") +
        fill("d"),
    ),
  ),
  60,
);
// Old paper: fibres, stains and darker dots. Drawn light, colours come from CSS.
await save(
  "paper",
  sharp(
    svg(
      480,
      480,
      relief("r", ".035 .05", 5, 14, 1.15, "#fdf4de") +
        noise(
          "s",
          ".009",
          3,
          31,
          "0 0 0 0 .55 0 0 0 0 .38 0 0 0 0 .18 0 2.6 0 0 -1.42",
        ) +
        noise(
          "p",
          ".5",
          1,
          4,
          "0 0 0 0 .35 0 0 0 0 .24 0 0 0 0 .12 0 6 0 0 -4.5",
        ) +
        fill("r") +
        fill("s", ' opacity=".5"') +
        fill("p", ' opacity=".35"'),
    ),
  ),
  56,
);
// The bronze of the ancient table: hammered metal, verdigris, wear and scratches.
const scratch = random(1349);
await save(
  "bronze",
  sharp(
    svg(
      1240,
      520,
      relief("r", ".018 .05", 5, 7, 3.1, "#80633f", 262) +
        noise(
          "b",
          ".004 .3",
          2,
          2,
          "0 0 0 0 .93 0 0 0 0 .74 0 0 0 0 .47 0 2.6 0 0 -1.45",
        ) +
        noise(
          "v",
          ".008 .021",
          5,
          23,
          "0 0 0 0 .22 0 0 0 0 .36 0 0 0 0 .31 0 3.4 0 0 -1.85",
          false,
        ) +
        noise(
          "k",
          ".006 .013",
          4,
          61,
          "0 0 0 0 .05 0 0 0 0 .045 0 0 0 0 .04 0 3.6 0 0 -1.75",
          false,
        ) +
        fill("r") +
        fill("b", ' opacity=".26"') +
        fill("k", ' opacity=".55"') +
        fill("v", ' opacity=".62"') +
        Array.from({ length: 90 }, () => {
          const x = scratch() * 1240,
            y = scratch() * 520,
            l = 14 + scratch() * 120,
            a = (scratch() - 0.5) * 0.7;
          return `<path d="M${x} ${y}q${l / 2} ${a * l * 0.7} ${l} ${a * l}" stroke="${scratch() > 0.45 ? "#e2bd83" : "#120d08"}" stroke-width="${0.4 + scratch() * 0.9}" opacity="${0.1 + scratch() * 0.32}" fill="none"/>`;
        }).join(""),
    ),
  ),
  62,
);
