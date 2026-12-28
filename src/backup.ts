import type { Note, User } from "./core";
const app = "above-the-fog";
export function writeBackup(user: User) {
  return JSON.stringify(
    { app, version: 1, saved: new Date().toISOString(), user },
    null,
    2,
  );
}
const whole = (v: unknown, max: number): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
const within = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && v >= min && v <= max ? v : fallback;
const oneOf = (v: unknown, options: string[], fallback: string) =>
  options.includes(v as string) ? (v as string) : fallback;
// A wrong progress value would keep the atlas from loading, so check everything.
export function readBackup(raw: string, current: User, last: number): User {
  let u: Partial<User> | undefined;
  try {
    const data = JSON.parse(raw);
    if (data?.app === app && data.version === 1) u = data.user;
  } catch {
    // Reported below together with other foreign files.
  }
  if (!u || typeof u !== "object")
    throw Error("Это не резервная копия атласа.");
  const { current: open, done, max, asOf } = u;
  const any = 100000;
  if (
    !whole(open, any) ||
    !whole(max, any) ||
    !whole(done, max) ||
    !(asOf === null || whole(asOf, max)) ||
    !Array.isArray(u.notes) ||
    !Array.isArray(u.stars) ||
    !u.marks ||
    typeof u.marks !== "object"
  )
    throw Error("Резервная копия повреждена.");
  const notes = u.notes.map((n: Note) => {
    if (
      !n ||
      typeof n.id !== "string" ||
      typeof n.text !== "string" ||
      typeof n.to !== "string" ||
      !whole(n.chapter, any) ||
      !whole(n.at, any)
    )
      throw Error("В резервной копии повреждена заметка.");
    const { id, text, to, chapter, at } = n;
    return { id, text, to, chapter, at };
  });
  return {
    // A copy made for a longer edition is trimmed to the current book.
    current: Math.min(open, last),
    done: Math.min(done, last),
    max: Math.min(max, last),
    asOf: asOf === null ? null : Math.min(asOf, last),
    notes,
    stars: u.stars.filter((s) => typeof s === "string"),
    marks: Object.fromEntries(
      Object.entries(u.marks).filter(
        ([n, y]) => whole(+n, last) && +n > 0 && Number.isFinite(y),
      ),
    ),
    theme: oneOf(u.theme, ["dark", "paper", "light"], current.theme),
    motion: oneOf(u.motion, ["auto", "full", "still", "lite"], current.motion),
    size: within(u.size, 15, 32, current.size),
    line: within(u.line, 1.25, 2.4, current.line),
    width: within(u.width, 480, 1000, current.width),
    audio: u.audio === true,
    hints: u.hints !== false,
    news: null,
  };
}
