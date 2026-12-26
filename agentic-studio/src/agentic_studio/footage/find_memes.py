"""Finds meme pictures and meme sounds for a few words, and shows the pictures on one sheet.

When:     the owner wants memes in the film. A meme only works when people know it, so search for the name it goes by, such as "one hour later" or "confused math lady".
Run:      uv run python -m agentic_studio.footage.find_memes "<words>" ["<words>" ...]
Reads:    imgflip.com for pictures and myinstants.com for sounds. Both are sent these words, so never put names, places or anything else from the film into them. Needs FILM.
Writes:   work/memes/: the pictures and sounds, sheet.jpg, and sources.txt, which says where every file came from.
Note:     copy what you use into the film's own folders, together with its line of sources.txt. When one of the sites has changed its pages, nothing is found there.
"""
import io
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw, ImageFont

from agentic_studio.project.film_folder import WORK

TO = WORK / "memes"
MOST, LARGEST = 8, 15_000_000  # files for each words, bytes of a file
PICTURES = "https://imgflip.com/memesearch?q="
SOUNDS = "https://www.myinstants.com/en/search/?name="


def get(address):
    try:
        with urllib.request.urlopen(urllib.request.Request(address, headers={"User-Agent": "Mozilla/5.0"}), timeout=20) as page:
            return page.read(LARGEST)
    except OSError:
        return b""


def results(words):
    """What the two sites list for these words: (words, page of the file, address and name of the file without the ending, endings it may have)."""
    pictures, sounds = (get(site + urllib.parse.quote_plus(words)).decode("utf8", "ignore") for site in (PICTURES, SOUNDS))
    name = lambda s: re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")[:60]
    shown = re.findall(r'href="/meme/([\w%/.-]+)"[^>]*>\s*<img[^>]+src="//i\.imgflip\.com/(?:\d/)?(\w+)\.', pictures)
    heard = re.findall(r"play\('/media/sounds/([\w%.-]+)\.mp3'.{0,1500}?href=\"(/en/instant/[\w%-]+/)\"", sounds, re.S)
    return [(words, f"https://imgflip.com/meme/{page}", f"https://i.imgflip.com/{key}", f"{name(page.split('/')[-1])}_{key}", (".jpg", ".png")) for page, key in shown[:MOST]] + \
           [(words, f"https://www.myinstants.com{page}", f"https://www.myinstants.com/media/sounds/{file}", name(file), (".mp3",)) for file, page in heard[:MOST]]


def fetch(find):
    """Saves one of the results. Gives back its file, or nothing."""
    *_, address, name, endings = find
    for ending in endings:
        if data := get(address + ending):
            (TO / (name + ending)).write_bytes(data)
            return TO / (name + ending)


def size(file):
    """Width and height of a picture, seconds of a sound; nothing when the file is neither."""
    if file.suffix == ".mp3":
        long = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(file)], capture_output=True, text=True).stdout.strip()
        return f"{float(long):.1f} s" if re.fullmatch(r"[\d.]+", long) else None
    try:
        with Image.open(io.BytesIO(file.read_bytes())) as im:
            im.load()
            return f"{im.width}x{im.height}"
    except (OSError, ValueError, Image.DecompressionBombError):
        return None


def sheet(files, cols=6, w=300, h=240):
    out = Image.new("RGB", (min(len(files), cols) * (w + 10), -(-len(files) // cols) * (h + 34)), "white")
    d, font = ImageDraw.Draw(out), ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 15)
    for k, file in enumerate(files):
        x, y = k % cols * (w + 10) + 5, k // cols * (h + 34) + 5
        im = Image.open(file).convert("RGB")
        im.thumbnail((w, h))
        out.paste(im, (x, y))
        d.text((x, y + h + 4), file.stem[:40], fill="black", font=font)
    out.save(TO / "sheet.jpg", quality=88)


if __name__ == "__main__":
    if not sys.argv[1:]:
        raise SystemExit('say what to look for, for example: find_memes "one hour later" "confused math lady"')
    TO.mkdir(exist_ok=True)
    with ThreadPoolExecutor(6) as pool:
        found = list({r[3]: r for rs in pool.map(results, sys.argv[1:]) for r in rs}.values())
        files = list(pool.map(fetch, found))
    kept, lines = [], (TO / "sources.txt").read_text().splitlines() if (TO / "sources.txt").exists() else []
    for (words, page, *_), file in zip(found, files):
        if file and (big := size(file)):
            kept.append(file)
            lines.append(f"{file.name}  {page}")
            print(f"{words:24s} {big:>10s}  {file.name}")
        else:
            print(f"{words:24s} not found: {page}")
    (TO / "sources.txt").write_text("\n".join(dict.fromkeys(lines)) + "\n")
    if pictures := [f for f in kept if f.suffix != ".mp3"]:
        sheet(pictures)
        print(f"{len(pictures)} pictures on {TO / 'sheet.jpg'}, {len(kept) - len(pictures)} sounds")
    else:
        print(f"no pictures, {len(kept)} sounds")
