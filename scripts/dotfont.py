"""Turns pictures of dots into letters. Used by cw-fonts.py and es-fonts.py."""
import os
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'font')

def art(text, top=0, left=0):
    """Pictures side by side: a line 'c: x y z', then rows split by blanks."""
    out = {}
    for block in text.strip('\n').split('\n\n'):
        head, *body = block.split('\n')
        for i, c in enumerate(head.split()):
            r = [('.' * left) + (l.split()[i] if i < len(l.split()) else '') for l in body]
            out[c] = [''] * top + [x.replace('_', '.') for x in r]
    return out

def make(file, family, glyphs, adv, base, per, em=1000, widths={}, tail=None, lift={}):
    """adv in dots, base: how many rows stand on the line, per: units of one dot, tail: room under the line, or what is left of the em"""
    low = em - base * per if tail is None else tail
    names = ['.notdef', 'space'] + [f'u{ord(c):04X}' for c in glyphs]
    fb = FontBuilder(em, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap({32: 'space', 160: 'space', **{ord(c): f'u{ord(c):04X}' for c in glyphs}})
    def draw(rows, base):
        pen = TTGlyphPen(None)
        for j, r in enumerate(rows):
            i = 0
            while i < len(r):
                if r[i] != '#': i += 1; continue
                k = i
                while k < len(r) and r[k] == '#': k += 1
                y1, y0 = (base - j) * per, (base - j - 1) * per
                pen.moveTo((i * per, y0)); pen.lineTo((i * per, y1)); pen.lineTo((k * per, y1)); pen.lineTo((k * per, y0)); pen.closePath()
                i = k
        return pen.glyph()
    empty = TTGlyphPen(None).glyph()
    fb.setupGlyf({'.notdef': empty, 'space': TTGlyphPen(None).glyph(), **{f'u{ord(c):04X}': draw(g, base + lift.get(c, 0)) for c, g in glyphs.items()}})
    glyf = fb.font['glyf']
    m = {'.notdef': (adv * per, 0), 'space': (adv * per, 0)}
    for c in glyphs:
        n = f'u{ord(c):04X}'
        m[n] = (widths.get(c, adv) * per, getattr(glyf[n], 'xMin', 0) or 0)
    fb.setupHorizontalMetrics(m)
    fb.setupHorizontalHeader(ascent=base * per, descent=-low)
    fb.setupNameTable({'familyName': family, 'styleName': 'Regular'})
    fb.setupOS2(sTypoAscender=base * per, sTypoDescender=-low, sTypoLineGap=0, usWinAscent=base * per, usWinDescent=low)
    fb.setupPost()
    fb.font.flavor = 'woff2'
    p = os.path.join(OUT, file)
    fb.save(p)
    print(file, len(glyphs), os.path.getsize(p), 'bytes')
