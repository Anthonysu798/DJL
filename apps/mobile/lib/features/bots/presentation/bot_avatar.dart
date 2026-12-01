import 'package:flutter/material.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';

/// A bot's face: its emoji on a tile of its own colour.
class BotAvatar extends StatelessWidget {
  const BotAvatar({
    super.key,
    required this.emoji,
    required this.color,
    this.size = 40,
  });
  final String emoji;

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
        child: emoji.isEmpty
            ? Icon(DjlIcons.bot, size: size * .5, color: colors.inkMuted)
            : Text(
                emoji,
                textScaler: TextScaler.noScaling,
                style: TextStyle(fontSize: size * .5, height: 1),
              ),
      ),
    );
  }
}
