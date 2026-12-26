# Lessons

Each of these went wrong once. Add new ones here when they would help the next film.

## Speech

- **The recogniser's word times are up to 0.3 s off.** Cuts made with them give doubled words ("now now") or half words. Always run `align_words`, then `cut_narration` again. In clips with music they can be off by more than half a second, and `align_words` does not cover those: find live lines by their silences, see [separate_voices](tools.md#separate_voices).
- **Listen to the finished film, not only to the clean voice.** Music and effects can cover words. Transcribe the final file and compare it with the text.
- **The recogniser invents text in quiet parts**, such as "Thank you". Check by ear before using or reporting it; if you cannot hear, look for the loudness at that second or ask the owner.
- **Where two words touch**, the quietest point can be the wrong place to cut. Set it by hand with `JOIN` in `film.py`.
- **The recogniser joins two people into one line.** We once cut a live line whose first half belonged to somebody else. When the pitch of the voice jumps in the middle of a line, a second person is speaking.

## Picture

- **Clips at 60 pictures a second give clean half speed.** At 30, the pictures in between are calculated, which can smear on fast movement: look at stills from the middle of the shot.
- **A rough film and a full film have the same default name**, `work/picture.mp4`. Give the rough one its own name.
- **`patch` is only right when no shot became longer or shorter.** Otherwise draw the whole film again.
- **A clip is found by any part of its file name, and the first match wins.** `IMG_1` also finds `IMG_10`: write the whole number.
- **"generator raised StopIteration" while drawing** means a shot starts after its clip has ended. Compare its start with the length of the clip.
- **Measured camera movement is kept in `work/move/` under the clip's name.** If a clip is replaced by another with the same name, delete that folder.
- **A footstep that shakes the camera is a smear in slow motion.** Rush over it: `speed=[[0, 0.5], [0.36, 0.5], [0.39, 1.35], [0.45, 1.35], [0.48, 0.5], [1, 0.5]]`.
- **White letters disappear on a bright map, a lamp or the sky**, and letters cut out of a box turn pale there: put something dark right behind the box. Look at every lettering small, as on a phone, and where it stays while the picture moves, at several moments.
- **A wide picture on an upright screen** looks broken when a blurred or mirrored copy of it fills the space above and below. Lay it over a frozen moment of the film instead.

## Sound

- **`mix_sound` needs about 6 GB of memory for a 5-minute film.** Never run several at once.
- **`mix_sound` may print "RuntimeWarning: ... encountered in matmul".** On a Mac this comes from the maths library and is harmless, as long as the last line shows about -14 LUFS.
- **`separate_voices` gives a slightly different result every time**, so two mixes are never exactly equal unless `work/live/` stays the same.
- **Sounds from the internet are as loud as they can be.** A meme voice or a boom starts at about -10 dB, or it covers everything else.
- **Phones play little below 300 Hz.** Our first `dull()` took away everything above that, and on a phone the music was simply gone. The same goes for a joke that is only in the bass.

## Ordered music and effects

What we know about the two models behind [make_sounds](tools.md#make_sounds). The owner listened to 84 recordings in October 2026 and chose ACE-Step for music and Stable Audio 3 for effects and background sound.

- **The models do not follow times.** An ordered "bang at 34 seconds" did not come. At most the broad order of moods is right. Exact moments come from the edit: where the song starts, `stop=`, and a separate `fx`. Or write the tune yourself with [play_tune](tools.md#play_tune) and let the model only play it.
- **The tempo is close, not exact.** A song ordered at 93 beats a minute came back at 95. Cut on the bars that [sound_sheet](tools.md#sound_sheet) measured, never on the tempo you ordered.
- **Describe what is heard, not what happens in the film.** For music at most 45 words, the most important first: kind of music, mood, instruments and how they sound, era, how it is recorded. Tempo and key have their own options and stay out of the text.
- **Music under a voice** has to leave room: sparse, steady and soft, no busy lead melody, little in the middle, where the voice is.
- **An effect** needs what makes the sound, on which surface, in which room, how close, and "single" when it should come once. No voices: Stable Audio 3 cannot speak.
- **Order about 3 seconds more music than you need.** Songs normally end 2 seconds before the ordered length, some 4, and the rest is silent.
- **The same order sounds different in every take**, and some takes are faulty. That is normal, so order three and compare.
- **You can see which take is faulty, not which one is good.** The owner decides that by ear.

Two orders that ended up in a finished film, to show the form. Do not order the same music again, because every film should sound different:

```python
"heist": dict(text="Quirky comedy heist funk, walking upright bass, bongos, finger snaps, brushed drums, vibraphone riff, muted trumpet stabs, plucked pizzicato strings, sneaky and playful, stop-start breaks, big brass payoff, clean modern film score mix", seconds=200, bpm=108)
"till": dict(text="vintage cash register, ka-ching, bell ring and drawer opening, single", seconds=2.5)
```
