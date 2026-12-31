import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it, vi } from "vitest";
import { project } from "../server/spoiler";
import { seed } from "../server/seed";

const directory = mkdtempSync(join(tmpdir(), "lotm-publication-"));
afterAll(() => {
  vi.unstubAllEnvs();
  for (const name of [
    "volume-1.json",
    "portraits/index.json",
    "portraits/a1.png",
  ]) {
    const file = join(directory, name);
    if (existsSync(file)) unlinkSync(file);
  }
  const pictures = join(directory, "portraits");
  if (existsSync(pictures)) rmdirSync(pictures);
  rmdirSync(directory);
});

it("offers published chapters and portraits in HTTPS mode with the personal library disabled", async () => {
  vi.stubEnv("PUBLISHED_CONTENT_DIR", directory);
  vi.stubEnv("SECURE_COOKIE", "1");
  vi.stubEnv("LOCAL_LIBRARY", "0");
  writeFileSync(
    join(directory, "volume-1.json"),
    JSON.stringify({
      start: 1,
      source: "Тестовое издание",
      chapters: Array.from({ length: 213 }, (_, i) => ({
        title: "Тестовая глава " + (i + 1),
        rows: [[["Клейн · тестовый абзац " + (i + 1), "em"]]],
        notes: [],
        after: [],
      })),
    }),
  );
  const pictures = join(directory, "portraits");
  mkdirSync(pictures);
  writeFileSync(
    join(pictures, "index.json"),
    JSON.stringify({
      a1: { format: "png", at: 5, credit: "Тестовая иллюстрация" },
      a2: { format: "png", at: 9, credit: "Другой кадр" },
    }),
  );
  const pixels = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2n2UAAAAASUVORK5CYII=",
    "base64",
  );
  writeFileSync(join(pictures, "a1.png"), pixels);
  const {
    edition,
    localWorld,
    matches,
    portrait,
    publishedSource,
    searchText,
  } = await import("../server/local");
  const fresh = localWorld(project(seed, 0), false);
  expect(fresh.records).toEqual([]);
  expect(fresh.volumes[0]).toMatchObject({ published: true });
  expect(fresh.volumes[0].local).toBeUndefined();
  expect(fresh.volumes[1].published).toBeUndefined();
  expect(fresh.volumes[2]).toMatchObject({
    start: 483,
    end: 732,
    published: true,
  });
  expect(fresh.volumes[3]).toMatchObject({
    start: 733,
    end: 738,
    published: true,
  });
  expect(edition(fresh.volumes, 482, false)).toBeUndefined();
  expect(edition(fresh.volumes, 483, false)?.rows.length).toBeGreaterThan(0);
  expect(edition(fresh.volumes, 732, false)?.title).toBe("Пункт назначения");
  expect(edition(fresh.volumes, 733, false)?.title).toBe("Возвращение");
  expect(edition(fresh.volumes, 738, false)?.rows.length).toBeGreaterThan(0);
  expect(edition(fresh.volumes, 739, false)).toBeUndefined();
  expect(publishedSource(fresh.volumes, 483, false)).toContain("Ranobe Mania");
  expect(edition(fresh.volumes, 213, false)?.title).toBe("Тестовая глава 213");
  expect(publishedSource(fresh.volumes, 1, false)).toBe("Тестовое издание");
  expect(edition(fresh.volumes, 214, false)).toBeUndefined();
  expect(searchText(fresh.volumes, "тестовый абзац", 1, false)).toHaveLength(1);
  const before = localWorld(project(seed, 4), false);
  const after = localWorld(project(seed, 5), false);
  const find = (w: typeof after) => w.records.find((r) => r.id === "a1")!;
  expect(find(before).image).toBeUndefined();
  expect(portrait("a1", 4, false)).toBeUndefined();
  expect(find(after).image?.src).toBe("/api/portrait/a1");
  expect(portrait("a1", 5, false)?.bytes).toEqual(pixels);
  expect(portrait("a2", 9, false)).toBeUndefined();
  expect(
    localWorld(project(seed, 9), false).records.find((r) => r.id === "a2")
      ?.image,
  ).toBeUndefined();
  expect(
    Object.keys(matches(after.volumes, find(after), 5, false)),
  ).toHaveLength(5);
  expect(after.records.find((r) => r.id === "a5")?.image?.src).toBe(
    "/api/portrait/a5",
  );
  expect(portrait("a5", 4, false)).toBeUndefined();
  expect(portrait("a5", 5, false)?.format).toBe("webp");
});

it("links only to portraits that the current chapter can reveal", async () => {
  const { localWorld } = await import("../server/local");
  const elland = (at: number) =>
    localWorld(project(seed, at), false).records.find((r) => r.id === "a110");
  expect(elland(493)).toBeDefined();
  expect(elland(493)?.portraitSource).toBeUndefined();
  expect(elland(494)?.portraitSource).toMatch(/\/images\/THvol20\.jpg/);
});
