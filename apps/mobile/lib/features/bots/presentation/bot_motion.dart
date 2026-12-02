import 'dart:math' as math;
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_tokens.dart';

/// Whether the system asked for reduced motion; every bot animation skips
/// itself when it did.
bool botReduceMotion(BuildContext context) =>
    MediaQuery.disableAnimationsOf(context);

/// Shrinks to 0.97 while held and springs back with a selection tick.
class BotPressScale extends StatefulWidget {
  const BotPressScale({
    super.key,
    required this.child,
    this.scale = .97,
    this.haptic = true,
  });
  final Widget child;
  final double scale;

  /// Off for a button inside something that already ticks when pressed.
  final bool haptic;

  @override
  State<BotPressScale> createState() => _BotPressScaleState();
}

class _BotPressScaleState extends State<BotPressScale> {
  // Shared with a [BotHop] inside, so the art reacts to the same press.
  final _pressed = ValueNotifier(false);

  void _set(bool pressed) {
    if (_pressed.value == pressed) return;
    if (pressed && widget.haptic) DjlHaptics.selection();
    setState(() => _pressed.value = pressed);
  }

  @override
  void dispose() {
    _pressed.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Listener(
    onPointerDown: (_) => _set(true),
    onPointerUp: (_) => _set(false),
    onPointerCancel: (_) => _set(false),
    child: AnimatedScale(
      scale: _pressed.value ? widget.scale : 1,
      duration: DjlMotion.of(
        context,
        _pressed.value ? DjlMotion.fast : const Duration(milliseconds: 420),
      ),
      curve: _pressed.value ? DjlMotion.curve : Curves.easeOutBack,
      child: _BotPressed(pressed: _pressed, child: widget.child),
    ),
  );
}

class _BotPressed extends InheritedWidget {
  const _BotPressed({required this.pressed, required super.child});
  final ValueListenable<bool> pressed;

  @override
  bool updateShouldNotify(_BotPressed old) => pressed != old.pressed;
}

/// A character's reaction to its card being pressed: it squashes while
/// held and springs up in a small hop when let go, over a [shadow] that
/// shrinks as it rises. Still when motion is reduced or there is no
/// [BotPressScale] above.
class BotHop extends StatefulWidget {
  const BotHop({super.key, required this.child, this.shadow});
  final Widget child;

  /// Drawn under the character, given its height off the ground (0 to 1).
  final Widget Function(double lift)? shadow;

  /// How far the hop rises, in points.
  static const height = 10.0;

  @override
  State<BotHop> createState() => _BotHopState();
}

class _BotHopState extends State<BotHop> with TickerProviderStateMixin {
  late final _squash = AnimationController(
    vsync: this,
    duration: DjlMotion.fast,
  );
  late final _hop = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 560),
  );
  late final _both = Listenable.merge([_squash, _hop]);
  ValueListenable<bool>? _pressed;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final pressed = context
        .dependOnInheritedWidgetOfExactType<_BotPressed>()
        ?.pressed;
    if (pressed == _pressed) return;
    _pressed?.removeListener(_onPress);
    _pressed = pressed?..addListener(_onPress);
  }

  void _onPress() {
    if (botReduceMotion(context)) return;
    if (_pressed!.value) {
      _squash.forward();
    } else {
      _squash.reverse();
      _hop.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _pressed?.removeListener(_onPress);
    _squash.dispose();
    _hop.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _both,
    builder: (context, child) {
      final squash = Curves.easeOut.transform(_squash.value);
      // The first 60% is the jump, the rest a small landing squash.
      final t = _hop.value;
      final lift = t < .6 ? math.sin(math.pi * t / .6) : 0.0;
      final land = t < .6 ? 0.0 : math.sin(math.pi * (t - .6) / .4) * .5;
      final down = squash + land;
      return Stack(
        alignment: Alignment.bottomCenter,
        children: [
          ?widget.shadow?.call(lift),
          Transform.translate(
            offset: Offset(0, -BotHop.height * lift),
            child: Transform.scale(
              alignment: Alignment.bottomCenter,
              scaleX: 1 + .06 * down - .03 * lift,
              scaleY: 1 - .08 * down + .05 * lift,
              child: child,
            ),
          ),
        ],
      );
    },
    child: widget.child,
  );
}

/// A character's happy reaction to being tapped itself: a bump of haptics,
/// a jump with a pop and a wiggle, and a burst of sparkles around its head.
/// The tap stays with the character (the card around it does not open).
/// Only the haptic plays when motion is reduced.
class BotCheer extends StatefulWidget {
  const BotCheer({super.key, required this.child});
  final Widget child;

  /// How high the jump goes, in points.
  static const height = 26.0;

  @override
  State<BotCheer> createState() => _BotCheerState();
}

class _BotCheerState extends State<BotCheer>
    with SingleTickerProviderStateMixin {
  late final _cheer = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  );
  var _seed = 0;

  void _onTap() {
    DjlHaptics.impact();
    if (botReduceMotion(context)) return;
    setState(() => _seed++);
    _cheer.forward(from: 0);
  }

  @override
  void dispose() {
    _cheer.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: _onTap,
    excludeFromSemantics: true,
    child: AnimatedBuilder(
      animation: _cheer,
      builder: (context, child) {
        final t = _cheer.value;
        final running = _cheer.isAnimating;
        // The first 55% is the jump; a wiggle and a pop fade out over it all.
        final lift = t < .55 ? math.sin(math.pi * t / .55) : 0.0;
        final wiggle = running
            ? math.sin(t * math.pi * 5) * (1 - t) * .14
            : 0.0;
        final pop = running
            ? math.sin(math.pi * math.min(t / .3, 1)) * .08
            : 0.0;
        return Stack(
          clipBehavior: Clip.none,
          alignment: Alignment.center,
          children: [
            Transform.translate(
              offset: Offset(0, -BotCheer.height * lift),
              child: Transform.rotate(
                angle: wiggle,
                child: Transform.scale(scale: 1 + pop, child: child),
              ),
            ),
            if (running)
              Positioned.fill(
                child: IgnorePointer(
                  child: CustomPaint(
                    painter: _SparklePainter(progress: t, seed: _seed),
                  ),
                ),
              ),
          ],
        );
      },
      child: widget.child,
    ),
  );
}

/// Sparkles and dots flying out from a character's head and fading.
class _SparklePainter extends CustomPainter {
  const _SparklePainter({required this.progress, required this.seed});
  final double progress;
  final int seed;

  static const _colors = [Colors.white, Color(0xFFFFE27A), Color(0xFFFFB3D1)];

  @override
  void paint(Canvas canvas, Size size) {
    final random = math.Random(seed);
    final origin = Offset(size.width / 2, size.height * .32);
    final travel = Curves.easeOutCubic.transform(progress);
    final fade = 1 - Curves.easeIn.transform(progress);
    for (var i = 0; i < 9; i++) {
      // Spread over the upper half, a little past level on each side.
      final angle =
          -math.pi - .25 + (math.pi + .5) * (i + random.nextDouble() * .8) / 9;
      final distance = size.width * (.34 + random.nextDouble() * .26) * travel;
      final center =
          origin + Offset(math.cos(angle), math.sin(angle)) * distance;
      final paint = Paint()
        ..color = _colors[i % _colors.length].withValues(alpha: fade);
      final r =
          size.width * (.035 + random.nextDouble() * .03) * (1 - .4 * progress);
      if (i.isEven) {
        // A four-point star.
        final path = Path()
          ..moveTo(center.dx, center.dy - r * 1.6)
          ..quadraticBezierTo(
            center.dx,
            center.dy,
            center.dx + r * 1.6,
            center.dy,
          )
          ..quadraticBezierTo(
            center.dx,
            center.dy,
            center.dx,
            center.dy + r * 1.6,
          )
          ..quadraticBezierTo(
            center.dx,
            center.dy,
            center.dx - r * 1.6,
            center.dy,
          )
          ..quadraticBezierTo(
            center.dx,
            center.dy,
            center.dx,
            center.dy - r * 1.6,
          )
          ..close();
        canvas.drawPath(path, paint);
      } else {
        canvas.drawCircle(center, r * .55, paint);
      }
    }
  }

  @override
  bool shouldRepaint(_SparklePainter old) =>
      old.progress != progress || old.seed != seed;
}

/// Fades in and rises 12 pt when it first appears, [index] × 40 ms after
/// its neighbours.
class BotEntrance extends StatefulWidget {
  const BotEntrance({
    super.key,
    required this.index,
    required this.child,
    this.animate = true,
  });
  final int index;
  final Widget child;

  /// Off for a card that was already shown once, so scrolling back to it
  /// does not play its entrance again.
  final bool animate;

  @override
  State<BotEntrance> createState() => _BotEntranceState();
}

class _BotEntranceState extends State<BotEntrance>
    with SingleTickerProviderStateMixin {
  static const _rise = 420;
  // One controller covers the wait and the rise, so no timer outlives it.
  late final int _delay = 40 * widget.index.clamp(0, 10);
  late final _controller = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: _delay + _rise),
  );
  late final _curve = CurvedAnimation(
    parent: _controller,
    curve: Interval(_delay / (_delay + _rise), 1, curve: DjlMotion.curve),
  );
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    if (!widget.animate || botReduceMotion(context)) {
      _controller.value = 1;
    } else {
      _controller.forward();
    }
  }

  @override
  void dispose() {
    _curve.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _curve,
    builder: (context, child) => Opacity(
      opacity: _curve.value,
      child: Transform.translate(
        offset: Offset(0, 12 * (1 - _curve.value)),
        child: child,
      ),
    ),
    child: widget.child,
  );
}

/// A gentle repeating motion while [active]: the child floats ±3 pt over
/// three seconds, or, with [pulse], fades in and out like a heartbeat.
class BotLoop extends StatefulWidget {
  const BotLoop({
    super.key,
    required this.active,
    required this.child,
    this.pulse = false,
  });
  final bool active, pulse;
  final Widget child;

  @override
  State<BotLoop> createState() => _BotLoopState();
}

class _BotLoopState extends State<BotLoop> with SingleTickerProviderStateMixin {
  late final _controller = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: widget.pulse ? 1600 : 3000),
  );

  void _sync() {
    final run = widget.active && !botReduceMotion(context);
    if (run && !_controller.isAnimating) {
      _controller.repeat();
    } else if (!run && _controller.isAnimating) {
      _controller
        ..stop()
        ..value = 0;
    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(BotLoop oldWidget) {
    super.didUpdateWidget(oldWidget);
    _sync();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _controller,
    builder: (context, child) {
      // One full wave per cycle; at rest (value 0) nothing has moved.
      final wave = _controller.value * 2 * math.pi;
      return widget.pulse
          ? Opacity(opacity: 1 - .65 * (1 - math.cos(wave)) / 2, child: child)
          : Transform.translate(
              offset: Offset(0, -3 * math.sin(wave)),
              child: child,
            );
    },
    child: widget.child,
  );
}

/// Pops in with a small spring the first time it is shown.
class BotPop extends StatelessWidget {
  const BotPop({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => botReduceMotion(context)
      ? child
      : TweenAnimationBuilder<double>(
          tween: Tween(begin: .72, end: 1),
          duration: const Duration(milliseconds: 520),
          curve: Curves.elasticOut,
          builder: (context, scale, child) =>
              Transform.scale(scale: scale, child: child),
          child: child,
        );
}
