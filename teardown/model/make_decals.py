# Draws tex/decals.png, the lettering sheet of KAGE LB-2, at 2048 x 1024 so the letters stay sharp up close.
# The layout is in the original 512 x 256 units (build_kage.py's decal() uv numbers use them), scaled 4x here.
from PIL import Image, ImageDraw, ImageFont
import os
S = 4
HERE = os.path.dirname(os.path.abspath(__file__))
F = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'
im = Image.new('RGBA', (512 * S, 256 * S), (0, 0, 0, 0))
d = ImageDraw.Draw(im)
def text(x, y, s, size, fill):
    d.text((x * S, y * S), s, font=ImageFont.truetype(F, size * S), fill=fill)
WHITE, YEL, RED, INK = (236, 238, 226, 255), (214, 255, 31, 255), (226, 38, 44, 255), (22, 22, 26, 255)
text(14, 8, 'KAGE', 50, WHITE)
text(178, 8, 'LB-2', 50, YEL)
text(16, 76, 'UNIT 002 · HUMANOID//LAB', 17, WHITE)
d.rectangle((16 * S, 110 * S, 96 * S, 124 * S), fill=RED)
d.rectangle((104 * S, 110 * S, 120 * S, 124 * S), fill=RED)
for k in range(8):
    x = 16 + k * 30
    d.polygon([((x) * S, 150 * S), ((x + 14) * S, 150 * S), ((x + 30) * S, 176 * S), ((x + 16) * S, 176 * S)], fill=YEL if k % 2 == 0 else INK)
text(16, 190, 'DO NOT STEP · 2 KW COIL', 17, WHITE)
# part labels, the robot's name on every assembly with a part code (right column and the bottom rows)
LABELS = [('head', 'KAGE LB-2 · HEAD HD-01'), ('torso', 'KAGE LB-2 · TORSO TR-02'), ('arm', 'KAGE LB-2 · ARM AR-03'),
          ('hand', 'KAGE LB-2 · HAND HN-04'), ('leg', 'KAGE LB-2 · LEG LG-05'), ('shin', 'KAGE LB-2 · SHIN SH-06'),
          ('foot', 'KAGE LB-2 · FOOT FT-07'), ('cell', 'KAGE LB-2 · CELL PACK CP-08'), ('core', 'KAGE LB-2 · CORE CR-09'),
          ('optic', 'KAGE LB-2 · OPTICS OP-10')]
spots = [(300, 70 + 15 * k) for k in range(9)] + [(16, 214), (16, 232)]
uv = {}
font = ImageFont.truetype(F, 12 * S)
for (key, label), (x, y) in zip(LABELS, spots):
    d.text((x * S, y * S), label, font=font, fill=WHITE)
    b = d.textbbox((x * S, y * S), label, font=font)
    uv[key] = [round(b[0] / S, 1) - 1, round(b[1] / S, 1) - 1, round(b[2] / S, 1) + 1, round(b[3] / S, 1) + 1]
import json
json.dump(uv, open(os.path.join(HERE, 'tex', 'decals.json'), 'w'), indent=1)
im.save(os.path.join(HERE, 'tex', 'decals.png'))
print('decals.png', im.size, uv)
