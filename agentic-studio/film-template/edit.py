"""The film: what is seen and heard, and when. Every word used here is explained in docs/timeline.md of Agentic Studio.

These lines only show how the words are used. Replace all of them, also the stamp and the moves: they are no starting point for a look.
"""
from agentic_studio.project.timeline import *  # noqa: F403

vo("hello", 0.3)
shot(0, 3, "IMG_0001", 4.0, [[0, 0.5, 0.5, 1.0], [1, 0.6, 0.5, 1.2]])
s = shot(3, 7, "IMG_0002", 12.0, enter="whip")
say(s.at(12.5), "shop", 12.5, 14.0, YOU, "Any discount?")
mark("stamp", 5.5, 7, 700, 440, text="NO", turn=-8, size=190)
fx("stamp", 5.5, -9)
song("music", 0, 7, stop=0.4)  # sounds/music.mp3
done(7)
