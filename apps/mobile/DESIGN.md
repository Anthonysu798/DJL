# DJL Flutter design

DJL on the phone is a companion to a paired desktop and to DJL Cloud, used by people who are not
developers. See `PRODUCT.md` for who it is for and why. This file is how it looks.

## Colour

Light is pure white: every surface is `#FFFFFF`, with no off-white or grey fills anywhere. Raised
things (cards, bubbles, fields, menus, floating controls) are told apart from the page by a fine
cool line (`hairline`) and, when they float, one faint cool shadow (`djlFloatShadows`,
`djlPanelShadow`), never by a grey fill. Secondary text and lines lean cool, like iOS labels.
One accent, DJL blue, and its soft tint carry state: the person's own chat bubble, selected and
pressed fills, the selected tab, the caret and text selection. iOS green (`go`) stays for switches
and the main button. Dark is black with neutral grays and is unchanged. Agent brand marks
(`AgentAvatar`) are the only other colour. Nothing is red: a problem or a destructive action is
said in words, in ink.

All colours come from `DjlColors` in `lib/core/design/djl_tokens.dart`:

| Token           | Light       | Use                                                                    |
| --------------- | ----------- | ---------------------------------------------------------------------- |
| `ink` / `onInk` | `#0A0A0A`   | Primary text, filled buttons, and what sits on them                    |
| `inkMuted`      | `#535B6B`   | Secondary text. Passes AA on white and on `accentSoft`                 |
| `inkFaint`      | `#8A93A4`   | Placeholder glyphs and disabled controls. Not body text                |
| `surface`       | `#FFFFFF`   | The page                                                               |
| `surfaceRaised` | `#FFFFFF`   | Agent bubbles, grouped rows, inputs, quiet buttons: pair with `raisedSide` |
| `surfaceSunken` | `#EEF4FF`   | Pressed and selected fills (the soft blue in light)                    |
| `hairline`      | `#DDE3EC`   | Dividers, edges of raised things, avatar rings                         |
| `accent`        | `#1F6FEB`   | DJL blue: caret, selection. AA as text on white and under white text   |
| `accentSoft`    | `#EEF4FF`   | The person's own bubble, the selected tab                              |
| `go`            | `#34C759`   | Switches that are on, the main button                                  |
| `danger`        | ink         | Destructive actions; ink, never red                                    |

Helpers keep light white and dark unchanged: `raisedSide` (a fine line around a raised fill in
light, none in dark), `tint(alpha)` (a quiet state fill: soft blue in light, ink at `alpha` in
dark) and `line(alpha)` (a divider: `hairline` in light, ink at `alpha` in dark). Use them instead
of `ink.withValues(alpha: …)`, which reads grey on white.

`lib/app/djl_theme.dart` maps every Material colour role onto these tokens, so a widget that reads
`Theme.of(context).colorScheme` is already on the palette. Do not write `Color(0x…)`, `Colors.blue`
or `CupertinoColors.*` in feature code.

## Shape, space, motion

- Radii: `DjlRadius.sm` 10 (chips, thumbnails), `md` 16 (rows, inputs), `lg` 24 (sheets, bubbles,
  floating glass), `pill` (buttons).
- Spacing: the 4-point `DjlSpace` scale. Page gutter is `DjlSpace.page`.
- Motion: 150 to 250 ms with `DjlMotion.curve`, for state changes only. Use `DjlMotion.of(context)`
  so Reduce Motion turns it off.

## Type

One family: the system face on iOS, bundled Geist on Android (the Font setting can override it).
Sizes come from the theme's text styles; hierarchy is weight and size, not colour. Cupertino
widgets fall back to Roboto on Android unless told the family, so `djlTheme` passes it to the
Cupertino text theme and `settingsTextStyle` names it explicitly.

## Icons

One family, Hugeicons (stroke rounded), reached only through `DjlIcons` in
`lib/core/design/djl_icons.dart`. Screens name what an icon means (`DjlIcons.send`); the glyph set
is chosen in that one file. Do not use `Icons.*` or `CupertinoIcons.*` in feature code.

The glyphs live in a font, `assets/fonts/DjlIcons.ttf`, so members stay plain `IconData`. To add or
change one, edit `tool/icons/djl_icons_map.json` and rerun `tool/icons/build_icon_font.py` (see its
header). Selected states use the `bold` style, a heavier stroke of the same icon.

## Glass

Two widgets own glass, and both become a solid raised surface when the Liquid Glass setting is off.
In light the glass body is solid white with a `hairline` edge, so floating controls read as white
on the white page, never grey:

- `DjlGlassSurface`: native Liquid Glass on iOS 26, `DjlFrosted` everywhere else.
- `DjlFrosted` (`lib/core/presentation/djl_frosted.dart`): a blur of what is behind, a translucent
  fill that is brighter at the top, and a fine edge. Pass `blur: false` for controls on a still
  background, where a blur shows nothing and costs a pass every frame.

Every menu and picker opens through `showDjlGlassMenu`, `showDjlGlassEntries` or
`DjlGlassMenuButton` (`djl_glass_menu.dart`): a frosted panel that grows from its button over a
softly blurred page. Do not use `PopupMenuButton` or `showMenu` directly.

Buttons that float are `DjlGlassIconButton` (round), `DjlGlassBackButton` (top left of a page that
has no bar) and `DjlGlassPillButton` (text; `prominent` fills it with ink for the one main action).
Pages scroll edge to edge under the status bar with a fade, not a solid bar.

## What the phone shows

The phone shows what an agent says, not how it got there. Reasoning, commands, file edits and tool
steps stay on the desktop; while an agent works the phone shows one quiet status. Prompts that need
an answer (approvals, questions, reviews) are always shown.

In a group chat, each agent has its avatar and name above a `surfaceRaised` bubble, and a reply is
drawn as it is written. Live text and the finished reply use the same widget, so nothing reflows
when a reply settles.

## Pairing

Pairing should be legible at a glance, with one primary action and direct instructions that point
to the desktop's Remote settings. It uses one labeled field for typing, pasting or autofill. Keep
error guidance and dismiss actions in the scrollable dialog at narrow widths or with large text,
respect reduced motion, and preserve the code draft when opening relay settings. A build without a
compiled relay address uses DJL Cloud's relay, so nobody is asked for one.
