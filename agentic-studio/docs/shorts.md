# Shorts

What is different in an upright film for YouTube Shorts. The facts come from YouTube's own pages, read on 25 and 26 December 2026.

| | |
|---|---|
| **Length and shape** | [Up to 3 minutes, upright or square](https://support.google.com/youtube/answer/15424877). A wide video is never a Short |
| **Size** | [1080p at most](https://support.google.com/youtube/answer/10059070), so `SIZE = (1080, 1920)` in `film.py` |
| **Thumbnail** | [A frame of the film, picked in the phone app](https://support.google.com/youtube/answer/10343433). Since July 2026 [members of the YouTube Partner Program](https://blog.youtube/news-and-events/making-thumbnails-easier-on-youtube/) can also [upload an upright picture of their own](https://support.google.com/youtube/answer/72431), on a computer. More in [Thumbnail](#thumbnail) |

## The part of the screen that stays free

YouTube's buttons and text cover the edges. Keep words and faces inside:

| | Places in `edit.py` | Pixels of a 1080x1920 film |
|---|---|---|
| Left to right | 64 to 1183 | 48 to 887 |
| Top to bottom | 384 to 1663 | 288 to 1247 |

Measured in [YouTube's template for upright adverts](https://services.google.com/fh/files/misc/youtubesafezoneoverlay_vertical_final.png). An advert has more buttons than a normal Short, so these numbers are on the safe side.

While you work, `FREE=1 uv run python -m agentic_studio.picture.render_film still 3 12.5` draws the free part into single pictures. To check a finished Short, draw it into two pictures a second, a minute on one sheet:

```bash
ffmpeg -v error -nostdin -y -i <film> -vf "drawbox=48:288:840:960:red:6,fps=2,scale=160:-1,tile=15x8" <folder>/free_%02d.jpg
```

- **Narration:** `pop("hello", 0.3, y=1550)`. Without `y` it sits at 1700, just below the free part. Lines of up to about 25 letters also stay clear of the buttons on the right.
- **Live lines:** `say()` letters its subtitle at the lower edge, where YouTube's own text covers it. Give it `show=False`, and letter the line with [`mark("words", ...)`](timeline.md#mark).

## Thumbnail

- One picture of the film has to work as a thumbnail, because most channels can only pick a frame.
- [thumbnail_parts](tools.md#thumbnail_parts) makes a separate one. A channel that cannot upload it needs a second version of the film that shows it for the last 0.2 s: `mark("picture", 52.7, 52.9, file="thumbnail.jpg", fade=(0, 0))` in a film of 52.9 s. The owner then picks the very end in the app. We have not tried this in the app yet.
- YouTube often writes the title over the lowest part of a thumbnail, so keep words out of the lowest fifth.

## Pictures

- An upright film shows only about a third of the width of a wide clip. Choose shots whose subject fits in, follow it with `cam`, or make a [tall picture](tools.md#tall_picture) from a shot that tilts. Clips that were filmed upright fill the screen as they are.
- What people have to see often sits too low, under YouTube's own text. `shot(..., up=0.2)` moves the whole picture up.
- People are scrolling, so the first second has to hold them: no title card, no slow start.
- A Short starts again by itself, so the last picture meets the first one.
