import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../data/bots_repository.dart';
import '../../../core/design/djl_haptics.dart';
import 'bot_avatar.dart';
import 'bot_card.dart';
import 'bot_motion.dart';
import 'bot_pickers.dart';
import 'bot_sheet.dart';
import 'bots_controller.dart';
import 'new_bot_sheet.dart';
import '../../../l10n/l10n.dart';
import 'bot_sheet_parts.dart';

/// The bots on the paired computer: pinned first, then the team, with
/// hidden bots folded away. Meant to sit inside a page that already provides
/// the app bar. A computer that makes bots for the phone offers a New bot
/// when there are none.
class BotsList extends StatefulWidget {
  const BotsList({super.key, required this.controller, required this.onOpen});
  final BotsController controller;

  /// Opens a chat by thread id; completes when the reader comes back.
  final Future<void> Function(String threadId) onOpen;

  /// Asks which bot to talk to, then starts a new chat with it (the Bots
  /// tab's ⋯ menu).
  static Future<void> startChatWith(
    BuildContext context,
    BotsController controller,
    Future<void> Function(String threadId) onOpen,
  ) async {
    final bot = await showBotPicker(context, controller);
    if (bot == null || !context.mounted) return;
    await _start(context, controller, onOpen, bot, fresh: true);
  }

  /// Opens the bot's latest chat, or a new one when it has none or [fresh].
  static Future<void> _start(
    BuildContext context,
    BotsController controller,
    Future<void> Function(String threadId) onOpen,
    Bot bot, {
    required bool fresh,
    VoidCallback? onStarted,
  }) async {
    final existing = fresh ? null : bot.latestThreadId;
    final String threadId;
    try {
      threadId = existing ?? await controller.newChat(bot);
    } catch (failure) {
      onStarted?.call();
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(BotsController.message(failure))),
        );
      }
      return;
    }
    onStarted?.call();
    if (!context.mounted) return;
    await onOpen(threadId);
    // Back from the chat: its status has likely moved on.
    await controller.refresh();
  }

  @override
  State<BotsList> createState() => _BotsListState();
}

class _BotsListState extends State<BotsList> {
  bool _opening = false;
  // The bot whose new chat the computer is making, and which button asked
  // (true: New chat, false: Chat); its button spins until the chat opens.
  (String, bool)? _starting;
  // Cards that already played their entrance.
  final _entered = <String>{};
  BotsController get controller => widget.controller;

  Future<void> _open(Bot bot, {bool fresh = false}) async {
    if (_opening) return;
    _opening = true;
    // Only a new chat waits on the computer; the latest one opens at once.
    if (fresh || bot.latestThreadId == null) {
      setState(() => _starting = (bot.id, fresh));
    }
    void started() {
      if (mounted && _starting != null) setState(() => _starting = null);
    }

    try {
      await BotsList._start(
        context,
        controller,
        widget.onOpen,
        bot,
        fresh: fresh,
        onStarted: started,
      );
    } finally {
      _opening = false;
      started();
    }
  }

  Future<void> _settings(Bot bot) async {
    final action = await BotSheet.show(context, controller, bot);
    if (!mounted || action == null) return;
    final current = controller.bots.where((row) => row.id == bot.id);
    await _open(
      current.firstOrNull ?? bot,
      fresh: action == BotSheetAction.newChat,
    );
  }

  Future<void> _refresh() async {
    DjlHaptics.impact();
    await controller.refresh();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) => LayoutBuilder(
      builder: (context, box) => CustomScrollView(
        key: const Key('home.bots'),
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        slivers: [
          CupertinoSliverRefreshControl(onRefresh: _refresh),
          ..._body(context, box.maxWidth),
          // Room for the floating tab bar over the last row.
          SliverToBoxAdapter(
            child: SizedBox(
              height: MediaQuery.paddingOf(context).bottom + DjlSpace.xl,
            ),
          ),
        ],
      ),
    ),
  );

  List<Widget> _body(BuildContext context, double width) {
    final l10n = context.l10n;
    Widget empty(
      Widget art,
      String title,
      String body, {
      bool retry = false,
      bool create = false,
    }) => SliverFillRemaining(
      hasScrollBody: false,
      child: _Empty(
        art: art,
        title: title,
        body: body,
        actionKey: create ? const Key('bots.empty.new') : null,
        action: retry
            ? l10n.commonTryAgain
            : create
            ? l10n.botsNewBot
            : null,
        onAction: retry
            ? controller.refresh
            : create
            ? () => NewBotSheet.show(context, controller)
            : null,
      ),
    );
    Widget icon(IconData glyph) =>
        Icon(glyph, size: 34, color: DjlColors.of(context).ink);
    if (!controller.loaded) {
      if (!controller.available) {
        return [
          empty(
            icon(DjlIcons.laptop),
            l10n.groupsConnectMacTitle,
            l10n.botsConnectBody,
          ),
        ];
      }
      if (controller.error != null) {
        return [
          empty(
            icon(DjlIcons.error),
            l10n.botsLoadFailed,
            controller.error!,
            retry: true,
          ),
        ];
      }
      return const [
        SliverFillRemaining(
          hasScrollBody: false,
          child: Center(
            child: SizedBox.square(
              dimension: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
          ),
        ),
      ];
    }
    final bots = controller.bots;
    if (bots.isEmpty) {
      final create = controller.createSupported;
      return [
        empty(
          const _EmptyArt(),
          l10n.botsEmptyTitle,
          create ? l10n.botsEmptyBodyNew : l10n.botsEmptyBody,
          create: create,
        ),
      ];
    }
    final pinned = [
      for (final bot in bots)
        if (bot.pinned && !bot.hidden) bot,
    ];
    final team = [
      for (final bot in bots)
        if (!bot.pinned && !bot.hidden) bot,
    ];
    final hidden = [
      for (final bot in bots)
        if (bot.hidden) bot,
    ];
    var index = 0;
    Widget grid(List<Bot> rows, {bool dim = false}) {
      final columns = width >= 600 ? 3 : 2;
      final cardWidth =
          (width - DjlSpace.lg * 2 - DjlSpace.md * (columns - 1)) / columns;
      // Large text needs a taller card; the art gives up the room first.
      final scale = MediaQuery.textScalerOf(context).scale(1);
      // Tall enough that the character, not the text, is the card.
      final extent = cardWidth / .6 + (scale - 1).clamp(0, 1.5) * 90;
      return SliverPadding(
        padding: const EdgeInsets.symmetric(horizontal: DjlSpace.lg),
        sliver: SliverGrid(
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: columns,
            crossAxisSpacing: DjlSpace.md,
            mainAxisSpacing: DjlSpace.md,
            mainAxisExtent: extent,
          ),
          delegate: SliverChildListDelegate([
            for (final bot in rows)
              BotEntrance(
                key: ValueKey(bot.id),
                index: index++,
                animate: _entered.add(bot.id),
                child: AnimatedOpacity(
                  opacity: dim ? .55 : 1,
                  duration: DjlMotion.of(context),
                  child: BotCard(
                    bot: bot,
                    status: controller.status(bot),
                    starting: _starting?.$1 == bot.id ? _starting!.$2 : null,
                    onChat: () => _open(bot),
                    onNewChat: () => _open(bot, fresh: true),
                    onSettings: () => _settings(bot),
                  ),
                ),
              ),
          ]),
        ),
      );
    }

    Widget heading(String label, {bool? expanded, VoidCallback? onTap}) =>
        SliverToBoxAdapter(
          child: _Heading(label: label, expanded: expanded, onTap: onTap),
        );
    return [
      if (controller.error != null)
        SliverToBoxAdapter(child: _RefreshError(controller.error!)),
      if (pinned.isNotEmpty) ...[
        heading(l10n.botsPinned),
        grid(pinned),
        if (team.isNotEmpty) heading(l10n.botsYourTeam),
      ] else
        const SliverToBoxAdapter(child: SizedBox(height: DjlSpace.sm)),
      grid(team),
      if (hidden.isNotEmpty) ...[
        heading(
          l10n.botsHiddenCount(hidden.length),
          expanded: controller.showHidden,
          onTap: () {
            DjlHaptics.selection();
            controller.toggleHidden();
          },
        ),
        if (controller.showHidden) grid(hidden, dim: true),
      ],
    ];
  }
}

/// A refresh that failed after the list loaded; the old rows stay below.
class _RefreshError extends StatelessWidget {
  const _RefreshError(this.message);
  final String message;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return Padding(
      key: const Key('bots.refreshError'),
      padding: const EdgeInsets.fromLTRB(
        DjlSpace.page,
        DjlSpace.sm,
        DjlSpace.page,
        DjlSpace.xs,
      ),
      child: Row(
        children: [
          Icon(DjlIcons.error, size: 16, color: colors.inkMuted),
          const SizedBox(width: DjlSpace.sm),
          Expanded(
            child: Text(
              message,
              style: Theme.of(
                context,
              ).textTheme.bodySmall!.copyWith(color: colors.inkMuted),
            ),
          ),
        ],
      ),
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading({required this.label, this.expanded, this.onTap});
  final String label;

  /// Set for a heading that folds its rows away.
  final bool? expanded;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final text = Padding(
      padding: const EdgeInsets.fromLTRB(
        DjlSpace.page,
        DjlSpace.lg,
        DjlSpace.page,
        DjlSpace.xs,
      ),
      child: Row(
        children: [
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.bodySmall!.copyWith(
                fontSize: 13,
                fontWeight: FontWeight.w500,
                color: colors.inkMuted,
              ),
            ),
          ),
          if (expanded != null) ...[
            const SizedBox(width: 6),
            Icon(
              expanded! ? DjlIcons.chevronDown : DjlIcons.chevronRight,
              size: 12,
              color: colors.inkMuted,
            ),
          ],
        ],
      ),
    );
    return Semantics(
      header: onTap == null,
      button: onTap != null,
      expanded: expanded,
      child: onTap == null ? text : InkWell(onTap: onTap, child: text),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({
    required this.art,
    required this.title,
    required this.body,
    this.action,
    this.actionKey,
    this.onAction,
  });
  final Widget art;
  final String title, body;
  final String? action;
  final Key? actionKey;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    return Padding(
      padding: const EdgeInsets.all(DjlSpace.xxxl),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          art,
          const SizedBox(height: DjlSpace.lg),
          Text(
            title,
            textAlign: TextAlign.center,
            style: theme.textTheme.headlineMedium,
          ),
          const SizedBox(height: DjlSpace.sm),
          Text(
            body,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colors.inkMuted,
              height: 1.35,
            ),
          ),
          if (action != null) ...[
            const SizedBox(height: DjlSpace.xl),
            FilledButton(
              key: actionKey,
              style: FilledButton.styleFrom(
                minimumSize: const Size(0, 48),
                padding: const EdgeInsets.symmetric(horizontal: DjlSpace.xxl),
              ),
              onPressed: onAction,
              child: Text(action!),
            ),
          ],
        ],
      ),
    );
  }
}

/// Three bot tiles fanned out, for a computer with no bots yet.
class _EmptyArt extends StatelessWidget {
  const _EmptyArt();

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    Widget tile(String emoji, double angle, Offset at) => Positioned(
      left: at.dx,
      top: at.dy,
      child: Transform.rotate(
        angle: angle,
        child: Container(
          width: 64,
          height: 64,
          alignment: Alignment.center,
          decoration: ShapeDecoration(
            color: botFill(context),
            shape: RoundedSuperellipseBorder(
              borderRadius: BorderRadius.circular(20),
              side: BorderSide(color: colors.hairline),
            ),
          ),
          child: BotEmoji(emoji, size: 32),
        ),
      ),
    );
    return ExcludeSemantics(
      child: SizedBox(
        width: 150,
        height: 84,
        child: Stack(
          children: [
            tile('🦊', -.22, const Offset(0, 14)),
            tile('🔭', .22, const Offset(86, 14)),
            tile('🤖', 0, const Offset(43, 0)),
          ],
        ),
      ),
    );
  }
}
