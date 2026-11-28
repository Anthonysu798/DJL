import 'dart:async';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/presentation/djl_frosted.dart';
import '../../../l10n/l10n.dart';
import '../data/multipost_repository.dart';
import '../domain/multipost_logic.dart';
import '../domain/multipost_models.dart';
import 'multipost_composer_sheet.dart' show multiPostWhy;
import 'multipost_platform_mark.dart';
import 'multipost_thread_watcher.dart';

/// Under the chat: a post an agent prepared, waiting for Post, then how the
/// newest post went on each account.
class MultiPostThreadCard extends StatelessWidget {
  const MultiPostThreadCard({
    super.key,
    required this.watcher,
    required this.repository,
    required this.threadId,
  });

  final MultiPostThreadWatcher watcher;
  final MultiPostRepository repository;
  final String threadId;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: watcher,
    builder: (context, _) {
      if (!watcher.visible) return const SizedBox.shrink();
      final l10n = context.l10n;
      final colors = DjlColors.of(context);
      final now = watcher.now;
      final state = watcher.state!;
      MultiPostAccount? accountOf(String id) =>
          state.accounts.where((a) => a.id == id).firstOrNull;
      final muted = TextStyle(fontSize: 13, color: colors.inkMuted);
      return Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
        child: DjlControlSurface.card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final draft in watcher.waiting) ...[
                  Text(
                    l10n.multipostCardTitle,
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: colors.ink,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    draft.text,
                    maxLines: 6,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 14, color: colors.ink),
                  ),
                  if (draft.media.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final file in draft.media)
                          _MediaTile(file, repository, threadId),
                      ],
                    ),
                  ],
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 10,
                    runSpacing: 6,
                    children: [
                      for (final id in draft.accountIds)
                        if (accountOf(id) case final account?)
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              MultiPostPlatformMark(
                                platformKey: account.platformKey,
                                name: account.label,
                                size: 16,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                account.label,
                                style: TextStyle(
                                  fontSize: 13,
                                  color: colors.ink,
                                ),
                              ),
                              if (multiPostAutopilotOn(account, now)) ...[
                                const SizedBox(width: 4),
                                Text(
                                  '· ${l10n.multipostAutopilotOnBadge}',
                                  style: muted,
                                ),
                              ],
                            ],
                          ),
                    ],
                  ),
                  for (final target in draft.targets)
                    if (target.changed)
                      _AccountChanges(
                        target: target,
                        account: accountOf(target.accountId),
                        repository: repository,
                        threadId: threadId,
                      ),
                  if (draft.scheduledAt case final at?) ...[
                    const SizedBox(height: 8),
                    Text(
                      l10n.multipostScheduledFor(multiPostWhen(context, at)),
                      style: muted,
                    ),
                  ],
                  const SizedBox(height: 8),
                  if (draft.reviewOnComputer)
                    Text(l10n.multipostCardReviewOnComputer, style: muted)
                  else ...[
                    Text(l10n.multipostCardWaiting, style: muted),
                    const SizedBox(height: 10),
                    Align(
                      alignment: Alignment.centerRight,
                      child: DjlGlassPillButton(
                        key: Key('multipost.card.post.${draft.id}'),
                        prominent: true,
                        compact: true,
                        label: l10n.multipostCardPost,
                        onPressed: watcher.busy
                            ? null
                            : () => unawaited(watcher.post(draft)),
                      ),
                    ),
                  ],
                  const SizedBox(height: 8),
                ],
                for (final job in watcher.shown.latest)
                  _status(context, job, accountOf(job.accountId), now),
                if (watcher.error case final error?)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      error,
                      style: TextStyle(fontSize: 13, color: colors.danger),
                    ),
                  ),
              ],
            ),
          ),
        ),
      );
    },
  );

  Widget _status(
    BuildContext context,
    MultiPostJob job,
    MultiPostAccount? account,
    DateTime now,
  ) {
    final l10n = context.l10n;
    final colors = DjlColors.of(context);
    final name = account?.label ?? job.accountId;
    final tone = multiPostTone(job, now);
    final seconds = job.dueAt.difference(now).inSeconds.clamp(0, 999);
    final text = switch (tone) {
      MultiPostTone.good => l10n.multipostPosted(name),
      MultiPostTone.bad => l10n.multipostFailed(name),
      MultiPostTone.warn => l10n.multipostNeedsYou(name),
      MultiPostTone.undo => l10n.multipostUndo(name, seconds),
      MultiPostTone.retry => l10n.multipostRetrying(name, seconds),
      // Same wording as the composer's results for a scheduled post.
      MultiPostTone.idle
          when job.state == 'queued' && job.scheduledAt != null =>
        l10n.multipostScheduledLine(name, multiPostWhen(context, job.dueAt)),
      MultiPostTone.idle => l10n.multipostQueued(name),
      MultiPostTone.busy => l10n.multipostPosting(name),
    };
    final problem = multiPostProblem(job);
    final url = tone == MultiPostTone.good
        ? multiPostViewUrl(job, account)
        : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            MultiPostPlatformMark(
              platformKey: account?.platformKey ?? '',
              name: name,
              size: 16,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                text,
                style: TextStyle(fontSize: 14, color: colors.ink),
              ),
            ),
          ],
        ),
        if (problem != null)
          Padding(
            padding: const EdgeInsets.only(left: 24, top: 2),
            child: Text(
              multiPostWhy(l10n, problem),
              style: TextStyle(fontSize: 13, color: colors.inkMuted),
            ),
          ),
        Wrap(
          spacing: 4,
          children: [
            if (url != null)
              TextButton(
                onPressed: () => unawaited(
                  launchUrl(
                    Uri.parse(url),
                    mode: LaunchMode.externalApplication,
                  ),
                ),
                child: Text(l10n.multipostViewIt),
              ),
            if (tone == MultiPostTone.warn) ...[
              TextButton(
                onPressed: () => unawaited(watcher.openJob(job)),
                child: Text(l10n.multipostOpenAccounts),
              ),
              TextButton(
                onPressed: () => unawaited(watcher.checkJob(job)),
                child: Text(l10n.multipostCheckAgain),
              ),
            ],
            if (tone == MultiPostTone.undo)
              TextButton(
                onPressed: () => unawaited(watcher.cancelJob(job)),
                child: Text(l10n.multipostDontPost),
              ),
            if (tone == MultiPostTone.bad)
              TextButton(
                onPressed: () => unawaited(watcher.retryJob(job)),
                child: Text(l10n.multipostTryAgain),
              ),
          ],
        ),
      ],
    );
  }
}

/// A date and time in the phone's locale.
String multiPostWhen(BuildContext context, DateTime at) {
  final local = at.toLocal();
  final format = MaterialLocalizations.of(context);
  return '${format.formatFullDate(local)} '
      '${format.formatTimeOfDay(TimeOfDay.fromDateTime(local))}';
}

/// What one account posts differently from the rest.
class _AccountChanges extends StatelessWidget {
  const _AccountChanges({
    required this.target,
    required this.account,
    required this.repository,
    required this.threadId,
  });
  final MultiPostDraftTarget target;
  final MultiPostAccount? account;
  final MultiPostRepository repository;
  final String threadId;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final name = account?.label ?? target.accountId;
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              MultiPostPlatformMark(
                platformKey: account?.platformKey ?? '',
                name: name,
                size: 16,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  name,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: colors.ink,
                  ),
                ),
              ),
            ],
          ),
          if (target.title case final title? when title.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(left: 22, top: 4),
              child: Text(
                title,
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: colors.ink,
                ),
              ),
            ),
          if (target.text case final text?)
            Padding(
              padding: const EdgeInsets.only(left: 22, top: 4),
              child: Text(
                text,
                maxLines: 6,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: 14, color: colors.ink),
              ),
            ),
          if (target.media.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(left: 22, top: 6),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final file in target.media)
                    _MediaTile(file, repository, threadId),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// An image preview (up to 8 MB) from the computer, or a named tile.
class _MediaTile extends StatefulWidget {
  const _MediaTile(this.file, this.repository, this.threadId);
  final MultiPostFile file;
  final MultiPostRepository repository;
  final String threadId;

  @override
  State<_MediaTile> createState() => _MediaTileState();
}

class _MediaTileState extends State<_MediaTile> {
  Future<dynamic>? _bytes;

  @override
  void initState() {
    super.initState();
    final file = widget.file;
    if (file.type?.startsWith('image/') == true &&
        (file.size ?? 0) <= 8 * 1024 * 1024) {
      _bytes = widget.repository.previewBytes(widget.threadId, file.url);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    Widget named() => Container(
      width: 72,
      height: 72,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(6),
      decoration: BoxDecoration(
        color: colors.ink.withValues(alpha: .06),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(
        widget.file.name,
        maxLines: 3,
        overflow: TextOverflow.ellipsis,
        textAlign: TextAlign.center,
        style: TextStyle(fontSize: 10, color: colors.inkMuted),
      ),
    );
    if (_bytes == null) return named();
    return FutureBuilder<dynamic>(
      future: _bytes,
      builder: (context, snapshot) => snapshot.hasData
          ? ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: Image.memory(
                snapshot.data,
                width: 72,
                height: 72,
                fit: BoxFit.cover,
              ),
            )
          : named(),
    );
  }
}
