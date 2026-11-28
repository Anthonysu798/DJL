import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';
import '../domain/desktop_effort_ladder.dart';

// A port of the desktop's effort slider (apps/web effort-slider.tsx). Every
// level is a plain stop except the top one: there a pixel trail grows out of
// the thumb toward the left, light pulses run along it and a burst fires when
// the thumb lands. The level name rolls like a picker wheel and the thumb
// snaps on a spring. Constants are the desktop's own.

const _thumbWidth = 16.0, _thumbHeight = 22.0, _trackPad = _thumbWidth / 2;
const _trackHeight = 22.0;
const _dotPitch = 3.5, _dotSize = 1.5;

/// The trail covers three quarters of the track.
const _trailLength = .75;
const _growSeconds = .6, _retractSeconds = .35;

/// How far burst sparks may fly past the track.
const _fxX = 32.0, _fxY = 40.0;

/// Touch room above and below the 22pt track; it doubles as the gap to the
/// captions, so the slider is no taller than the desktop's.
const _hitPad = 8.0;

const _rollCurve = Cubic(.2, .8, .2, 1);
const _popCurve = Cubic(.2, 1.5, .4, 1);
const _ringCurve = Cubic(.1, .75, .3, 1);
const _flashCurve = Cubic(.1, .8, .3, 1);
const _shimmerCurve = Cubic(.45, 0, .25, 1);

/// Three rings ripple out of the thumb, the later ones slower:
/// (duration, delay) in milliseconds.
const _rings = [(900.0, 80.0), (1050.0, 180.0), (750.0, 0.0)];

/// The desktop's lumesec purple, the one accent the slider uses, and the
/// lattice grey the trail starts from.
@immutable
class EffortSliderColors {
  const EffortSliderColors({
    required this.accent,
    required this.glint,
    required this.dot,
  });
  final Color accent, glint, dot;

  static EffortSliderColors of(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final colors = DjlColors.of(context);
    return EffortSliderColors(
      accent: dark ? const Color(0xff8654fb) : const Color(0xff6219f3),
      glint: dark ? const Color(0xffffffff) : const Color(0xffc9bdff),
      // A third of the way from the muted text colour to the card.
      dot: Color.lerp(colors.inkMuted, colors.surface, 1 / 3)!,
    );
  }

  @override
  bool operator ==(Object other) =>
      other is EffortSliderColors &&
      other.accent == accent &&
      other.glint == glint &&
      other.dot == dot;

  @override
  int get hashCode => Object.hash(accent, glint, dot);
}

/// The effort slider: "Effort" and the level name, Faster and Smarter captions, a
/// notched track for [levels] (weakest to strongest) and the Recommended
/// caption under [recommended]. [top] gets the trail, burst and glow.
class DesktopEffortSlider extends StatefulWidget {
  const DesktopEffortSlider({
    super.key,
    required this.levels,
    required this.value,
    required this.recommended,
    required this.top,
    required this.onCommit,
    this.headerAction,
    this.enabled = true,
  });

  final List<String> levels;
  final String? value, recommended, top;

  /// Called when a level is committed: on release, on a tap, or on an
  /// accessibility increase or decrease.
  final ValueChanged<String> onCommit;

  /// Shown in the header before the help button (the fast-mode bolt).
  final Widget? headerAction;
  final bool enabled;

  @override
  State<DesktopEffortSlider> createState() => _DesktopEffortSliderState();
}

class _DesktopEffortSliderState extends State<DesktopEffortSlider>
    with TickerProviderStateMixin {
  late final _SliderMotion _motion = _SliderMotion(_committed, _ultraIndex);
  late final Ticker _ticker = createTicker(_tick);
  final _random = math.Random();

  /// The slider's own clock in seconds: it runs only while the ticker does.
  double _now = 0, _startNow = 0;
  double? _lastTick;
  late final _pop = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 560),
  );
  late final _shimmer = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2600),
  );

  /// The level under the finger while dragging, else null.
  int? _liveIndex;
  bool _noteOpen = false, _reduced = false;

  int get _last => math.max(1, widget.levels.length - 1);
  int get _ultraIndex =>
      widget.top == null ? -1 : widget.levels.indexOf(widget.top!);
  int _indexOf(String? value, int fallback) {
    final index = value == null ? -1 : widget.levels.indexOf(value);
    return index >= 0 ? index : fallback;
  }

  int get _recommendedIndex => _indexOf(widget.recommended, math.min(1, _last));
  int get _committed => _indexOf(widget.value, _recommendedIndex);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _reduced = MediaQuery.disableAnimationsOf(context);
    _kick();
  }

  @override
  void didUpdateWidget(DesktopEffortSlider oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!listEquals(oldWidget.levels, widget.levels) ||
        oldWidget.top != widget.top) {
      // A new ladder moves every stop: start over from the committed level.
      _liveIndex = null;
      _motion.reset(_committed, _ultraIndex);
      _kick();
    } else if (oldWidget.value != widget.value) {
      _sync();
    }
  }

  @override
  void dispose() {
    _ticker.dispose();
    _pop.dispose();
    _shimmer.dispose();
    _motion.dispose();
    super.dispose();
  }

  void _kick() {
    if (!mounted || _ticker.isActive) return;
    _startNow = _now;
    _lastTick = null;
    _ticker.start();
  }

  void _tick(Duration elapsed) {
    final now = _now = _startNow + elapsed.inMicroseconds / 1e6;
    // A long gap (first frame, a covered route) must not fling the spring.
    final delta = _lastTick == null
        ? 0.0
        : (now - _lastTick!).clamp(0.0, 1 / 30).toDouble();
    _lastTick = now;
    if (!_step(now, delta)) {
      _ticker.stop();
      _lastTick = null;
    }
  }

  double _xFor(double position) =>
      _trackPad + position / _last * (_motion.width - 2 * _trackPad);

  /// One frame of the desktop's loop. Returns whether to keep running.
  bool _step(double now, double delta) {
    final s = _motion, last = _last, ultra = _ultraIndex, reduced = _reduced;
    s.now = now;
    if (!s.dragging || s.grabGlide) {
      if (reduced) {
        s.position = s.target;
        s.velocity = 0;
      } else {
        _springStep(s, s.target, delta);
        s.position = s.position.clamp(-.15, last + .15).toDouble();
      }
    }
    final ultraOn =
        ultra >= 0 &&
        (s.dragging
            ? s.position.clamp(0, last).round() == ultra
            : s.index == ultra);
    if (!ultraOn) {
      s.ultraLive = false;
    } else if (!s.ultraLive && (s.position - ultra).abs() < .12) {
      _fireArrival(now);
    }
    final goal = ultraOn && s.ultraLive ? 1.0 : 0.0;
    if (reduced) {
      s.ultra = goal;
    } else if (s.ultra < goal) {
      s.ultra = math.min(goal, s.ultra + delta / _growSeconds);
    } else if (s.ultra > goal) {
      s.ultra = math.max(goal, s.ultra - delta / _retractSeconds);
    }
    s.growing = ultraOn;
    final lit = goal == 1;
    if (s.lit != lit) {
      s.lit = lit;
      if (lit) s.litSince = now;
    }
    // Ticks dim over .3s while lit; the knob squeezes over .18s on a drag.
    s.tickDim = reduced
        ? goal
        : _approach(s.tickDim, goal, delta / .3).toDouble();
    final squeezeX = s.dragging ? .9 : 1.0, squeezeY = s.dragging ? .94 : 1.0;
    final ease = reduced ? 1.0 : 1 - math.exp(-delta / .05);
    s.knobX += (squeezeX - s.knobX) * ease;
    s.knobY += (squeezeY - s.knobY) * ease;
    if ((s.knobX - squeezeX).abs() < .001) s.knobX = squeezeX;
    if ((s.knobY - squeezeY).abs() < .001) s.knobY = squeezeY;
    final drag = math.exp(-delta * 3.4);
    s.sparks.removeWhere((spark) {
      spark.age += delta;
      if (spark.age >= spark.life) return true;
      spark
        ..vx *= drag
        ..vy *= drag
        ..x += spark.vx * delta
        ..y += spark.vy * delta;
      return false;
    });
    s.repaint();
    final bursting =
        s.sparks.isNotEmpty || (s.burstStart >= 0 && now - s.burstStart < 1.3);
    final settled =
        !s.dragging &&
        (s.position - s.target).abs() < .0005 &&
        s.velocity.abs() < .001 &&
        s.ultra == goal &&
        s.tickDim == goal &&
        s.knobX == squeezeX &&
        s.knobY == squeezeY;
    final ambient = !reduced && s.ultra > 0;
    return !settled || ambient || bursting;
  }

  /// The thumb landed on the top stop: let the trail out, and play the burst
  /// unless motion is reduced.
  void _fireArrival(double now) {
    final s = _motion;
    s.ultraLive = true;
    DjlHaptics.impact();
    if (_reduced) return;
    s.burstStart = now;
    _pop.forward(from: 0);
    final x = _xFor(s.position.clamp(0, _last).toDouble()) + _fxX;
    final y = _trackHeight / 2 + _fxY;
    double random() => _random.nextDouble();
    for (var i = 0; i < 110; i++) {
      // Most shoot left along the trail, some spray all around.
      final alongTrail = i < 78;
      final angle = alongTrail
          ? math.pi + (random() - .5) * 1.3
          : random() * math.pi * 2;
      final speed = alongTrail ? 160 + random() * 520 : 70 + random() * 230;
      s.sparks.add(
        _Spark(
          x: x + (random() - .5) * 6,
          y: y + (random() - .5) * 14,
          vx: math.cos(angle) * speed,
          vy: math.sin(angle) * speed * (alongTrail ? .75 : 1),
          life: .45 + random() * .75,
          size: random() < .25 ? 2.5 : 1.5,
          mix: random(),
        ),
      );
    }
  }

  double _positionAt(double dx) {
    final width = _motion.width;
    if (width <= 2 * _trackPad) return 0;
    return ((dx - _trackPad) / (width - 2 * _trackPad)).clamp(0.0, 1.0) * _last;
  }

  void _dragStart(DragStartDetails details) {
    final s = _motion;
    s.dragging = true;
    s.lastInput = s.index;
    setState(() => _liveIndex = s.index);
    _dragTo(details.localPosition.dx, first: true);
  }

  void _dragTo(double dx, {bool first = false}) {
    final s = _motion, position = _positionAt(dx);
    if (first && !_reduced) {
      // Glide to the press point instead of jumping, then follow 1:1.
      s.target = position;
      s.grabGlide = true;
    } else if (s.grabGlide && (s.position - position).abs() > .05) {
      s.target = position;
    } else {
      s.grabGlide = false;
      s.position = position;
      s.velocity = 0;
    }
    final nearest = position.round();
    if (nearest != s.lastInput) {
      s.lastInput = nearest;
      s.index = nearest;
      DjlHaptics.selection();
      setState(() => _liveIndex = nearest);
    }
    _kick();
  }

  void _dragEnd() {
    final s = _motion;
    if (!s.dragging) return;
    final glide = s.grabGlide;
    s
      ..dragging = false
      ..grabGlide = false;
    final index = (glide ? s.target : s.position).round().clamp(0, _last);
    s
      ..index = index
      ..lastInput = index
      ..target = index.toDouble();
    setState(() => _liveIndex = null);
    _commit(index);
    _kick();
  }

  void _select(int index) {
    final s = _motion;
    if (index < 0 || index > widget.levels.length - 1) return;
    if (index != s.index) DjlHaptics.selection();
    s
      ..index = index
      ..lastInput = index
      ..target = index.toDouble();
    if (_reduced) {
      s
        ..position = s.target
        ..velocity = 0;
    }
    setState(() {});
    _commit(index);
    _kick();
  }

  void _commit(int index) {
    final level = widget.levels.elementAtOrNull(index);
    if (level == null) return;
    if (level != widget.value) widget.onCommit(level);
    // A refused commit (a stale menu) leaves the value: snap back to it.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _sync();
    });
  }

  /// A committed level that changes from outside moves the thumb.
  void _sync() {
    final s = _motion, committed = _committed;
    if (s.dragging || (s.index == committed && s.target == committed)) return;
    s
      ..index = committed
      ..lastInput = committed
      ..target = committed.toDouble();
    if (_reduced) {
      s
        ..position = s.target
        ..velocity = 0;
    }
    setState(() {});
    _kick();
  }

  void _syncShimmer(bool ultra) {
    final run = ultra && !_reduced;
    if (run == _shimmer.isAnimating) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (run && !_shimmer.isAnimating) {
        _shimmer.repeat();
      } else if (!run && _shimmer.isAnimating) {
        _shimmer
          ..stop()
          ..value = 0;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final colors = DjlColors.of(context);
    final fx = EffortSliderColors.of(context);
    final levels = widget.levels;
    final shown = (_liveIndex ?? _motion.index).clamp(0, levels.length - 1);
    final ultra = shown == _ultraIndex;
    _syncShimmer(ultra);
    String label(int index) => desktopEffortLabel(levels[index]);
    final muted = colors.inkMuted;
    final recommended = _recommendedIndex;
    final note = widget.top == 'ultracode'
        ? l10n.chatUiEffortNote
        : l10n.chatUiEffortNoteBasic;
    final scaler = MediaQuery.textScalerOf(context);
    final enabled = widget.enabled;
    return Opacity(
      opacity: enabled ? 1 : .5,
      child: IgnorePointer(
        ignoring: !enabled,
        // Its own layer: the flash listens to every tick, and must not
        // repaint the rest of the popover with it.
        child: RepaintBoundary(
          child: CustomPaint(
            painter: _PanelFlashPainter(_motion, fx.accent),
            child: RepaintBoundary(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 8, 10, 8),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 32),
                      child: Row(
                        children: [
                          // Large text lets the level drop under "Effort".
                          Expanded(
                            child: Wrap(
                              spacing: 6,
                              crossAxisAlignment: WrapCrossAlignment.center,
                              children: [
                                // The track below reads it with the level.
                                ExcludeSemantics(
                                  child: Text(
                                    l10n.chatUiEffort,
                                    style: TextStyle(
                                      fontSize: 15,
                                      color: muted,
                                    ),
                                  ),
                                ),
                                ExcludeSemantics(
                                  child: _LevelName(
                                    index: shown,
                                    text: label(shown),
                                    ultra: ultra,
                                    reduced: _reduced,
                                    pop: _pop,
                                    shimmer: _shimmer,
                                    colors: fx,
                                    ink: colors.ink,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          ?widget.headerAction,
                          _HelpButton(
                            open: _noteOpen,
                            tooltip: l10n.chatUiAboutEffort,
                            onPressed: () {
                              DjlHaptics.tap();
                              setState(() => _noteOpen = !_noteOpen);
                            },
                          ),
                        ],
                      ),
                    ),
                    if (_noteOpen)
                      Padding(
                        padding: const EdgeInsets.only(top: 2, right: 4),
                        child: Text(
                          note,
                          key: const Key('runtime.effort.note'),
                          style: TextStyle(
                            fontSize: 13,
                            height: 1.45,
                            color: muted,
                          ),
                        ),
                      ),
                    const SizedBox(height: 6),
                    ExcludeSemantics(
                      child: Padding(
                        padding: const EdgeInsets.only(right: 4),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Text(
                                l10n.chatUiEffortFaster,
                                style: TextStyle(fontSize: 12, color: muted),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Flexible(
                              child: Text(
                                l10n.chatUiEffortSmarter,
                                textAlign: TextAlign.end,
                                style: TextStyle(fontSize: 12, color: muted),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.only(right: 4),
                      child: Semantics(
                        container: true,
                        slider: true,
                        enabled: enabled,
                        label: l10n.chatUiEffort,
                        value: label(shown),
                        increasedValue: shown < levels.length - 1
                            ? label(shown + 1)
                            : null,
                        decreasedValue: shown > 0 ? label(shown - 1) : null,
                        onIncrease: enabled && shown < levels.length - 1
                            ? () => _select(shown + 1)
                            : null,
                        onDecrease: enabled && shown > 0
                            ? () => _select(shown - 1)
                            : null,
                        child: GestureDetector(
                          key: const Key('runtime.effort.track'),
                          behavior: HitTestBehavior.opaque,
                          excludeFromSemantics: true,
                          onTapUp: (details) => _select(
                            _positionAt(details.localPosition.dx).round(),
                          ),
                          onHorizontalDragStart: _dragStart,
                          onHorizontalDragUpdate: (details) =>
                              _dragTo(details.localPosition.dx),
                          onHorizontalDragEnd: (_) => _dragEnd(),
                          onHorizontalDragCancel: _dragEnd,
                          child: SizedBox(
                            height: _trackHeight + 2 * _hitPad,
                            child: LayoutBuilder(
                              builder: (context, box) {
                                _motion.width = box.maxWidth;
                                return Padding(
                                  padding: const EdgeInsets.symmetric(
                                    vertical: _hitPad,
                                  ),
                                  child: Stack(
                                    clipBehavior: Clip.none,
                                    children: [
                                      Positioned.fill(
                                        child: RepaintBoundary(
                                          child: CustomPaint(
                                            painter: _TrackPainter(
                                              motion: _motion,
                                              levels: levels.length,
                                              last: _last,
                                              recommended: recommended,
                                              ink: colors.ink,
                                              colors: fx,
                                              reduced: _reduced,
                                            ),
                                          ),
                                        ),
                                      ),
                                      Positioned(
                                        left: -_fxX,
                                        top: -_fxY,
                                        right: -_fxX,
                                        bottom: -_fxY,
                                        child: IgnorePointer(
                                          child: RepaintBoundary(
                                            child: CustomPaint(
                                              key: const Key(
                                                'runtime.effort.effects',
                                              ),
                                              painter: _EffectsPainter(
                                                motion: _motion,
                                                last: _last,
                                                colors: fx,
                                                reduced: _reduced,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                          ),
                        ),
                      ),
                    ),
                    ExcludeSemantics(
                      child: Padding(
                        padding: const EdgeInsets.only(right: 4),
                        child: SizedBox(
                          height: scaler.scale(11.5) * 1.4,
                          child: CustomSingleChildLayout(
                            delegate: _CaptionLayout(recommended / _last),
                            child: Text(
                              l10n.chatUiEffortRecommended,
                              maxLines: 1,
                              softWrap: false,
                              style: TextStyle(
                                fontSize: 11.5,
                                height: 1.3,
                                color: muted,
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
        ),
      ),
    );
  }
}

/* Motion state --------------------------------------------------------- */

class _Spark {
  _Spark({
    required this.x,
    required this.y,
    required this.vx,
    required this.vy,
    required this.life,
    required this.size,
    required this.mix,
  });
  double x, y, vx, vy, age = 0;
  final double life, size, mix;
}

class _Dot {
  const _Dot(this.x, this.y, this.density, this.jitter, this.phase, this.speed);
  final double x, y;

  /// Random threshold: the dot shows where the trail's density exceeds it.
  final double density;

  /// Offsets the reveal so the growing front looks organic.
  final double jitter, phase, speed;
}

/// Everything the frame loop mutates. Painters repaint from it, so a frame
/// never rebuilds a widget.
class _SliderMotion extends ChangeNotifier {
  _SliderMotion(int index, int ultraIndex) {
    reset(index, ultraIndex);
  }

  double position = 0, velocity = 0, target = 0;
  int index = 0, lastInput = 0;

  /// Trail growth, 0 (hidden) to 1 (full length).
  double ultra = 0;

  /// Whether the trail may be out: once the arrival burst fired, or when
  /// starting at the top stop.
  bool ultraLive = false, growing = false, lit = false;
  bool dragging = false, grabGlide = false;
  double burstStart = -1, litSince = 0, now = 0;
  double tickDim = 0, knobX = 1, knobY = 1;
  double width = 0;
  final sparks = <_Spark>[];
  Size? _latticeSize;
  List<_Dot> _lattice = const [];

  void reset(int index, int ultraIndex) {
    // The trail is already out (no burst) when the slider starts at the top.
    final atTop = ultraIndex >= 0 && index == ultraIndex;
    position = target = index.toDouble();
    velocity = 0;
    this.index = lastInput = index;
    ultra = atTop ? 1 : 0;
    ultraLive = growing = lit = atTop;
    tickDim = atTop ? 1 : 0;
    dragging = grabGlide = false;
    burstStart = -1;
    litSince = now;
    knobX = knobY = 1;
    sparks.clear();
  }

  void repaint() => notifyListeners();

  List<_Dot> lattice(Size size) {
    if (size == _latticeSize) return _lattice;
    _latticeSize = size;
    final columns = ((size.width - 4) / _dotPitch).floor();
    final rows = ((size.height - 4) / _dotPitch).floor();
    final left = (size.width - (columns - 1) * _dotPitch) / 2;
    final top = (size.height - (rows - 1) * _dotPitch) / 2;
    return _lattice = [
      for (var column = 0; column < columns; column++)
        for (var row = 0; row < rows; row++)
          if ((column * 31 + row * 7 + 1) case final seed)
            _Dot(
              left + column * _dotPitch,
              top + row * _dotPitch,
              _hash(seed.toDouble()),
              _hash(seed + 1.13),
              _hash(seed + .37) * math.pi * 2,
              2 + _hash(seed + .71) * 5,
            ),
    ];
  }
}

/// Slightly under-damped: a small, quick overshoot when the thumb snaps to a
/// stop (semi-implicit Euler, sub-stepped at 1/240s).
void _springStep(_SliderMotion state, double target, double delta) {
  final steps = math.max(1, (delta / (1 / 240)).ceil());
  final dt = delta / steps;
  for (var i = 0; i < steps; i++) {
    final force = -420 * (state.position - target) - 28 * state.velocity;
    state.velocity += force * dt;
    state.position += state.velocity * dt;
  }
}

double _approach(double value, double goal, double step) =>
    value < goal ? math.min(goal, value + step) : math.max(goal, value - step);

double _clamp01(double value) => value.clamp(0.0, 1.0).toDouble();

double _easeOutCubic(double t) {
  final x = _clamp01(t);
  return 1 - math.pow(1 - x, 3).toDouble();
}

double _smoothstep(double edge0, double edge1, double value) {
  final t = _clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/// Deterministic pseudo-random number in [0, 1), so the lattice is stable.
double _hash(double seed) {
  final x = math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - x.floorToDouble();
}

double _thumbX(_SliderMotion s, int last) =>
    _trackPad + s.position.clamp(0, last) / last * (s.width - 2 * _trackPad);

/* Painters ------------------------------------------------------------- */

/// The track, the top stop's pixel trail on its dot lattice, and the ticks.
class _TrackPainter extends CustomPainter {
  _TrackPainter({
    required this.motion,
    required this.levels,
    required this.last,
    required this.recommended,
    required this.ink,
    required this.colors,
    required this.reduced,
  }) : super(repaint: motion);

  final _SliderMotion motion;
  final int levels, last, recommended;
  final Color ink;
  final EffortSliderColors colors;
  final bool reduced;

  @override
  void paint(Canvas canvas, Size size) {
    final track = RRect.fromRectAndRadius(
      Offset.zero & size,
      const Radius.circular(10),
    );
    canvas.drawRRect(track, Paint()..color = ink.withValues(alpha: .06));
    canvas.save();
    canvas.clipRRect(track);
    _trail(canvas, size);
    canvas.restore();
    final dim = 1 - .55 * motion.tickDim;
    final tick = Paint();
    for (var i = 0; i < levels; i++) {
      final x = _trackPad + (size.width - 2 * _trackPad) * i / last;
      final strong = i == recommended;
      tick.color = ink.withValues(alpha: (strong ? .48 : .24) * dim);
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x - 1, strong ? 6 : 8, 2, strong ? 10 : 6),
          const Radius.circular(1),
        ),
        tick,
      );
    }
  }

  void _trail(Canvas canvas, Size size) {
    final s = motion;
    if (s.ultra <= 0 || size.width <= 0) return;
    final growth = s.growing ? _easeOutCubic(s.ultra) : s.ultra;
    final accent = colors.accent, glint = colors.glint, dot = colors.dot;
    final t = s.now;
    final start = _thumbX(s, last) - _thumbWidth / 2;
    final length = size.width * _trailLength;

    // A soft violet bloom behind the trail, strongest at the thumb.
    canvas.drawRect(
      Rect.fromLTWH(
        math.max(0, start - length),
        0,
        math.min(length, start),
        size.height,
      ),
      Paint()
        ..shader =
            ui.Gradient.linear(Offset(start, 0), Offset(start - length, 0), [
              accent.withValues(alpha: .26 * _smoothstep(0, .35, growth)),
              accent.withValues(alpha: 0),
            ]),
    );

    // Light pulses travel from the thumb outward (0 = thumb, 1 = tail).
    final pulses = reduced
        ? const <double>[]
        : [(t * .48) % 1.3, (t * .48 + .62) % 1.3];
    final pulseStrength = reduced ? 0.0 : _smoothstep(.55, 1, growth);
    final flashWindow = s.growing && !reduced
        ? 1 - _smoothstep(.9, 1, growth)
        : 0.0;
    final since = (t - s.burstStart) * 1000;
    final burstGlow = s.burstStart >= 0 && since < 1500 && !reduced
        ? math.exp(-since / 280)
        : 0.0;
    final paint = Paint();
    for (final d in s.lattice(size)) {
      final n = (start - d.x) / length;
      if (n < 0 || n > 1) continue;
      final threshold = n * .82 + d.jitter * .18;
      final appear = _clamp01((growth - threshold) / .07);
      if (appear <= 0) continue;
      var pulse = 0.0;
      for (final p in pulses) {
        final distance = n - p;
        pulse += math.exp(-(distance * distance) / (2 * .045 * .045));
      }
      pulse = math.min(1.0, pulse) * pulseStrength * (1 - n * .35);
      final density =
          .9 - .8 * math.pow(n, .85) + pulse * .25 + burstGlow * .75;
      if (d.density > density) continue;
      var alpha = .95 - .68 * n;
      var tint = 1 - _smoothstep(.2, 1, n) * .85;
      var white = 0.0;
      if (flashWindow > 0) {
        final flash = math.exp(-(growth - threshold) / .05) * flashWindow;
        alpha += flash * .5;
        white += flash * .7;
      }
      if (!reduced) alpha *= .66 + .34 * math.sin(t * d.speed + d.phase);
      alpha += pulse * .6 + burstGlow * .7;
      white += pulse * .55 + burstGlow * .55;
      alpha *= appear * (1 - _smoothstep(.82, 1, n) * .6);
      alpha = _clamp01(alpha);
      if (alpha < .02) continue;
      tint = _clamp01(tint);
      white = _clamp01(white);
      // Lattice grey toward the accent along the trail, then toward the
      // glint where it flashes.
      double channel(double from, double to, double light) =>
          (from + (to - from) * tint) * (1 - white) + light * white;
      paint.color = Color.from(
        alpha: alpha,
        red: channel(dot.r, accent.r, glint.r),
        green: channel(dot.g, accent.g, glint.g),
        blue: channel(dot.b, accent.b, glint.b),
      );
      canvas.drawRect(
        Rect.fromLTWH(
          d.x - _dotSize / 2,
          d.y - _dotSize / 2,
          _dotSize,
          _dotSize,
        ),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(_TrackPainter old) =>
      old.motion != motion ||
      old.levels != levels ||
      old.last != last ||
      old.recommended != recommended ||
      old.ink != ink ||
      old.colors != colors ||
      old.reduced != reduced;
}

/// The arrival shock streak, sparks, flash and rings, then the knob on top.
/// It extends [_fxX] and [_fxY] past the track so sparks can fly.
class _EffectsPainter extends CustomPainter {
  _EffectsPainter({
    required this.motion,
    required this.last,
    required this.colors,
    required this.reduced,
  }) : super(repaint: motion);

  final _SliderMotion motion;
  final int last;
  final EffortSliderColors colors;
  final bool reduced;

  @override
  void paint(Canvas canvas, Size size) {
    final s = motion;
    if (s.width <= 0) return;
    final accent = colors.accent, glint = colors.glint;
    final cx = _thumbX(s, last) + _fxX;
    final cy = _trackHeight / 2 + _fxY;
    final burst = s.burstStart >= 0;
    final since = (s.now - s.burstStart) * 1000;

    // Shock streak: a light beam fired left along the track.
    if (burst && since < 420) {
      final k = since / 420;
      final reach = _easeOutCubic(k * 1.6) * s.width * .9;
      final alpha = .55 * (1 - k);
      final thickness = 3 + 8 * (1 - k);
      if (reach > 0) {
        canvas.drawRect(
          Rect.fromLTWH(cx - reach, cy - thickness / 2, reach, thickness),
          Paint()
            ..shader = ui.Gradient.linear(
              Offset(cx, 0),
              Offset(cx - reach, 0),
              [
                glint.withValues(alpha: alpha),
                accent.withValues(alpha: alpha * .8),
                accent.withValues(alpha: 0),
              ],
              const [0, .25, 1],
            ),
        );
      }
    }

    final paint = Paint();
    for (final spark in s.sparks) {
      final life = 1 - spark.age / spark.life;
      final hot = math.max(0.0, 1 - spark.age / .12);
      paint.color = Color.lerp(
        accent,
        glint,
        math.min(1.0, spark.mix * .6 + hot),
      )!.withValues(alpha: math.pow(life, 1.3).toDouble());
      canvas.drawRect(
        Rect.fromLTWH(
          (spark.x * 2).roundToDouble() / 2,
          (spark.y * 2).roundToDouble() / 2,
          spark.size,
          spark.size,
        ),
        paint,
      );
    }

    final center = Offset(cx, cy);
    if (burst && since < 550) {
      final k = _flashCurve.transform(_clamp01(since / 550));
      // A 64pt disc: CSS sizes its `circle` gradient to the farthest
      // corner of the box, so the gradient reaches past the disc's edge.
      final scale = .3 + 1.6 * k;
      final opacity = 1 - k;
      canvas.drawCircle(
        center,
        32 * scale,
        Paint()
          ..shader = ui.Gradient.radial(
            center,
            32 * math.sqrt2 * scale,
            [
              glint.withValues(alpha: opacity),
              accent.withValues(alpha: .7 * opacity),
              accent.withValues(alpha: 0),
            ],
            const [0, .3, .68],
          ),
      );
    }
    final box = Rect.fromCenter(
      center: Offset.zero,
      width: _thumbWidth,
      height: _thumbHeight,
    );
    if (burst) {
      for (final (duration, delay) in _rings) {
        final p = (since - delay) / duration;
        if (p < 0 || p >= 1) continue;
        final e = _ringCurve.transform(p);
        canvas
          ..save()
          ..translate(cx, cy)
          ..scale(1 + 3.2 * e, 1 + 1.8 * e)
          ..drawRRect(
            RRect.fromRectAndRadius(box.deflate(1), const Radius.circular(6)),
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = 2
              ..color = accent.withValues(alpha: 1 - e),
          )
          ..restore();
      }
    }

    // The knob: pops on arrival, squeezes while dragged, glows while lit.
    var popX = 1.0, popY = 1.0;
    if (burst && since < 550) {
      final p = since / 550;
      if (p < .4) {
        final e = _popCurve.transform(p / .4);
        popX = .82 + (1.28 - .82) * e;
        popY = .82 + (1.16 - .82) * e;
      } else {
        final e = _popCurve.transform((p - .4) / .6);
        popX = 1.28 + (1 - 1.28) * e;
        popY = 1.16 + (1 - 1.16) * e;
      }
    }
    canvas
      ..save()
      ..translate(cx, cy)
      ..scale(popX * s.knobX, popY * s.knobY);
    final knob = RRect.fromRectAndRadius(box, const Radius.circular(8));
    var ring = .55;
    if (s.lit) {
      var blur = 14.0, spread = 2.0, glow = .5;
      // The glow breathes every 2.6s, from 550ms after a burst or from
      // when the stop lit up.
      final glowStart = math.max(s.litSince, s.burstStart + .55);
      if (!reduced && s.now >= glowStart) {
        final phase = ((s.now - glowStart) % 2.6) / 2.6;
        final e = Curves.easeInOut.transform(
          phase < .5 ? phase / .5 : (1 - phase) / .5,
        );
        ring = .55 + .2 * e;
        blur = 10 + 8 * e;
        spread = 1 + 3 * e;
        glow = .4 + .2 * e;
      }
      canvas.drawRRect(
        knob.inflate(spread),
        Paint()
          ..color = accent.withValues(alpha: glow)
          ..maskFilter = MaskFilter.blur(BlurStyle.normal, blur / 2),
      );
    }
    canvas
      ..drawRRect(
        knob.shift(const Offset(0, 1)),
        Paint()
          ..color = Colors.black.withValues(alpha: .28)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1),
      )
      ..drawRRect(knob, Paint()..color = Colors.white)
      ..drawRRect(
        s.lit ? knob.inflate(.5) : knob.inflate(.25),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = s.lit ? 1 : .5
          ..color = s.lit
              ? accent.withValues(alpha: ring)
              : Colors.black.withValues(alpha: .18),
      )
      ..restore();
  }

  @override
  bool shouldRepaint(_EffectsPainter old) =>
      old.motion != motion ||
      old.last != last ||
      old.colors != colors ||
      old.reduced != reduced;
}

/// The slider panel's border and glow flash on arrival, over 1s.
class _PanelFlashPainter extends CustomPainter {
  _PanelFlashPainter(this.motion, this.accent) : super(repaint: motion);
  final _SliderMotion motion;
  final Color accent;

  @override
  void paint(Canvas canvas, Size size) {
    final s = motion;
    final since = (s.now - s.burstStart) * 1000;
    if (s.burstStart < 0 || since >= 1000) return;
    final fade =
        1 - const Cubic(.2, .8, .2, 1).transform(_clamp01(since / 1000));
    final panel = RRect.fromRectAndRadius(
      (Offset.zero & size).deflate(2),
      const Radius.circular(14),
    );
    // A CSS box-shadow paints only outside the box, so the slider's
    // interior stays clear.
    canvas
      ..save()
      ..clipPath(
        Path()
          ..fillType = PathFillType.evenOdd
          ..addRect((Offset.zero & size).inflate(80))
          ..addRRect(panel),
      )
      ..drawRRect(
        panel.inflate(6),
        Paint()
          ..color = accent.withValues(alpha: .38 * fade)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 24),
      )
      ..restore()
      ..drawRRect(
        panel,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = accent.withValues(alpha: fade),
      )
      ..drawRRect(
        panel.inflate(1),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = accent.withValues(alpha: .6 * fade),
      );
  }

  @override
  bool shouldRepaint(_PanelFlashPainter old) =>
      old.motion != motion || old.accent != accent;
}

/// Centres the Recommended caption under its stop, clamped to the track.
class _CaptionLayout extends SingleChildLayoutDelegate {
  const _CaptionLayout(this.fraction);
  final double fraction;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) =>
      constraints.loosen().copyWith(maxHeight: double.infinity);

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final stop = _trackPad + (size.width - 2 * _trackPad) * fraction;
    return Offset(
      (stop - childSize.width / 2)
          .clamp(0.0, math.max(0.0, size.width - childSize.width))
          .toDouble(),
      0,
    );
  }

  @override
  bool shouldRelayout(_CaptionLayout old) => old.fraction != fraction;
}

/* Level name ----------------------------------------------------------- */

/// Picker-wheel label. The top stop does not roll: it materialises in the
/// accent, shimmers, and pops on landing.
class _LevelName extends StatefulWidget {
  const _LevelName({
    required this.index,
    required this.text,
    required this.ultra,
    required this.reduced,
    required this.pop,
    required this.shimmer,
    required this.colors,
    required this.ink,
  });
  final int index;
  final String text;
  final bool ultra, reduced;
  final Animation<double> pop, shimmer;
  final EffortSliderColors colors;
  final Color ink;

  @override
  State<_LevelName> createState() => _LevelNameState();
}

class _LevelNameState extends State<_LevelName> {
  int _key = 0;

  /// 1 toward Smarter: the new name rolls in from below.
  int _direction = 1;

  @override
  void didUpdateWidget(_LevelName oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.text != widget.text) {
      _key++;
      _direction = widget.index > oldWidget.index ? 1 : -1;
    }
  }

  Matrix4 _roll(double angle) => Matrix4.identity()
    ..setEntry(3, 2, 1 / 180)
    ..multiply(Matrix4.translationValues(0, 0, -11))
    ..multiply(Matrix4.rotationX(angle))
    ..multiply(Matrix4.translationValues(0, 0, 11));

  Widget _blur(double sigma, Widget child) => sigma < .05
      ? child
      : ImageFiltered(
          imageFilter: ui.ImageFilter.blur(sigmaX: sigma, sigmaY: sigma),
          child: child,
        );

  Widget _transition(Widget child, Animation<double> animation) {
    final word = child as _Word;
    final incoming = word.key == ValueKey(_key);
    final direction = _direction;
    return AnimatedBuilder(
      animation: animation,
      child: child,
      builder: (context, child) {
        final value = animation.value;
        if (word.ultra) {
          // Enter over 220ms, leave over 200ms, inside the 320ms switch.
          final double opacity, scale, blur;
          if (incoming) {
            final e = _rollCurve.transform(_clamp01(value * 320 / 220));
            opacity = e;
            scale = .8 + .2 * e;
            blur = 3 * (1 - e);
          } else {
            final e = Curves.easeOut.transform(
              _clamp01((1 - value) * 320 / 200),
            );
            opacity = 1 - e;
            scale = 1 - .15 * e;
            blur = 3 * e;
          }
          return Opacity(
            opacity: _clamp01(opacity),
            child: Transform.scale(scale: scale, child: _blur(blur, child!)),
          );
        }
        final double opacity, angle, blur;
        if (incoming) {
          final e = _rollCurve.transform(value);
          final shown = _clamp01(e / .55);
          opacity = shown;
          angle = -direction * 88 * (1 - e);
          blur = 1.2 * (1 - shown);
        } else {
          final e = _rollCurve.transform(1 - value);
          opacity = e < .45 ? 1 - .65 * e / .45 : .35 * (1 - (e - .45) / .55);
          angle = direction * 88 * e;
          blur = 1.2 * e;
        }
        return Opacity(
          opacity: _clamp01(opacity),
          child: Transform(
            alignment: Alignment.center,
            transform: _roll(angle * math.pi / 180),
            child: _blur(blur, child!),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final word = _Word(
      key: ValueKey(_key),
      text: widget.text,
      ultra: widget.ultra,
      shimmer: widget.shimmer,
      colors: widget.colors,
      ink: widget.ink,
    );
    return AnimatedBuilder(
      animation: widget.pop,
      builder: (context, child) {
        final value = widget.pop.value;
        if (value == 0 || value == 1) return child!;
        // The landing pop: .75 → 1.16 (brighter) at 45% → 1.
        final e = _rollCurve.transform(value);
        final double scale, opacity, blur, bright;
        if (e < .45) {
          final k = e / .45;
          scale = .75 + .41 * k;
          opacity = k;
          blur = 3 * (1 - k);
          bright = 1 + .7 * k;
        } else {
          final k = (e - .45) / .55;
          scale = 1.16 - .16 * k;
          opacity = 1;
          blur = 0;
          bright = 1.7 - .7 * k;
        }
        return Opacity(
          opacity: _clamp01(opacity),
          child: Transform.scale(
            scale: scale,
            alignment: AlignmentDirectional.centerStart.resolve(
              Directionality.of(context),
            ),
            child: ColorFiltered(
              colorFilter: ColorFilter.matrix([
                bright, 0, 0, 0, 0, //
                0, bright, 0, 0, 0, //
                0, 0, bright, 0, 0, //
                0, 0, 0, 1, 0,
              ]),
              child: _blur(blur, child!),
            ),
          ),
        );
      },
      // A 6px fade at the top and bottom, like a scroll wheel's window.
      child: ShaderMask(
        blendMode: BlendMode.dstIn,
        shaderCallback: (bounds) {
          final edge = bounds.height <= 0 ? 0.0 : 6 / bounds.height;
          return LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: const [
              Color(0x00000000),
              Color(0xff000000),
              Color(0xff000000),
              Color(0x00000000),
            ],
            stops: [0, edge, 1 - edge, 1],
          ).createShader(bounds);
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: AnimatedSwitcher(
            duration: widget.reduced
                ? Duration.zero
                : const Duration(milliseconds: 320),
            layoutBuilder: (current, previous) => Stack(
              alignment: AlignmentDirectional.centerStart,
              children: [...previous, ?current],
            ),
            transitionBuilder: _transition,
            child: word,
          ),
        ),
      ),
    );
  }
}

class _Word extends StatelessWidget {
  const _Word({
    super.key,
    required this.text,
    required this.ultra,
    required this.shimmer,
    required this.colors,
    required this.ink,
  });
  final String text;
  final bool ultra;
  final Animation<double> shimmer;
  final EffortSliderColors colors;
  final Color ink;

  @override
  Widget build(BuildContext context) {
    final label = Text(
      text,
      key: const Key('runtime.effort.level'),
      maxLines: 1,
      softWrap: false,
      overflow: TextOverflow.fade,
      style: TextStyle(
        fontSize: 15,
        height: 1.2,
        fontWeight: FontWeight.w600,
        letterSpacing: .075,
        color: ultra ? Colors.white : ink,
      ),
    );
    if (!ultra) return label;
    // Accent text with a glint sweeping across it: 70% of 2.6s, then a rest.
    return AnimatedBuilder(
      animation: shimmer,
      builder: (context, child) {
        final t = shimmer.value;
        final position = t < .7 ? 1 - _shimmerCurve.transform(t / .7) : 0.0;
        return ShaderMask(
          key: const Key('runtime.effort.ultra'),
          blendMode: BlendMode.srcIn,
          shaderCallback: (bounds) {
            final width = bounds.width * 2.6;
            return LinearGradient(
              colors: [
                colors.accent,
                colors.accent,
                colors.glint,
                colors.accent,
                colors.accent,
              ],
              stops: const [0, .38, .5, .62, 1],
              transform: const GradientRotation(10 * math.pi / 180),
            ).createShader(
              Rect.fromLTWH(
                bounds.left - (width - bounds.width) * position,
                bounds.top,
                width,
                bounds.height,
              ),
            );
          },
          child: child,
        );
      },
      child: label,
    );
  }
}

/// The desktop's help glyph: a circled question mark, stroke 1.3.
class _HelpButton extends StatelessWidget {
  const _HelpButton({
    required this.open,
    required this.tooltip,
    required this.onPressed,
  });
  final bool open;
  final String tooltip;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final color = open ? colors.ink : colors.inkMuted;
    // Merged, so the expanded state lands on the button's own node.
    return MergeSemantics(
      child: Semantics(
        expanded: open,
        child: IconButton(
          key: const Key('runtime.effort.help'),
          tooltip: tooltip,
          onPressed: onPressed,
          isSelected: open,
          padding: EdgeInsets.zero,
          style: IconButton.styleFrom(
            minimumSize: const Size(32, 32),
            maximumSize: const Size(32, 32),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            backgroundColor: open ? colors.ink.withValues(alpha: .08) : null,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
            ),
          ),
          icon: CustomPaint(
            size: const Size.square(16),
            painter: _HelpGlyph(color),
          ),
        ),
      ),
    );
  }
}

class _HelpGlyph extends CustomPainter {
  const _HelpGlyph(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 16);
    final stroke = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.3
      ..strokeCap = StrokeCap.round;
    canvas
      ..drawCircle(const Offset(8, 8), 6.4, stroke)
      ..drawPath(
        Path()
          ..moveTo(6.3, 6.2)
          ..arcToPoint(
            const Offset(9.8, 6.7),
            radius: const Radius.circular(1.8),
          )
          ..cubicTo(9.8, 7.9, 8, 8.2, 8, 9.3),
        stroke,
      )
      ..drawCircle(const Offset(8, 11.4), .5, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_HelpGlyph old) => old.color != color;
}
