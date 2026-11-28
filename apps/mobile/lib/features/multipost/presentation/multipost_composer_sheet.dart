import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../core/presentation/djl_frosted.dart';
import '../../../core/presentation/djl_switch.dart';
import '../../../l10n/l10n.dart';
import '../../desktop/presentation/desktop_controller.dart';
import '../data/multipost_link.dart';
import '../data/multipost_media.dart';
import '../data/multipost_repository.dart';
import '../domain/multipost_logic.dart';
import '../domain/multipost_models.dart';
import 'multipost_composer_controller.dart';
import 'multipost_platform_mark.dart';
import 'multipost_thread_card.dart' show multiPostWhen;

/// Opens the phone's MultiPost composer for a chat on the paired computer.
Future<void> showMultiPostComposer(
  BuildContext context, {
  required DesktopController desktop,
  String? threadId,
  String? workspaceRoot,
  MultiPostMediaPicker? picker,
}) async {
  final link = DesktopMultiPostLink(desktop);
  final controller = MultiPostComposerController(
    repository: MultiPostRepository(link),
    link: link,
    chatThreadId: threadId,
    chatWorkspaceRoot: workspaceRoot,
    picker: picker,
  );
  unawaited(controller.load());
  try {
    await showDjlSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (context) => FractionallySizedBox(
        heightFactor: .94,
        child: MultiPostComposerSheet(controller: controller),
      ),
    );
  } finally {
    controller.dispose();
  }
}

/// Asks before Autopilot lets agents post to [account] without asking.
Future<bool> confirmMultiPostAutopilot(
  BuildContext context,
  MultiPostAccount account, {
  int dailyLimit = 5,
}) async {
  final confirmed = await showDjlSheet<bool>(
    context: context,
    showDragHandle: true,
    builder: (context) {
      final l10n = context.l10n;
      final colors = DjlColors.of(context);
      return SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.multipostAutopilotTitle(account.label),
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w600,
                  color: colors.ink,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                l10n.multipostAutopilotBody,
                style: TextStyle(fontSize: 14, color: colors.inkMuted),
              ),
              const SizedBox(height: 12),
              for (final line in [
                l10n.multipostAutopilotDaily(dailyLimit),
                l10n.multipostAutopilotExpiry,
              ])
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    children: [
                      Icon(DjlIcons.check, size: 16, color: colors.inkMuted),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          line,
                          style: TextStyle(fontSize: 14, color: colors.ink),
                        ),
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 12),
              DjlGlassPillButton(
                prominent: true,
                label: l10n.multipostAutopilotTurnOn,
                onPressed: () => Navigator.of(context).pop(true),
              ),
              const SizedBox(height: 8),
              DjlGlassPillButton(
                label: l10n.commonCancel,
                onPressed: () => Navigator.of(context).pop(false),
              ),
            ],
          ),
        ),
      );
    },
  );
  return confirmed == true;
}

class MultiPostComposerSheet extends StatefulWidget {
  const MultiPostComposerSheet({super.key, required this.controller});
  final MultiPostComposerController controller;

  @override
  State<MultiPostComposerSheet> createState() => _MultiPostComposerSheetState();
}

class _MultiPostComposerSheetState extends State<MultiPostComposerSheet> {
  late final _text = TextEditingController(text: widget.controller.text);
  bool _openedOnComputer = false;

  @override
  void initState() {
    super.initState();
    _text.addListener(() {
      if (_text.text != widget.controller.text) {
        widget.controller.setText(_text.text);
      }
    });
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  MultiPostComposerController get _c => widget.controller;

  Future<void> _autopilot(MultiPostAccount account, bool on) async {
    if (on && !await confirmMultiPostAutopilot(context, account)) return;
    await _c.setAutopilot(account, on);
  }

  Future<void> _schedule() async {
    final now = DateTime.now();
    final day = await showDatePicker(
      context: context,
      firstDate: now,
      lastDate: now.add(const Duration(days: 365)),
      initialDate: now,
    );
    if (day == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(now),
    );
    if (time == null) return;
    _c.setSchedule(
      DateTime(day.year, day.month, day.day, time.hour, time.minute),
    );
  }

  String _accountName(String id) =>
      _c.state?.accounts.where((a) => a.id == id).firstOrNull?.label ?? id;

  String _platformName(String key) => multiPostPlatformName(
    _c.state?.capabilities.where((c) => c.platformKey == key).firstOrNull ??
        MultiPostCapability(platformKey: key, kind: '', displayName: key),
  );

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: _c,
    builder: (context, _) {
      final l10n = context.l10n;
      final colors = DjlColors.of(context);
      final block = _c.block;
      return Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
            child: Row(
              children: [
                IconButton(
                  tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                  onPressed: () => Navigator.of(context).maybePop(),
                  icon: const Icon(DjlIcons.close),
                ),
                Expanded(
                  child: Text(
                    l10n.multipostTitle,
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                      color: colors.ink,
                    ),
                  ),
                ),
                DjlGlassPillButton(
                  key: const Key('multipost.post'),
                  compact: true,
                  prominent: true,
                  label: _c.scheduleAt == null
                      ? l10n.multipostPostNow
                      : l10n.multipostSchedule,
                  onPressed: _c.canPost ? () => unawaited(_c.post()) : null,
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
              children: block != null
                  ? [_blocked(context, block)]
                  : _form(context, l10n, colors),
            ),
          ),
        ],
      );
    },
  );

  Widget _blocked(BuildContext context, MultiPostBlock block) {
    final l10n = context.l10n;
    final colors = DjlColors.of(context);
    final (title, body) = switch (block) {
      MultiPostBlock.offline => (l10n.multipostOffline, null),
      MultiPostBlock.outdated => (l10n.desktopFeatureNeedsUpdate, null),
      MultiPostBlock.desktopClosed => (l10n.multipostDesktopClosed, null),
      MultiPostBlock.noAccounts => (
        l10n.multipostConnectOnComputer,
        l10n.multipostConnectOnComputerBody,
      ),
    };
    return DjlControlSurface.card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: colors.ink,
              ),
            ),
            if (body != null) ...[
              const SizedBox(height: 6),
              Text(
                body,
                style: TextStyle(fontSize: 14, color: colors.inkMuted),
              ),
            ],
            if (block == MultiPostBlock.noAccounts) ...[
              const SizedBox(height: 12),
              DjlGlassPillButton(
                label: l10n.multipostOpenAccounts,
                icon: DjlIcons.desktop,
                onPressed: () async {
                  final opened = await _c.connectOnComputer();
                  if (mounted && opened) {
                    setState(() => _openedOnComputer = true);
                  }
                },
              ),
              if (_openedOnComputer) ...[
                const SizedBox(height: 8),
                Text(
                  l10n.multipostFinishOnComputer,
                  style: TextStyle(fontSize: 13, color: colors.inkMuted),
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }

  List<Widget> _form(
    BuildContext context,
    AppLocalizations l10n,
    DjlColors colors,
  ) {
    final now = _c.now;
    final muted = TextStyle(fontSize: 13, color: colors.inkMuted);
    Widget label(String text) => Padding(
      padding: const EdgeInsets.fromLTRB(4, 16, 4, 8),
      child: Text(text, style: muted),
    );
    return [
      if (_c.workspaces.length > 1 || _c.showsOtherProject) ...[
        label(l10n.multipostAccountsFrom),
        Align(
          alignment: Alignment.centerLeft,
          child: PopupMenuButton<MultiPostWorkspace>(
            key: const Key('multipost.workspace'),
            onSelected: (w) => unawaited(_c.chooseWorkspace(w)),
            itemBuilder: (_) => [
              for (final w in _c.workspaces)
                PopupMenuItem(value: w, child: Text(w.title)),
            ],
            child: DjlControlSurface(
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                child: Text(
                  _c.workspace?.title ?? '',
                  style: TextStyle(fontSize: 14, color: colors.ink),
                ),
              ),
            ),
          ),
        ),
      ],
      label(l10n.multipostPostTo),
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final account in _c.accounts)
            FilterChip(
              key: Key('multipost.account.${account.id}'),
              selected: _c.selected.contains(account.id),
              onSelected: (_) => _c.toggleAccount(account.id),
              avatar: MultiPostPlatformMark(
                platformKey: account.platformKey,
                name: account.label,
                size: 16,
              ),
              label: Text(account.label),
            ),
        ],
      ),
      const SizedBox(height: 14),
      DjlControlSurface.card(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: TextField(
            key: const Key('multipost.text'),
            controller: _text,
            minLines: 4,
            maxLines: 10,
            decoration: InputDecoration(
              border: InputBorder.none,
              hintText: l10n.multipostTextHint,
            ),
          ),
        ),
      ),
      for (final w in _c.warnings)
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 8, 4, 0),
          child: Text(
            w.kind == 'too-long'
                ? l10n.multipostWarnTooLong(
                    _platformName(w.platformKey),
                    w.value,
                  )
                : l10n.multipostWarnTooManyTags(
                    _platformName(w.platformKey),
                    w.value,
                  ),
            style: muted,
          ),
        ),
      const SizedBox(height: 14),
      Wrap(
        key: const Key('multipost.media'),
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final (i, slot) in _c.media.indexed)
            _MediaThumb(
              key: Key('multipost.thumb.$i'),
              removeKey: Key('multipost.thumb.$i.remove'),
              media: slot.media,
              onRemove: _c.phase == MultiPostComposerPhase.idle
                  ? () => _c.removeMedia(slot)
                  : null,
            ),
          ActionChip(
            avatar: const Icon(DjlIcons.images, size: 16),
            label: Text(l10n.multipostAddMedia),
            onPressed: () => unawaited(_c.addPhotosAndVideos()),
          ),
          ActionChip(
            avatar: const Icon(DjlIcons.video, size: 16),
            label: Text(l10n.multipostAddVideo),
            onPressed: () => unawaited(_c.addVideo()),
          ),
        ],
      ),
      const SizedBox(height: 14),
      Row(
        children: [
          ChoiceChip(
            label: Text(l10n.multipostNow),
            selected: _c.scheduleAt == null,
            onSelected: (_) => _c.setSchedule(null),
          ),
          const SizedBox(width: 8),
          ChoiceChip(
            avatar: const Icon(DjlIcons.calendar, size: 16),
            label: Text(l10n.multipostSchedule),
            selected: _c.scheduleAt != null,
            onSelected: (_) => unawaited(_schedule()),
          ),
        ],
      ),
      if (_c.scheduleAt case final at?)
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 8, 4, 0),
          child: Text(
            l10n.multipostScheduledFor(multiPostWhen(context, at)),
            style: muted,
          ),
        ),
      if (_c.error case final error?)
        Padding(
          padding: const EdgeInsets.fromLTRB(4, 12, 4, 0),
          child: Text(
            error,
            style: TextStyle(fontSize: 13, color: colors.danger),
          ),
        ),
      if (_c.phase == MultiPostComposerPhase.uploading) ...[
        const SizedBox(height: 14),
        LinearProgressIndicator(
          value: _c.progress,
          minHeight: 6,
          borderRadius: BorderRadius.circular(6),
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            Expanded(
              child: Text(
                l10n.multipostUploading((_c.progress * 100).round()),
                style: muted,
              ),
            ),
            TextButton(
              key: const Key('multipost.cancelUpload'),
              onPressed: _c.cancelUpload,
              child: Text(l10n.multipostCancelUpload),
            ),
          ],
        ),
      ],
      if (_c.results.isNotEmpty ||
          (_c.result?.skipped.isNotEmpty ?? false)) ...[
        label(l10n.multipostResults),
        for (final job in _c.results) _result(job, now),
        for (final skipped in _c.result?.skipped ?? const <MultiPostSkipped>[])
          Padding(
            padding: const EdgeInsets.fromLTRB(4, 4, 4, 0),
            child: Text(switch (skipped.reason) {
              'needs-video' => l10n.multipostSkippedNeedsVideo(skipped.label),
              'needs-media' => l10n.multipostSkippedNeedsMedia(skipped.label),
              _ => l10n.multipostSkippedUnsupported(skipped.label),
            }, style: muted),
          ),
      ],
      label(l10n.multipostAutopilot),
      DjlControlSurface.card(
        child: Column(
          children: [
            for (final account
                in _c.state?.accounts ?? const <MultiPostAccount>[])
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                child: Row(
                  children: [
                    MultiPostPlatformMark(
                      platformKey: account.platformKey,
                      name: account.label,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        account.label,
                        style: TextStyle(fontSize: 15, color: colors.ink),
                      ),
                    ),
                    DjlSwitch(
                      key: Key('multipost.autopilot.${account.id}'),
                      value: multiPostAutopilotOn(account, now),
                      onChanged: account.status == 'connected'
                          ? (on) => unawaited(_autopilot(account, on))
                          : null,
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    ];
  }

  Widget _result(MultiPostJob job, DateTime now) {
    final l10n = context.l10n;
    final colors = DjlColors.of(context);
    final account = _c.state?.accounts
        .where((a) => a.id == job.accountId)
        .firstOrNull;
    final name = account?.label ?? _accountName(job.accountId);
    final tone = multiPostTone(job, now);
    final seconds = job.dueAt.difference(now).inSeconds.clamp(0, 999);
    final text = switch (tone) {
      MultiPostTone.good => l10n.multipostPosted(name),
      MultiPostTone.bad => l10n.multipostFailed(name),
      MultiPostTone.warn => l10n.multipostNeedsYou(name),
      MultiPostTone.undo => l10n.multipostUndo(name, seconds),
      MultiPostTone.retry => l10n.multipostRetrying(name, seconds),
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
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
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
                _why(l10n, problem),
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
                  onPressed: () => unawaited(_c.openJob(job)),
                  child: Text(l10n.multipostOpenAccounts),
                ),
                TextButton(
                  onPressed: () => unawaited(_c.checkJob(job)),
                  child: Text(l10n.multipostCheckAgain),
                ),
              ],
              if (tone == MultiPostTone.undo)
                TextButton(
                  onPressed: () => unawaited(_c.cancelJob(job)),
                  child: Text(l10n.multipostDontPost),
                ),
              if (tone == MultiPostTone.bad)
                TextButton(
                  onPressed: () => unawaited(_c.retryJob(job)),
                  child: Text(l10n.multipostTryAgain),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/// A picked photo as a small picture, or a video as its icon and size.
class _MediaThumb extends StatelessWidget {
  const _MediaThumb({
    super.key,
    required this.removeKey,
    required this.media,
    required this.onRemove,
  });
  final Key removeKey;
  final MultiPostMedia media;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    const side = 72.0;
    final placeholder = ColoredBox(
      color: colors.inkMuted.withValues(alpha: .12),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            media.video ? DjlIcons.video : DjlIcons.image,
            size: 22,
            color: colors.inkMuted,
          ),
          const SizedBox(height: 4),
          Text(
            multiPostSizeLabel(media.sizeBytes),
            style: TextStyle(fontSize: 11, color: colors.inkMuted),
          ),
        ],
      ),
    );
    return SizedBox.square(
      dimension: side,
      child: Stack(
        fit: StackFit.expand,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: media.video || media.file.path.isEmpty
                ? placeholder
                : Image.file(
                    File(media.file.path),
                    fit: BoxFit.cover,
                    cacheWidth: (side * 3).round(),
                    // Shows the icon until the photo has decoded.
                    frameBuilder: (_, child, frame, synchronous) =>
                        frame == null && !synchronous ? placeholder : child,
                    errorBuilder: (_, _, _) => placeholder,
                  ),
          ),
          if (onRemove != null)
            Positioned(
              top: 2,
              right: 2,
              child: Semantics(
                button: true,
                label: MaterialLocalizations.of(context).deleteButtonTooltip,
                child: GestureDetector(
                  key: removeKey,
                  onTap: onRemove,
                  child: Container(
                    width: 22,
                    height: 22,
                    decoration: const BoxDecoration(
                      color: Color(0x99000000),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      DjlIcons.close,
                      size: 14,
                      color: Color(0xFFFFFFFF),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

String _why(AppLocalizations l10n, MultiPostProblem problem) =>
    switch (problem) {
      MultiPostProblem.limit => l10n.multipostWhyLimit,
      MultiPostProblem.account => l10n.multipostWhyAccount,
      MultiPostProblem.permission => l10n.multipostWhyPermission,
      MultiPostProblem.connection => l10n.multipostWhyConnection,
      MultiPostProblem.closed => l10n.multipostWhyClosed,
      MultiPostProblem.media => l10n.multipostWhyMedia,
      MultiPostProblem.unknown => l10n.multipostWhyUnknown,
    };

/// Shared by the composer results and the chat's post card.
String multiPostWhy(AppLocalizations l10n, MultiPostProblem problem) =>
    _why(l10n, problem);
