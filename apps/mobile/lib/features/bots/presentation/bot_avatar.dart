import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../l10n/l10n.dart';
import '../data/bots_repository.dart';

/// A bot's emoji drawn in a fixed square: one line, no text scaling and no
/// leading above or below, scaled evenly to fit. No emoji is stretched or
/// clipped, whatever its glyph's width.
class BotEmoji extends StatelessWidget {
  const BotEmoji(this.emoji, {super.key, required this.size});
  final String emoji;
  final double size;

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: size,
    child: FittedBox(
      fit: BoxFit.contain,
      child: Text(
        emoji,
        maxLines: 1,
        softWrap: false,
        textScaler: TextScaler.noScaling,
        textHeightBehavior: const TextHeightBehavior(
          applyHeightToFirstAscent: false,
          applyHeightToLastDescent: false,
        ),
        style: TextStyle(fontSize: size, height: 1),
      ),
    ),
  );
}

/// The mascots that also come as a looping idle animation, a 320 px
/// animated WebP in `assets/mascots/animated/`: all of them.
final botAnimatedMascots = botMascots.toSet();

/// Whether [id] plays its animation here: it has one, the system has not
/// asked for reduced motion, and the page is showing. A page covered by
/// another route (a chat opened from the Bots tab) has its tickers off; an
/// animated image would otherwise keep decoding frames behind it.
bool botMascotAnimates(BuildContext context, String id) =>
    botAnimatedMascots.contains(id) &&
    !MediaQuery.disableAnimationsOf(context) &&
    TickerMode.of(context);

/// A mascot picture (one of [botMascots]) in a fixed square, never
/// stretched, decoded at the size it is drawn. With [animate], a mascot in
/// [botAnimatedMascots] plays its idle loop unless motion is reduced.
class BotMascot extends StatelessWidget {
  const BotMascot(
    this.id, {
    super.key,
    required this.size,
    this.animate = false,
  });
  final String id;
  final double size;
  final bool animate;

  /// The pictures are 384 px squares and the animations 320 px; a bigger
  /// decode only costs memory.
  static const _source = 384, _animatedSource = 320;

  @override
  Widget build(BuildContext context) {
    final animated = animate && botMascotAnimates(context, id);
    final pixels = (size * MediaQuery.devicePixelRatioOf(context)).round();
    final image = Image.asset(
      animated ? 'assets/mascots/animated/$id.webp' : 'assets/mascots/$id.webp',
      width: size,
      height: size,
      fit: BoxFit.contain,
      cacheWidth: math.min(
        math.max(pixels, 1),
        animated ? _animatedSource : _source,
      ),
      filterQuality: FilterQuality.medium,
      gaplessPlayback: true,
      excludeFromSemantics: true,
    );
    // Each new frame repaints only the picture, not the card around it.
    return animated ? RepaintBoundary(child: image) : image;
  }
}

/// A mascot's name, as a person hears it ("Fox mascot").
String botMascotLabel(AppLocalizations l10n, String id) =>
    l10n.botsMascot(switch (id) {
      'fox' => l10n.botsMascotFox,
      'owl' => l10n.botsMascotOwl,
      'panda' => l10n.botsMascotPanda,
      'bunny' => l10n.botsMascotBunny,
      'cat' => l10n.botsMascotCat,
      'penguin' => l10n.botsMascotPenguin,
      'bear' => l10n.botsMascotBear,
      'octopus' => l10n.botsMascotOctopus,
      'bee' => l10n.botsMascotBee,
      'frog' => l10n.botsMascotFrog,
      'koala' => l10n.botsMascotKoala,
      'dragon' => l10n.botsMascotDragon,
      'robot' => l10n.botsMascotRobot,
      'unicorn' => l10n.botsMascotUnicorn,
      'hedgehog' => l10n.botsMascotHedgehog,
      'otter' => l10n.botsMascotOtter,
      _ => id,
    });

/// A bot's face: its mascot or emoji on a tile of its own colour.
class BotAvatar extends StatelessWidget {
  const BotAvatar({
    super.key,
    required this.emoji,
    required this.color,
    this.mascot,
    this.size = 40,
  });
  final String emoji;

  /// One of [botMascots], drawn in place of the emoji.
  final String? mascot;

  /// `#rrggbb`; anything else falls back to the app's plain tile.
  final String? color;
  final double size;

  static Color? parse(String? value) {
    final match = RegExp(r'^#([0-9a-fA-F]{6})$').firstMatch(value ?? '');
    return match == null
        ? null
        : Color(0xFF000000 | int.parse(match.group(1)!, radix: 16));
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final tile = parse(color);
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: tile ?? djlTileColor(context),
          borderRadius: BorderRadius.circular(size * .3),
          border: tile == null ? Border.all(color: colors.hairline) : null,
        ),
        child: mascot != null && botMascots.contains(mascot)
            // Inset a little, so ears and fins stay inside the rounding.
            ? BotMascot(mascot!, size: size * .86)
            : emoji.isEmpty
            ? Icon(DjlIcons.bot, size: size * .5, color: colors.inkMuted)
            : BotEmoji(emoji, size: size * .56),
      ),
    );
  }
}

/// The card's two-stop gradient for a bot colour: lighter at the top,
/// deeper at the bottom. A bot without a colour gets a neutral one.
List<Color> botGradient(BuildContext context, String? color) {
  final tile = BotAvatar.parse(color);
  if (tile == null) {
    final colors = DjlColors.of(context);
    return Theme.of(context).brightness == Brightness.dark
        ? [colors.surfaceSunken, colors.surfaceRaised]
        : [colors.inkMuted, colors.ink];
  }
  return [
    Color.lerp(tile, Colors.white, .14)!,
    Color.lerp(tile, Colors.black, .42)!,
  ];
}
