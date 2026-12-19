import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';
import '../data/bots_repository.dart';
import 'bot_avatar.dart';
import 'bot_motion.dart';
import 'bot_sheet_parts.dart';
import 'buddy_figure.dart';
import '../data/buddy_spec.dart';

/// What a bot is doing, in words; null when it is idle.
String? botStatusLabel(BuildContext context, BotStatus status) {
  final l10n = context.l10n;
  return switch (status) {
    BotStatus.working => l10n.botsWorking,
    BotStatus.waiting => l10n.botsNeedsAnswer,
    BotStatus.failed => l10n.botsFailed,
    BotStatus.done => l10n.botsDone,
    BotStatus.idle => null,
  };
}

/// A bot as a tall companion card: its colour as a gradient, its mascot or
/// emoji large on a soft glow, its name and what it does, and a Chat pill and
/// a New chat button at the bottom.
class BotCard extends StatelessWidget {
  const BotCard({
    super.key,
    required this.bot,
    required this.status,
    required this.onChat,
    required this.onNewChat,
    required this.onSettings,
    this.starting,
  });
  final Bot bot;
  final BotStatus status;
  final VoidCallback onChat, onNewChat, onSettings;

  /// The computer is making a new chat for this bot: true when New chat
  /// asked, false when Chat did (the bot had none). That button spins.
  final bool? starting;

  // The card is drawn in white on the bot's colour in either theme.
  static const _onCard = Colors.white;
  static final _glass = Colors.black.withValues(alpha: .26);

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final buddy = buddyFor(bot.mascot);
    final light = botIsLight(context);
    // A buddy stands on a flat, soft wash of its own colour and the card's
    // words are in ink; an emoji keeps the bot's colour, with white words.
    final wash = buddy == null
        ? null
        : Color.alphaBlend(
            BuddyFigure.colorFor(
              buddy,
              bot.color,
            ).withValues(alpha: light ? .14 : .24),
            light ? DjlColors.of(context).surface : djlTileColor(context),
          );
    final gradient = wash != null
        ? [wash, wash]
        : botGradient(context, bot.color);
    final onCard = wash != null ? DjlColors.of(context).ink : _onCard;
    final glass = wash != null ? onCard.withValues(alpha: .08) : _glass;
    final label = botStatusLabel(context, status);
    final chip = label == null
        ? null
        : BotStatusChip(
            key: Key('bots.status.${bot.id}'),
            label: label,
            live: status == BotStatus.working,
            onCard: wash == null,
          );
    final card = DecoratedBox(
      decoration: ShapeDecoration(
        shape: RoundedSuperellipseBorder(
          borderRadius: BorderRadius.circular(DjlRadius.lg),
        ),
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: gradient,
        ),
      ),
      child: Stack(
        children: [
          // The illustration: a soft light behind the emoji.
          if (wash == null)
            Positioned.fill(
              child: IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      center: const Alignment(0, -.3),
                      radius: .72,
                      colors: [
                        _onCard.withValues(alpha: .36),
                        _onCard.withValues(alpha: .08),
                        _onCard.withValues(alpha: 0),
                      ],
                      stops: const [0, .55, 1],
                    ),
                  ),
                ),
              ),
            ),
          Padding(
            // From just under the pin and ⋯, so they never sit on the
            // character's ears.
            padding: const EdgeInsets.fromLTRB(
              DjlSpace.md,
              DjlSpace.xxxl,
              DjlSpace.xs,
              DjlSpace.sm,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // The character is the card: it takes every point above the
                // name (the pin and ⋯ float over its corners), and it and the
                // status shrink together on a short card rather than overflow.
                Expanded(
                  child: buddy != null
                      ? _BuddyArt(
                          buddy: buddy,
                          color: bot.color,
                          status: status,
                          chip: chip,
                        )
                      : LayoutBuilder(
                          builder: (context, box) => FittedBox(
                            fit: BoxFit.scaleDown,
                            child: SizedBox(
                              width: box.maxWidth,
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  BotLoop(
                                    active: status == BotStatus.working,
                                    child: bot.emoji.isEmpty
                                        ? Icon(
                                            DjlIcons.bot,
                                            size: 64,
                                            color: onCard,
                                          )
                                        : ExcludeSemantics(
                                            child: BotEmoji(
                                              bot.emoji,
                                              size: 84,
                                            ),
                                          ),
                                  ),
                                  if (chip != null) ...[
                                    const SizedBox(height: DjlSpace.sm),
                                    chip,
                                  ],
                                ],
                              ),
                            ),
                          ),
                        ),
                ),
                Text(
                  bot.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.titleMedium?.copyWith(
                    color: onCard,
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    height: 1.2,
                    letterSpacing: -.3,
                  ),
                ),
                if (bot.description.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    bot.description,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: onCard.withValues(alpha: .75),
                      fontSize: 13,
                      height: 1.3,
                    ),
                  ),
                ],
                const SizedBox(height: DjlSpace.xs),
                Row(
                  children: [
                    Expanded(
                      child: _IconTap(
                        label: l10n.botsChat,
                        onTap: onChat,
                        child: Container(
                          height: 36,
                          decoration: ShapeDecoration(
                            color: glass,
                            shape: const StadiumBorder(),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              _Swap(
                                busy: starting == false,
                                color: onCard,
                                child: Icon(
                                  DjlIcons.chatFill,
                                  size: 16,
                                  color: onCard,
                                ),
                              ),
                              const SizedBox(width: 6),
                              Flexible(
                                child: Text(
                                  l10n.botsChat,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: theme.textTheme.labelLarge?.copyWith(
                                    color: onCard,
                                    fontWeight: FontWeight.w600,
                                    fontSize: 14,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: DjlSpace.sm),
                    _IconTap(
                      key: Key('bots.newChat.${bot.id}'),
                      label: l10n.chatUiNewChat,
                      onTap: onNewChat,
                      child: _Disc(
                        color: onCard,
                        size: 36,
                        child: _Swap(
                          busy: starting == true,
                          color: gradient.last,
                          child: Icon(
                            DjlIcons.add,
                            size: 20,
                            color: gradient.last,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          // Pin and ⋯ float over the art's top corners.
          Positioned(
            left: DjlSpace.md,
            right: DjlSpace.xs,
            top: DjlSpace.xs,
            child: SizedBox(
              height: 44,
              child: Row(
                children: [
                  if (bot.pinned)
                    Semantics(
                      label: l10n.botsPinned,
                      child: _Disc(
                        color: glass,
                        size: 28,
                        child: Icon(DjlIcons.pinFill, size: 14, color: onCard),
                      ),
                    ),
                  const Spacer(),
                  _IconTap(
                    key: Key('bots.more.${bot.id}'),
                    label: l10n.botsOpenSettings(bot.name),
                    onTap: onSettings,
                    child: _Disc(
                      color: glass,
                      size: 32,
                      child: Icon(DjlIcons.more, size: 20, color: onCard),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
    return Semantics(
      container: true,
      label: [bot.name, ?label].join(', '),
      child: BotPressScale(
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onChat,
          onLongPress: onSettings,
          child: card,
        ),
      ),
    );
  }
}

/// A small pill that says what the bot is doing, with a dot that pulses
/// while it works.
class BotStatusChip extends StatelessWidget {
  const BotStatusChip({
    super.key,
    required this.label,
    required this.live,
    this.onCard = true,
  });
  final String label;
  final bool live;

  /// Drawn in white on a bot card; in ink on the page otherwise.
  final bool onCard;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final ink = onCard ? Colors.white : colors.ink;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: ShapeDecoration(
        color: onCard ? Colors.black.withValues(alpha: .26) : botFill(context),
        shape: StadiumBorder(
          side: onCard ? BorderSide.none : botOutline(context),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          BotLoop(
            active: live,
            pulse: true,
            child: Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: ink, shape: BoxShape.circle),
            ),
          ),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: ink,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// A buddy as the card's illustration: as big as the room above the name
/// allows (to 176 pt), alive (it breathes, looks around and acts out what
/// its bot is doing), with the status chip laid over its feet so the chip
/// keeps its size on a short card. It stands on a soft ground shadow, hops
/// when the card is pressed and reacts when it is tapped itself.
class _BuddyArt extends StatelessWidget {
  const _BuddyArt({
    required this.buddy,
    required this.color,
    required this.status,
    required this.chip,
  });
  final BuddySpec buddy;
  final String? color;
  final BotStatus status;
  final Widget? chip;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final side = [box.maxWidth, box.maxHeight, 176.0].reduce(math.min);
      return Stack(
        alignment: Alignment.center,
        children: [
          BotHop(
            shadow: (lift) => _GroundShadow(width: side * .5, lift: lift),
            child: BuddyFigure(
              key: Key('bots.buddy.${buddy.id}'),
              buddy: buddy,
              color: color,
              size: side,
              animate: true,
              interactive: true,
              mood: buddyMoodFor(status),
            ),
          ),
          if (chip != null)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: Center(child: chip),
            ),
        ],
      );
    },
  );
}

/// A soft oval of shade under a character's feet that shrinks and fades as
/// it rises ([lift] 0 to 1).
class _GroundShadow extends StatelessWidget {
  const _GroundShadow({required this.width, required this.lift});
  final double width, lift;

  @override
  Widget build(BuildContext context) => Transform.translate(
    // Just below the feet, so it shows past them.
    offset: Offset(0, width * .1),
    child: Transform.scale(
      scale: 1 - .3 * lift,
      child: CustomPaint(
        size: Size(width, width * .24),
        painter: _OvalShadePainter(alpha: .16 * (1 - .5 * lift)),
      ),
    ),
  );
}

/// A radial fade stretched to fill its oval. (A [RadialGradient] in a
/// decoration is sized to the short side, so on a flat oval it shrinks to
/// a dot.)
class _OvalShadePainter extends CustomPainter {
  const _OvalShadePainter({required this.alpha});
  final double alpha;

  @override
  void paint(Canvas canvas, Size size) {
    final radius = size.width / 2;
    canvas
      ..save()
      ..translate(radius, size.height / 2)
      ..scale(1, size.height / size.width)
      ..drawCircle(
        Offset.zero,
        radius,
        Paint()
          ..shader = RadialGradient(
            colors: [
              Colors.black.withValues(alpha: alpha),
              Colors.black.withValues(alpha: alpha * .45),
              Colors.black.withValues(alpha: 0),
            ],
            stops: const [0, .5, 1],
          ).createShader(Rect.fromCircle(center: Offset.zero, radius: radius)),
      )
      ..restore();
  }

  @override
  bool shouldRepaint(_OvalShadePainter old) => old.alpha != alpha;
}

/// An icon that turns into a small spinner while [busy].
class _Swap extends StatelessWidget {
  const _Swap({required this.busy, required this.color, required this.child});
  final bool busy;
  final Color color;
  final Widget child;

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
    duration: DjlMotion.of(context, DjlMotion.fast),
    transitionBuilder: (child, animation) => ScaleTransition(
      scale: animation,
      child: FadeTransition(opacity: animation, child: child),
    ),
    child: busy
        ? SizedBox.square(
            key: const ValueKey('busy'),
            dimension: 16,
            child: CircularProgressIndicator(strokeWidth: 2, color: color),
          )
        : KeyedSubtree(key: const ValueKey('idle'), child: child),
  );
}

class _Disc extends StatelessWidget {
  const _Disc({required this.color, required this.size, required this.child});
  final Color color;
  final double size;
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    alignment: Alignment.center,
    decoration: BoxDecoration(color: color, shape: BoxShape.circle),
    child: child,
  );
}

/// A button inside the card with at least a 44 pt target.
class _IconTap extends StatelessWidget {
  const _IconTap({
    super.key,
    required this.label,
    required this.onTap,
    required this.child,
  });
  final String label;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: label,
    excludeSemantics: true,
    child: Tooltip(
      message: label,
      excludeFromSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        // At least a 44 pt target around a smaller drawn button.
        child: ConstrainedBox(
          constraints: const BoxConstraints(minWidth: 44, minHeight: 44),
          child: Align(
            widthFactor: 1,
            heightFactor: 1,
            child: BotPressScale(scale: .9, haptic: false, child: child),
          ),
        ),
      ),
    ),
  );
}
