# Shorts

What is different in an upright film for YouTube Shorts. The facts come from YouTube's own pages, read on 25 December 2026.

| | |
|---|---|
| **Length and shape** | [Up to 3 minutes, upright or square](https://support.google.com/youtube/answer/15424877). A wide video is never a Short |
| **Music trap** | A Short of more than 1 minute [with any copyright claim is blocked everywhere](https://support.google.com/youtube/answer/15424877). Music from a shop, heard in the background of a clip, can bring such a claim. Stay under a minute, or leave out sound with other people's music in it |
| **Size** | [1080p at most](https://support.google.com/youtube/answer/10059070), so `SIZE = (1080, 1920)` in `film.py` |
| **Thumbnail** | [A frame of the film, picked in the phone app](https://support.google.com/youtube/answer/10343433). One picture of the film has to work as a thumbnail |

## The part of the screen that stays free

YouTube's buttons and text cover the edges. Keep words and faces inside:

| | Places in `edit.py` | Pixels of a 1080x1920 film |
|---|---|---|
| Left to right | 64 to 1183 | 48 to 887 |
| Top to bottom | 384 to 1663 | 288 to 1247 |

Measured in [YouTube's template for upright adverts](https://services.google.com/fh/files/misc/youtubesafezoneoverlay_vertical_final.png). An advert has more buttons than a normal Short, so these numbers are on the safe side.

To check a finished Short, draw the free part into two pictures a second, a minute on one sheet:

```bash
ffmpeg -v error -nostdin -y -i <film> -vf "drawbox=48:288:840:960:red:6,fps=2,scale=160:-1,tile=15x8" <folder>/free_%02d.jpg
```

- **Narration:** `pop("hello", 0.3, y=1550)`. Without `y` it sits at 1700, just below the free part. Lines of up to about 25 letters also stay clear of the buttons on the right.
- **Live lines:** `say()` letters its subtitle at the lower edge, where YouTube's own text covers it. Give it `show=False`, and letter the line with [`mark("words", ...)`](timeline.md#mark).

## Pictures

- Clips have to be wide, and an upright film shows only about a third of their width. Choose shots whose subject fits in, follow it with `cam`, or make a [tall picture](tools.md#tall_picture) from a shot that tilts.
- People are scrolling, so the first second has to hold them: no title card, no slow start.
- A Short starts again by itself, so the last picture meets the first one.
