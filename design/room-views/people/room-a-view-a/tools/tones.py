# Room A view A: Room B's people-light tones carried to Room A's hue, keeping each tone's own lightness and chroma
# (OKLCH). Room A's hue is the accepted painting's median over walls and deck (the colour check's record: 253.3).
# Usage: python3 -I tones.py [hue]
import sys, math
def to_lin(c): c /= 255; return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def to_srgb(c): c = max(0.0, min(1.0, c)); return round(255 * (12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055))
def oklab(hexa):
    r, g, b = (to_lin(int(hexa[i:i + 2], 16)) for i in (1, 3, 5))
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b; m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b; s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = l ** (1 / 3), m ** (1 / 3), s ** (1 / 3)
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)
def from_oklab(L, a, b):
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3; m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3; s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s; g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s; bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return '#%02X%02X%02X' % (to_srgb(r), to_srgb(g), to_srgb(bl)), min(r, g, bl) >= -1e-4 and max(r, g, bl) <= 1 + 1e-4
hue = float(sys.argv[1]) if len(sys.argv) > 1 else 253.3
for name, hexa in [('far side (the room\'s own colour)', '#673B65'), ('falloff shade', '#7A4F7A'), ('form shade', '#5E3A6E'), ('ambient', '#8A5A8C'), ('base shade', '#63417F'), ('deck shadow', '#170A26'), ('paper ambient', '#8A5A8C'), ('paper shade', '#63417F')]:
    L, a, b = oklab(hexa); C = math.hypot(a, b); h = math.degrees(math.atan2(b, a)) % 360
    out, ok = from_oklab(L, C * math.cos(math.radians(hue)), C * math.sin(math.radians(hue)))
    k = 1.0
    while not ok and k > 0.5:
        k -= 0.02; out, ok = from_oklab(L, k * C * math.cos(math.radians(hue)), k * C * math.sin(math.radians(hue)))
    print(f'{name:36s} {hexa}  L {L:.3f} C {C:.3f} h {h:5.1f}  ->  {out}  (chroma kept {k:.2f})')
