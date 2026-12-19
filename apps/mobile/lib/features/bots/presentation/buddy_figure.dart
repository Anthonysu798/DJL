import 'dart:math' as math;
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart' show Ticker;
import '../../../core/design/djl_haptics.dart';
import 'bot_motion.dart';
import '../data/buddy_spec.dart';

/// What a buddy is doing, which it acts out like on the desktop
/// (`LiveBuddy`): each state brings a temperament and a reaction on entry.
enum BuddyMood { idle, thinking, working, waiting, blocked, done }

/// A DJL Buddy, drawn natively from the desktop's Buddy Lab kit: a coloured
/// body with a face that looks around, blinks and changes expression. With
/// [animate] it lives (breathes, glances, does little habits of its own and
/// acts out [mood]); otherwise, or under reduced motion, it holds still.
/// With [interactive] a tap gets a reaction, a quick second tap makes it
/// dizzy and a long press sends hearts.
class BuddyFigure extends StatefulWidget {
  const BuddyFigure({
    super.key,
    required this.buddy,
    required this.size,
    this.color,
    this.animate = false,
    this.interactive = false,
    this.mood = BuddyMood.idle,
    this.cheer = false,
  });

  final BuddySpec buddy;
  final double size;

  /// `#rrggbb` body colour; anything else keeps the buddy's own.
  final String? color;
  final bool animate, interactive;
  final BuddyMood mood;

  /// Turning this on makes the buddy hop for joy once (a picker's new pick).
  final bool cheer;

  /// Whether animated buddies keep living. Widget tests turn it off
  /// (test/flutter_test_config.dart) so `pumpAndSettle` can finish.
  static bool loop = true;

  /// The body colour for [value], or the buddy's own.
  static Color colorFor(BuddySpec buddy, String? value) {
    final match = RegExp(r'^#([0-9a-fA-F]{6})$').firstMatch(value ?? '');
    return match == null
        ? buddy.color
        : Color(0xFF000000 | int.parse(match.group(1)!, radix: 16));
  }

  @override
  State<BuddyFigure> createState() => _BuddyFigureState();
}

class _BuddyFigureState extends State<BuddyFigure>
    with SingleTickerProviderStateMixin {
  late final _life = _BuddyLife(widget.buddy, widget.mood);
  Ticker? _ticker;
  DateTime? _lastTap;
  var _streak = 0;

  bool get _live =>
      BuddyFigure.loop && widget.animate && !botReduceMotion(context);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(BuddyFigure old) {
    super.didUpdateWidget(old);
    if (old.buddy != widget.buddy) _life.buddy = widget.buddy;
    if (old.mood != widget.mood) _life.setMood(widget.mood);
    _sync();
    if (widget.cheer && !old.cheer && _live) _life.react('Hop');
  }

  void _sync() {
    if (_live) {
      _ticker ??= createTicker((elapsed) {
        _life.step(elapsed.inMicroseconds / 1000);
      });
      if (!_ticker!.isActive) _ticker!.start();
    } else {
      _ticker?.stop();
      _life.rest();
    }
  }

  void _tap({bool long = false}) {
    DjlHaptics.impact();
    if (!_live) return;
    final now = DateTime.now();
    final quick =
        _lastTap != null && now.difference(_lastTap!).inMilliseconds < 440;
    _streak = long ? 0 : (quick ? _streak + 1 : 1);
    _lastTap = long ? null : now;
    _life.react(
      long
          ? 'Hearts'
          : _streak == 1
          ? null
          : _streak == 2
          ? 'Dizzy'
          : _streak.isOdd
          ? 'Stars'
          : 'Giggle',
    );
  }

  @override
  void dispose() {
    _ticker?.dispose();
    _life.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final figure = RepaintBoundary(
      child: CustomPaint(
        size: Size.square(widget.size),
        painter: _BuddyPainter(
          _life,
          BuddyFigure.colorFor(widget.buddy, widget.color),
        ),
      ),
    );
    if (!widget.interactive) return figure;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      excludeFromSemantics: true,
      onTap: _tap,
      onLongPress: () => _tap(long: true),
      child: figure,
    );
  }
}

// ── Motion ──────────────────────────────────────────────────────────────

double _clamp(double v, [double a = 0, double b = 1]) => v.clamp(a, b);
double _smooth(double x) {
  x = _clamp(x);
  return x * x * (3 - 2 * x);
}

double _mix(double a, double b, double s) => a + (b - a) * s;
double _pulse(double t, double a, double b, double c, double d) =>
    _smooth((t - a) / (b - a)) * (1 - _smooth((t - c) / (d - c)));

/// The temperament and entry reaction for each state, as on the desktop.
const _moodLife = {
  BuddyMood.thinking: (BuddyPersonality.dreamy, 'Tilt'),
  BuddyMood.working: (BuddyPersonality.bouncy, 'Hop'),
  BuddyMood.waiting: (BuddyPersonality.curious, 'Double take'),
  BuddyMood.blocked: (BuddyPersonality.shy, 'Dizzy'),
  BuddyMood.done: (BuddyPersonality.cheeky, 'Stars'),
};

/// Reactions each temperament prefers when tapped.
const _preferred = {
  BuddyPersonality.curious: ['Tilt', 'Double take', 'Surprise', 'Peek'],
  BuddyPersonality.bouncy: ['Hop', 'Pop', 'Bounce', 'Wiggle'],
  BuddyPersonality.dreamy: ['Hearts', 'Stars', 'Tilt', 'Wink'],
  BuddyPersonality.cheeky: ['Wink', 'Giggle', 'Wiggle', 'Hop'],
  BuddyPersonality.shy: ['Peek', 'Hearts', 'Wink', 'Giggle'],
};

const _durations = {
  'Hearts': 1360.0,
  'Dizzy': 1540.0,
  'Stars': 1250.0,
  'Double take': 1180.0,
  'Wink': 1050.0,
  'Spin': 1100.0,
};

/// A buddy waiting on the person looks up again this often.
const _waitingNudgeMs = 9000.0;

/// One frame of a buddy: where its body and face are and what its eyes do.
class _Frame {
  var x = 0.0, y = 0.0, angle = 0.0, sx = 1.0, sy = 1.0;
  var u = 0.0, v = 0.0, roll = 0.0, perspective = 1.0, lift = 0.0;
  var mood = '', mouth = '', raise = 0.0, eyeSpin = 0.0, awake = 0.0;
  var turn = 1, wobble = 0.0;
  final forms = ['open', 'open'], opening = [1.0, 1.0], blink = [1.0, 1.0];
  String? burst;
  var burstAt = 0.0, burstParty = 0.0, burstDir = 1;
}

/// The Buddy Lab's motion loop, ported: breathing and bobbing, glances and
/// blinks on its own schedule, habits when left alone, reactions to taps and
/// states. It notifies the painter once per frame.
class _BuddyLife extends ChangeNotifier {
  _BuddyLife(this.buddy, BuddyMood mood) : _mood = mood {
    _random = math.Random(buddy.seed * 7919 + identityHashCode(this));
    _phase = _rand(0, 6.28);
    _pace = _temper.tempo * _rand(.93, 1.07);
  }

  BuddySpec buddy;
  BuddyMood _mood;
  late final math.Random _random;
  late double _phase, _pace;
  final frame = _Frame();

  double? _born, _last;
  var _nextLook = 0.0, _lx = 0.0, _ly = 0.0, _gx = 0.0, _gy = 0.0;
  var _nextBlink = 0.0, _blinkAt = -1e6, _blinkLen = 180.0, _second = false;
  String? _habit;
  var _habitAt = 0.0, _habitSpan = 1.0, _nextHabit = 0.0, _turn = 1;
  String? _action;
  var _actionAt = -1e6, _duration = 1.0, _dir = 1, _party = 0.0;
  var _rollSpeed = 0.0, _nextNudge = 0.0;
  final _changed = [0.0, 0.0];

  BuddyPersonality get _temper => _moodLife[_mood]?.$1 ?? buddy.personality;

  double _rand(double a, double b) => _mix(a, b, _random.nextDouble());
  int _sign() => _random.nextBool() ? -1 : 1;

  void setMood(BuddyMood mood) {
    if (mood == _mood) return;
    _mood = mood;
    _pace = _temper.tempo * _rand(.93, 1.07);
    final enter = _moodLife[mood]?.$2;
    if (enter != null && _last != null) react(enter);
  }

  /// Plays [type], or one the buddy picks for its temperament.
  void react([String? type]) {
    final now = _last ?? 0;
    if (type == null) {
      final pool = [
        'Bounce', 'Wiggle', 'Hop', 'Pop', 'Tilt', 'Peek', 'Hearts', //
        'Stars', 'Giggle', 'Wink', 'Surprise',
        ..._preferred[_temper]!,
      ].where((r) => r != _action).toList();
      type = pool[_random.nextInt(pool.length)];
    }
    _action = type;
    _duration = (_durations[type] ?? 970) * _rand(.96, 1.07);
    _actionAt = now;
    _dir = _sign();
    _party = _rand(0, 2 * math.pi);
    _habit = null;
    _nextHabit = now + _duration + _rand(460, 1500);
    _nextBlink = now + _duration + _rand(270, 2700);
    frame
      ..burst = type
      ..burstAt = now
      ..burstParty = _party
      ..burstDir = _dir;
  }

  /// The still pose: centred, eyes open, at rest.
  void rest() {
    final f = frame;
    f
      ..x = 0
      ..y = 0
      ..angle = 0
      ..sx = 1
      ..sy = 1
      ..u = 0
      ..v = 0
      ..roll = 0
      ..perspective = 1
      ..mood = ''
      ..mouth = ''
      ..awake = 0
      ..burst = null;
    for (var s = 0; s < 2; s++) {
      f.forms[s] = _baseForm(s);
      f.opening[s] = 1;
      f.blink[s] = 1;
    }
    notifyListeners();
  }

  String _baseForm(int side) =>
      buddy.eyes == BuddyEyes.happy ||
          (buddy.eyes == BuddyEyes.wink && side == 1)
      ? 'arc'
      : 'open';

  void _chooseHabit(double now) {
    final habits = _temper.habits.where((h) => h != _habit).toList();
    _habit = habits[_random.nextInt(habits.length)];
    _habitAt = now;
    _turn = _sign();
    _habitSpan =
        _rand(1040, 1570) /
        _pace *
        (_habit == 'yawn' || _habit == 'drift' ? 1.55 : 1);
    _nextHabit = now + _habitSpan + _rand(1150, 3450) / _pace;
  }

  double _eyelid(double now, int side, bool allow) {
    if (allow && now >= _nextBlink) {
      _blinkAt = now;
      _blinkLen = _rand(125, 235) / math.sqrt(_pace);
      _second = _random.nextDouble() < .16;
      _nextBlink = now + _rand(2200, 7400) / math.sqrt(_pace);
    }
    if (!allow) return 1;
    final b = (now - _blinkAt - (side == 1 ? 9 : 0)) / _blinkLen;
    double close(double t) => _pulse(t, 0, .36, .45, 1);
    return 1 - .915 * math.max(close(b), _second ? close(b - 1.52) : 0);
  }

  void step(double now) {
    if (_born == null) {
      _born = now;
      _last = now;
      _nextBlink = now + _rand(1300, 5400);
      _nextHabit = now + _rand(900, 2600);
      _nextNudge = now + _waitingNudgeMs;
    }
    final dt = _clamp(now - _last!, 0, 48);
    _last = now;
    double chase(double ms) => 1 - math.exp(-dt / ms);
    final energy = _temper.energy;
    final t = (now - _born!) * .001 * _pace + _phase;
    final elapsed = now - _actionAt;
    final p = _clamp(elapsed / _duration);
    final active = _action != null && p < 1;
    if (!active) _action = null;

    if (_mood == BuddyMood.waiting && now > _nextNudge) {
      _nextNudge = now + _waitingNudgeMs;
      if (!active) react('Peek');
    }
    if (!active && now > _nextHabit) _chooseHabit(now);
    if (now >= _nextLook) {
      _lx = _sign() * _rand(.25, .87);
      _ly = _rand(-.66, .54);
      if (_random.nextDouble() < .22) {
        _lx *= .1;
        _ly *= .2;
      }
      // States steer where it looks: up while thinking, down at its work.
      if (_mood == BuddyMood.thinking) _ly = _rand(-.8, -.45);
      if (_mood == BuddyMood.working) _ly = _rand(.2, .5);
      if (_mood == BuddyMood.blocked) _ly = _rand(.3, .6);
      _nextLook = now + _rand(860, 2750) / _pace;
      if (_random.nextDouble() < .21 && _nextBlink - now > 1000) {
        _nextBlink = now + _rand(20, 130);
      }
    }

    var tx = _lx, ty = _ly;
    var head = 0.0, body = 0.0, squash = 0.0, rise = 0.0, side = 0.0;
    var zoom = 1.0, mood = '', mouth = '', raise = 0.0, eyeSpin = 0.0;
    var turn = _turn;

    final q = _clamp((now - _habitAt) / _habitSpan);
    final w = _habit != null && !active ? _pulse(q, 0, .23, .69, 1) : 0.0;
    final wave = math.sin(q * 2 * math.pi), swirl = math.sin(q * 4 * math.pi);
    if (w > .001) {
      switch (_habit) {
        case 'scan':
          tx = _mix(_lx, _turn * (1 - 2 * _smooth((q - .39) / .11)) * .83, w);
          ty = -.13;
          head = _turn * wave * 16 * w;
          raise = w;
        case 'listen':
          tx = _mix(_lx, _turn * .41, w);
          ty = _mix(_ly, -.21, w);
          head = _turn * 23 * w;
          body = _turn * 7 * w;
          raise = w;
        case 'peek':
          tx = _mix(_lx, _turn * .91, w);
          ty = _mix(_ly, .08, w);
          side = 3 * w * _turn;
          head = -_turn * 13 * w;
          rise = 2 * w;
          raise = w;
        case 'wonder':
          tx = _mix(_lx, _turn * .52, w);
          ty = _mix(_ly, -.76, w);
          head = -_turn * 12 * w;
          rise = -4 * w;
          if (w > .43) (mood, mouth) = ('wide', 'o');
        case 'look':
          tx = _mix(_lx, _turn * .68, w);
          ty = _mix(_ly, -.49, w);
          body = _turn * 6 * w;
          head = _turn * 10 * w;
        case 'hop':
          rise = -10 * wave.abs() * w;
          squash = .12 * swirl * w;
          body = 12 * _turn * wave * w;
          if (w > .6) mood = 'joy';
        case 'giggle':
          rise = -4 * math.sin(q * math.pi * 4).abs() * w;
          squash = math.sin(q * math.pi * 8) * .063 * w;
          head = _turn * 9 * w;
          if (w > .35) (mood, mouth) = ('joy', 'smile');
        case 'blush':
          ty = _mix(_ly, .5, w);
          head = -_turn * 16 * w;
          rise = 4 * w;
          if (w > .48) (mood, mouth) = ('soft', 'smile');
        case 'stretch':
          rise = -6 * w;
          squash = -.12 * w;
          head = _turn * 12 * w;
          ty = _mix(_ly, -.5, w);
          if (w > .55) mood = 'soft';
        case 'yawn':
          head = _turn * 14 * w;
          rise = 3 * w;
          ty = _mix(_ly, .29, w);
          if (w > .32) (mood, mouth) = ('sleep', 'o');
        case 'wink':
          head = _turn * 13 * w;
          body = _turn * 5 * w;
          if (w > .57) (mood, mouth) = ('wink', 'smile');
        case 'wiggle':
          body = 12 * w * swirl;
          head = -8 * w * wave;
          if (w > .54) mood = 'joy';
        case 'drift':
          rise = 4 * w;
          head = _turn * 19 * w;
          if (w > .5) mood = 'sleep';
        case 'sway':
          side = wave * w * 5;
          body = wave * w * 15;
          head = _turn * w * 14;
        case 'float':
          rise = -8 * w;
          body = _turn * 12 * w;
          head = -_turn * w * 18;
      }
    }

    if (active) {
      final e = _pulse(p, 0, .12, .78, 1);
      final arc = math.sin(math.pi * p);
      turn = _dir;
      switch (_action) {
        case 'Bounce':
          rise = -12 * arc;
          squash = .12 * math.sin(2 * math.pi * p) * (1 - p);
          if (e > .4) mood = 'joy';
        case 'Hop':
          rise = -18 * math.sin(math.pi * _clamp(p / .7));
          squash = p > .7 ? .1 * math.sin(math.pi * (p - .7) / .3) : -.06 * arc;
          if (e > .3) (mood, mouth) = ('joy', 'smile');
        case 'Wiggle':
          body = 14 * math.sin(4 * math.pi * p) * (1 - p);
          if (e > .3) mood = 'joy';
        case 'Spin':
          body = 360 * _smooth(p) * _dir;
          if (e > .3) mood = 'squeeze';
        case 'Pop':
          zoom = 1 + .18 * arc;
          mood = p < .4 ? 'wide' : 'joy';
          mouth = p < .4 ? 'o' : 'smile';
        case 'Tilt':
          head = _dir * 22 * arc;
          tx = _dir * .5 * e;
          ty = -.4 * e;
          raise = e;
          if (e > .3) mood = 'curious';
        case 'Peek':
          side = 7 * _dir * arc;
          head = -_dir * 14 * arc;
          tx = _dir * .9 * e;
          ty = .05;
          raise = e;
        case 'Hearts':
          rise = -6 * arc;
          head = _dir * 8 * arc;
          if (e > .2) (mood, mouth) = ('love', 'smile');
        case 'Dizzy':
          body = 9 * math.sin(6 * math.pi * p) * (1 - p);
          eyeSpin = 720 * p;
          if (e > .15) mood = 'spiral';
        case 'Stars':
          rise = -10 * arc;
          if (e > .2) (mood, mouth) = ('stars', 'smile');
          eyeSpin = 90 * p;
        case 'Giggle':
          rise = -4 * math.sin(p * math.pi * 4).abs();
          squash = math.sin(p * math.pi * 8) * .063;
          head = _dir * 9 * arc;
          if (e > .2) (mood, mouth) = ('joy', 'smile');
        case 'Wink':
          head = _dir * 13 * arc;
          body = _dir * 5 * arc;
          if (e > .3) (mood, mouth) = ('wink', 'smile');
        case 'Surprise':
          rise = -8 * _pulse(p, 0, .1, .5, 1);
          zoom = 1 + .08 * e;
          if (e > .1) (mood, mouth) = ('wide', 'o');
        case 'Double take':
          tx = _dir * .81 * (1 - 2 * _smooth((p - .32) / .13)) * e;
          head = -_dir * 10 * arc;
          mood = p < .36 ? 'curious' : 'wide';
          if (p > .36 && e > .3) mouth = 'o';
          raise = e;
      }
    }

    // Eyes follow their target; the face rolls toward the head on a spring.
    _gx = _mix(_gx, tx, chase(120));
    _gy = _mix(_gy, ty, chase(120));
    final f = frame;
    final goal = head + energy * (_gx * 7.2 + 2.4 * math.sin(t * .97));
    for (var left = dt; left > 0; left -= 8) {
      final ds = math.min(left, 8) * .001;
      _rollSpeed += ((goal - f.roll) * 262 - 26 * _rollSpeed) * ds;
      f.roll += _rollSpeed * ds;
    }
    final breathing = math.sin(t * 2.2) * .017;
    f
      ..x = side + _gx * 2 + math.sin(t * 1.51) * 1.2
      ..y = rise + 2.6 * math.sin(t * 1.92) + _gy * 2.1
      ..angle = body + _gx * 5.8 + math.sin(t * 1.32) * 3.9 * energy
      ..sx = zoom + squash * .8 + breathing
      ..sy = zoom - squash - breathing
      ..lift = _clamp(-rise / 18);
    final easing = 1 - .25 * _clamp(f.roll.abs() / 29);
    var u = _gx * .92 * easing, v = _gy * .92 * easing;
    if (mood == 'wide' || mood == 'curious' || mouth.isNotEmpty) {
      u *= .78;
      v *= .78;
    }
    final mag = math.sqrt(u * u + v * v);
    final safe = buddy.narrow
        ? .81
        : buddy.shape == 'triangle'
        ? .91
        : 1.0;
    f
      ..u = u * safe
      ..v = v * safe
      ..perspective = safe * (1 - .07 * mag - .002 * f.roll.abs())
      ..mood = mood
      ..mouth = mouth.isEmpty ? f.mouth : mouth
      ..raise = raise
      ..eyeSpin = eyeSpin
      ..turn = turn
      ..wobble = p;
    f.awake = _mix(f.awake, mouth.isNotEmpty ? 1 : 0, chase(52));
    if (f.awake < .02) f.mouth = '';

    for (var s = 0; s < 2; s++) {
      final sideSign = s == 0 ? -1 : 1;
      var form = _baseForm(s);
      if (mood == 'joy') form = 'arc';
      if (mood == 'wink') form = sideSign == turn ? 'arc' : 'open';
      if (mood == 'wide' || mood == 'curious') form = 'open';
      if (const {
        'stars',
        'spiral',
        'love',
        'sleep',
        'squeeze',
        'soft',
      }.contains(mood)) {
        form = mood;
      }
      if (f.forms[s] != form) {
        f.forms[s] = form;
        _changed[s] = now;
      }
      f.opening[s] = .34 + .66 * _smooth((now - _changed[s]) / 98);
      f.blink[s] = _eyelid(now, s, mood.isEmpty);
    }
    if (f.burst != null && now - f.burstAt > 1600) f.burst = null;
    notifyListeners();
  }
}

// ── Drawing ─────────────────────────────────────────────────────────────

Path _svg(String d) => _pathOf(d);

final _arc = _svg('M-5 2Q0-7 5 2');
final _squeeze = _svg('M-4-4L3 0-4 4');
final _sleep = _svg('M-5 0Q0 4 5 0');
final _soft = _svg('M-5 1Q0-4 5 1');
final _heart = _svg('M0-5C-5-13-15-4-6 4L0 10 6 4C15-4 5-13 0-5Z');
final _star = _svg('M0-11L3-4 10-3 5 2 6 10 0 6-6 10-5 2-10-3-3-4Z');
final _spiral = _svg('M0 0C-1-3-5 0-3 3C-1 6 5 6 6 0C7-8-5-11-9-3Q-12 4-5 9');
final _spark = _svg('M0-5Q.7-.7 4 0Q.7.7 0 5Q-.7.7-4 0Q-.7-.7 0-5Z');

/// A tiny parser for the few absolute SVG commands the kit's face uses
/// (M, L, Q, C, Z, with implicit repeats).
Path _pathOf(String d) {
  final path = Path();
  final tokens = RegExp(
    r'[MLQCZ]|-?(?:\d+\.?\d*|\.\d+)',
  ).allMatches(d).map((m) => m[0]!).toList();
  var i = 0, cmd = 'M';
  double n() => double.parse(tokens[i++]);
  while (i < tokens.length) {
    if (RegExp(r'^[MLQCZ]$').hasMatch(tokens[i])) cmd = tokens[i++];
    switch (cmd) {
      case 'M':
        path.moveTo(n(), n());
        cmd = 'L';
      case 'L':
        path.lineTo(n(), n());
      case 'Q':
        path.quadraticBezierTo(n(), n(), n(), n());
      case 'C':
        path.cubicTo(n(), n(), n(), n(), n(), n());
      case 'Z':
        path.close();
    }
  }
  return path;
}

/// White eyes on every coloured body; near-black only on a very pale one.
Color _eyeInk(Color body) {
  final l = body.r * 255 * .299 + body.g * 255 * .587 + body.b * 255 * .114;
  return l < 215 ? Colors.white : const Color(0xff18171b);
}

/// Each body is recorded once per colour and replayed every frame: one flat
/// colour, with a faint rim only on a white or near-black body so it still
/// reads on a page or card of the same colour.
final _bodies = <String, ui.Picture>{};

ui.Picture _bodyPicture(BuddySpec buddy, Color color) {
  final key = '${buddy.id}:${color.toARGB32()}';
  return _bodies[key] ??= () {
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    final path = buddy.path;
    canvas.drawPath(path, Paint()..color = color);
    final l = color.r * .299 + color.g * .587 + color.b * .114;
    if (l > .93 || l < .12) {
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = (l > .5 ? const Color(0xff11111a) : Colors.white)
              .withValues(alpha: .16),
      );
    }
    return recorder.endRecording();
  }();
}

class _BuddyPainter extends CustomPainter {
  _BuddyPainter(this.life, this.color) : super(repaint: life);
  final _BuddyLife life;
  final Color color;

  static const _deg = math.pi / 180;

  @override
  void paint(Canvas canvas, Size size) {
    final buddy = life.buddy;
    final f = life.frame;
    final ink = _eyeInk(color);
    canvas.save();
    canvas.translate(size.width / 2, size.height / 2);
    canvas.scale(size.width / 128);

    canvas.save();
    canvas.translate(f.x, f.y);
    canvas.rotate(f.angle * _deg);
    canvas.scale(f.sx, f.sy);
    canvas.rotate(buddy.tilt * _deg);
    canvas.drawPicture(_bodyPicture(buddy, color));

    // The face: eyes only, no mouth.
    canvas.translate(f.u * buddy.travel, buddy.y + f.v * buddy.vy);
    canvas.rotate(f.roll * _deg);
    canvas.scale(f.perspective);
    final fill = Paint()..color = ink;
    final stroke = Paint()
      ..color = ink
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final dot = buddy.eyes == BuddyEyes.dots;
    final u = f.u, v = f.v, mag = math.sqrt(u * u + v * v);
    for (var s = 0; s < 2; s++) {
      final side = s == 0 ? -1 : 1;
      final form = f.forms[s];
      final far = side * u;
      final lifted = side == f.turn
          ? math.max(f.raise, f.mood == 'curious' ? 1.0 : 0.0)
          : 0.0;
      final dx = side * buddy.space * (1 - .22 * u * u) * (dot ? 1.07 : 1);
      final dy = side * u * v * 3.5 - lifted * 3.3;
      var angle =
          u * v * 34 +
          far * 3.4 -
          lifted * 11 * side +
          (buddy.id == 'snow' ? side * -5 : 0);
      final r = (dot ? buddy.w * 1.38 - mag * 2.15 : buddy.w) * buddy.scale;
      var rx = r * (1 - .23 * far - .09 * mag * mag);
      var ry =
          (dot ? buddy.w * 1.42 + mag * 5.8 : buddy.h + .9 * mag) *
          buddy.scale *
          (1 - .04 * far);
      canvas.save();
      canvas.translate(dx, dy);
      switch (form) {
        case 'open':
          if (f.mood == 'wide') {
            rx = buddy.w * 1.37;
            ry = rx * 1.16;
          }
          if (f.mood == 'curious') {
            ry *= lifted > 0 ? 1.11 : .72;
            rx *= lifted > 0 ? 1.07 : .93;
          }
          ry = math.max(1.28, ry * f.blink[s] * f.opening[s]);
          canvas.rotate(angle * _deg);
          canvas.drawRRect(
            RRect.fromRectAndRadius(
              Rect.fromCenter(
                center: Offset.zero,
                width: rx * 2,
                height: ry * 2,
              ),
              Radius.circular(math.min(rx, ry)),
            ),
            fill,
          );
        case 'arc' || 'sleep' || 'soft' || 'squeeze':
          canvas.rotate(angle * _deg);
          var sx = buddy.w / 5.5 * (1 - far * .16);
          if (form == 'squeeze') sx *= -side;
          canvas.scale(
            sx,
            f.opening[s] * f.blink[s] * (form == 'soft' ? .78 : 1),
          );
          canvas.drawPath(switch (form) {
            'arc' => _arc,
            'squeeze' => _squeeze,
            'sleep' => _sleep,
            _ => _soft,
          }, stroke..strokeWidth = form == 'sleep' ? 4.4 : 5.8);
        default:
          final k =
              buddy.space /
              14 *
              (.98 + .08 * math.sin(f.wobble * math.pi * 6)) *
              f.opening[s];
          if (form == 'spiral') angle += f.eyeSpin * side;
          if (form == 'stars') angle += f.eyeSpin;
          canvas.rotate(angle * _deg);
          canvas.scale(k);
          if (form == 'spiral') {
            canvas.drawPath(_spiral, stroke..strokeWidth = 3.6);
          } else {
            canvas.drawPath(form == 'love' ? _heart : _star, fill);
          }
      }
      canvas.restore();
    }
    canvas.restore();

    _burst(canvas, f, buddy);
    canvas.restore();
  }

  void _burst(Canvas canvas, _Frame f, BuddySpec buddy) {
    final type = f.burst;
    if (type == null || life._last == null) return;
    final elapsed = life._last! - f.burstAt;
    final duration = _durations[type] ?? 970;
    final b = _clamp(elapsed / math.min(860, duration * .8));
    if (b <= 0 || b >= 1) return;
    final opacity = _pulse(b, 0, .075, .62, 1);
    final love = type == 'Hearts';
    final big = love || type == 'Stars' || type == 'Dizzy';
    final paint = Paint()
      ..color =
          (love
                  ? const Color(0xfff44f83)
                  : big
                  ? const Color(0xffffb821)
                  : color)
              .withValues(alpha: opacity);
    for (var i = 0; i < 7; i++) {
      final theta = i * 2 * math.pi / 7 + f.burstParty + f.burstDir * b * .24;
      final r = 39 + 28 * (1 - math.pow(1 - b, 3)) + 4 * math.sin(i.toDouble());
      final off = love ? b * 15 : 0;
      final sz = (big ? .52 : 1) * (.39 + .66 * math.sin(b * math.pi));
      canvas.save();
      canvas.translate(math.cos(theta) * r, math.sin(theta) * r - off);
      canvas.scale(sz);
      if (big) {
        canvas.drawPath(love ? _heart : _star, paint);
      } else if (i.isOdd) {
        canvas.drawCircle(Offset.zero, 2, paint);
      } else {
        canvas.drawPath(_spark, paint);
      }
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(_BuddyPainter old) =>
      old.color != color || old.life != life;
}
