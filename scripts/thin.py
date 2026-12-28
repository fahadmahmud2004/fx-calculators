#!/usr/bin/env python3
"""Makes the letters of a small font thinner: thin.py in.woff2 out.woff2 units

The lettering on the keys of the second editions is lighter than the font that comes
nearest to it. font/key-second.woff2 = Nunito Sans (OFL) made thinner by 11 units on each side.
Needs fonttools, brotli and shapely.
"""
import sys
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from shapely import LineString, Point, Polygon, polygonize, unary_union

src, out, by = sys.argv[1], sys.argv[2], float(sys.argv[3])
font = TTFont(src)
glyphs = font.getGlyphSet()


def contours(name):
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    line, all_ = [], []
    for op, a in pen.value:
        if op == 'moveTo':
            line = [a[0]]
        elif op == 'lineTo':
            line.append(a[0])
        elif op == 'qCurveTo':
            pts = list(a)
            p0 = line[-1]
            for i, c in enumerate(pts[:-1]):
                end = pts[-1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                for k in range(1, 9):
                    t = k / 8
                    line.append(tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r for p, q, r in zip(p0, c, end)))
                p0 = end
        else:
            all_.append(line)
    return [c for c in all_ if len(c) > 2]


def winding(cs, x, y):
    n = 0
    for c in cs:
        for (x0, y0), (x1, y1) in zip(c, c[1:] + c[:1]):
            if (y0 <= y) != (y1 <= y) and (x0 + (y - y0) * (x1 - x0) / (y1 - y0)) > x:
                n += 1 if y1 > y0 else -1
    return n


for name in font.getGlyphOrder():
    cs = contours(name)
    if not cs:
        continue
    # strokes that lie over each other become one shape first
    net = unary_union([LineString(c + [c[0]]) for c in cs])
    faces = [f for f in polygonize([net]).geoms if winding(cs, *f.representative_point().coords[0])]
    shape = unary_union(faces).buffer(-by, join_style='mitre').simplify(0.7)
    pen = TTGlyphPen(None)
    for poly in getattr(shape, 'geoms', [shape]):
        for ring, cw in [(poly.exterior, True), *((r, False) for r in poly.interiors)]:
            pts = [(round(x), round(y)) for x, y in ring.coords[:-1]]
            if Polygon(pts).exterior.is_ccw == cw:
                pts.reverse()
            pen.moveTo(pts[0])
            for p in pts[1:]:
                pen.lineTo(p)
            pen.closePath()
    font['glyf'][name] = pen.glyph()
for t in ('prep', 'GDEF', 'GPOS', 'GSUB', 'STAT'):
    if t in font:
        del font[t]
font.flavor = 'woff2'
font.save(out)
