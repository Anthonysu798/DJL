import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import 'bot_motion.dart';
import 'buddy_figure.dart';

// The tab bar's icons, drawn live in the buddies' style: soft tilted shapes
// with a buddy's pill eyes. Outlined at rest; solid with the eyes cut out
// when the tab is selected, with a little celebration when it is picked.
// The static glyphs are in tool/icons/custom (build_shapes.py draws all but
// buddy.svg). They hold still when the phone asks for less motion, and in
// tests.

const _deg = math.pi / 180;
const _stroke = 1.5;

/// A live tab icon: its colour and whether its tab is selected.
abstract class _LiveIcon extends StatefulWidget {
  const _LiveIcon({super.key, required this.color, required this.selected});

  final Color color;
  final bool selected;
}

/// The clock every live icon shares: it waits a few seconds, runs one
/// sequence of moves, then waits again. Picking the tab runs [cheer].
mixin _Lively<T extends _LiveIcon>
    on State<T>, SingleTickerProviderStateMixin<T> {
  late final AnimationController _clock = AnimationController(vsync: this)
    ..addListener(() => _step?.call(_clock.value));
  final _random = math.Random();
  void Function(double t)? _step;
  Timer? _timer;
  var _live = false;
  var _run = 0;

  /// Puts every moving part back at rest.
  void settle();
  Future<void> idle(int run);
  Future<void> cheer(int run);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final live = BuddyFigure.loop && !botReduceMotion(context);
    if (live != _live) {
      _live = live;
      if (_live) {
        _schedule();
      } else {
        _timer?.cancel();
        _run++;
        _clock.stop();
        settle();
      }
    }
  }

  @override
  void didUpdateWidget(T old) {
    super.didUpdateWidget(old);
    if (widget.selected && !old.selected && _live) _perform(cheer);
  }

  @override
  void dispose() {
    _timer?.cancel();
    _clock.dispose();
    super.dispose();
  }

  void _schedule() {
    _timer?.cancel();
    if (!_live) return;
    _timer = Timer(
      Duration(milliseconds: 2000 + _random.nextInt(3600)),
      () => _perform(idle),
    );
  }

  /// Runs one sequence, then waits for the next; a newer one cancels it.
  Future<void> _perform(Future<void> Function(int run) moves) async {
    _timer?.cancel();
    final run = ++_run;
    _clock.stop();
    try {
      await moves(run);
    } on TickerCanceled {
      return;
    }
    if (run == _run && mounted) _schedule();
  }

  Future<void> _play(int run, int ms, void Function(double t) step) async {
    if (run != _run || !mounted) throw const TickerCanceled();
    _step = step;
    _clock.duration = Duration(milliseconds: ms);
    await _clock.forward(from: 0).orCancel;
    _step = null;
    step(1);
  }

  Future<void> _hold(int run, int ms) async {
    await Future<void>.delayed(Duration(milliseconds: ms));
    if (run != _run || !mounted) throw const TickerCanceled();
  }

  /// Eyes close and open again; [lid] receives how open they are.
  Future<void> _blink(int run, void Function(double lid) lid, [int ms = 180]) =>
      _play(run, ms, (t) => lid(1 - .9 * math.sin(math.pi * t)));

  /// Eyes ease from where they look now to [to].
  Future<void> _glance(
    int run,
    Offset from,
    Offset to,
    void Function(Offset) look,
  ) => _play(
    run,
    240,
    (t) => look(Offset.lerp(from, to, Curves.easeOutCubic.transform(t))!),
  );
}

/// The icon font's 24 point grid and optical scale.
void _grid(Canvas canvas, Size size) {
  canvas.scale(size.width / 24);
  canvas.translate(12, 12);
  canvas.scale(.94);
  canvas.translate(-12, -12);
}

/// Draws [body] outlined, or solid when [selected]; [eyes] then draws the
/// eyes with the given paint, which cuts them out of a solid body.
void _shape(
  Canvas canvas,
  Path body,
  Color color,
  bool selected,
  void Function(Paint ink) eyes,
) {
  final line = Paint()
    ..color = color
    ..style = PaintingStyle.stroke
    ..strokeWidth = _stroke
    ..strokeJoin = StrokeJoin.round;
  if (selected) canvas.drawPath(body, Paint()..color = color);
  canvas.drawPath(body, line);
  eyes(
    Paint()
      ..color = color
      ..blendMode = selected ? BlendMode.dstOut : BlendMode.srcOver,
  );
}

/// One pill eye, [lid] of the way open.
void _pill(
  Canvas canvas,
  Offset centre,
  Size size,
  double tilt,
  double lid,
  Paint paint,
) {
  canvas.save();
  canvas.translate(centre.dx, centre.dy);
  canvas.rotate(tilt * _deg);
  canvas.scale(1, lid);
  canvas.drawRRect(
    RRect.fromRectAndRadius(
      Rect.fromCenter(
        center: Offset.zero,
        width: size.width,
        height: size.height,
      ),
      Radius.circular(size.width / 2),
    ),
    paint,
  );
  canvas.restore();
}

/// The Buddies tab's icon: one buddy (tool/icons/custom/buddy.svg) whose
/// eyes blink and glance about.
class BuddyTabIcon extends StatelessWidget {
  const BuddyTabIcon({super.key, required this.color, required this.selected});

  final Color color;
  final bool selected;

  static const _figures = [
    _Figure(
      centre: Offset(12, 12),
      size: Size(16.5, 15.5),
      radius: 6.5,
      tilt: -9,
      eyes: [Offset(10.65, 10.55), Offset(14.75, 10.05)],
      eye: Size(2.4, 4.7),
      eyeTilt: -14,
    ),
  ];

  @override
  Widget build(BuildContext context) =>
      _LiveTabIcon(figures: _figures, color: color, selected: selected);
}

/// The Groups tab's icon: two buddies together (tool/icons/custom/group.svg,
/// from build_shapes.py). They look at each other, take turns to "talk"
/// with a small hop, blink at their own times and now and then look the
/// same way together.
class GroupTabIcon extends StatelessWidget {
  const GroupTabIcon({super.key, required this.color, required this.selected});

  final Color color;
  final bool selected;

  // Back first: each later figure covers the ones before it, with a gap.
  static const _figures = [
    _Figure(
      centre: Offset(17.3, 7.4),
      size: Size(9.6, 9),
      radius: 4,
      tilt: 12,
      eyes: [Offset(17.2, 7), Offset(19.5, 7.5)],
      eye: Size(1.7, 3.1),
      eyeTilt: 4,
    ),
    _Figure(
      centre: Offset(9.3, 14.9),
      size: Size(13, 12.2),
      radius: 5.2,
      tilt: -8,
      eyes: [Offset(8.3, 14.2), Offset(11.7, 13.7)],
      eye: Size(2.1, 4.1),
      eyeTilt: -14,
    ),
  ];

  @override
  Widget build(BuildContext context) =>
      _LiveTabIcon(figures: _figures, color: color, selected: selected);
}

/// One buddy on the 24 point icon grid: a tilted rounded body and two pill
/// eyes.
class _Figure {
  const _Figure({
    required this.centre,
    required this.size,
    required this.radius,
    required this.tilt,
    required this.eyes,
    required this.eye,
    required this.eyeTilt,
  });
  final Offset centre;
  final Size size;
  final double radius, tilt, eyeTilt;
  final List<Offset> eyes;
  final Size eye;
}

/// Where each figure is looking, how open its eyes are and how high it hops.
class _Pose {
  var look = Offset.zero;
  var lid = 1.0, hop = 0.0;
}

/// Draws one or more buddies live.
class _LiveTabIcon extends _LiveIcon {
  const _LiveTabIcon({
    required this.figures,
    required super.color,
    required super.selected,
  });

  final List<_Figure> figures;

  @override
  State<_LiveTabIcon> createState() => _LiveTabIconState();
}

class _LiveTabIconState extends State<_LiveTabIcon>
    with SingleTickerProviderStateMixin, _Lively<_LiveTabIcon> {
  late final _poses = [for (final _ in widget.figures) _Pose()];

  int get _count => widget.figures.length;

  @override
  void settle() {
    for (final pose in _poses) {
      pose
        ..look = Offset.zero
        ..lid = 1
        ..hop = 0;
    }
  }

  @override
  Future<void> idle(int run) =>
      _count == 1 ? _idleAlone(run) : _idleTogether(run);

  Future<void> _blinkOf(int run, List<int> who, [int ms = 180]) =>
      _blink(run, (lid) {
        for (final i in who) {
          _poses[i].lid = lid;
        }
      }, ms);

  Future<void> _hop(int run, int who, [int ms = 320]) =>
      _play(run, ms, (t) => _poses[who].hop = math.sin(math.pi * t));

  /// Every figure turns its eyes to its own spot.
  Future<void> _glanceAll(int run, List<Offset> to) {
    final from = [for (final pose in _poses) pose.look];
    return _play(run, 240, (t) {
      final eased = Curves.easeOutCubic.transform(t);
      for (var i = 0; i < _count; i++) {
        _poses[i].look = Offset.lerp(from[i], to[i], eased)!;
      }
    });
  }

  List<Offset> get _ahead => [for (var i = 0; i < _count; i++) Offset.zero];

  static const _spots = [
    Offset(-1.4, .2),
    Offset(1.3, -.4),
    Offset(0, -1.2),
    Offset(1, .8),
    Offset(-1, -.8),
  ];

  Future<void> _idleAlone(int run) async {
    if (_random.nextDouble() < .45) {
      await _blinkOf(run, [0], 190);
      if (_random.nextDouble() < .25) {
        await _hold(run, 110);
        await _blinkOf(run, [0], 170);
      }
      return;
    }
    await _glanceAll(run, [_spots[_random.nextInt(_spots.length)]]);
    await _hold(run, 650 + _random.nextInt(900));
    if (_random.nextDouble() < .4) {
      await _blinkOf(run, [0]);
      await _hold(run, 250);
    }
    await _glanceAll(run, _ahead);
  }

  /// The back buddy is figure 0 (up and to the right), the front one 1.
  Future<void> _idleTogether(int run) async {
    final roll = _random.nextDouble();
    if (roll < .3) {
      // Each blinks on its own beat.
      final first = _random.nextInt(2);
      await _blinkOf(run, [first]);
      await _hold(run, 120 + _random.nextInt(260));
      await _blinkOf(run, [1 - first]);
      return;
    }
    if (roll < .72) {
      // A chat: they look at each other and take turns.
      await _glanceAll(run, const [Offset(-1.1, .9), Offset(1.3, -1)]);
      var talker = _random.nextInt(2);
      for (var turn = 0; turn < 2 + _random.nextInt(2); turn++) {
        await _hop(run, talker, 300);
        await _hold(run, 160 + _random.nextInt(260));
        talker = 1 - talker;
      }
      if (_random.nextDouble() < .5) await _blinkOf(run, [0, 1]);
      await _hold(run, 200);
      await _glanceAll(run, _ahead);
      return;
    }
    // Both look the same way, as if something caught their eye.
    final spot = _spots[_random.nextInt(_spots.length)];
    await _glanceAll(run, [spot, spot]);
    await _hold(run, 700 + _random.nextInt(700));
    await _glanceAll(run, _ahead);
  }

  @override
  Future<void> cheer(int run) async {
    if (_poses.any((pose) => pose.look != Offset.zero)) {
      await _glanceAll(run, _ahead);
    }
    for (var i = _count - 1; i >= 0; i--) {
      await _hop(run, i, _count == 1 ? 380 : 280);
    }
    await _blinkOf(run, [for (var i = 0; i < _count; i++) i], 170);
  }

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: 24,
    child: CustomPaint(
      painter: _LiveTabPainter(
        figures: widget.figures,
        poses: _poses,
        clock: _clock,
        color: widget.color,
        selected: widget.selected,
      ),
    ),
  );
}

class _LiveTabPainter extends CustomPainter {
  _LiveTabPainter({
    required this.figures,
    required this.poses,
    required Listenable clock,
    required this.color,
    required this.selected,
  }) : super(repaint: clock);

  final List<_Figure> figures;
  final List<_Pose> poses;
  final Color color;
  final bool selected;

  /// The clear space each figure keeps around itself over the ones behind.
  static const _gap = 1.3;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    _grid(canvas, size);
    canvas.saveLayer(const Rect.fromLTWH(-4, -4, 32, 32), Paint());
    for (var i = 0; i < figures.length; i++) {
      final figure = figures[i];
      final pose = poses[i];
      canvas.save();
      // A hop lifts the figure and stretches it a little.
      final foot = figure.centre.translate(0, figure.size.height / 2);
      canvas.translate(foot.dx, foot.dy - 1.5 * pose.hop);
      canvas.scale(1 - .04 * pose.hop, 1 + .1 * pose.hop);
      canvas.translate(-foot.dx, -foot.dy);
      final body = _body(figure);
      if (i > 0) {
        // Clear a gap so it reads in front of the ones behind.
        canvas.drawPath(body, Paint()..blendMode = BlendMode.clear);
        canvas.drawPath(
          body,
          Paint()
            ..blendMode = BlendMode.clear
            ..style = PaintingStyle.stroke
            ..strokeWidth = _stroke + 2 * _gap,
        );
      }
      _shape(canvas, body, color, selected, (ink) {
        // Small figures glance a little less far.
        final reach = figure.eye.height / 4.7;
        for (final centre in figure.eyes) {
          _pill(
            canvas,
            centre + pose.look * reach,
            figure.eye,
            figure.eyeTilt,
            pose.lid,
            ink,
          );
        }
      });
      canvas.restore();
    }
    canvas.restore();
    canvas.restore();
  }

  Path _body(_Figure figure) {
    final rect = RRect.fromRectAndRadius(
      Rect.fromCenter(
        center: Offset.zero,
        width: figure.size.width,
        height: figure.size.height,
      ),
      Radius.circular(figure.radius),
    );
    final matrix = Matrix4.identity()
      ..translateByDouble(figure.centre.dx, figure.centre.dy, 0, 1)
      ..rotateZ(figure.tilt * _deg);
    return (Path()..addRRect(rect)).transform(matrix.storage);
  }

  @override
  bool shouldRepaint(_LiveTabPainter old) =>
      old.color != color || old.selected != selected;
}

/// The Chats tab's icon: a soft, tilted speech bubble (tool/icons/custom/
/// chats.svg, from build_shapes.py) with three dots. Now and then the dots
/// type in a wave, the bubble pops as if a message came in, or the outer
/// dots turn into a buddy's eyes and look around before going back.
class ChatTabIcon extends _LiveIcon {
  const ChatTabIcon({super.key, required super.color, required super.selected});

  @override
  State<ChatTabIcon> createState() => _ChatTabIconState();
}

class _ChatTabIconState extends State<ChatTabIcon>
    with SingleTickerProviderStateMixin, _Lively<ChatTabIcon> {
  // How far each dot is lifted, the bubble's pop, how far the dots have
  // become eyes, where those eyes look and how open they are.
  final _lift = [0.0, 0.0, 0.0];
  var _pop = 0.0, _eyes = 0.0, _lid = 1.0;
  var _look = Offset.zero;

  @override
  void settle() {
    _lift.fillRange(0, 3, 0);
    _pop = _eyes = 0;
    _lid = 1;
    _look = Offset.zero;
  }

  /// The dots rise one after another, like someone typing.
  Future<void> _type(int run, int waves) => _play(run, 620 * waves, (t) {
    final u = (t * waves) % 1;
    for (var i = 0; i < 3; i++) {
      final q = (u - i * .16) / .52;
      _lift[i] = t >= 1 || q <= 0 || q >= 1 ? 0 : math.sin(math.pi * q);
    }
  });

  Future<void> _popIn(int run) =>
      _play(run, 300, (t) => _pop = math.sin(math.pi * t));

  Future<void> _morph(int run, double to) {
    final from = _eyes;
    return _play(
      run,
      260,
      (t) => _eyes = from + (to - from) * Curves.easeInOutCubic.transform(t),
    );
  }

  @override
  Future<void> idle(int run) async {
    final roll = _random.nextDouble();
    if (roll < .45) return _type(run, 2);
    if (roll < .65) {
      await _popIn(run);
      return _type(run, 1);
    }
    // The dots become eyes and have a look around.
    await _morph(run, 1);
    const spots = [Offset(-1.2, -.6), Offset(1.2, -.4), Offset(.4, .9)];
    await _glance(run, _look, spots[_random.nextInt(spots.length)], _lookAt);
    await _hold(run, 600 + _random.nextInt(700));
    await _blink(run, (lid) => _lid = lid);
    await _glance(run, _look, Offset.zero, _lookAt);
    await _hold(run, 220);
    await _morph(run, 0);
  }

  void _lookAt(Offset look) => _look = look;

  @override
  Future<void> cheer(int run) async {
    if (_eyes > 0) await _morph(run, 0);
    await _popIn(run);
    await _type(run, 1);
  }

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: 24,
    child: CustomPaint(painter: _ChatTabPainter(this)),
  );
}

class _ChatTabPainter extends CustomPainter {
  _ChatTabPainter(this.state) : super(repaint: state._clock);

  final _ChatTabIconState state;

  // The bubble about its own centre, as in build_shapes.py.
  static final Path _bubble = Path.combine(
    PathOperation.union,
    Path()..addRRect(
      RRect.fromRectAndRadius(
        const Rect.fromLTWH(-8.5, -7, 17, 14),
        const Radius.circular(6),
      ),
    ),
    Path()
      ..moveTo(-5.6, 4.2)
      ..lineTo(-6.9, 9.2)
      ..quadraticBezierTo(-7, 9.9, -6.3, 9.6)
      ..lineTo(-.8, 6.6)
      ..close(),
  );

  @override
  void paint(Canvas canvas, Size size) {
    final s = state;
    final color = s.widget.color;
    canvas.save();
    _grid(canvas, size);
    canvas.translate(12, 11.2);
    canvas.rotate(-6 * _deg);
    canvas.scale(1 + .08 * s._pop);
    canvas.saveLayer(const Rect.fromLTWH(-14, -14, 28, 28), Paint());
    // Dots: the outer two slide together and stretch into pill eyes while
    // the middle one shrinks away.
    _shape(canvas, _bubble, color, s.widget.selected, (ink) {
      final m = s._eyes;
      for (var i = 0; i < 3; i++) {
        final side = i - 1;
        if (side == 0 && m >= .99) continue;
        final r = side == 0 ? 1.3 * (1 - m) : 1.3;
        final x = side * (3.8 - 1.7 * m) + s._look.dx * m;
        final y = -1.6 * s._lift[i] - .6 * m + s._look.dy * m;
        final w = r * 2 + side.abs() * m * .3;
        final h = (r * 2 + side.abs() * m * 2.4) * (side == 0 ? 1 : s._lid);
        _pill(canvas, Offset(x, y), Size(w, h), side.abs() * m * -10, 1, ink);
      }
    });
    canvas.restore();
    canvas.restore();
  }

  @override
  bool shouldRepaint(_ChatTabPainter old) => true;
}

/// The Attention tab's icon: a round bell with a buddy's eyes (tool/icons/
/// custom/attention.svg). Now and then it rings with a squint, glances up
/// or blinks; picking the tab rings it properly.
class AttentionTabIcon extends _LiveIcon {
  const AttentionTabIcon({
    super.key,
    required super.color,
    required super.selected,
  });

  @override
  State<AttentionTabIcon> createState() => _AttentionTabIconState();
}

class _AttentionTabIconState extends State<AttentionTabIcon>
    with SingleTickerProviderStateMixin, _Lively<AttentionTabIcon> {
  // The bell's swing in degrees, how open the eyes are, where they look.
  var _swing = 0.0, _lid = 1.0;
  var _look = Offset.zero;

  @override
  void settle() {
    _swing = 0;
    _lid = 1;
    _look = Offset.zero;
  }

  /// A swing that dies away, the eyes squinting while it rings.
  Future<void> _ring(int run, double degrees, int ms) => _play(run, ms, (t) {
    _swing = t >= 1
        ? 0
        : degrees * math.sin(2 * math.pi * 2.5 * t) * math.pow(1 - t, 1.4);
    _lid = 1 - .55 * math.sin(math.pi * t);
  });

  void _lookAt(Offset look) => _look = look;

  @override
  Future<void> idle(int run) async {
    final roll = _random.nextDouble();
    if (roll < .4) return _blink(run, (lid) => _lid = lid, 190);
    if (roll < .75) return _ring(run, 11, 700);
    const spots = [Offset(-1, -1), Offset(1, -1), Offset(1.2, .3)];
    await _glance(run, _look, spots[_random.nextInt(spots.length)], _lookAt);
    await _hold(run, 600 + _random.nextInt(700));
    await _glance(run, _look, Offset.zero, _lookAt);
  }

  @override
  Future<void> cheer(int run) async {
    if (_look != Offset.zero) await _glance(run, _look, Offset.zero, _lookAt);
    await _ring(run, 18, 950);
    await _blink(run, (lid) => _lid = lid, 170);
  }

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: 24,
    child: CustomPaint(painter: _AttentionTabPainter(this)),
  );
}

class _AttentionTabPainter extends CustomPainter {
  _AttentionTabPainter(this.state) : super(repaint: state._clock);

  final _AttentionTabIconState state;

  // The bell about its own centre, as in build_shapes.py.
  static final Path _bell = Path()
    ..moveTo(-7.6, 4.3)
    ..cubicTo(-6, 3.3, -5.3, 2, -5.3, 0)
    ..lineTo(-5.3, -1.6)
    ..cubicTo(-5.3, -5, -3, -7.3, 0, -7.3)
    ..cubicTo(3, -7.3, 5.3, -5, 5.3, -1.6)
    ..lineTo(5.3, 0)
    ..cubicTo(5.3, 2, 6, 3.3, 7.6, 4.3)
    ..quadraticBezierTo(8.2, 5.3, 7.2, 5.3)
    ..lineTo(-7.2, 5.3)
    ..quadraticBezierTo(-8.2, 5.3, -7.6, 4.3)
    ..close();

  @override
  void paint(Canvas canvas, Size size) {
    final s = state;
    final color = s.widget.color;
    canvas.save();
    _grid(canvas, size);
    canvas.translate(12, 11.3);
    canvas.rotate(-8 * _deg);
    canvas.saveLayer(const Rect.fromLTWH(-14, -14, 28, 28), Paint());
    // The bell swings from its top; the clapper lags the other way.
    canvas.save();
    canvas.translate(0, -7.3);
    canvas.rotate(s._swing * _deg);
    canvas.translate(0, 7.3);
    _shape(canvas, _bell, color, s.widget.selected, (ink) {
      for (final x in const [-1.9, 1.9]) {
        _pill(
          canvas,
          Offset(x, -1.6) + s._look * .9,
          const Size(2, 3.8),
          -6,
          s._lid,
          ink,
        );
      }
    });
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-s._swing * .12, 7.6),
        width: 3.8,
        height: 2.3,
      ),
      Paint()..color = color,
    );
    canvas.restore();
    canvas.restore();
    canvas.restore();
  }

  @override
  bool shouldRepaint(_AttentionTabPainter old) => true;
}

/// The Settings tab's icon: a soft eight-toothed gear with a buddy's eyes
/// (tool/icons/custom/settings.svg). Now and then it clicks round a tooth
/// while the eyes stay level and follow the turn; picking the tab turns it
/// further.
class SettingsTabIcon extends _LiveIcon {
  const SettingsTabIcon({
    super.key,
    required super.color,
    required super.selected,
  });

  @override
  State<SettingsTabIcon> createState() => _SettingsTabIconState();
}

class _SettingsTabIconState extends State<SettingsTabIcon>
    with SingleTickerProviderStateMixin, _Lively<SettingsTabIcon> {
  // How far the gear has turned, in degrees, and the eyes.
  var _turn = 0.0, _lid = 1.0;
  var _look = Offset.zero;

  @override
  void settle() {
    _turn = 0;
    _lid = 1;
    _look = Offset.zero;
  }

  /// Turns by [teeth] teeth (45 degrees each), the eyes looking along.
  Future<void> _click(int run, int teeth, int ms) {
    final from = _turn;
    final look = Offset(teeth.sign * 1.1, -.2);
    return _play(run, ms, (t) {
      _turn = from + teeth * 45 * Curves.easeInOutBack.transform(t);
      _look = look * math.sin(math.pi * t);
      if (t >= 1) _turn %= 45;
    });
  }

  void _lookAt(Offset look) => _look = look;

  @override
  Future<void> idle(int run) async {
    final roll = _random.nextDouble();
    if (roll < .4) return _blink(run, (lid) => _lid = lid, 190);
    if (roll < .8) return _click(run, _random.nextDouble() < .75 ? 1 : -1, 640);
    const spots = [Offset(-1.2, -.4), Offset(1.2, -.6), Offset(0, -1.1)];
    await _glance(run, _look, spots[_random.nextInt(spots.length)], _lookAt);
    await _hold(run, 600 + _random.nextInt(700));
    await _glance(run, _look, Offset.zero, _lookAt);
  }

  @override
  Future<void> cheer(int run) async {
    await _click(run, 2, 820);
    await _blink(run, (lid) => _lid = lid, 170);
  }

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: 24,
    child: CustomPaint(painter: _SettingsTabPainter(this)),
  );
}

class _SettingsTabPainter extends CustomPainter {
  _SettingsTabPainter(this.state) : super(repaint: state._clock);

  final _SettingsTabIconState state;

  // r(a) = base + amp * tanh(k cos 8a), as in build_shapes.py.
  static final Path _gear = () {
    const base = 7.1, amp = 1.15, k = 3.2, steps = 240;
    final norm = _tanh(k);
    final path = Path();
    for (var i = 0; i < steps; i++) {
      final a = 2 * math.pi * i / steps;
      final r = base + amp * _tanh(k * math.cos(8 * a)) / norm;
      final x = r * math.cos(a), y = r * math.sin(a);
      i == 0 ? path.moveTo(x, y) : path.lineTo(x, y);
    }
    return path..close();
  }();

  static double _tanh(double x) {
    final e = math.exp(2 * x);
    return (e - 1) / (e + 1);
  }

  @override
  void paint(Canvas canvas, Size size) {
    final s = state;
    final color = s.widget.color;
    canvas.save();
    _grid(canvas, size);
    canvas.translate(12, 12);
    canvas.saveLayer(const Rect.fromLTWH(-14, -14, 28, 28), Paint());
    final gear = _gear.transform(
      (Matrix4.identity()..rotateZ((8 + s._turn) * _deg)).storage,
    );
    _shape(canvas, gear, color, s.widget.selected, (ink) {
      for (final eye in const [Offset(-1.7, .1), Offset(1.7, -.3)]) {
        _pill(canvas, eye + s._look * .9, const Size(2, 3.8), -8, s._lid, ink);
      }
    });
    canvas.restore();
    canvas.restore();
  }

  @override
  bool shouldRepaint(_SettingsTabPainter old) => true;
}
