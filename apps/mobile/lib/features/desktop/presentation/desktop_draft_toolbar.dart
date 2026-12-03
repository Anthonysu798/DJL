import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import '../../git/domain/git_models.dart';

import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/design/djl_icons.dart';

import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_glass_menu.dart';
import '../../../l10n/l10n.dart';

class DesktopDraftActions extends StatelessWidget {
  const DesktopDraftActions({
    super.key,
    required this.showGit,
    required this.onGit,
    required this.onGitTools,
    this.gitStatus,
    this.gitBusy = false,
  });

  final bool showGit;
  final ValueChanged<BuildContext>? onGit;
  final VoidCallback? onGitTools;
  final GitStatus? gitStatus;
  final bool gitBusy;

  @override
  Widget build(BuildContext context) {
    final color = Theme.of(context).colorScheme.onSurface;
    final gitReady = onGit != null && !gitBusy;
    return DesktopToolbarActions(
      gitStatus: gitStatus,
      gitBusy: gitBusy,
      threadActions: Builder(
        // The Git panel opens from the menu button, as it did from its own.
        builder: (buttonContext) => DjlGlassMenuButton<String>(
          tooltip: context.l10n.chatUiThreadActions,
          enabled: gitReady || onGitTools != null,
          onSelected: (value) =>
              value == 'git' ? onGit?.call(buttonContext) : onGitTools?.call(),
          itemBuilder: (_) => [
            if (showGit)
              PopupMenuItem(
                value: 'git',
                enabled: gitReady,
                child: DesktopGitMenuLabel(status: gitStatus, busy: gitBusy),
              ),
            PopupMenuItem(
              value: 'git-tools',
              enabled: onGitTools != null,
              child: Row(
                children: [
                  const Icon(DjlIcons.branch, size: 24),
                  const SizedBox(width: 12),
                  Flexible(
                    child: Text(context.l10n.chatUiBranchesAndWorktrees),
                  ),
                ],
              ),
            ),
          ],
          icon: Icon(
            DjlIcons.more,
            size: 24,
            color: gitReady || onGitTools != null
                ? color
                : color.withValues(alpha: .45),
          ),
        ),
      ),
    );
  }
}

/// The header's actions: one round ⋯ button (the chat's menu, which holds
/// New chat and Git), so the title gets the rest of the bar. A dot on it
/// keeps the repository's attention state visible.
class DesktopToolbarActions extends StatelessWidget {
  const DesktopToolbarActions({
    super.key,
    required this.threadActions,
    this.gitStatus,
    this.gitBusy = false,
  });

  final GitStatus? gitStatus;
  final bool gitBusy;
  final Widget threadActions;

  @override
  Widget build(BuildContext context) {
    final statusColor = switch (gitStatus?.state) {
      'not_initialized' => DjlColors.of(context).ink,
      'behind_only' ||
      'diverged' ||
      'dirty_and_behind' => DjlColors.of(context).inkFaint,
      _ => null,
    };
    return Padding(
      padding: const EdgeInsetsDirectional.only(end: 16),
      child: PopupMenuTheme(
        data: PopupMenuTheme.of(context).copyWith(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(28),
          ),
          color: Theme.of(context).colorScheme.surface.withValues(alpha: .97),
          surfaceTintColor: Colors.transparent,
          shadowColor: Colors.black.withValues(alpha: .15),
          elevation: 12,
          menuPadding: const EdgeInsets.symmetric(vertical: 8),
        ),
        child: DjlControlSurface(
          shape: const CircleBorder(),
          child: SizedBox(
            width: 44,
            height: 44,
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                Positioned.fill(child: threadActions),
                if (!gitBusy && statusColor != null)
                  Positioned(
                    top: 7,
                    right: 7,
                    child: IgnorePointer(
                      child: Container(
                        key: const Key('git.toolbar.status-dot'),
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: statusColor,
                          border: Border.all(
                            width: 1.5,
                            color: Theme.of(context).colorScheme.surface,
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
    );
  }
}

/// The Git item in a chat's ⋯ menu: what it opens, and the repository's
/// state under it.
class DesktopGitMenuLabel extends StatelessWidget {
  const DesktopGitMenuLabel({super.key, this.status, this.busy = false});
  final GitStatus? status;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final style = DefaultTextStyle.of(context).style;
    final state = busy
        ? context.l10n.chatUiWorking
        : gitToolbarStatusLabel(status);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        SvgPicture.asset(
          'assets/icons/command/${status?.state == 'not_initialized' ? 'central-circle-plus' : 'git-commit'}.svg',
          width: 22,
          height: 22,
          colorFilter: ColorFilter.mode(
            style.color ?? Theme.of(context).colorScheme.onSurface,
            BlendMode.srcIn,
          ),
        ),
        const SizedBox(width: 12),
        Flexible(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(context.l10n.chatUiGitActions),
              Text(
                state,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: style.copyWith(
                  fontSize: 12,
                  color: DjlColors.of(context).inkMuted,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
