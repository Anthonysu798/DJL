#!/usr/bin/env python3
"""Builds assets/fonts/DjlIcons.ttf from Hugeicons and points DjlIcons at it.

The phone app draws every icon from one font, so `DjlIcons` members stay plain
`IconData`. The glyphs come from the free Hugeicons "stroke rounded" set (MIT,
https://hugeicons.com), read from the `hugeicons` pub package. Strokes are
expanded into filled outlines, because a font can only fill.

`djl_icons_map.json` lists every member in codepoint order (U+E000 upwards), the
Hugeicons icon it uses (the pub package's identifier without `strokeRounded`)
and a style:

  regular   the icon as drawn, 1.5 stroke
  bold      a heavier 2.2 stroke, for selected and active states
  solid     elements filled in, for play, stop, dots and the like
  knockout  element 0 filled in, the other elements cut out of it

`fill` (a list of element indexes) picks other elements to fill in, `omit`
drops elements (the keyboard's cord, which made it read as a robot) and `dy`
moves the icon down by that many grid units (negative is up).

An icon named `djl:<name>` is one of DJL's own, drawn on the same 24 grid in
tool/icons/custom/<name>.svg (path, circle, ellipse and rect elements, with
the same attributes Hugeicons use).

Append new members at the end so existing codepoints never move.

Run from apps/mobile (needs network the first time, or pass --hugeicons):

  python3 -m venv /tmp/djl-icons-venv
  /tmp/djl-icons-venv/bin/pip install skia-pathops==0.9.2 fonttools==4.69.1
  /tmp/djl-icons-venv/bin/python tool/icons/build_icon_font.py

It writes the font and rewrites the right-hand side of each member in
lib/core/design/djl_icons.dart; run `dart format` on that file afterwards.
"""

import argparse
import ast
import hashlib
import io
import json
import math
import re
import sys
import tarfile
import urllib.request
from pathlib import Path

import pathops
from fontTools.fontBuilder import FontBuilder
from fontTools.misc.transform import Transform
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path

HUGEICONS_URL = "https://pub.dev/packages/hugeicons/versions/4.4.0.tar.gz"
HUGEICONS_SHA256 = "b93f0b14acf5d7491a84950907ae93be56aa35a20cd5619fe1d706aa340d690b"
STYLES_FILE = "lib/styles/stroke_rounded.dart"

FAMILY = "DjlIcons"
FIRST_CODEPOINT = 0xE000
GRID = 24  # Hugeicons draw on a 24 x 24 grid.
SCALE = 100  # Font units per grid unit.
UPM = GRID * SCALE  # The grid fills the em square, like Material Icons.
# Hugeicons fill about 7% more of the box than the Phosphor Light glyphs they
# replaced (median over every member), so they shrink a little about the
# centre and an icon at size N looks as big as it did before.
OPTICAL_SCALE = 0.94
BOLD_WIDTH = 2.2
REGULAR_WIDTH = 1.5
# A fixed date keeps the output byte-identical between runs.
TIMESTAMP = 3_850_000_000  # Seconds since 1904, as the head table counts.

APP = Path(__file__).resolve().parents[2]
CUSTOM_DIR = Path(__file__).resolve().with_name("custom")
MAP_FILE = Path(__file__).resolve().with_name("djl_icons_map.json")
FONT_FILE = APP / "assets/fonts/DjlIcons.ttf"
DART_FILE = APP / "lib/core/design/djl_icons.dart"

CAPS = {
    "butt": pathops.LineCap.BUTT_CAP,
    "round": pathops.LineCap.ROUND_CAP,
    "square": pathops.LineCap.SQUARE_CAP,
}
JOINS = {
    "miter": pathops.LineJoin.MITER_JOIN,
    "round": pathops.LineJoin.ROUND_JOIN,
    "bevel": pathops.LineJoin.BEVEL_JOIN,
}
KNOWN_ATTRS = {
    "key", "d", "cx", "cy", "r", "rx", "ry", "x", "y", "width", "height",
    "fill", "fillRule", "clipRule", "stroke", "strokeWidth", "strokeLinecap",
    "strokeLinejoin", "strokeMiterlimit", "transform",
}


def load_hugeicons(source):
    """Returns {name: elements} from the pub package's stroke_rounded.dart."""
    if source is None:
        data = urllib.request.urlopen(HUGEICONS_URL).read()
        digest = hashlib.sha256(data).hexdigest()
        if digest != HUGEICONS_SHA256:
            sys.exit(f"hugeicons archive checksum mismatch: {digest}")
        with tarfile.open(fileobj=io.BytesIO(data)) as tar:
            text = tar.extractfile(STYLES_FILE).read().decode()
    else:
        path = Path(source)
        if path.is_dir():
            path = path / STYLES_FILE
        text = path.read_text()
    pattern = re.compile(
        r"static const List<List<dynamic>>\s+strokeRounded(\w+)\s+=\s+(\[.*?\n  \]);",
        re.S,
    )
    # The element lists are Dart literals that are also valid Python literals.
    return {m.group(1): ast.literal_eval(m.group(2)) for m in pattern.finditer(text)}


def load_custom():
    """Returns {"djl:<name>": elements} from the SVGs in tool/icons/custom."""
    import xml.etree.ElementTree as ET

    def camel(name):
        head, *rest = name.split("-")
        return head + "".join(part.title() for part in rest)

    icons = {}
    for svg in sorted(CUSTOM_DIR.glob("*.svg")):
        root = ET.parse(svg).getroot()
        icons[f"djl:{svg.stem}"] = [
            (child.tag.split("}")[-1], {camel(k): v for k, v in child.attrib.items()})
            for child in root
        ]
    return icons


def ellipse_path(cx, cy, rx, ry):
    k = 0.5522847498307936  # Cubic Bezier circle constant.
    path = pathops.Path()
    path.moveTo(cx + rx, cy)
    path.cubicTo(cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry)
    path.cubicTo(cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy)
    path.cubicTo(cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry)
    path.cubicTo(cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy)
    path.close()
    return path


def rect_path(x, y, w, h, rx, ry):
    path = pathops.Path()
    if rx == 0 or ry == 0:
        path.moveTo(x, y)
        path.lineTo(x + w, y)
        path.lineTo(x + w, y + h)
        path.lineTo(x, y + h)
        path.close()
        return path
    k = 0.5522847498307936
    path.moveTo(x + rx, y)
    path.lineTo(x + w - rx, y)
    path.cubicTo(x + w - rx + k * rx, y, x + w, y + ry - k * ry, x + w, y + ry)
    path.lineTo(x + w, y + h - ry)
    path.cubicTo(x + w, y + h - ry + k * ry, x + w - rx + k * rx, y + h, x + w - rx, y + h)
    path.lineTo(x + rx, y + h)
    path.cubicTo(x + rx - k * rx, y + h, x, y + h - ry + k * ry, x, y + h - ry)
    path.lineTo(x, y + ry)
    path.cubicTo(x, y + ry - k * ry, x + rx - k * rx, y, x + rx, y)
    path.close()
    return path


def svg_transform(value):
    """The few SVG transforms Hugeicons use, as a fontTools Transform."""
    name, args = re.fullmatch(r"(\w+)\(([^)]*)\)", value.strip()).groups()
    nums = [float(n) for n in re.split(r"[\s,]+", args.strip())]
    if name == "matrix":
        return Transform(*nums)
    if name == "rotate":
        angle, cx, cy = (nums + [0, 0])[:3]
        return Transform().translate(cx, cy).rotate(math.radians(angle)).translate(-cx, -cy)
    raise ValueError(f"unsupported transform {value!r}")


def geometry(tag, attrs):
    """The element's centre line, in grid units (y down, as in SVG)."""
    path = shape_path(tag, attrs)
    if "transform" in attrs:
        path = path.transform(*svg_transform(attrs["transform"]))
    return path


def shape_path(tag, attrs):
    num = lambda name, default=0.0: float(attrs.get(name, default))
    if tag == "path":
        path = pathops.Path()
        parse_path(attrs["d"], path.getPen())
        return path
    if tag == "circle":
        return ellipse_path(num("cx"), num("cy"), num("r"), num("r"))
    if tag == "ellipse":
        return ellipse_path(num("cx"), num("cy"), num("rx"), num("ry"))
    if tag == "rect":
        rx = num("rx", attrs.get("ry", 0))
        ry = num("ry", attrs.get("rx", 0))
        return rect_path(num("x"), num("y"), num("width"), num("height"), rx, ry)
    raise ValueError(f"unsupported element <{tag}>")


def filled(path, attrs):
    """The area the element covers when filled."""
    result = pathops.Path(path)
    result.fillType = (
        pathops.FillType.EVEN_ODD
        if attrs.get("fillRule") == "evenodd"
        else pathops.FillType.WINDING
    )
    result.simplify()
    return result


def stroked(path, attrs, width):
    """The area the element's stroke covers, one sub-path at a time.

    Skia cannot simplify some whole strokes (Brain is one), but always manages
    a single sub-path, and stroking each on its own draws the same thing.
    """
    pieces = []
    for contour in path.contours:
        piece = pathops.Path(contour)
        piece.stroke(
            width,
            CAPS[attrs.get("strokeLinecap", "butt")],
            JOINS[attrs.get("strokeLinejoin", "miter")],
            float(attrs.get("strokeMiterlimit", 4)),
        )
        piece.convertConicsToQuads()  # Round caps and joins come out as conics.
        piece.simplify()
        pieces.append(piece)
    return union(pieces)


def union(paths):
    result = pathops.Path()
    for path in paths:
        result = pathops.op(result, path, pathops.PathOp.UNION)
    return result


def outline(member, elements, style, fill=None):
    """The icon as one filled outline, in grid units."""
    shapes = []
    for tag, attrs in elements:
        unknown = set(attrs) - KNOWN_ATTRS
        if unknown:
            raise ValueError(f"{member}: unsupported attributes {sorted(unknown)}")
        path = geometry(tag, attrs)
        width = float(attrs.get("strokeWidth", REGULAR_WIDTH))
        if style == "bold":
            width *= BOLD_WIDTH / REGULAR_WIDTH
        area = []
        # Colours are all currentColor except a stray #0A0A0A; a font has one.
        if attrs.get("fill", "none") != "none":
            area.append(filled(path, attrs))
        if attrs.get("stroke", "none") != "none":
            area.append(stroked(path, attrs, width))
        shapes.append((path, attrs, union(area)))

    if style in ("regular", "bold"):
        return union(shape for _, _, shape in shapes)
    if style not in ("solid", "knockout"):
        raise ValueError(f"{member}: unknown style {style!r}")
    if fill is None:
        fill = range(len(shapes)) if style == "solid" else [0]
    solid = union(
        union([shape, filled(path, attrs)])
        for i, (path, attrs, shape) in enumerate(shapes)
        if i in fill
    )
    rest = [shape for i, (_, _, shape) in enumerate(shapes) if i not in fill]
    if style == "solid":
        return union([solid, *rest])
    for cut in rest:
        solid = pathops.op(solid, cut, pathops.PathOp.DIFFERENCE)
    return solid


def glyph(path):
    """A TrueType glyph: y flipped up, scaled to the em, outer contours clockwise."""
    scale = SCALE * OPTICAL_SCALE
    shift = UPM / 2 * (1 - OPTICAL_SCALE)  # Keeps the grid centre in place.
    path = path.transform(scale, 0, 0, -scale, shift, UPM - shift)
    path.convertConicsToQuads()

    def draw(reverse):
        pen = TTGlyphPen(None)
        path.draw(Cu2QuPen(pen, max_err=1.0, reverse_direction=reverse))
        return pen.glyph()

    result = draw(reverse=False)
    area = AreaPen()
    result.draw(area, None)
    if area.value > 0:  # Counter-clockwise outer contours; TrueType wants clockwise.
        result = draw(reverse=True)
    return result


def build_font(entries, icons):
    names = [".notdef"]
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    cmap = {}
    for index, entry in enumerate(entries):
        member, icon, style = entry["member"], entry["icon"], entry["style"]
        if icon not in icons:
            raise ValueError(f"{member}: no Hugeicons icon named {icon!r}")
        name = f"djl_{member}"
        names.append(name)
        omit = entry.get("omit", [])
        elements = [e for i, e in enumerate(icons[icon]) if i not in omit]
        shape = outline(member, elements, style, entry.get("fill"))
        if "dy" in entry:
            shape = shape.transform(1, 0, 0, 1, 0, entry["dy"])
        glyphs[name] = glyph(shape)
        cmap[FIRST_CODEPOINT + index] = name

    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(names)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphs)
    glyf = fb.font["glyf"]
    metrics = {}
    for name in names:
        g = glyf[name]
        g.recalcBounds(glyf)
        metrics[name] = (UPM, getattr(g, "xMin", 0))
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=UPM, descent=0, lineGap=0)
    fb.setupNameTable(
        {
            "familyName": FAMILY,
            "styleName": "Regular",
            "uniqueFontIdentifier": f"{FAMILY}-Regular",
            "fullName": FAMILY,
            "psName": f"{FAMILY}-Regular",
            "version": "Version 1.000",
            "copyright": "Glyphs from Hugeicons (https://hugeicons.com), MIT License, Copyright (c) 2024 Halal Labs",
        }
    )
    fb.setupOS2(
        version=4,
        sTypoAscender=UPM,
        sTypoDescender=0,
        sTypoLineGap=0,
        usWinAscent=UPM,
        usWinDescent=0,
        fsSelection=0x40 | 0x80,  # REGULAR, USE_TYPO_METRICS
        achVendID="DJL ",
    )
    fb.setupPost()
    fb.updateHead(created=TIMESTAMP, modified=TIMESTAMP)
    fb.font.recalcTimestamp = False
    return fb.font


def update_dart(entries):
    """Points each DjlIcons member at its glyph; comments and grouping stay."""
    source = DART_FILE.read_text()
    codepoints = {e["member"]: FIRST_CODEPOINT + i for i, e in enumerate(entries)}
    seen = set()

    def replace(match):
        member = match.group(1)
        if member not in codepoints:
            raise ValueError(f"djl_icons.dart member {member} is not in the map")
        seen.add(member)
        return (
            f"static const IconData {member} = "
            f"IconData(0x{codepoints[member]:X}, fontFamily: _family);"
        )

    source = re.sub(r"static const IconData (\w+)\s*=\s*[^;]*;", replace, source)
    missing = set(codepoints) - seen
    if missing:
        raise ValueError(f"map members missing from djl_icons.dart: {sorted(missing)}")
    DART_FILE.write_text(source)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--hugeicons",
        help="unpacked hugeicons 4.4.0 pub package (default: download it)",
    )
    args = parser.parse_args()

    entries = json.loads(MAP_FILE.read_text())
    members = [e["member"] for e in entries]
    if len(set(members)) != len(members):
        sys.exit("duplicate member in djl_icons_map.json")

    icons = {**load_hugeicons(args.hugeicons), **load_custom()}
    font = build_font(entries, icons)
    FONT_FILE.parent.mkdir(parents=True, exist_ok=True)
    font.save(FONT_FILE)
    update_dart(entries)
    print(f"{len(entries)} glyphs -> {FONT_FILE.relative_to(APP)}")


if __name__ == "__main__":
    main()
