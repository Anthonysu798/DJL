import 'dart:math' as math;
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
  bool _pressed = false;

  void _set(bool pressed) {
    if (_pressed == pressed) return;
    if (pressed && widget.haptic) DjlHaptics.selection();
    setState(() => _pressed = pressed);
  }

  @override
  Widget build(BuildContext context) => Listener(
    onPointerDown: (_) => _set(true),
    onPointerUp: (_) => _set(false),
    onPointerCancel: (_) => _set(false),
    child: AnimatedScale(
      scale: _pressed ? widget.scale : 1,
      duration: DjlMotion.of(
        context,
        _pressed ? DjlMotion.fast : const Duration(milliseconds: 420),
      ),
      curve: _pressed ? DjlMotion.curve : Curves.easeOutBack,
      child: widget.child,
    ),
  );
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
