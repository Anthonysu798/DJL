import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../data/bots_repository.dart';
import 'bot_avatar.dart';
import 'bots_controller.dart';
import '../../../l10n/l10n.dart';

/// The bots on the paired computer: pinned first, then the team, with
/// hidden bots folded away. Meant to sit inside a page that already provides
/// the app bar. Bots are made on the computer, not here.
class BotsList extends StatefulWidget {
  const BotsList({super.key, required this.controller, required this.onOpen});
  final BotsController controller;

  /// Opens a chat by thread id; completes when the reader comes back.
  final Future<void> Function(String threadId) onOpen;

  @override
  State<BotsList> createState() => _BotsListState();
}

class _BotsListState extends State<BotsList> {
  bool _showHidden = false, _opening = false;
  BotsController get controller => widget.controller;

  /// Opens the bot's latest chat, or a new one when it has none or [fresh].
  Future<void> _open(Bot bot, {bool fresh = false}) async {
    if (_opening) return;
    _opening = true;
    try {
      final existing = fresh ? null : bot.latestThreadId;
      final String threadId;
      try {
        threadId = existing ?? await controller.newChat(bot);
      } catch (failure) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(BotsController.message(failure))),
          );
        }
        return;
      }
      if (!mounted) return;
      await widget.onOpen(threadId);
      // Back from the chat: its status has likely moved on.
      await controller.refresh();
    } finally {
      _opening = false;
    }
  }

  Future<void> _refresh() async {
    DjlHaptics.impact();
    await controller.refresh();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) => CustomScrollView(
      key: const Key('home.bots'),
      physics: const AlwaysScrollableScrollPhysics(
        parent: BouncingScrollPhysics(),
      ),
      slivers: [
        CupertinoSliverRefreshControl(onRefresh: _refresh),
        ..._body(context),
        // Room for the floating tab bar over the last row.
        SliverToBoxAdapter(
          child: SizedBox(height: MediaQuery.paddingOf(context).bottom),
        ),
      ],
    ),
  );

  List<Widget> _body(BuildContext context) {
    final l10n = context.l10n;
    Widget empty(
      IconData icon,
      String title,
      String body, {
      bool retry = false,
    }) => SliverFillRemaining(
      hasScrollBody: false,
      child: _Empty(
        icon: icon,
        title: title,
        body: body,
        action: retry ? l10n.commonTryAgain : null,
        onAction: retry ? controller.refresh : null,
      ),
    );
    if (!controller.loaded) {
      if (!controller.available) {
        return [
          empty(
            DjlIcons.laptop,
            l10n.groupsConnectMacTitle,
            l10n.botsConnectBody,
          ),
        ];
      }
      if (controller.error != null) {
        return [
          empty(
            DjlIcons.error,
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
      return [empty(DjlIcons.bot, l10n.botsEmptyTitle, l10n.botsEmptyBody)];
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
    return [
      SliverList(
        delegate: SliverChildListDelegate([
          if (controller.error != null) _RefreshError(controller.error!),
          if (pinned.isNotEmpty) ...[
            _Heading(label: l10n.botsPinned),
            for (final bot in pinned) _row(bot),
            if (team.isNotEmpty) _Heading(label: l10n.botsYourTeam),
          ],
          for (final bot in team) _row(bot),
          if (hidden.isNotEmpty) ...[
            _Heading(
              label: l10n.botsHidden,
              expanded: _showHidden,
              onTap: () => setState(() => _showHidden = !_showHidden),
            ),
            if (_showHidden)
              for (final bot in hidden) _row(bot),
          ],
        ]),
      ),
    ];
  }

  Widget _row(Bot bot) {
    final l10n = context.l10n;
    final status = controller.status(bot);
    return _BotRow(
      key: ValueKey(bot.id),
      bot: bot,
      line: switch (status) {
        BotStatus.working => l10n.botsWorking,
        BotStatus.waiting => l10n.botsNeedsAnswer,
        BotStatus.failed => l10n.botsFailed,
        BotStatus.done => l10n.botsDone,
        BotStatus.idle => bot.description,
      },
      live: status != BotStatus.idle,
      onTap: () => _open(bot),
      onNewChat: () => _open(bot, fresh: true),
    );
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

class _BotRow extends StatelessWidget {
  const _BotRow({
    super.key,
    required this.bot,
    required this.line,
    required this.live,
    required this.onTap,
    required this.onNewChat,
  });
  final Bot bot;

  /// What the bot is doing, or its description when it is idle.
  final String line;
  final bool live;
  final VoidCallback onTap, onNewChat;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          DjlSpace.page,
          DjlSpace.md,
          DjlSpace.sm,
          DjlSpace.md,
        ),
        child: Row(
          children: [
            BotAvatar(emoji: bot.emoji, color: bot.color),
            const SizedBox(width: DjlSpace.md),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    bot.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.titleMedium,
                  ),
                  if (line.isNotEmpty) ...[
                    const SizedBox(height: 2),
                    Text(
                      line,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: live ? colors.ink : colors.inkMuted,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            IconButton(
              key: Key('bots.newChat.${bot.id}'),
              tooltip: context.l10n.chatUiNewChat,
              onPressed: onNewChat,
              iconSize: 20,
              color: colors.inkMuted,
              icon: const Icon(DjlIcons.add),
            ),
          ],
        ),
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({
    required this.icon,
    required this.title,
    required this.body,
    this.action,
    this.onAction,
  });
  final IconData icon;
  final String title, body;
  final String? action;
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
          Icon(icon, size: 34, color: colors.ink),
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
