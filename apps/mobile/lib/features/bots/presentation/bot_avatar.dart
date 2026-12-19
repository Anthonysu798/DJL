import 'package:flutter/material.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../l10n/l10n.dart';
import '../data/bots_repository.dart';
import 'buddy_figure.dart';
import '../data/buddy_spec.dart';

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

/// A buddy's name for a person hearing it ("Pip buddy").
String botMascotLabel(AppLocalizations l10n, BuddySpec buddy) =>
    l10n.botsMascot(buddy.name);

/// How a buddy acts out what its bot is doing.
BuddyMood buddyMoodFor(BotStatus status) => switch (status) {
  BotStatus.working => BuddyMood.working,
  BotStatus.waiting => BuddyMood.waiting,
  BotStatus.failed => BuddyMood.blocked,
  BotStatus.done => BuddyMood.done,
  BotStatus.idle => BuddyMood.idle,
};

/// A bot's face: its buddy in the bot's colour, as on the desktop, or its
/// emoji on a tile of that colour.
class BotAvatar extends StatelessWidget {
  const BotAvatar({
    super.key,
    required this.emoji,
    required this.color,
    this.mascot,
    this.size = 40,
  });
  final String emoji;

  /// A buddy (or an earlier animal, shown as its buddy), drawn in place of
  /// the emoji.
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
    final buddy = buddyFor(mascot);
    if (buddy != null) {
      return ExcludeSemantics(
        child: BuddyFigure(
          buddy: buddy,
          color: color,
          size: size,
          animate: true,
        ),
      );
    }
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
        child: emoji.isEmpty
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
