"""Makes the colour table that turns iPhone HDR (HLG, BT.2020) into normal video (BT.709), with soft highlights.

When:     never needed by hand: footage/clip_camera.py makes work/hdr.cube the first time a film uses an HDR clip.
          Run it to use the table elsewhere, for example in ffmpeg's lut3d filter.
Run:      uv run python -m agentic_studio.footage.hdr_to_normal_colour <out.cube> [stops]
          stops: brighter or darker than usual, -1 takes half the light, so that a burnt-out sign or a bright sky can be read again
Writes:   the table (.cube). EXPOSURE, KNEE and SATURATION at the top of this file set the look.
"""
import sys

import numpy as np

N = 65
EXPOSURE = 0.95 * 2 ** (float(sys.argv[2]) if len(sys.argv) > 2 else 0)
KNEE = 0.55
SATURATION = 0.94

g = np.linspace(0, 1, N)
b, gg, r = np.meshgrid(g, g, g, indexing="ij")
e = np.stack([r, gg, b], -1)
lin = np.where(e <= 0.5, e * e / 3, (np.exp((e - 0.55991073) / 0.17883277) + 0.28466892) / 12)
luma = lin @ [0.2627, 0.678, 0.0593]
lin = lin * (np.maximum(luma, 1e-6) ** 0.2)[..., None] * 1000 / 203 * EXPOSURE
to709 = np.array([[1.6605, -0.5876, -0.0728], [-0.1246, 1.1329, -0.0083], [-0.0182, -0.1006, 1.1187]])
s = lin @ to709.T
y = (s @ [0.2126, 0.7152, 0.0722])[..., None]
s = y + (s - y) * SATURATION
low = s.min(-1, keepdims=True)
s = np.where(low < 0, y + (s - y) * np.clip(y / np.maximum(y - low, 1e-6), 0, 1), s).clip(0)
top = s.max(-1, keepdims=True)
rolled = np.where(top > KNEE, KNEE + (1 - KNEE) * (1 - np.exp(-(top - KNEE) / (1 - KNEE) / 1.5)), top)
s = s * rolled / np.maximum(top, 1e-6)
out = np.clip(s, 0, 1) ** (1 / 2.25)
with open(sys.argv[1], "w") as f:
    f.write(f"LUT_3D_SIZE {N}\n")
    np.savetxt(f, out.reshape(-1, 3), fmt="%.5f")
