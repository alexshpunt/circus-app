"""Draws the characters of names.txt as paths into src/themes/glyph-sets.js, so that no computer needs their fonts.

Run: uv run --with fonttools python tools/glyphs/make.py <folder with the sources>
The folder holds SymbolsNerdFont-Regular.ttf and glyphnames.json of Nerd Fonts, package/ of the npm package pixelarticons,
DejaVuSans.ttf, and NotoSansSymbols2.ttf, NotoSansSymbols.ttf and NotoSansMath.ttf of Noto.
"""
import json, re, sys
from pathlib import Path
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

here, sources = Path(__file__).parent, Path(sys.argv[1])
target = here.parent.parent / 'src/themes/glyph-sets.js'
codes = json.loads((sources / 'glyphnames.json').read_text())
number = lambda value: f'{value:.2f}'.rstrip('0').rstrip('.').replace('-0.', '-.').removeprefix('0') or '0'


class Font:
    def __init__(self, name):
        font = TTFont(sources / name)
        self.glyphs, self.map = font.getGlyphSet(), font.getBestCmap()
        self.units = font['head'].unitsPerEm

    def has(self, text):
        return all(ord(letter) in self.map for letter in text)

    def draw(self, text, least, room):
        """The characters in the middle of a box of 16. least: the part of an em that a small sign counts as, so a dot stays small."""
        def put(pen):
            x = 0
            for letter in text:
                glyph = self.glyphs[self.map[ord(letter)]]
                glyph.draw(TransformPen(pen, (1, 0, 0, 1, x, 0)))
                x += glyph.width
        bounds = BoundsPen(self.glyphs)
        put(bounds)
        x0, y0, x1, y1 = bounds.bounds
        scale = room / max(x1 - x0, y1 - y0, least * self.units)
        path = SVGPathPen(self.glyphs, ntos=number)
        put(TransformPen(path, (scale, 0, 0, -scale, 8 - scale * (x0 + x1) / 2, 8 + scale * (y0 + y1) / 2)))
        return path.getCommands()


nerd, plain = Font('SymbolsNerdFont-Regular.ttf'), [Font('DejaVuSans.ttf'), *map(Font, ('NotoSansSymbols2.ttf', 'NotoSansSymbols.ttf', 'NotoSansMath.ttf'))]
missing = []


def unicode(name, choices, fonts=plain):
    for text in choices.split(','):
        for font in fonts:
            if font.has(text):
                return font.draw(text, .62, 13.5)
    missing.append(f'Unicode: {name} {choices}')


def material(name, choices):
    if choices.startswith('d='):
        return choices[2:]
    for choice in choices.split(','):
        if code := codes.get('md-' + choice):
            return nerd.draw(chr(int(code['code'], 16)), .73, 14.5)
    missing.append(f'Nerd Fonts: {name} {choices}')


def pixel(name, choices):
    if choices.startswith('d='):
        return choices[2:]
    for choice in choices.split(','):
        file = sources / 'package/svg' / (choice + '.svg')
        if file.exists():
            return ' '.join(re.findall(r' d="([^"]+)"', file.read_text()))
    missing.append(f'Pixel: {name} {choices}')


sets = {'Nerd': {}, 'Unicode': {}, 'Pixel': {}}
logos = {}
for line in (here / 'names.txt').read_text().splitlines():
    if not line or line.startswith('# '):
        continue
    name, *choices = line.split('; ')
    if choices[0].startswith('='):
        # The Greek letters of this font have the curves of a text.
        logos[name] = unicode(name, choices[1], [*plain[3:], *plain])
        continue
    for key, draw, choice in zip(sets, (material, unicode, pixel), choices):
        sets[key][name] = draw(name, choice)
if missing:
    sys.exit('\n'.join(missing))
text = '// Made by tools/glyphs/make.py from tools/glyphs/names.txt, with the sources and their licenses in THIRD-PARTY-NOTICES.md. Do not edit.\n'
text += '// The side of the box of a drawing is 16, and 24 in Pixel.\n'
for key, drawings in (*sets.items(), ('logos', logos)):
    text += f'exports.{key} = {{\n' + ',\n'.join(f"  {json.dumps(name)}:'{path}'" for name, path in drawings.items()) + '\n};\n'
target.write_text(text)
print({key: len(drawings) for key, drawings in sets.items()}, len(logos), target.stat().st_size)
