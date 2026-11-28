import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../features/settings/domain/appearance.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';
import '../design/djl_tokens.dart';
import 'djl_control_surface.dart';

final _nativeGlassOverlays = Expando<ValueNotifier<int>>();

// UIKit planes must stay absent until a covering Flutter overlay has completed.
ValueNotifier<int> djlNativeGlassOverlays(NavigatorState navigator) =>
    _nativeGlassOverlays[navigator] ??= ValueNotifier(0);

/// Liquid glass is drawn by `liquid_glass_widgets` on every platform, so
/// the setting is always offered (web aside).
Future<bool> supportsLiquidGlass() async => !kIsWeb;

class DjlGlassSurface extends StatefulWidget {
  const DjlGlassSurface({
    super.key,
    required this.child,
    this.radius = 26,
    this.useNativeView = true,
  }) : _menu = false;

  const DjlGlassSurface.menu({super.key, required this.child, this.radius = 34})
    : useNativeView = true,
      _menu = true;

  final Widget child;
  final double radius;
  // Repeated scrolling surfaces can stay in Flutter's compositor.
  final bool useNativeView;
  final bool _menu;

  @override
  State<DjlGlassSurface> createState() => _DjlGlassSurfaceState();
}

class _DjlGlassSurfaceState extends State<DjlGlassSurface> {
  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dark = theme.brightness == Brightness.dark;
    final colors = DjlColors.of(context);
    final enabled =
        (theme.extension<DjlAppearance>()?.liquidGlass ?? true) &&
        !MediaQuery.highContrastOf(context);
    final shape = RoundedSuperellipseBorder(
      borderRadius: BorderRadius.circular(widget.radius),
      side: BorderSide(
        color: enabled
            ? (dark ? Colors.white : Colors.black).withValues(
                alpha: dark ? .14 : .10,
              )
            : (dark ? colors.hairline : Colors.black.withValues(alpha: .07)),
        width: .8,
      ),
    );
    final shadows = [
      BoxShadow(
        color: Colors.black.withValues(
          alpha: dark ? (widget._menu ? .45 : .3) : (widget._menu ? .12 : .06),
        ),
        blurRadius: widget._menu ? 32 : 20,
        offset: Offset(0, widget._menu ? 12 : 6),
      ),
    ];
    Widget content = Material(
      type: MaterialType.transparency,
      shape: shape,
      child: widget.child,
    );
    // Always present, so the child never remounts on theme or glass.
    content = CustomPaint(
      painter: enabled && !dark ? DjlGlassBody(shape) : null,
      foregroundPainter: enabled && !dark ? DjlRimLight(shape) : null,
      child: content,
    );
    // Same tree with glass on or off; glass is drawn behind the content,
    // so fields inside keep focus and the keyboard.
    return DecoratedBox(
      decoration: ShapeDecoration(
        color: enabled ? null : (dark ? colors.surfaceRaised : colors.surface),
        shape: shape,
        shadows: shadows,
      ),
      child: DjlGlassBacking(
        glass: enabled,
        shape: LiquidRoundedSuperellipse(borderRadius: widget.radius),
        settings: djlGlassSettings(
          dark,
          strength: widget._menu ? (dark ? 1.6 : 1.2) : 1,
        ),
        child: content,
      ),
    );
  }
}
