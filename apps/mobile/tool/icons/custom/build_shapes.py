#!/usr/bin/env python3
"""Draws the custom tab icons whose shapes need boolean operations.

  group.svg, group-fill.svg   Groups: two buddies (the Buddies icon's shape),
                              the front one overlapping the back one with a
                              small gap.
  chats.svg, chats-fill.svg   Chats: a soft, tilted speech bubble with three
                              typing dots.
  attention.svg, -fill.svg    Attention: a round bell with a buddy's eyes.
  settings.svg, -fill.svg     Settings: a soft gear with a buddy's eyes.

Gaps, tails and cut-out eyes or dots are boolean operations, so this writes
them as plain filled outlines the icon font builder can read. the tab icons
in lib/features/bots/presentation/live_tab_icon.dart draw the
same shapes live. Run from apps/mobile with the same venv as
build_icon_font.py, then run that.
"""
import sys, math
sys.path.insert(0, 'tool/icons')  # build_icon_font
import build_icon_font as b
import pathops
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.misc.transform import Transform

STROKE, GAP = 1.5, 1.3
def rot(path, deg, cx, cy):
    t = Transform().translate(cx, cy).rotate(math.radians(deg)).translate(-cx, -cy)
    return path.transform(*t)
def body(cx, cy, w, h, r, tilt):
    return rot(b.rect_path(cx - w/2, cy - h/2, w, h, r, r), tilt, cx, cy)
def pill(cx, cy, w, h, tilt):
    return rot(b.rect_path(cx - w/2, cy - h/2, w, h, w/2, w/2), tilt, cx, cy)
def stroke(path, width):
    p = pathops.Path(path); p.stroke(width, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4)
    p.convertConicsToQuads(); p.simplify(); return p
def op(a, c, kind): return pathops.op(a, c, kind)
U, D = pathops.PathOp.UNION, pathops.PathOp.DIFFERENCE

# Back buddy (small, behind, up right) then front buddy (big, down left).
back = body(17.3, 7.4, 9.6, 9.0, 4.0, 12)
back_eyes = b.union([pill(17.2, 7.0, 1.7, 3.1, 4), pill(19.5, 7.5, 1.7, 3.1, 4)])
front = body(9.3, 14.9, 13.0, 12.2, 5.2, -8)
front_eyes = b.union([pill(8.3, 14.2, 2.1, 4.1, -14), pill(11.7, 13.7, 2.1, 4.1, -14)])
gap = op(stroke(front, STROKE + 2 * GAP), front, U)

regular = b.union([
    op(op(stroke(back, STROKE), back_eyes, U), gap, D),
    stroke(front, STROKE),
    front_eyes,
])
solid = b.union([
    op(op(op(stroke(back, STROKE), back, U), back_eyes, D), gap, D),
    op(op(stroke(front, STROKE), front, U), front_eyes, D),
])
# Chats: a bubble with a tail at the bottom left and three dots, drawn about
# its own centre and then tilted into place.
BUBBLE_CENTRE, BUBBLE_TILT = (12, 11.2), -6
def placed(path):
    cx, cy = BUBBLE_CENTRE
    t = Transform().translate(cx, cy).rotate(math.radians(BUBBLE_TILT))
    return path.transform(*t)
def tail():
    p = pathops.Path()
    p.moveTo(-5.6, 4.2); p.lineTo(-6.9, 9.2)
    p.quadTo(-7.0, 9.9, -6.3, 9.6); p.lineTo(-0.8, 6.6); p.close()
    return p
bubble = placed(op(b.rect_path(-8.5, -7, 17, 14, 6, 6), tail(), U))
dots = placed(b.union([b.ellipse_path(x, 0, 1.3, 1.3) for x in (-3.8, 0, 3.8)]))
chats = op(stroke(bubble, STROKE), dots, U)
chats_solid = op(op(stroke(bubble, STROKE), bubble, U), dots, D)

# Attention: a bell drawn about its own centre, then tilted into place.
BELL_CENTRE, BELL_TILT = (12, 11.3), -8
def bell_body():
    p = pathops.Path()
    p.moveTo(-7.6, 4.3)
    p.cubicTo(-6.0, 3.3, -5.3, 2.0, -5.3, 0.0); p.lineTo(-5.3, -1.6)
    p.cubicTo(-5.3, -5.0, -3.0, -7.3, 0, -7.3)
    p.cubicTo(3.0, -7.3, 5.3, -5.0, 5.3, -1.6); p.lineTo(5.3, 0.0)
    p.cubicTo(5.3, 2.0, 6.0, 3.3, 7.6, 4.3)
    p.quadTo(8.2, 5.3, 7.2, 5.3); p.lineTo(-7.2, 5.3)
    p.quadTo(-8.2, 5.3, -7.6, 4.3); p.close()
    return p
def bell_place(path):
    cx, cy = BELL_CENTRE
    return path.transform(*Transform().translate(cx, cy).rotate(math.radians(BELL_TILT)))
bell = bell_place(bell_body())
clapper = bell_place(b.ellipse_path(0, 7.6, 1.9, 1.15))
bell_eyes = bell_place(b.union([pill(-1.9, -1.6, 2.0, 3.8, -6), pill(1.9, -1.6, 2.0, 3.8, -6)]))
attention = b.union([stroke(bell, STROKE), clapper, bell_eyes])
attention_solid = b.union([op(op(stroke(bell, STROKE), bell, U), bell_eyes, D), clapper])

# Settings: a gear with eight soft teeth, r(a) = base + amp * tanh(k cos 6a).
GEAR = dict(cx=12, cy=12, base=7.1, amp=1.15, k=3.2, teeth=8, tilt=8)
def gear_path(g=GEAR, steps=240):
    p = pathops.Path()
    for i in range(steps):
        a = 2 * math.pi * i / steps
        r = g['base'] + g['amp'] * math.tanh(g['k'] * math.cos(g['teeth'] * a)) / math.tanh(g['k'])
        a += math.radians(g['tilt'])
        x, y = g['cx'] + r * math.cos(a), g['cy'] + r * math.sin(a)
        p.moveTo(x, y) if i == 0 else p.lineTo(x, y)
    p.close(); return p
gear = gear_path()
gear_eyes = b.union([pill(10.3, 12.1, 2.0, 3.8, -8), pill(13.7, 11.7, 2.0, 3.8, -8)])
settings = b.union([stroke(gear, STROKE), gear_eyes])
settings_solid = op(op(stroke(gear, STROKE), gear, U), gear_eyes, D)

def svg(path, note):
    pen = SVGPathPen(None); path.draw(pen)
    return (f'<!-- {note} Written by build_shapes.py; edit that, not this. -->\n'
            '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">\n'
            f'  <path d="{pen.getCommands()}" fill="currentColor"/>\n</svg>\n')
open('tool/icons/custom/group.svg', 'w').write(svg(regular, 'Groups, outlined.'))
open('tool/icons/custom/group-fill.svg', 'w').write(svg(solid, 'Groups, selected: solid with the eyes cut out.'))
open('tool/icons/custom/chats.svg', 'w').write(svg(chats, 'Chats, outlined.'))
open('tool/icons/custom/chats-fill.svg', 'w').write(svg(chats_solid, 'Chats, selected: solid with the dots cut out.'))
for name, path, note in [
    ('attention', attention, 'Attention, outlined.'),
    ('attention-fill', attention_solid, 'Attention, selected: solid with the eyes cut out.'),
    ('settings', settings, 'Settings, outlined.'),
    ('settings-fill', settings_solid, 'Settings, selected: solid with the eyes cut out.'),
]:
    open(f'tool/icons/custom/{name}.svg', 'w').write(svg(path, note))
