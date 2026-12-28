// Where the papers of a case hang. A point is the pin: the middle of the upper edge.
export type Kind =
  "question" | "clue" | "photo" | "answer" | "guess" | "theory";
export type Point = { x: number; y: number };
export type Box = { key: string; kind: Kind; height: number };
export type Area = { x: number; y: number; w: number; h: number };
const widths: Record<Kind, number> = {
  question: 330,
  clue: 214,
  photo: 150,
  answer: 300,
  guess: 300,
  theory: 300,
};
// The question keeps this place, so arrangements saved by readers stay valid.
const centre: Point = { x: 620, y: 176 };
export const size = (kind: Kind, text: string) =>
  kind === "photo"
    ? 196
    : kind === "question"
      ? 170 + Math.ceil(text.length / 34) * 22
      : 74 + Math.ceil(text.length / (widths[kind] / 8.4)) * 21;
export const place = (own: Point | undefined, home: Point | undefined): Point =>
  own ?? home ?? centre;
// Papers of one side form columns that move away from the question as the case grows.
function side(boxes: Box[], to: -1 | 1, middle: number) {
  const n = boxes.length,
    result: Record<string, Point> = {};
  if (!n) return { result, low: 0, reach: 0 };
  const kind = boxes[0].kind,
    width = widths[kind],
    rows =
      n < 3
        ? n
        : Math.max(
            2,
            Math.round(Math.sqrt(n * (kind === "photo" ? 1.1 : 0.9))),
          ),
    columns = Math.ceil(n / rows);
  let low = 0;
  for (let c = 0; c < columns; c++) {
    // Reading order goes from left to right on both sides.
    const near = to < 0 ? columns - 1 - c : c;
    const own = boxes.slice(c * rows, (c + 1) * rows),
      gap = 46,
      total = own.reduce((h, b) => h + b.height, 0) + gap * (own.length - 1);
    let y = middle - total / 2 + (near % 2 ? 34 : 0);
    for (const [i, b] of own.entries()) {
      result[b.key] = {
        x:
          centre.x +
          to * (widths.question / 2 + 104 + width / 2 + near * (width + 58)) +
          (((i * 53 + c * 31) % 5) - 2) * 6,
        y,
      };
      y += b.height + gap;
    }
    low = Math.max(low, y - gap);
  }
  return {
    result,
    low,
    reach: widths.question / 2 + 104 + columns * (width + 58),
  };
}
export function arrange(boxes: Box[]): Record<string, Point> {
  const of = (...kinds: Kind[]) => boxes.filter((b) => kinds.includes(b.kind));
  const question = of("question")[0];
  if (!question) return {};
  const middle = centre.y + question.height / 2 + 30;
  const left = side(of("clue"), -1, middle),
    right = side(of("photo"), 1, middle);
  const homes: Record<string, Point> = {
    question: centre,
    ...left.result,
    ...right.result,
  };
  // Conclusions hang below. A wide row goes under the columns, a narrow one between.
  const papers = of("answer", "guess", "theory"),
    across = Math.max(3, Math.ceil(Math.sqrt(papers.length * 1.6))),
    step = widths.answer + 40;
  const wide = Math.min(papers.length, across) * step > widths.question + 200;
  let y = centre.y + question.height + 84;
  if (wide) y = Math.max(y, left.low + 60, right.low + 60);
  for (let i = 0; i < papers.length; i += across) {
    const row = papers.slice(i, i + across);
    row.forEach((b, k) => {
      homes[b.key] = {
        x: centre.x + (k - (row.length - 1) / 2) * step,
        y: y + (k % 2 ? 16 : 0),
      };
    });
    y += Math.max(...row.map((b) => b.height)) + 62;
  }
  return homes;
}
export function bounds(
  boxes: Box[],
  homes: Record<string, Point>,
  own?: Record<string, Point>,
): Area {
  const margin = 96;
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity;
  for (const { key, kind, height } of boxes) {
    const p = place(own?.[key], homes[key]),
      half = widths[kind] / 2;
    l = Math.min(l, p.x - half);
    r = Math.max(r, p.x + half);
    t = Math.min(t, p.y);
    b = Math.max(b, p.y + height);
  }
  if (!boxes.length) return { x: 0, y: 0, w: 1180, h: 660 };
  // Even three clues hang on a real board, not on a strip.
  const w = Math.max(1180, r - l + margin * 2),
    h = Math.max(660, b - t + margin * 2);
  return { x: (l + r - w) / 2, y: (t + b - h) / 2, w, h };
}
