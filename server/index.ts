import express from "express";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { book, revision, confirm, maximum, save } from "./database.ts";
import { seed } from "./seed.ts";
import { project } from "./spoiler.ts";
import { layer } from "./cartography.ts";
import {
  localWorld,
  onDevice,
  matches,
  edition,
  crest,
  pictured,
  portrait,
  searchText,
} from "./local.ts";
import { fortune } from "./fortune.ts";
import { ranges } from "./volumes.ts";
const app = express();
const token = process.env.ADMIN_TOKEN || "";
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    "Referrer-Policy": "no-referrer",
  });
  if (req.path.startsWith("/api")) {
    res.set("Cache-Control", "private, no-store");
    if (
      req.method !== "GET" &&
      (!req.is("application/json") ||
        req.get("sec-fetch-site") === "cross-site")
    )
      return res.sendStatus(403);
  }
  next();
});
app.use(
  "/api/admin",
  (req, res, next) => {
    const given = Buffer.from(req.get("authorization") || "");
    const expected = Buffer.from("Bearer " + token);
    if (
      token.length < 24 ||
      given.length !== expected.length ||
      !timingSafeEqual(given, expected)
    )
      return res.sendStatus(403);
    next();
  },
  express.json({ limit: "30mb" }),
);
app.get("/api/admin", async (_, res) =>
  res.json({
    book,
    revision,
    plate: "data:image/webp;base64," + (await layer()).toString("base64"),
  }),
);
app.post("/api/admin", (req, res) => {
  if (req.body?.revision !== revision)
    return res
      .status(409)
      .json({ error: "Версия устарела. Загрузите базу заново." });
  save(req.body.book);
  res.json({ book, revision });
});
app.get("/api/admin/preview/:at", async (req, res) => {
  const world = project(book, chapter(Number(req.params.at)));
  res.json({
    ...world,
    plate: "data:image/webp;base64," + (await layer(world)).toString("base64"),
  });
});
function chapter(input: unknown) {
  return z.number().int().min(0).max(book.chapters.length).parse(input);
}
app.use("/api", express.json({ limit: "1kb" }), (req, res, next) => {
  let guest = req.headers.cookie?.match(
    /(?:^|; *)fog=([a-f0-9-]{36})(?:;|$)/,
  )?.[1];
  if (!guest) {
    guest = randomUUID();
    res.cookie("fog", guest, {
      httpOnly: true,
      sameSite: "strict",
      maxAge: 31536000000,
      secure: process.env.SECURE_COOKIE === "1",
    });
  }
  res.locals.guest = guest;
  next();
});
app.post("/api/confirm", (req, res) => {
  const n = chapter(req.body?.confirmed);
  const asOf = chapter(req.body?.asOf ?? n);
  confirm(res.locals.guest, n, Math.min(asOf, n));
  const world = project(book, Math.min(asOf, n));
  res.json(onDevice(req) ? localWorld(world) : world);
});
app.get("/api/world", (req, res) => {
  const cap = maximum(res.locals.guest);
  const world = project(
    book,
    Math.min(cap, chapter(Number(req.query.at ?? cap))),
  );
  res.json(onDevice(req) ? localWorld(world) : world);
});
app.get("/api/portrait/:id", (req, res) => {
  if (!onDevice(req)) return res.sendStatus(404);
  // A tarot card is available together with its owner.
  const { id } = req.params;
  const owner = id.replace(/^k/, "t");
  const limit = maximum(res.locals.guest);
  const r = project(book, limit).records.find((e) => e.id === owner);
  // The same rule as in the world: an address must not give what the screen hides.
  const image = r && pictured(id, r.kind, r.fields[crest]) && portrait(id);
  if (!image) return res.sendStatus(404);
  res.type("image/" + image.format).send(image.bytes);
});
app.post("/api/matches", (req, res) => {
  if (!onDevice(req)) return res.json({});
  const limit = Math.min(maximum(res.locals.guest), chapter(req.body.at));
  const { records, volumes } = localWorld(project(book, limit));
  const r = records.find((e) => e.id === req.body.id);
  res.json(r ? matches(volumes, r, limit) : {});
});
app.post("/api/search", (req, res) => {
  const { q, at } = z
    .object({ q: z.string().trim().min(2).max(80), at: z.number() })
    .parse(req.body);
  const limit = Math.min(maximum(res.locals.guest), chapter(at));
  res.json(onDevice(req) ? searchText(ranges(book.chapters), q, limit) : []);
});
app.get("/api/fortune", (req, res) => {
  const day = z
    .string()
    .regex(/^\d{4}-\d\d-\d\d$/)
    .parse(req.query.day);
  const card = fortune(res.locals.guest, day);
  const drawn = onDevice(req) && portrait("m" + card.number);
  res.json({ ...card, image: drawn ? "/api/tarot/" + card.number : null });
});
app.get("/api/tarot/:n", (req, res) => {
  const image = onDevice(req) && portrait("m" + Number(req.params.n));
  if (!image) return res.sendStatus(404);
  res.type("image/" + image.format).send(image.bytes);
});
app.get("/api/plate", async (req, res) => {
  const limit = Math.min(
    maximum(res.locals.guest),
    chapter(Number(req.query.at ?? 0)),
  );
  if (!limit) return res.sendStatus(404);
  res.type("image/webp").send(await layer(project(book, limit)));
});
// Reader only fetches the individual chapter expressly requested.
app.post("/api/read", (req, res) => {
  const n = chapter(req.body?.number);
  if (n === 0) return res.sendStatus(400);
  const selected = book.chapters[n - 1];
  const text = onDevice(req) ? edition(ranges(book.chapters), n) : undefined;
  if (text)
    return res.json({ number: n, volume: selected.volume, edition: text });
  res.json({
    ...selected,
    source: selected.source ?? seed.chapters[n - 1]?.source,
  });
});
app.use("/api", (_, res) => res.sendStatus(404));
app.use(express.static("dist", { dotfiles: "deny" }));
app.use(((err, req, res, next) => {
  const status =
    err instanceof z.ZodError
      ? 400
      : err?.status >= 400 && err.status < 500
        ? err.status
        : 500;
  if (status === 500) console.error(req.method, req.path, err);
  if (res.headersSent) return next(err);
  res.status(status).json({
    error:
      err instanceof z.ZodError
        ? err.issues
            .slice(0, 3)
            .map((i) => i.path.join(".") + " " + i.message)
            .join(" · ")
        : "Не удалось обработать запрос",
  });
}) as express.ErrorRequestHandler);
const host = process.env.HOST || "127.0.0.1",
  port = Number(process.env.PORT || 4173);
// Express 5 also passes a failed listen to this callback.
app.listen(port, host, (err?: NodeJS.ErrnoException) => {
  if (!err)
    return console.log("Над серым туманом · http://" + host + ":" + port);
  console.error(
    err.code === "EADDRINUSE"
      ? "Порт " +
          port +
          " занят. Скорее всего, работает прежняя копия атласа. Остановите её (Ctrl+C в её окне) или запустите start.cmd."
      : err,
  );
  process.exit(1);
});
