import { readFileSync } from "node:fs";
import { schema } from "./schema.ts";
import { seed } from "./seed.ts";
const file = process.argv[2] || "examples/draft.json";
const input = JSON.parse(readFileSync(file, "utf8"));
const result = schema.safeParse(
  Array.isArray(input.chapters)
    ? input
    : { ...seed, entries: [...seed.entries, input] },
);
if (!result.success) {
  console.error(
    result.error.issues
      .map((i) => i.path.join(".") + " — " + i.message)
      .join("\n"),
  );
  process.exitCode = 1;
} else console.log("Структура верна. База не изменена.");
