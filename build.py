#!/usr/bin/env python3
"""
build.py — turn the plain-text fables into web pages.

How to use (from this folder):
    python3 build.py

It reads every .txt file in the fables/ folder and writes:
    stories/<name>.html   — one page per fable
    stories/index.html    — a list of all the fables

It also reads photos/cards/*.txt and writes:
    photos/index.html     — the flip-card photo grid

You don't need to edit the HTML in stories/ by hand. Change a .txt file,
run this script again, and refresh your browser.
"""

from __future__ import annotations

import html
import re
import sys
from pathlib import Path

# This script lives in the site folder. All paths are relative to here,
# so it works no matter which folder you run it from.
SITE = Path(__file__).resolve().parent
FABLES_DIR = SITE / "fables"
STORIES_DIR = SITE / "stories"
MEDIA_DIR = SITE / "media"
PHOTO_CARDS_DIR = SITE / "photos" / "cards"
PHOTO_MEDIA_DIR = MEDIA_DIR / "photos"
PHOTOS_DIR = SITE / "photos"
COLLECTIBLES_DIR = SITE / "collectibles"
POKEMON_DIR = COLLECTIBLES_DIR / "pokemon"
GRADED_DIR = POKEMON_DIR / "graded"
ORIGINAL_151_FILE = POKEMON_DIR / "151.txt"
CARD_MEDIA_DIR = MEDIA_DIR / "cards"
CONTACT_DIR = SITE / "contact"
CONTACT_FILE = CONTACT_DIR / "contact.txt"
APPS_DIR = SITE / "apps"
APPS_FILE = APPS_DIR / "apps.txt"

# --- Easy toggles (change these, then run: python3 build.py) ---

# Show dates on the website?  The dates always stay in the fables/*.txt
# files; this only hides or shows them on the pages.
#   False — don't display dates (the current setting)
#   True  — show the date on the stories list and on each fable page
SHOW_DATES = False

# Show an "original post on X" link under each fable's title?  The links
# always stay in the fables/*.txt files; this only hides or shows them.
#   False — don't display the links (the current setting)
#   True  — show the link on each fable page that has one
SHOW_X_LINKS = False

# How to order the stories list:
#   "alpha"  — A to Z by title, skipping a leading "The", "A", or "An"
#              (so "The Fox and the Grapes" sits with the F's, like a library)
#   "newest" — newest date first
SORT = "alpha"

# The line of em-dashes that separates a fable from its coda (the "oho!" bit).
# Some files have a trailing space on this line; we still treat it as the divider.
DIVIDER_TEXT = "— — — — —"

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
VIDEO_EXTS = {".mp4", ".webm", ".mov"}

# Small words left lowercase in Chicago-style titles, unless first or last.
# "That" and pronouns like "His" are capitalized (Chicago / the site's rule).
SMALL_WORDS = {
    "a", "an", "the", "and", "but", "or", "for", "nor",
    "of", "in", "to", "on", "at", "by", "from", "with", "as",
}


def is_divider(line: str) -> bool:
    return line.strip() == DIVIDER_TEXT


def title_case(text: str) -> str:
    """Chicago-style title case for display on the site.

    This does not change the title: line in the fable's .txt file.
    """
    words = text.split()
    if not words:
        return text
    out = []
    for i, word in enumerate(words):
        is_end = i == 0 or i == len(words) - 1
        out.append(_title_case_word(word, capitalize=is_end or word.lower() not in SMALL_WORDS
                                    and _core_word(word).lower() not in SMALL_WORDS))
    return " ".join(out)


def _core_word(word: str) -> str:
    """Letters in the word, ignoring surrounding punctuation (but keeping apostrophes)."""
    return "".join(ch for ch in word if ch.isalnum() or ch in "'’")


def _title_case_word(word: str, capitalize: bool) -> str:
    # Keep leading/trailing punctuation (quotes, etc.) in place.
    start = 0
    end = len(word)
    while start < end and not (word[start].isalnum() or word[start] in "'’"):
        start += 1
    while end > start and not (word[end - 1].isalnum() or word[end - 1] in "'’"):
        end -= 1
    core = word[start:end]
    if not core:
        return word
    if capitalize:
        # Uppercase the first letter; leave the rest as written (Zeus, Aphrodite, Donkey’s).
        new_core = core[0].upper() + core[1:]
    else:
        new_core = core.lower()
    return word[:start] + new_core + word[end:]


def read_fable(path: Path) -> dict:
    """Read one fables/<slug>.txt file and return a dictionary of its parts."""
    raw = path.read_text(encoding="utf-8")
    raw = raw.replace("\r\n", "\n").replace("\r", "\n")

    if "\n---\n" not in raw:
        raise SystemExit(
            f"Hmm, {path.name} is missing the '---' line that separates "
            f"the header from the story. Open the file and compare it to "
            f"the others in the fables folder."
        )

    header_text, body = raw.split("\n---\n", 1)
    body = body.rstrip("\n")

    meta = {}
    for line in header_text.splitlines():
        line = line.strip()
        if not line:
            continue
        if ":" not in line:
            raise SystemExit(
                f"In {path.name}, this header line doesn't look right:\n"
                f"    {line}\n"
                f"Each header line should be like:  title: The Fox and the Grapes"
            )
        key, value = line.split(":", 1)
        meta[key.strip().lower()] = value.strip()

    title = meta.get("title")
    date = meta.get("date")
    if not title or not body.strip():
        raise SystemExit(f"{path.name} needs at least a title: and some story text.")
    if not date:
        raise SystemExit(f"{path.name} is missing a date: line (use YYYY-MM-DD, like 2026-06-30).")

    order_raw = meta.get("order", "999")
    try:
        order = int(order_raw)
    except ValueError:
        raise SystemExit(f"{path.name} has a non-numeric order: {order_raw!r}")

    media_name = meta.get("media", "")
    media_path = None
    if media_name:
        # Only a filename is allowed, so the file always comes from media/.
        if Path(media_name).name != media_name or "/" in media_name or "\\" in media_name:
            raise SystemExit(
                f"In {path.name}, media: should be just a filename in the media/ "
                f"folder, like:  media: a-man-and-his-horse.mp4"
            )
        media_path = MEDIA_DIR / media_name

    return {
        "slug": path.stem,
        "title": title,
        "display_title": title_case(title),
        "date": date,
        "x": meta.get("x", ""),
        "order": order,
        "body": body,
        "media_name": media_name,
        "media_path": media_path,
        "path": path,
    }


def find_poster(media_path: Path) -> Path | None:
    """For a video, look for a still image with the same name (e.g. name.jpg)."""
    for ext in (".jpg", ".jpeg", ".png", ".webp"):
        candidate = media_path.with_suffix(ext)
        if candidate.is_file():
            return candidate
    return None


def render_media(fable: dict) -> str:
    """HTML for the optional picture or video, or an empty string if there isn't one."""
    media_path = fable["media_path"]
    if not media_path:
        return ""
    if not media_path.is_file():
        print(
            f"Warning: {fable['path'].name} lists media: {fable['media_name']}, "
            f"but I can't find site/media/{fable['media_name']}. Skipping it.",
            file=sys.stderr,
        )
        return ""

    ext = media_path.suffix.lower()
    src = html.escape(f"../media/{media_path.name}", quote=True)
    alt = html.escape(fable["display_title"], quote=True)

    if ext in IMAGE_EXTS:
        inner = f'<img src="{src}" alt="{alt}">'
    elif ext in VIDEO_EXTS:
        poster_attr = ""
        poster = find_poster(media_path)
        if poster:
            poster_src = html.escape(f"../media/{poster.name}", quote=True)
            poster_attr = f' poster="{poster_src}"'
        # Autoplay, muted, looping, no controls — like a short looping clip.
        # script.js turns autoplay off and shows controls when the visitor
        # has "reduce motion" turned on.
        inner = (
            f'<video autoplay muted loop playsinline preload="metadata"'
            f'{poster_attr}>\n'
            f'      <source src="{src}" type="video/mp4">\n'
            f'    </video>'
        )
    else:
        print(
            f"Warning: {fable['path'].name} has media: {fable['media_name']}, "
            f"but I don't recognize that file type. Use a picture "
            f"(.jpg, .png, .webp) or a video (.mp4, .webm).",
            file=sys.stderr,
        )
        return ""

    return f'    <figure class="media">\n    {inner}\n    </figure>\n'


def load_fables() -> list[dict]:
    if not FABLES_DIR.is_dir():
        raise SystemExit(f"Can't find the fables folder at {FABLES_DIR}")

    files = sorted(p for p in FABLES_DIR.glob("*.txt") if p.is_file())
    if not files:
        raise SystemExit(f"No .txt files found in {FABLES_DIR}")

    fables = [read_fable(p) for p in files]
    sort_fables(fables)
    return fables


def sort_title_key(fable: dict) -> tuple:
    """Alphabetical key that ignores a leading The / A / An."""
    title = fable["display_title"]
    stripped = re.sub(r"^(the|a|an)\s+", "", title, flags=re.IGNORECASE)
    return (stripped.casefold(), title.casefold())


def sort_fables(fables: list[dict]) -> None:
    mode = SORT.strip().lower()
    if mode == "alpha":
        fables.sort(key=sort_title_key)
    elif mode == "newest":
        # Newest date first; if two share a date, higher order: number first.
        fables.sort(key=lambda f: (f["date"], f["order"]), reverse=True)
    else:
        raise SystemExit(
            f"SORT should be 'alpha' or 'newest', not {SORT!r}. "
            f"Open build.py and check the toggle at the top."
        )


def paragraphs(lines: list[str]) -> list[list[str]]:
    """Split lines into paragraphs. A blank (or whitespace-only) line starts a new one."""
    paras: list[list[str]] = []
    current: list[str] = []
    for line in lines:
        if line.strip() == "":
            if current:
                paras.append(current)
                current = []
        else:
            current.append(line)
    if current:
        paras.append(current)
    return paras


def render_paragraphs(lines: list[str]) -> str:
    chunks = []
    for para in paragraphs(lines):
        # Lines that follow each other with no blank line in between
        # (verse, or a two-line coda) keep their line breaks.
        inner = "<br>\n".join(html.escape(line) for line in para)
        chunks.append(f"<p>{inner}</p>")
    return "\n".join(chunks)


def render_body(body: str) -> str:
    """Turn the story text into HTML, styling the divider and coda when present."""
    lines = body.split("\n")
    div_index = next((i for i, line in enumerate(lines) if is_divider(line)), None)

    parts = []
    if div_index is None:
        parts.append(render_paragraphs(lines))
    else:
        main = lines[:div_index]
        divider_line = lines[div_index]
        coda = lines[div_index + 1:]
        if main:
            parts.append(render_paragraphs(main))
        parts.append(f'<p class="divider">{html.escape(divider_line)}</p>')
        coda_html = render_paragraphs(coda)
        if coda_html:
            parts.append(f'<div class="coda">\n{coda_html}\n</div>')
    return "\n".join(parts)


def page_shell(title: str, body: str, extra_script: bool = False, root: str = "../") -> str:
    """The shared HTML wrapper for every page in stories/."""
    title_esc = html.escape(title)
    script = f'  <script src="{root}script.js"></script>\n' if extra_script else ""
    return f"""<!DOCTYPE html>
<!-- Generated by build.py from the files in fables/. Don't edit this file by hand;
     change the .txt file and run:  python3 build.py -->
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title_esc} &mdash; josef@portfolio</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=VT323&display=swap">
  <link rel="stylesheet" href="{root}style.css">
</head>
<body>
  <main class="screen">
{body}
  </main>
{script}</body>
</html>
"""


def meta_line(fable: dict) -> str:
    """The dim line under the title: date and/or the link to the original post.

    SHOW_DATES and SHOW_X_LINKS each control their own part. With both off,
    there is no line at all.
    """
    parts = []
    if SHOW_DATES:
        parts.append("written " + html.escape(fable["date"]))
    if SHOW_X_LINKS and fable["x"]:
        url = html.escape(fable["x"], quote=True)
        parts.append(f'<a href="{url}">original post on X</a>')
    if not parts:
        return ""
    return '<p class="dim">' + " &middot; ".join(parts) + "</p>"


def story_page(fable: dict) -> str:
    slug = html.escape(fable["slug"])
    title = html.escape(fable["display_title"])
    date_line = meta_line(fable)

    media_html = render_media(fable)

    body_html = render_body(fable["body"])
    padded = []
    for line in body_html.split("\n"):
        padded.append(("    " + line) if line else line)
    body_html = "\n".join(padded)

    # The "cat filename.txt" line is just terminal decoration; it isn't a link.
    inner = f"""    <p><span class="prompt">josef@portfolio:~/stories$</span> cat {slug}.txt</p>

    <h1>{title}</h1>
    {date_line}

{media_html}{body_html}

    <p><a href="index.html">&larr; All stories</a> &nbsp; <a href="../index.html">&larr; Home</a></p>"""
    has_video = bool(
        fable["media_path"]
        and fable["media_path"].is_file()
        and fable["media_path"].suffix.lower() in VIDEO_EXTS
    )
    return page_shell(fable["display_title"], inner, extra_script=has_video)


# Small playing-card icon shown on the stories list after any fable that has a
# card (a media: line). It's drawn here, so there is no image file to look after.
# TODO: this is a stand-in. Swap it for a low-pixel version of the fable card back
# once that design exists.
CARD_ICON = (
    '&#8288;<svg class="card-icon" viewBox="0 0 11 15" role="img" aria-label="has a card">'
    '<title>Has a card</title>'
    '<rect x="0.5" y="0.5" width="10" height="14"/>'
    '<path d="M5.5 4 L8 7.5 L5.5 11 L3 7.5 Z"/></svg>'
)


def index_page(fables: list[dict]) -> str:
    items = []
    for f in fables:
        href = html.escape(f"{f['slug']}.html", quote=True)
        name = html.escape(f["display_title"])
        icon = CARD_ICON if f["media_path"] and f["media_path"].is_file() else ""
        if SHOW_DATES:
            date = html.escape(f["date"])
            items.append(
                f'      <li><a href="{href}">{name}</a>{icon} <span class="dim">{date}</span></li>'
            )
        else:
            items.append(f'      <li><a href="{href}">{name}</a>{icon}</li>')
    menu = "\n".join(items)

    inner = f"""    <p><span class="prompt">josef@portfolio:~/stories$</span> ls</p>

    <ul class="menu">
{menu}
    </ul>

    <p><span class="prompt">josef@portfolio:~/stories$</span> <span class="cursor"></span></p>

    <p><a href="../index.html">&larr; Home</a></p>"""
    return page_shell("Stories", inner)


def read_photo_card(path: Path) -> dict:
    """Read one photos/cards/<slug>.txt file."""
    raw = path.read_text(encoding="utf-8")
    raw = raw.replace("\r\n", "\n").replace("\r", "\n")
    if "\n---\n" not in raw:
        if raw.strip().endswith("---"):
            raw = raw.rstrip() + "\n"
        else:
            raise SystemExit(
                f"Hmm, {path.name} is missing the '---' line that separates "
                f"the header from the text on the back of the card."
            )

    if "\n---\n" in raw:
        header_text, body = raw.split("\n---\n", 1)
    else:
        header_text, body = raw.split("\n---", 1)
    body = body.strip("\n")

    meta = {}
    for line in header_text.splitlines():
        line = line.strip()
        if not line:
            continue
        if ":" not in line:
            raise SystemExit(
                f"In {path.name}, this header line doesn't look right:\n"
                f"    {line}\n"
                f"Each header line should be like:  title: Beach Cove"
            )
        key, value = line.split(":", 1)
        meta[key.strip().lower()] = value.strip()

    title = meta.get("title")
    image_name = meta.get("image")
    if not title:
        raise SystemExit(f"{path.name} needs a title: line.")
    if not image_name:
        raise SystemExit(
            f"{path.name} needs an image: line, like:  image: beach-cove.jpg"
        )
    if Path(image_name).name != image_name or "/" in image_name or "\\" in image_name:
        raise SystemExit(
            f"In {path.name}, image: should be just a filename in media/photos/, "
            f"like:  image: beach-cove.jpg"
        )

    order_raw = meta.get("order", "999")
    try:
        order = int(order_raw)
    except ValueError:
        raise SystemExit(f"{path.name} has a non-numeric order: {order_raw!r}")

    focus = meta.get("focus", "center").strip() or "center"
    # Only allow a simple CSS object-position value (keywords and percentages).
    if not re.fullmatch(r"[A-Za-z0-9.%\-\s]+", focus):
        raise SystemExit(
            f"In {path.name}, focus: should be a simple position like "
            f"'center' or 'center 30%'."
        )

    return {
        "slug": path.stem,
        "title": title,
        "display_title": title_case(title),
        "image_name": image_name,
        "image_path": PHOTO_MEDIA_DIR / image_name,
        "focus": focus,
        "order": order,
        "body": body,
        "path": path,
    }


def load_photo_cards() -> list[dict]:
    if not PHOTO_CARDS_DIR.is_dir():
        return []
    files = sorted(p for p in PHOTO_CARDS_DIR.glob("*.txt") if p.is_file())
    cards = []
    for path in files:
        card = read_photo_card(path)
        if not card["image_path"].is_file():
            print(
                f"Warning: {path.name} lists image: {card['image_name']}, "
                f"but I can't find site/media/photos/{card['image_name']}. Skipping it.",
                file=sys.stderr,
            )
            continue
        cards.append(card)
    cards.sort(key=lambda c: (c["order"], c["display_title"].casefold()))
    return cards


def photo_back_text(card: dict) -> str:
    """HTML for the back of a card. Empty body gets a dim placeholder."""
    body = card["body"].strip()
    if not body:
        return '                <p class="dim">(words coming soon)</p>'
    html_body = render_paragraphs(body.split("\n"))
    padded = []
    for line in html_body.split("\n"):
        padded.append(("                " + line) if line else line)
    return "\n".join(padded)


def photos_page(cards: list[dict]) -> str:
    if not cards:
        grid = '    <p class="dim">No photos yet.</p>\n'
    else:
        items = []
        for card in cards:
            title = html.escape(card["display_title"])
            src = html.escape(f"../media/photos/{card['image_name']}", quote=True)
            label = html.escape(
                f"{card['display_title']}. Tap to flip and read the back.",
                quote=True,
            )
            focus = card.get("focus", "center")
            pos_attr = ""
            if focus.lower() != "center":
                pos = html.escape(focus, quote=True)
                pos_attr = f' style="object-position: {pos};"'
            back = photo_back_text(card)
            items.append(
                "      <li>\n"
                f'        <button type="button" class="flip-card" aria-pressed="false" aria-label="{label}">\n'
                '          <span class="flip-inner">\n'
                '            <span class="flip-face flip-front">\n'
                f'              <img src="{src}" alt="{title}" loading="lazy"{pos_attr}>\n'
                "            </span>\n"
                '            <span class="flip-face flip-back">\n'
                '              <div class="flip-text">\n'
                f"{back}\n"
                "              </div>\n"
                "            </span>\n"
                "          </span>\n"
                "        </button>\n"
                "      </li>"
            )
        grid = (
            '    <p class="dim hint">tap a photo to flip it</p>\n'
            '    <ul class="photo-grid">\n'
            + "\n".join(items)
            + "\n    </ul>\n"
        )

    inner = (
        '    <p><span class="prompt">josef@portfolio:~/photos$</span> ls</p>\n'
        "\n"
        f"{grid}"
        '    <p><span class="prompt">josef@portfolio:~/photos$</span> <span class="cursor"></span></p>\n'
        "\n"
        '    <p><a href="../index.html">&larr; Home</a></p>'
    )
    return page_shell("Photos", inner, extra_script=True)



# --- Collectibles ---------------------------------------------------------

def read_header_file(path: Path) -> tuple[dict, str]:
    """Read a 'key: value' header, a '---' line, then free text (optional)."""
    raw = path.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\r", "\n")
    header_text, _, body = raw.partition("\n---")
    meta = {}
    for line in header_text.splitlines():
        line = line.strip()
        if not line:
            continue
        if ":" not in line:
            raise SystemExit(
                f"In {path.name}, this header line doesn't look right:\n    {line}\n"
                f"Each header line should be like:  grade: 9"
            )
        key, value = line.split(":", 1)
        meta[key.strip().lower()] = value.strip()
    return meta, body.strip("\n").strip()


def load_graded() -> list[dict]:
    if not GRADED_DIR.is_dir():
        return []
    cards = []
    for path in sorted(GRADED_DIR.glob("*.txt")):
        meta, note = read_header_file(path)
        slug = path.stem
        try:
            order = int(meta.get("order", "999"))
        except ValueError:
            raise SystemExit(f"{path.name} has a non-numeric order:")
        image = meta.get("image", "")
        if image and (Path(image).name != image or not (CARD_MEDIA_DIR / image).is_file()):
            print(f"Warning: {path.name} lists image: {image}, but I can't find "
                  f"site/media/cards/{image}. Showing a blank slab instead.", file=sys.stderr)
            image = ""
        meta.pop("cert", None)  # never shown; keep cert numbers out of the public site
        cards.append({**meta, "slug": slug, "order": order, "image": image, "note": note})
    # Same Pokédex number: older cards first.
    cards.sort(key=lambda c: (c["order"], c.get("year", ""), c["slug"]))
    return cards


SPECIES_PREFIXES = ("radiant ", "dark ", "light ", "shining ")
SPECIES_SUFFIXES = (" ex", " gx", " v", " vmax", " vstar", " holo", " lv.x", " star")


def species_of(line: str) -> str:
    """'Misty's Psyduck, Destined Rivals' -> 'psyduck' (used to count unique Pokémon)."""
    name = line.split(",", 1)[0].strip().lower()
    if "'s " in name:              # trainer's Pokémon, e.g. Misty's Psyduck
        name = name.split("'s ", 1)[1]
    for p in SPECIES_PREFIXES:
        if name.startswith(p):
            name = name[len(p):]
    changed = True
    while changed:
        changed = False
        for suf in SPECIES_SUFFIXES:
            if name.endswith(suf):
                name = name[: -len(suf)].strip()
                changed = True
    return name


def load_151() -> list[str]:
    if not ORIGINAL_151_FILE.is_file():
        return []
    lines = []
    for line in ORIGINAL_151_FILE.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#"):
            lines.append(line)
    return lines


def collectibles_page() -> str:
    inner = (
        '    <p><span class="prompt">josef@portfolio:~/collectibles$</span> ls</p>\n'
        '    <ul class="menu">\n'
        '      <li><a href="pokemon/index.html">Pok&eacute;mon Cards</a> '
        '<span class="dim">&mdash; graded favorites and the original 151</span></li>\n'
        "    </ul>\n"
        '    <p><span class="prompt">josef@portfolio:~/collectibles$</span> <span class="cursor"></span></p>\n'
        "\n"
        '    <p><a href="../index.html">&larr; Home</a></p>'
    )
    return page_shell("Collectibles", inner)


def graded_item(card: dict) -> str:
    """One graded slab as a flip card: picture on the front, details on the back."""
    e = lambda k: html.escape(card.get(k, ""))
    name = card.get("name", "") or "Graded Pokémon card"
    alt = html.escape(name, quote=True)
    if card["image"]:
        src = html.escape(f"../../media/cards/{card['image']}", quote=True)
        front = f'<img src="{src}" alt="{alt}" loading="lazy">'
    else:
        front = (f'<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="{alt}">'
                 '<span class="slab-empty dim">[ photo coming soon ]</span>')
    lines = [f'<span class="flip-title">{e("name") or "Card details coming soon"}</span>']
    for label, key in (("Year", "year"), ("Set", "set"), ("Number", "number"), ("Variety", "variety")):
        if card.get(key):
            val = f"#{e(key)}" if key == "number" else e(key)
            lines.append(f'<p><span class="dim">{label}:</span> {val}</p>')
    if card.get("grade"):
        lines.append(f'<p class="grade">PSA {e("grade")}</p>')
    if card["note"]:
        lines.append(render_paragraphs(card["note"].split("\n")))
    back = "\n".join("              " + l for l in "\n".join(lines).split("\n"))
    label = html.escape(f"{name}. Tap to flip and read the back.", quote=True)
    return (
        "      <li>\n"
        f'        <button type="button" class="flip-card slab-card" aria-pressed="false" aria-label="{label}">\n'
        '          <span class="flip-inner">\n'
        f'            <span class="flip-face flip-front">{front}</span>\n'
        '            <span class="flip-face flip-back">\n'
        '              <div class="flip-text">\n'
        f"{back}\n"
        "              </div>\n"
        "            </span>\n"
        "          </span>\n"
        "        </button>\n"
        "      </li>"
    )


def pokemon_page(graded: list[dict], owned: list[str]) -> str:
    P = '<span class="prompt">josef@portfolio:~/collectibles/pokemon$</span>'
    if graded:
        g = ('    <p class="dim hint">tap a card to flip it</p>\n'
             '    <ul class="slab-grid">\n' + "\n".join(graded_item(c) for c in graded)
             + "\n    </ul>\n")
    else:
        g = '    <p class="dim">No graded cards yet.</p>\n'
    if owned:
        items = "\n".join(f"      <li>{html.escape(x)}</li>" for x in owned)
        o = f'    <ul class="menu dex">\n{items}\n    </ul>\n'
    else:
        o = ('    <div class="placeholder">\n'
             '      <p>The hunt is just getting started. Cards will show up here as I collect them.</p>\n'
             "    </div>\n")
    inner = (
        f"    <p>{P} cat graded.txt</p>\n"
        "    <h2>Graded</h2>\n"
        f"{g}\n"
        f"    <p>{P} cat original-151.txt</p>\n"
        f'    <h2>Original 151 <span class="dim">&mdash; {len({species_of(x) for x in owned})}/151</span></h2>\n'
        f"{o}\n"
        f'    <p>{P} <span class="cursor"></span></p>\n'
        "\n"
        '    <p><a href="../index.html">&larr; Collectibles</a> &nbsp; '
        '<a href="../../index.html">&larr; Home</a></p>'
    )
    return page_shell("Pokémon Cards", inner, extra_script=True, root="../../")


def contact_page() -> str:
    """contact/index.html from contact/contact.txt (one 'Label | link' per line)."""
    links, notes = [], []
    if CONTACT_FILE.is_file():
        for line in CONTACT_FILE.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "|" in line:
                label, url = (x.strip() for x in line.split("|", 1))
                links.append(f'      <li><a href="{html.escape(url, quote=True)}">{html.escape(label)}</a></li>')
            else:
                notes.append(f'    <p class="dim">{html.escape(line)}</p>')
    P = '<span class="prompt">josef@portfolio:~/contact$</span>'
    body = (f'    <ul class="menu">\n' + "\n".join(links) + "\n    </ul>\n") if links else ""
    inner = (f"    <p>{P} cat contact.txt</p>\n{body}" + "\n".join(notes) + ("\n" if notes else "")
             + f'    <p>{P} <span class="cursor"></span></p>\n\n'
             '    <p><a href="../index.html">&larr; Home</a></p>')
    return page_shell("Contact", inner)



# --- Apps -----------------------------------------------------------------

def safe_link(url: str) -> bool:
    """Allow web links and simple relative paths; refuse things like javascript:."""
    low = url.strip().lower()
    if low.startswith(("http://", "https://", "mailto:")):
        return True
    return ":" not in low.split("/", 1)[0] or low.startswith(("#", "/"))


def load_apps() -> list[dict]:
    """apps/apps.txt: one app per line as 'Name | link | one-line description'."""
    if not APPS_FILE.is_file():
        return []
    apps = []
    for n, line in enumerate(APPS_FILE.read_text(encoding="utf-8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = [x.strip() for x in line.split("|", 2)]
        name = parts[0]
        link = parts[1] if len(parts) > 1 else ""
        desc = parts[2] if len(parts) > 2 else ""
        if not name:
            print(f"Warning: apps/apps.txt line {n} has no name. Skipping it.", file=sys.stderr)
            continue
        if link and not safe_link(link):
            print(f"Warning: apps/apps.txt line {n} has a link I won't use: {link!r}. "
                  "Showing the name without a link.", file=sys.stderr)
            link = ""
        if not link:
            print(f"Warning: apps/apps.txt line {n} ({name}) has no link.", file=sys.stderr)
        apps.append({"name": name, "link": link, "desc": desc})
    return apps


def apps_page(apps: list[dict]) -> str:
    P = '<span class="prompt">josef@portfolio:~/apps$</span>'
    if apps:
        items = []
        for a in apps:
            name = html.escape(a["name"])
            if a["link"]:
                head = f'<a href="{html.escape(a["link"], quote=True)}">{name}</a>'
            else:
                head = name
            desc = f'\n        <p class="app-desc dim">{html.escape(a["desc"])}</p>' if a["desc"] else ""
            items.append(f'      <li class="app-card">\n        <p class="app-name">{head}</p>{desc}\n      </li>')
        body = '    <ul class="app-list">\n' + "\n".join(items) + "\n    </ul>\n"
    else:
        body = ('    <div class="placeholder apps-empty">\n'
                '      <p>No apps yet. First one loading...</p>\n'
                "    </div>\n")
    inner = (
        f"    <p>{P} ls</p>\n"
        f"{body}\n"
        f'    <p>{P} <span class="cursor"></span></p>\n'
        "\n"
        '    <p><a href="../index.html">&larr; Home</a></p>'
    )
    return page_shell("Apps", inner)

def write(path: Path, content: str) -> None:
    if not content.endswith("\n"):
        content += "\n"
    path.write_text(content, encoding="utf-8")


def build() -> int:
    fables = load_fables()
    STORIES_DIR.mkdir(parents=True, exist_ok=True)

    # Remove old generated story pages so a renamed or deleted fable
    # doesn't leave a leftover page behind. index.html is rewritten below.
    keep = {f"{f['slug']}.html" for f in fables}
    keep.add("index.html")
    removed = []
    for old in STORIES_DIR.glob("*.html"):
        if old.name not in keep:
            old.unlink()
            removed.append(old.name)

    for fable in fables:
        write(STORIES_DIR / f"{fable['slug']}.html", story_page(fable))

    write(STORIES_DIR / "index.html", index_page(fables))

    dates_label = "shown" if SHOW_DATES else "hidden"
    sort_label = (
        "alphabetical (ignoring The/A/An)" if SORT.strip().lower() == "alpha"
        else "newest first"
    )
    print(f"Built {len(fables)} story pages plus stories/index.html.")
    print(f"Dates: {dates_label}.  Sort: {sort_label}.")
    if removed:
        print("Removed leftover pages: " + ", ".join(removed))

    cards = load_photo_cards()
    PHOTOS_DIR.mkdir(parents=True, exist_ok=True)
    write(PHOTOS_DIR / "index.html", photos_page(cards))
    print(f"Built photos/index.html with {len(cards)} card(s).")

    graded = load_graded()
    owned = load_151()
    write(COLLECTIBLES_DIR / "index.html", collectibles_page())
    write(POKEMON_DIR / "index.html", pokemon_page(graded, owned))
    write(CONTACT_DIR / "index.html", contact_page())
    apps = load_apps()
    APPS_DIR.mkdir(parents=True, exist_ok=True)
    write(APPS_DIR / "index.html", apps_page(apps))
    print(f"Built apps/index.html with {len(apps)} app(s).")
    print(f"Built collectibles/ with {len(graded)} graded card(s) and {len({species_of(x) for x in owned})}/151 owned.")
    return 0


if __name__ == "__main__":
    sys.exit(build())
