"""Convert one volume of an FB2 file into the reader's structured chapter format.

python tools/import-volume.py book.fb2 2 [--replace]

Known mistakes of the edition are listed in data/corrections.json:
{"2": {"words": {"ктому": "к тому"}, "places": [[256, "было", "стало"],
       [256, 12, "было", "стало"]],
       "notes": [[197, "Бессонного11", "Бессонного", "Текст сноски"]],
       "after": [[219, "Внимание всем!"]]}}
A place with a paragraph number changes only that paragraph.
"""
from pathlib import Path
import argparse
import json
import os
import re
import tempfile
import xml.etree.ElementTree as ET

data = Path(__file__).resolve().parents[1] / "data"
volume_ranges = {1: (1, 213), 2: (214, 482), 3: (483, 732), 4: (733, 738)}
# Greek capitals that look like Cyrillic ones come from a scanned text.
greek = str.maketrans("ΑΒΕΗΚΜΟΡΤΧοα", "АВЕНКМОРТХоа")
word = r"(?<![А-Яа-яЁё]){}(?![А-Яа-яЁё])"


def flat(node):
    return " ".join("".join(node.itertext()).split())


def blocks(node, style=""):
    def put(text):
        if text:
            yield [re.sub(r"\s+", " ", text), style]

    yield from put(node.text)
    for child in node:
        if child.tag == "a":
            yield [flat(child).strip("()"), "note"]
        else:
            fmt = {"emphasis": "em", "strong": "strong"}.get(child.tag, style)
            yield from blocks(child, fmt)
        yield from put(child.tail)


def heading(section):
    title = flat(section.find("title"))
    return title, re.fullmatch(r"Глава\s+(\d+)\s*[.:\-–—]\s*(.+)", title)


def polish(text):
    text = text.translate(greek).replace("\u0301", "")
    text = re.sub(r"(\d)(мл|гр|г)\b", r"\1 \2", text)
    text = re.sub(r"^[_~|]\s*|\s[~|]\s?(?=[а-яё])|(?<=[!?])\|(?=…)", " ", text)
    return re.sub(r"  +", " ", text)


class Corrections:
    """Every line must be found, otherwise the import stops."""

    def __init__(self, volume):
        file = data / "corrections.json"
        source = json.loads(file.read_text("utf-8")) if file.exists() else {}
        source = source.get(str(volume), {})
        self.words = [
            (re.compile(word.format(re.escape(a))), b)
            for a, b in source.get("words", {}).items()
        ]
        self.used = set()
        self.places = source.get("places", [])
        self.notes = source.get("notes", [])
        self.after = source.get("after", [])

    def text(self, value):
        for i, (pattern, new) in enumerate(self.words):
            value, count = pattern.subn(lambda _: new, value)
            if count:
                self.used.add(i)
        return value

    def chapter(self, number, rows, notes, after):
        def missing(line):
            raise ValueError(f"Correction not found in chapter {number}: {line}")

        for n, start in self.after:
            if n != number:
                continue
            for row in rows:
                if "".join(t for t, _ in row).startswith(start):
                    rows.remove(row)
                    note = "".join(t for t, _ in row)
                    after.append(re.sub(r"^\[\d+\]\s*", "", note).strip("[]()"))
                    break
            else:
                missing(start)
        for place in self.places:
            if len(place) == 4:
                # A typo in one paragraph: chapter, paragraph, wrong, right.
                n, at, old, new = place
                if n != number:
                    continue
                if at >= len(rows) or not swap(rows[at], old, new):
                    missing(f"{at}: {old}")
                continue
            n, old, new = place
            if n != number:
                continue
            hits = [run for row in rows for run in row if run[1] != "note" and old in run[0]]
            if not hits:
                missing(old)
            for run in hits:
                run[0] = run[0].replace(old, new)
        for n, old, new, note in self.notes:
            if n != number:
                continue
            for row in rows:
                at = next((i for i, run in enumerate(row) if old in run[0]), None)
                if at is None:
                    continue
                text, style = row[at]
                left, right = text.split(old, 1)
                notes.append(note)
                parts = [[left + new, style], [str(len(notes)), "note"], [right, style]]
                row[at : at + 1] = [p for p in parts if p[0]]
                break
            else:
                missing(old)
            if note in after:
                after.remove(note)

    def finish(self):
        unused = [p.pattern for i, (p, _) in enumerate(self.words) if i not in self.used]
        if unused:
            raise ValueError(f"Words not found: {unused}")


def swap(row, old, new):
    """Replace one typo, even when the edition splits the phrase across runs."""
    text, spots = "", []
    for run in row:
        if run[1] == "note":
            continue
        spots.append((len(text), run))
        text += run[0]
    if text.count(old) != 1:
        return False
    start, end = text.index(old), text.index(old) + len(old)
    placed = False
    for at, run in spots:
        stop = at + len(run[0])
        if stop <= start or at >= end:
            continue
        left = run[0][: max(0, start - at)]
        right = run[0][max(0, end - at) :] if end < stop else ""
        run[0] = left + ("" if placed else new) + right
        placed = True
    return placed


def chapter(section, number, fixes):
    title, match = heading(section)
    if not match or int(match[1]) != number:
        raise ValueError(f"Unexpected chapter at {number}: {title}")
    rows, notes, after = [], [], []
    for p in section:
        if p.tag == "title":
            continue
        if p.tag == "p" and p.find("p") is not None:
            for note in p.findall("p"):
                value = flat(note)
                if value.startswith("↑"):
                    notes.append(value[1:].strip())
                else:
                    after.append(value.rstrip("↩︎ "))
            continue
        backlink = p.find("a")
        if backlink is not None and flat(backlink) == "↑" and flat(p).startswith("↑"):
            notes.append(flat(p)[1:].strip())
            continue
        if not flat(p):
            continue
        if flat(p).startswith(("Сообщение от переводчика", "(Прим. переводчика")):
            after.append(flat(p).strip("()"))
            continue
        runs = list(blocks(p))
        while runs and not runs[0][0].strip():
            runs.pop(0)
        while runs and not runs[-1][0].strip():
            runs.pop()
        for run in runs:
            if run[1] != "note":
                run[0] = fixes.text(polish(run[0]))
        runs[0][0] = runs[0][0].lstrip()
        runs[-1][0] = runs[-1][0].rstrip()
        rows.append(runs)
    notes = [fixes.text(polish(n)) for n in notes]
    fixes.chapter(number, rows, notes, after)
    rows = [[run for run in row if run[0]] for row in rows]
    refs = [int(value) for row in rows for value, style in row if style == "note"]
    if sorted(refs) != list(range(1, len(notes) + 1)) or not rows:
        raise ValueError(f"Check footnotes and paragraphs in chapter {number}")
    name = fixes.text(polish(match[2])).strip()
    if not name.endswith(".."):
        name = name.removesuffix(".")
    return dict(title=name, rows=rows, notes=notes, after=after)


def load(path, volume=1):
    xml = ET.parse(path).getroot()
    for element in xml.iter():
        element.tag = element.tag.split("}")[-1]
    sections = xml.find("body").findall("section")
    title, first = heading(sections[0])
    if not first:
        raise ValueError(f"The first section is not a chapter: {title}")
    start = int(first[1])
    fixes = Corrections(volume)
    chapters = [chapter(s, i, fixes) for i, s in enumerate(sections, start)]
    fixes.finish()
    if len({str(c["rows"]) for c in chapters}) != len(chapters):
        raise ValueError("Some chapters repeat each other")
    return start, chapters


def main():
    parser = argparse.ArgumentParser(description="Подготовить том для читалки")
    parser.add_argument("fb2", type=Path)
    parser.add_argument("volume", type=int, nargs="?", default=1)
    parser.add_argument("--replace", action="store_true")
    parser.add_argument("--publish-source", help="Источник издания и разрешение на публичное размещение")
    args = parser.parse_args()
    volume = args.volume
    start, chapters = load(args.fb2, volume)
    dest = data / f"volume-{volume}.json"
    content = chapters
    if args.publish_source is not None:
        source = args.publish_source.strip()
        if not source or len(source) > 400:
            parser.error("Укажите источник для публичного тома длиной до 400 символов.")
        expected = volume_ranges.get(volume)
        if (start, start + len(chapters) - 1) != expected:
            parser.error(f"Ожидался полный том из каталога, диапазон {expected}.")
        directory = Path(os.environ.get("PUBLISHED_CONTENT_DIR") or data / "published")
        dest = directory / dest.name
        content = {"start": start, "source": source, "chapters": chapters}
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=dest.parent, delete=False) as file:
        staged = Path(file.name)
        try:
            json.dump(content, file, ensure_ascii=False, separators=(",", ":"))
            file.close()
            if args.replace:
                staged.replace(dest)
            elif os.name == "nt":
                # Windows rename fails if the destination already exists.
                staged.rename(dest)
            else:
                os.link(staged, dest)
        finally:
            file.close()
            staged.unlink(missing_ok=True)
    print("Volume", volume, "from chapter", start, "·", len(chapters), "chapters,",
          sum(len(c["rows"]) for c in chapters), "paragraphs,",
          sum(len(c["notes"]) for c in chapters), "footnotes")


if __name__ == "__main__":
    main()
