"""Draws the Flinch icon set with no image library: a price line on paper, with the yellow "holding" band.

Run from the repo root: python3 scripts/make-icons.py
"""
import struct
import zlib

PAPER = (0xEE, 0xF0, 0xEC)
INK = (0x15, 0x18, 0x1D)
YELLOW = (0xE6, 0xF2, 0x3C)
LINE = [(0.22, 0.66), (0.30, 0.58), (0.34, 0.62), (0.42, 0.44), (0.47, 0.50), (0.54, 0.30),
        (0.58, 0.36), (0.62, 0.26), (0.66, 0.52), (0.70, 0.46), (0.78, 0.70)]
BAND = (0.42, 0.22, 0.62, 0.78)
HALF = 0.021  # half the line width


def distance(px, py, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return ((px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2) ** 0.5


def draw(size, background, band, ink, scale=1.0):
    """Returns RGBA rows. background/band/ink are RGB tuples or None; scale shrinks the drawing about the centre."""
    rows = []
    edge = 1.0 / size
    for y in range(size):
        row = bytearray()
        v = ((y + 0.5) / size - 0.5) / scale + 0.5
        for x in range(size):
            u = ((x + 0.5) / size - 0.5) / scale + 0.5
            r, g, b, a = (*background, 255) if background else (0, 0, 0, 0)
            if band and BAND[0] <= u <= BAND[2] and BAND[1] <= v <= BAND[3]:
                r, g, b, a = (*band, 255)
            if ink and 0.18 < u < 0.82:
                d = min(distance(u, v, LINE[i], LINE[i + 1]) for i in range(len(LINE) - 1))
                cover = max(0.0, min(1.0, (HALF - d) / (edge / scale) + 0.5))
                if cover > 0:
                    if a == 0:
                        r, g, b, a = (*ink, round(255 * cover))
                    else:
                        r, g, b = (round(c * (1 - cover) + i * cover) for c, i in zip((r, g, b), ink))
            row += bytes((r, g, b, a))
        rows.append(bytes(row))
    return rows


def write(path, size, rows):
    def chunk(kind, data):
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
    raw = b"".join(b"\x00" + r for r in rows)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))
    print(path)


out = "assets/images/"
write(out + "icon.png", 512, draw(512, PAPER, YELLOW, INK, 1.25))
# Android crops the adaptive layers to a shape, so the drawing stays in the middle two thirds.
write(out + "android-icon-background.png", 512, draw(512, PAPER, None, None))
write(out + "android-icon-foreground.png", 512, draw(512, None, YELLOW, INK, 0.9))
write(out + "android-icon-monochrome.png", 512, draw(512, None, None, (255, 255, 255), 0.9))
write(out + "splash-icon.png", 256, draw(256, None, YELLOW, INK, 1.25))
write(out + "favicon.png", 48, draw(48, PAPER, YELLOW, INK, 1.25))
