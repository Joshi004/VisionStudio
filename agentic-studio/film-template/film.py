"""Settings of one film. Copy this folder to a place outside the repository, change the values, and point FILM to the copy."""

CLIPS = "~/Movies/my trip"  # folder with the clips, .mp4 or .mov
RECORDING = "~/Movies/my trip/recording.m4a"  # the narration, in one file
SIZE = (2560, 1440)  # wide film. Upright Short: (1440, 2560)

# The narration, cut into lines. Word numbers are printed by speech/transcribe.py.
# name: (first word, last word, longest pause in seconds left inside the line; None keeps the pauses as spoken)
LINES = {"hello": (0, 6, 0.2)}

# How a line is written in the subtitle file, if not as the recogniser heard it. name: text
TEXT = {}

# Stretches of live sound that the film uses, for speech/separate_voices.py. name: (clip, from second, to second)
WINDOWS = {"shop": ("IMG_0002", 10, 20)}

# Music to order, for sound/make_sounds.py. name: dict(text="playful 1970s Thai funk, catchy lute riff, warm round bass", seconds=60, bpm=108)
MUSIC = {}

# Effects and background sound to order, for the same tool. name: dict(text="wooden clothes hanger sliding along a metal rail, close, dry", seconds=1.5)
EFFECTS = {}

# Only when needed:
# SAY = {"150": "one hundred fifty"}        numbers as they are spoken, for speech/align_words.py
# JOIN = {41: 63.52}                        word number: second of the cut after it, where two words touch
# REPAIR = {"hello": [(1.2, 1.5, 4)]}       soft sounds to lift inside a line: from, to, dB
