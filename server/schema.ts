import { z } from "zod";
import { bondKinds, kinds } from "../shared/model.ts";
const num = z.number().int().positive().max(100000);
const label = z.string().trim().min(1).max(400);
const id = z.string().regex(/^[a-z0-9_-]{1,60}$/);
const gate = { at: num, published: z.boolean().default(false) };
const pos = z.number().min(0).max(1);
const entry = z
  .object({
    ...gate,
    id,
    kind: z.enum(kinds),
    name: label,
    source: label,
    occurred: num.optional(),
    facts: z
      .array(
        z
          .object({
            ...gate,
            property: label,
            value: z.string().min(1).max(12000),
            until: num.optional(),
            source: label,
          })
          .strict(),
      )
      .default([]),
    links: z
      .array(
        z
          .object({
            ...gate,
            to: id,
            label,
            context: label.optional(),
            anchor: label.optional(),
            bond: z.enum(bondKinds).optional(),
          })
          .strict(),
      )
      .default([]),
    markers: z
      .array(z.object({ ...gate, x: pos, y: pos }).strict())
      .default([]),
    images: z
      .array(
        z
          .object({
            ...gate,
            credit: label,
            src: z
              .string()
              .max(3000000)
              .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/),
          })
          .strict(),
      )
      .default([]),
  })
  .strict();
export const schema = z
  .object({
    chapters: z
      .array(
        z
          .object({
            number: num,
            volume: num,
            text: z.string().max(500000).optional(),
            source: label.optional(),
          })
          .strict(),
      )
      .min(1),
    entries: z.array(entry),
  })
  .strict()
  .superRefine(({ entries, chapters }, ctx) => {
    const ids = new Map(entries.map((e) => [e.id, e.at]));
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (ids.size !== entries.length) fail("Повтор идентификатора");
    chapters.forEach((c, i) => {
      if (
        c.number !== i + 1 ||
        c.volume < (chapters[i - 1]?.volume ?? 1) ||
        (c.text && !c.source)
      )
        fail("Проверьте порядок глав, том и источник текста главы " + c.number);
    });
    for (const e of entries) {
      if (e.at > chapters.length || (e.occurred && e.occurred > e.at))
        fail("Проверьте дату события " + e.id);
      for (const x of [...e.facts, ...e.links, ...e.markers, ...e.images])
        if (x.at < e.at || x.at > chapters.length)
          fail("Глава вне диапазона " + e.id);
      for (const f of e.facts)
        if (f.until && f.until <= f.at) fail("Неверный интервал " + e.id);
      for (const l of e.links)
        if (!ids.has(l.to) || ids.get(l.to)! > l.at)
          fail("Недоступная связь " + l.to);
    }
  });
