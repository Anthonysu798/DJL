import 'package:flutter/gestures.dart';
import '../../../core/design/djl_haptics.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../l10n/l10n.dart';

/// The drawer owns the leading edge on these routes; ordinary route Back is
/// still handled by the Navigator and the page's draft/subagent PopScope.
///
/// A chat rises a little and fades in over the page that opened it, which
/// stays still (no sideways slide); it sinks back the same way. No motion
/// when the system asks for reduced motion.
class DesktopPhoneRoute<T> extends PageRoute<T> {
  DesktopPhoneRoute({required this.builder, this.fade = false});
  final WidgetBuilder builder;

  /// Only cross-fade, no rise: for a chat started from the home composer,
  /// where the two pages look alike and the composer itself flies into
  /// place (see [DesktopComposerHero]).
  final bool fade;

  @override
  bool get popGestureEnabled => false;
  @override
  bool get maintainState => true;
  @override
  Color? get barrierColor => null;
  @override
  String? get barrierLabel => null;
  @override
  Duration get transitionDuration => Duration(milliseconds: fade ? 340 : 420);
  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 300);

  @override
  Widget buildPage(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
  ) => builder(context);

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    if (MediaQuery.disableAnimationsOf(context)) return child;
    if (fade) {
      return FadeTransition(
        opacity: CurvedAnimation(
          parent: animation,
          curve: Curves.easeOutCubic,
          reverseCurve: Curves.easeInCubic,
        ),
        child: child,
      );
    }
    final motion = CurvedAnimation(
      parent: animation,
      curve: Curves.easeOutQuint,
      reverseCurve: Curves.easeInCubic,
    );
    final appear = CurvedAnimation(
      parent: animation,
      curve: const Interval(0, .55, curve: Curves.easeOut),
      reverseCurve: const Interval(.2, 1, curve: Curves.easeIn),
    );
    return FadeTransition(
      opacity: appear,
      child: SlideTransition(
        position: Tween(
          begin: const Offset(0, .045),
          end: Offset.zero,
        ).animate(motion),
        child: ScaleTransition(
          scale: Tween(begin: .97, end: 1.0).animate(motion),
          child: child,
        ),
      ),
    );
  }
}

class DesktopPhoneDrawer extends StatefulWidget {
  const DesktopPhoneDrawer({
    super.key,
    required this.menu,
    required this.child,
    this.onChanged,
    this.handlesBack = true,
  });
  final Widget menu, child;
  final ValueChanged<bool>? onChanged;
  final bool handlesBack;
  @override
  State<DesktopPhoneDrawer> createState() => DesktopPhoneDrawerState();
}

class DesktopPhoneDrawerState extends State<DesktopPhoneDrawer>
    with SingleTickerProviderStateMixin {
  late final _animation = AnimationController(vsync: this);
  static final _spring = SpringDescription.withDurationAndBounce(
    duration: const Duration(milliseconds: 480),
  );
  final _focus = FocusScopeNode();
  bool _open = false;
  bool get isOpen => _open;
  double _dragStart = 0;
  bool get _reduced => MediaQuery.disableAnimationsOf(context);

  void toggle() => _setOpen(!_open);
  void close() => _setOpen(false);
  void _setOpen(bool value, {double? velocity}) {
    FocusManager.instance.primaryFocus?.unfocus();
    if (value) _focus.requestFocus();
    if (_open != value) {
      setState(() => _open = value);
      widget.onChanged?.call(value);
      DjlHaptics.selection();
    }
    final target = value ? 1.0 : 0.0;
    if (_reduced) {
      _animation.value = target;
    } else {
      _animation.animateWith(
        ScrollSpringSimulation(
          _spring,
          _animation.value,
          target,
          velocity ?? _animation.velocity,
        ),
      );
    }
  }

  @override
  void dispose() {
    _focus.dispose();
    _animation.dispose();
    super.dispose();
  }

  Widget _dragSurface(Widget child, double width, {bool enabled = true}) =>
      RawGestureDetector(
        behavior: HitTestBehavior.translucent,
        gestures: {
          if (enabled)
            _DrawerDrag: GestureRecognizerFactoryWithHandlers<_DrawerDrag>(
              () => _DrawerDrag(),
              (drag) => drag
                ..onStart = () {
                  _animation.stop();
                  _dragStart = _animation.value;
                  FocusManager.instance.primaryFocus?.unfocus();
                }
                ..onCancel = () {
                  _setOpen(_open);
                }
                ..onUpdate = (dx) {
                  _animation.value = (_dragStart + dx / width).clamp(0, 1);
                }
                ..onEnd = (velocity) => _setOpen(
                  _animation.value * width + velocity * .2 > width * .45,
                  velocity: velocity / width,
                ),
            ),
        },
        child: child,
      );

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final dark = scheme.brightness == Brightness.dark;
    Widget panel = LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth * .7;
        return AnimatedBuilder(
          animation: _animation,
          builder: (context, _) {
            final progress = _animation.value;
            // The page keeps the display's own corner as it slides away.
            final radius = BorderRadius.circular(56 * progress);
            final shape = _DrawerPanelShape(borderRadius: radius);
            return _dragSurface(
              ClipRect(
                child: Stack(
                  children: [
                    // The menu's wash fills the whole screen, so the page's
                    // rounded corners open onto the same colour everywhere.
                    const Positioned.fill(
                      child: DjlAmbientBackground(child: SizedBox.expand()),
                    ),
                    Positioned(
                      left: _reduced ? 0 : -18 * (1 - progress),
                      top: 0,
                      bottom: 0,
                      width: width,
                      child: Offstage(
                        offstage: progress == 0,
                        child: ExcludeSemantics(
                          excluding: !_open,
                          child: IgnorePointer(
                            ignoring: !_open,
                            child: widget.menu,
                          ),
                        ),
                      ),
                    ),
                    Transform.translate(
                      offset: Offset(width * progress, 0),
                      child: DecoratedBox(
                        // The shadow uses RRect blur; clipping and its border stay continuous.
                        decoration: BoxDecoration(
                          borderRadius: radius,
                          // None while closed: a blurred shadow costs a
                          // frame-time pass even when it is invisible.
                          boxShadow: [
                            // Centred in light mode, so the corner gets an
                            // even halo rather than a grey band beside it.
                            if (progress > 0)
                              BoxShadow(
                                color: Colors.black.withValues(
                                  alpha: (dark ? .16 : .05) * progress,
                                ),
                                blurRadius: dark ? 47.63 : 28,
                                offset: Offset(dark ? -10 : 0, 0),
                              ),
                          ],
                        ),
                        child: ClipPath(
                          clipper: ShapeBorderClipper(shape: shape),
                          // Closed, the page is a plain rectangle: no clip
                          // layer over every scroll frame. The widget stays,
                          // so the page keeps its state when the drawer opens.
                          clipBehavior: progress > 0
                              ? Clip.antiAlias
                              : Clip.none,
                          child: Stack(
                            children: [
                              ExcludeSemantics(
                                excluding: _open,
                                child: IgnorePointer(
                                  ignoring: _open,
                                  child: widget.child,
                                ),
                              ),
                              if (progress > 0)
                                Positioned.fill(
                                  child: Semantics(
                                    label: context.l10n.chatUiCloseNavigation,
                                    button: true,
                                    onTap: close,
                                    child: GestureDetector(
                                      onTap: close,
                                      child: Container(
                                        key: const Key('navigation.scrim'),
                                        decoration: ShapeDecoration(
                                          // Light keeps the page white; only
                                          // its edge marks it inactive.
                                          color: Colors.black.withValues(
                                            alpha: (dark ? .06 : 0) * progress,
                                          ),
                                          shape: shape.copyWith(
                                            side: BorderSide(
                                              width: .5,
                                              color: scheme.onSurface
                                                  .withValues(
                                                    alpha: .08 * progress,
                                                  ),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    if (!_open)
                      Positioned(
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: 24,
                        child: _dragSurface(const SizedBox.expand(), width),
                      ),
                  ],
                ),
              ),
              width,
              enabled: _open,
            );
          },
        );
      },
    );
    return PopScope(
      canPop: !widget.handlesBack || !_open,
      onPopInvokedWithResult: (didPop, result) {
        if (widget.handlesBack && !didPop && _open) close();
      },
      child: FocusScope(
        node: _focus,
        onKeyEvent: (node, event) {
          if (_open &&
              event is KeyDownEvent &&
              event.logicalKey == LogicalKeyboardKey.escape) {
            close();
            return KeyEventResult.handled;
          }
          return KeyEventResult.ignored;
        },
        autofocus: true,
        child: panel,
      ),
    );
  }
}

// Skia substitutes circular corners for direct superellipse draws and clips.
// The framework's generated paths preserve the continuous outline on both renderers.
class _DrawerPanelShape extends RoundedSuperellipseBorder {
  const _DrawerPanelShape({super.borderRadius, super.side});

  @override
  bool get preferPaintInterior => false;

  @override
  _DrawerPanelShape copyWith({
    BorderSide? side,
    BorderRadiusGeometry? borderRadius,
  }) => _DrawerPanelShape(
    side: side ?? this.side,
    borderRadius: borderRadius ?? this.borderRadius,
  );

  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {
    if (side.style == BorderStyle.none || side.width == 0) return;
    final border = Path()
      ..fillType = PathFillType.evenOdd
      ..addPath(getOuterPath(rect, textDirection: textDirection), Offset.zero)
      ..addPath(getInnerPath(rect, textDirection: textDirection), Offset.zero);
    canvas.drawPath(border, Paint()..color = side.color);
  }
}

class _DrawerDrag extends OneSequenceGestureRecognizer {
  Offset? _start;
  Offset _delta = Offset.zero;
  VelocityTracker? _velocity;
  bool _accepted = false;
  VoidCallback? onStart, onCancel;
  ValueChanged<double>? onUpdate, onEnd;
  @override
  void addAllowedPointer(PointerDownEvent event) {
    if (_start != null) return;
    startTrackingPointer(event.pointer);
    _start = event.position;
    _velocity = VelocityTracker.withKind(event.kind)
      ..addPosition(event.timeStamp, event.position);
  }

  @override
  void handleEvent(PointerEvent event) {
    if (_start == null) return;
    if (event is PointerMoveEvent) {
      _velocity!.addPosition(event.timeStamp, event.position);
      final delta = _delta = event.position - _start!;
      if (!_accepted && delta.distance > 12) {
        if (delta.dx.abs() > 12 && delta.dx.abs() > delta.dy.abs() * 1.25) {
          resolve(GestureDisposition.accepted);
          _accepted = true;
          onStart?.call();
        } else {
          resolve(GestureDisposition.rejected);
          stopTrackingPointer(event.pointer);
          _start = null;
        }
      }
      if (_accepted && delta.dx.abs() > delta.dy.abs() * 1.25) {
        onUpdate?.call(delta.dx);
      }
    } else if (event is PointerUpEvent || event is PointerCancelEvent) {
      if (_accepted) {
        if (event is PointerCancelEvent ||
            _delta.dx.abs() <= _delta.dy.abs() * 1.25) {
          onCancel?.call();
        } else {
          onEnd?.call(_velocity!.getVelocity().pixelsPerSecond.dx);
        }
      }
      resolve(GestureDisposition.rejected);
      stopTrackingPointer(event.pointer);
      _start = null;
      _accepted = false;
    }
  }

  @override
  void rejectGesture(int pointer) {
    stopTrackingPointer(pointer);
    _start = null;
    _accepted = false;
  }

  @override
  void didStopTrackingLastPointer(int pointer) {}
  @override
  String get debugDescription => 'desktop phone navigation';
}

/// The home composer and a chat page's composer, joined by one flight: the
/// small "Ask DJL" bar grows into the full composer (and back) as a plain
/// glass shape, so nothing inside either composer is rebuilt mid-flight.
class DesktopComposerHero extends StatelessWidget {
  const DesktopComposerHero({super.key, required this.child});
  final Widget child;

  static const tag = 'djl.home.composer';
  // The home bar's padding around its glass, and the composer's.
  static const _bar = EdgeInsets.fromLTRB(16, 6, 16, 10);
  static const _panel = EdgeInsets.fromLTRB(12, 4, 12, 8);

  @override
  Widget build(BuildContext context) => Hero(
    tag: tag,
    flightShuttleBuilder: (_, animation, direction, _, _) => AnimatedBuilder(
      animation: animation,
      builder: (context, _) {
        // 0 is the home bar, 1 the composer, whichever way it flies.
        final t = Curves.easeOutCubic.transform(animation.value);
        return Padding(
          padding: EdgeInsets.lerp(_bar, _panel, t)!,
          child: DjlControlSurface(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(25 + t),
            ),
            child: const SizedBox.expand(),
          ),
        );
      },
    ),
    child: child,
  );
}
