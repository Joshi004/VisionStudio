# Lessons

Each of these went wrong once. Add new ones here when they would help the next film.

## Speech

- **The recogniser's word times are up to 0.3 s off.** Cuts made with them give doubled words ("now now") or half words. Always run `align_words`, then `cut_narration` again. In clips with music they can be off by more than half a second, and `align_words` does not cover those: find live lines by their silences, see [separate_voices](tools.md#separate_voices).
- **Listen to the finished film, not only to the clean voice.** Music and effects can cover words. Transcribe the final file and compare it with the text.
- **The recogniser invents text in quiet parts**, such as "Thank you". Check by ear before using or reporting it; if you cannot hear, look for the loudness at that second or ask the owner.
- **Where two words touch**, the quietest point can be the wrong place to cut. Set it by hand with `JOIN` in `film.py`.

## Picture

- **Clips at 60 pictures a second give clean half speed.** At 30, the pictures in between are calculated, which can smear on fast movement: look at stills from the middle of the shot.
- **A rough film and a full film have the same default name**, `work/picture.mp4`. Give the rough one its own name.
- **`patch` is only right when no shot became longer or shorter.** Otherwise draw the whole film again.
- **A clip is found by any part of its file name, and the first match wins.** `IMG_1` also finds `IMG_10`: write the whole number.
- **"generator raised StopIteration" while drawing** means a shot starts after its clip has ended. Compare its start with the length of the clip.
- **Measured camera movement is kept in `work/move/` under the clip's name.** If a clip is replaced by another with the same name, delete that folder.

## Sound

- **`mix_sound` needs about 6 GB of memory for a 5-minute film.** Never run several at once.
- **`mix_sound` may print "RuntimeWarning: ... encountered in matmul".** On a Mac this comes from the maths library and is harmless, as long as the last line shows about -14 LUFS.
- **`separate_voices` gives a slightly different result every time**, so two mixes are never exactly equal unless `work/live/` stays the same.
