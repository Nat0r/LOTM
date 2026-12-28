import express from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { book, confirm, maximum } from "./database.ts";
import { seed } from "./seed.ts";
import { project } from "./spoiler.ts";
import { layer } from "./cartography.ts";
import {
  localWorld,
  onDevice,
  matches,
  edition,
  rowsOf,
  crest,
  pictured,
  portrait,
  publishedSource,
  searchText,
} from "./local.ts";
import { fortune } from "./fortune.ts";
import { ranges } from "./volumes.ts";
import { passage } from "../shared/passage.ts";
const app = express();
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline'; " +
      // Google Analytics, see src/analytics.ts.
      "script-src 'self' https://*.googletagmanager.com; " +
      "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; " +
      "img-src 'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com; " +
      "frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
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
  res.json(localWorld(world, onDevice(req)));
});
app.get("/api/world", (req, res) => {
  const cap = maximum(res.locals.guest);
  const world = project(
    book,
    Math.min(cap, chapter(Number(req.query.at ?? cap))),
  );
  res.json(localWorld(world, onDevice(req)));
});
app.get("/api/portrait/:id", (req, res) => {
  // A tarot card is available together with its owner.
  const { id } = req.params;
  const owner = id.replace(/^k/, "t");
  const limit = maximum(res.locals.guest);
  const r = project(book, limit).records.find((e) => e.id === owner);
  // The same rule as in the world: an address must not give what the screen hides.
  const image =
    r &&
    pictured(id, r.kind, r.fields[crest]) &&
    portrait(id, limit, onDevice(req));
  if (!image) return res.sendStatus(404);
  res.type("image/" + image.format).send(image.bytes);
});
app.post("/api/matches", (req, res) => {
  const limit = Math.min(maximum(res.locals.guest), chapter(req.body.at));
  const personal = onDevice(req);
  const { records, volumes } = localWorld(project(book, limit), personal);
  const r = records.find((e) => e.id === req.body.id);
  res.json(r ? matches(volumes, r, limit, personal) : {});
});
// The paragraph behind a clue. Only a clue the reader already sees can be asked about.
app.post("/api/passage", (req, res) => {
  const { id, at, property } = z
    .object({
      id: z.string().max(60),
      at: z.number(),
      property: z.string().max(60),
    })
    .parse(req.body);
  const limit = maximum(res.locals.guest),
    personal = onDevice(req);
  if (chapter(at) > limit) return res.json({});
  const fact = localWorld(project(book, limit), personal)
    .records.find((e) => e.id === id)
    ?.history.find((f) => f.at === at && f.property === property);
  const text = fact && edition(ranges(book.chapters), at, personal);
  res.json(text ? { line: passage(fact.value, rowsOf(text)) } : {});
});
app.post("/api/search", (req, res) => {
  const { q, at } = z
    .object({ q: z.string().trim().min(2).max(80), at: z.number() })
    .parse(req.body);
  const limit = Math.min(maximum(res.locals.guest), chapter(at));
  res.json(searchText(ranges(book.chapters), q, limit, onDevice(req)));
});
app.get("/api/fortune", (req, res) => {
  const day = z
    .string()
    .regex(/^\d{4}-\d\d-\d\d$/)
    .parse(req.query.day);
  const card = fortune(res.locals.guest, day);
  const drawn = portrait(
    "m" + card.number,
    maximum(res.locals.guest),
    onDevice(req),
  );
  res.json({ ...card, image: drawn ? "/api/tarot/" + card.number : null });
});
app.get("/api/tarot/:n", (req, res) => {
  const image = portrait(
    "m" + Number(req.params.n),
    maximum(res.locals.guest),
    onDevice(req),
  );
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
  const volumes = ranges(book.chapters),
    personal = onDevice(req);
  const text = edition(volumes, n, personal);
  if (text)
    return res.json({
      number: n,
      volume: selected.volume,
      edition: text,
      source: publishedSource(volumes, n, personal),
    });
  res.json({
    ...selected,
    source: selected.source ?? seed.chapters[n - 1]?.source,
  });
});
app.use("/api", (_, res) => res.sendStatus(404));
app.use(
  express.static("dist", {
    dotfiles: "deny",
    // Built files carry a hash in their names, pictures of the site rarely change.
    setHeaders(res, file) {
      if (/[\\/]assets[\\/]/.test(file))
        res.set("Cache-Control", "public, max-age=31536000, immutable");
      else if (/\.(webp|svg|jpg)$/.test(file))
        res.set("Cache-Control", "public, max-age=604800");
    },
  }),
);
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
