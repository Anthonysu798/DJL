import 'dart:ui';
import 'buddy_kit.dart';

/// How a buddy's eyes look at rest (the Buddy Lab's `eyes`).
enum BuddyEyes { bars, dots, happy, wink }

/// A buddy's temperament: its tempo, how much it moves and the little things
/// it does when left alone (the Buddy Lab's `profiles`).
enum BuddyPersonality {
  curious(1, 1, [
    'listen',
    'peek',
    'look',
    'wonder',
    'scan',
    'listen',
    'stretch',
  ]),
  bouncy(1.2, 1.1, ['hop', 'sway', 'stretch', 'look', 'giggle', 'hop', 'wink']),
  dreamy(.73, .82, [
    'sway',
    'look',
    'yawn',
    'wonder',
    'stretch',
    'float',
    'drift',
  ]),
  cheeky(1.08, 1.18, [
    'wink',
    'peek',
    'giggle',
    'scan',
    'sway',
    'look',
    'wiggle',
  ]),
  shy(.87, .82, ['peek', 'look', 'blush', 'listen', 'drift', 'peek', 'wink']);

  const BuddyPersonality(this.tempo, this.energy, this.habits);
  final double tempo, energy;
  final List<String> habits;
}

/// One DJL Buddy from the desktop's Buddy Lab kit: a body outline on a 128
/// grid centred on 0,0 and the numbers its face is drawn from.
class BuddySpec {
  const BuddySpec({
    required this.id,
    required this.color,
    required this.eyes,
    required this.personality,
    required this.shape,
    required this.tilt,
    required this.y,
    required this.space,
    required this.w,
    required this.h,
    required this.travel,
    required this.vy,
    required this.scale,
    required this.seed,
    required this.body,
  });

  final String id, shape;
  final Color color;
  final BuddyEyes eyes;
  final BuddyPersonality personality;

  /// Body tilt in degrees; face height, eye spacing, eye half width and
  /// height, how far the face travels across and down, eye scale.
  final double tilt, y, space, w, h, travel, vy, scale;
  final int seed;

  /// Path commands: 0 move, 1 line, 2 quad, 3 cubic, 4 close.
  final List<double> body;

  /// A buddy's name as the kit writes it ("pip" is Pip). Never translated.
  String get name => id[0].toUpperCase() + id.substring(1);

  /// Bodies whose eyes sit closer in (the kit's `narrow`).
  bool get narrow => const {'star', 'flare', 'bean', 'clover'}.contains(shape);

  static final _paths = <String, Path>{};

  Path get path => _paths[id] ??= _build(body);

  static Path _build(List<double> c) {
    final path = Path();
    var i = 0;
    while (i < c.length) {
      switch (c[i++].toInt()) {
        case 0:
          path.moveTo(c[i], c[i + 1]);
          i += 2;
        case 1:
          path.lineTo(c[i], c[i + 1]);
          i += 2;
        case 2:
          path.quadraticBezierTo(c[i], c[i + 1], c[i + 2], c[i + 3]);
          i += 4;
        case 3:
          path.cubicTo(c[i], c[i + 1], c[i + 2], c[i + 3], c[i + 4], c[i + 5]);
          i += 6;
        default:
          path.close();
      }
    }
    return path;
  }
}

final Map<String, BuddySpec> _byId = {for (final b in buddyKit) b.id: b};

/// Each earlier animal mascot shows as the buddy closest to its role, as on
/// the desktop (`resolveBuddyId`).
const _legacy = {
  'robot': 'pip',
  'owl': 'sunny',
  'fox': 'bloom',
  'octopus': 'pico',
  'penguin': 'tide',
  'bunny': 'nimbus',
  'bee': 'mango',
  'otter': 'ash',
  'panda': 'clover',
  'hedgehog': 'scout',
  'dragon': 'sol',
  'koala': 'ruby',
  'cat': 'stella',
  'bear': 'cooper',
  'frog': 'fern',
  'unicorn': 'bo',
};

/// The buddy a saved mascot shows, or null when it has none.
BuddySpec? buddyFor(String? mascot) =>
    mascot == null ? null : _byId[mascot] ?? _byId[_legacy[mascot]];

/// Whether the computer can save [id] as a mascot: a buddy or an earlier
/// animal.
bool isBotMascot(Object? id) =>
    id is String && (_byId.containsKey(id) || _legacy.containsKey(id));
