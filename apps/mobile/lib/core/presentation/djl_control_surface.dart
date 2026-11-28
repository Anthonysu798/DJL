import 'package:flutter/material.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';
import '../../features/settings/domain/appearance.dart';
import '../design/djl_tokens.dart';

/// The one surface every resting control sits on.
///
/// With Liquid Glass on (the default) it is real liquid glass from
/// `liquid_glass_widgets`: in light, white frosted glass with a bright rim
/// highlight and a soft floating shadow, like iOS; in dark, smoky glass.
/// With Liquid Glass off it is white paper in light and raised charcoal in
/// dark.
class DjlControlSurface extends StatelessWidget {
  const DjlControlSurface({
    super.key,
    required this.child,
    this.shape = const StadiumBorder(),
    this.clear = false,
  }) : glass = true;

  /// A content card: the same clear glass with a rounded-rectangle shape,
  /// solid paper when Liquid Glass is off.
  const DjlControlSurface.card({
    super.key,
    required this.child,
    this.shape = const RoundedRectangleBorder(
      borderRadius: BorderRadius.all(Radius.circular(18)),
    ),
  }) : glass = true,
       clear = false;

  final Widget child;
  final OutlinedBorder shape;
  final bool glass;

  /// Clearer glass for chrome that floats over content (the tab bar): a
  /// light blur, almost no tint and a brighter rim, so the page reads
  /// through it.
  final bool clear;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final glass =
        this.glass &&
        DjlAppearance.of(context).liquidGlass &&
        !MediaQuery.highContrastOf(context);
    final rim = shape.copyWith(
      side: BorderSide(
        color: glass
            ? (dark ? Colors.white : Colors.black).withValues(
                alpha: clear ? (dark ? .22 : .14) : (dark ? .14 : .10),
              )
            : (dark ? colors.hairline : Colors.black.withValues(alpha: .07)),
        width: .8,
      ),
    );
    Widget material = Material(
      type: glass ? MaterialType.transparency : MaterialType.canvas,
      color: glass ? null : (dark ? colors.surfaceRaised : colors.surface),
      shape: rim,
      clipBehavior: Clip.antiAlias,
      child: child,
    );
    // Always present, so switching theme or glass never remounts the
    // child (a text field would lose its draft and keyboard).
    material = CustomPaint(
      painter: glass && !dark ? DjlGlassBody(shape) : null,
      foregroundPainter: glass && !dark ? DjlRimLight(shape) : null,
      child: material,
    );
    final shadows = dark ? null : djlFloatShadows;
    return DecoratedBox(
      decoration: ShapeDecoration(shape: shape, shadows: shadows),
      child: DjlGlassBacking(
        glass: glass,
        shape: djlLiquidShape(shape),
        settings: clear ? djlClearGlassSettings(dark) : djlGlassSettings(dark),
        child: material,
      ),
    );
  }
}

/// Draws liquid glass *behind* [child] instead of around it.
///
/// The child keeps the same place in the tree whether glass is on or off,
/// and whatever the glass layer does internally (it swaps layers as sizes
/// change), so text fields inside never lose focus, selection or the
/// keyboard.
class DjlGlassBacking extends StatelessWidget {
  const DjlGlassBacking({
    super.key,
    required this.glass,
    required this.shape,
    required this.settings,
    required this.child,
    this.clip,
  });
  final bool glass;
  final LiquidShape shape;
  final LiquidGlassSettings settings;
  final Widget child;

  /// An outline the glass is clipped to, when the glass shape alone cannot
  /// draw it (a sheet rounded only at the top).
  final BorderRadius? clip;

  @override
  Widget build(BuildContext context) {
    Widget backing = glass
        ? GlassContainer(
            useOwnLayer: true,
            quality: GlassQuality.standard,
            shape: shape,
            settings: settings,
            child: const SizedBox.expand(),
          )
        : const SizedBox.expand();
    if (glass && clip != null) {
      backing = ClipRRect(borderRadius: clip!, child: backing);
    }
    // Passthrough: the content is sized exactly as it would be without the
    // glass, so a fixed-size button stays filled and centred.
    return Stack(
      fit: StackFit.passthrough,
      children: [
        Positioned.fill(child: IgnorePointer(child: backing)),
        child,
      ],
    );
  }
}

/// The app's liquid glass: neutral (no colour cast, no rainbow fringe), a
/// light white wash in light mode and a smoky one in dark.
LiquidGlassSettings djlGlassSettings(bool dark, {double strength = 1}) => dark
    ? LiquidGlassSettings(
        // Clear smoky glass: a little blur and tint, a lit rim.
        glassColor: Colors.white.withValues(alpha: .05 * strength),
        thickness: 20,
        blur: 2.5,
        chromaticAberration: 0,
        saturation: 1,
        lightIntensity: .7,
        ambientStrength: .03,
        refractiveIndex: 1.2,
        glowIntensity: 0,
      )
    // Light: iOS-style frosted glass. An even white veil keeps it white,
    // not grey; a little frost; thick enough to bend what scrolls under it;
    // and a bright, crisp rim highlight.
    : LiquidGlassSettings(
        glassColor: Colors.white.withValues(alpha: .18 * strength),
        whitenStrength: (.45 * strength).clamp(0, 1),
        thickness: 28,
        blur: 9,
        chromaticAberration: .01,
        saturation: 1.3,
        lightIntensity: 1.1,
        ambientStrength: 0,
        refractiveIndex: 1.3,
        glowIntensity: 1.2,
        specularSharpness: GlassSpecularSharpness.sharp,
        shadowElevation: 0,
      );

/// Clear liquid glass: the page shows through sharply, bent at the edges
/// and lit along the rim, with only a breath of blur and tint.
LiquidGlassSettings djlClearGlassSettings(bool dark) => dark
    ? LiquidGlassSettings(
        glassColor: Colors.white.withValues(alpha: .03),
        thickness: 24,
        blur: 1.5,
        chromaticAberration: 0,
        saturation: 1,
        lightIntensity: .8,
        ambientStrength: .02,
        refractiveIndex: 1.25,
        glowIntensity: 0,
      )
    // Light: the clearest glass, for the tab bar and toggles. Strong
    // bending and a faint colour fringe at the rim, like a real lens.
    : LiquidGlassSettings(
        glassColor: Colors.white.withValues(alpha: .16),
        whitenStrength: .45,
        thickness: 32,
        blur: 6,
        chromaticAberration: .03,
        saturation: 1.4,
        lightIntensity: 1.2,
        ambientStrength: 0,
        refractiveIndex: 1.4,
        glowIntensity: 1.4,
        specularSharpness: GlassSpecularSharpness.sharp,
        shadowElevation: 0,
      );

/// Glass for pop-up menus: clearer than a sheet, with a little more frost
/// and tint than the tab bar so rows stay easy to read over any page.
LiquidGlassSettings djlMenuGlassSettings(bool dark) => dark
    ? LiquidGlassSettings(
        glassColor: Colors.white.withValues(alpha: .07),
        thickness: 26,
        blur: 5,
        chromaticAberration: 0,
        saturation: 1,
        lightIntensity: .85,
        ambientStrength: .03,
        refractiveIndex: 1.25,
        glowIntensity: 0,
      )
    // Light: frosted glass, whiter and blurrier so rows stay crisp.
    : LiquidGlassSettings(
        glassColor: Colors.white.withValues(alpha: .26),
        whitenStrength: .7,
        thickness: 28,
        blur: 14,
        chromaticAberration: .01,
        saturation: 1.3,
        lightIntensity: 1.1,
        ambientStrength: 0,
        refractiveIndex: 1.3,
        glowIntensity: 1.2,
        specularSharpness: GlassSpecularSharpness.sharp,
        shadowElevation: 0,
      );

/// The light-mode shadow under floating glass: a wide, soft ambient shadow
/// for lift and a tight key shadow for a crisp edge.
const djlFloatShadows = [
  BoxShadow(color: Color(0x1a000000), blurRadius: 32, offset: Offset(0, 14)),
  BoxShadow(color: Color(0x10000000), blurRadius: 6, offset: Offset(0, 2)),
];

/// The bright rim of light-mode glass: a thin highlight just inside the
/// edge, brightest at the top left and again at the bottom right, the way
/// light catches the bevel of a glass lens.
class DjlRimLight extends CustomPainter {
  const DjlRimLight(this.shape);
  final ShapeBorder shape;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final path = shape.getOuterPath(rect.deflate(1));
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0xffffffff),
            Color(0x66ffffff),
            Color(0x14ffffff),
            Color(0xb3ffffff),
          ],
          stops: [0, .35, .6, 1],
        ).createShader(rect),
    );
  }

  @override
  bool shouldRepaint(DjlRimLight oldDelegate) => oldDelegate.shape != shape;
}

/// The body of light-mode frosted glass, under the content: milky white at
/// the top easing to a cool, faintly darker base, with a soft inner shade
/// along the bottom, so the glass reads as a solid lens on a white page.
class DjlGlassBody extends CustomPainter {
  const DjlGlassBody(this.shape);
  final ShapeBorder shape;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final path = shape.getOuterPath(rect);
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0x59ffffff), Color(0x26f4f6f9), Color(0x38e6e9ee)],
          stops: [0, .55, 1],
        ).createShader(rect),
    );
    // A soft shade inside the lower edge, like light passing through a
    // thick lens.
    canvas.save();
    canvas.clipPath(path);
    canvas.drawPath(
      path.shift(const Offset(0, -2)),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 6
        ..color = const Color(0x0d000000)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(DjlGlassBody oldDelegate) => oldDelegate.shape != shape;
}

/// The liquid shape matching a Flutter border, so glass and ink share one
/// outline.
LiquidShape djlLiquidShape(OutlinedBorder shape) => switch (shape) {
  CircleBorder() => const LiquidOval(),
  RoundedRectangleBorder(:final borderRadius) ||
  RoundedSuperellipseBorder(:final borderRadius) => LiquidRoundedSuperellipse(
    borderRadius: borderRadius.resolve(TextDirection.ltr).topLeft.x,
  ),
  _ => const LiquidRoundedSuperellipse(borderRadius: 999),
};

/// The fill for small icon tiles inside a card: one step off the card in
/// either theme, so the tile reads on white and on charcoal alike.
Color djlTileColor(BuildContext context) {
  final colors = DjlColors.of(context);
  return Theme.of(context).brightness == Brightness.dark
      ? colors.surfaceSunken
      : colors.surface;
}

/// The lens under a selected tab or segment: a faint ink pill in dark; in
/// light, a small piece of clear glass that bends the bar under it, with a
/// bright rim and a soft shadow, like the iOS tab bar.
class DjlLens extends StatelessWidget {
  const DjlLens({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    const shape = StadiumBorder();
    if (dark) {
      return DecoratedBox(
        decoration: ShapeDecoration(
          color: colors.ink.withValues(alpha: .12),
          shape: shape,
        ),
      );
    }
    final glass =
        DjlAppearance.of(context).liquidGlass &&
        !MediaQuery.highContrastOf(context);
    return DecoratedBox(
      decoration: ShapeDecoration(
        color: glass ? Colors.white.withValues(alpha: .35) : colors.surface,
        shape: StadiumBorder(
          side: BorderSide(
            color: Colors.black.withValues(alpha: .10),
            width: .8,
          ),
        ),
        shadows: const [
          BoxShadow(
            color: Color(0x14000000),
            blurRadius: 12,
            offset: Offset(0, 3),
          ),
        ],
      ),
      child: DjlGlassBacking(
        glass: glass,
        shape: djlLiquidShape(shape),
        settings: djlClearGlassSettings(false),
        child: CustomPaint(
          painter: glass ? const DjlGlassBody(shape) : null,
          foregroundPainter: glass ? const DjlRimLight(shape) : null,
          child: const SizedBox.expand(),
        ),
      ),
    );
  }
}

/// The page behind cards: a soft wash at the top that fades into the plain
/// surface, so white cards visibly rest on it. Cool grey in light, charcoal
/// in dark; no colour beyond the neutrals.
class DjlAmbientBackground extends StatelessWidget {
  const DjlAmbientBackground({super.key, required this.child});
  final Widget child;

  /// The colour at the very top of the wash, for fades that sit over it.
  static Color topColor(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark
      ? const Color(0xff141414)
      : DjlColors.of(context).canvas;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final top = topColor(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.canvas,
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [top, colors.canvas],
          stops: const [0, .42],
        ),
      ),
      child: child,
    );
  }
}

/// A larger floating glass panel for menus, popovers and sheets: thicker
/// glass with a stronger wash so text on it stays crisp, over a soft
/// shadow. Solid when Liquid Glass is off.
class DjlGlassPanel extends StatelessWidget {
  const DjlGlassPanel({
    super.key,
    required this.child,
    this.radius = 22,
    this.topOnly = false,
    this.clear = false,
  });
  final Widget child;
  final double radius;

  /// Clear glass for menus that pop over the page: the content behind
  /// stays visible, bent at the rim, with just enough frost to read on.
  final bool clear;

  /// Round only the top corners, for sheets that rise from the bottom.
  final bool topOnly;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final glass =
        DjlAppearance.of(context).liquidGlass &&
        !MediaQuery.highContrastOf(context);
    final corners = topOnly
        ? BorderRadius.vertical(top: Radius.circular(radius))
        : BorderRadius.circular(radius);
    final shape = RoundedSuperellipseBorder(
      borderRadius: corners,
      side: BorderSide(
        color: glass
            ? (dark ? Colors.white : Colors.black).withValues(
                alpha: clear ? (dark ? .24 : .12) : (dark ? .14 : .10),
              )
            : (dark ? colors.hairline : Colors.black.withValues(alpha: .07)),
        width: .8,
      ),
    );
    final shadow = BoxShadow(
      color: Colors.black.withValues(alpha: dark ? .45 : .12),
      blurRadius: 32,
      offset: const Offset(0, 12),
    );
    Widget content = Material(
      type: MaterialType.transparency,
      shape: shape,
      clipBehavior: Clip.antiAlias,
      child: child,
    );
    content = CustomPaint(
      painter: glass && !dark ? DjlGlassBody(shape) : null,
      foregroundPainter: glass && !dark ? DjlRimLight(shape) : null,
      child: content,
    );
    // Same tree with glass on or off; glass is drawn behind the content.
    return DecoratedBox(
      decoration: ShapeDecoration(
        color: glass ? null : (dark ? colors.surfaceRaised : colors.surface),
        shape: shape,
        shadows: [shadow],
      ),
      child: DjlGlassBacking(
        glass: glass,
        // Glass shapes round every corner alike, so a sheet's top-only
        // outline comes from a clip over square glass.
        shape: topOnly
            ? const LiquidRoundedRectangle(borderRadius: 0)
            : LiquidRoundedSuperellipse(borderRadius: radius),
        clip: topOnly ? corners : null,
        settings: clear
            ? djlMenuGlassSettings(dark)
            : djlGlassSettings(dark, strength: dark ? 1.6 : 1.2),
        child: content,
      ),
    );
  }
}
