import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../../l10n/l10n.dart';
import '../../pairing/data/pairing_repository.dart';
import '../data/multipost_link.dart';
import '../data/multipost_media.dart';
import '../data/multipost_repository.dart';
import '../domain/multipost_logic.dart';
import '../domain/multipost_models.dart';

enum MultiPostComposerPhase { idle, uploading, posting, done }

/// Why the composer cannot post right now.
enum MultiPostBlock { offline, outdated, desktopClosed, noAccounts }

class MultiPostMediaSlot {
  MultiPostMediaSlot(this.media);
  final MultiPostMedia media;
  MultiPostFile? uploaded;
}

/// The phone's MultiPost composer: which accounts, what to post, when, and
/// how each account's post went.
class MultiPostComposerController extends ChangeNotifier {
  MultiPostComposerController({
    required this.repository,
    required this.link,
    this.chatThreadId,
    this.chatWorkspaceRoot,
    MultiPostMediaPicker? picker,
    DateTime Function()? now,
    this.poll = const Duration(seconds: 3),
  }) : _picker = picker ?? MultiPostMediaPicker(),
       _now = now ?? DateTime.now {
    link.addListener(_linkChanged);
  }

  final MultiPostRepository repository;
  final MultiPostLink link;
  final String? chatThreadId, chatWorkspaceRoot;
  final Duration poll;
  final MultiPostMediaPicker _picker;
  final DateTime Function() _now;

  /// The computer's clock, as far as its last state tells.
  DateTime get now => state?.desktopTime(_now()) ?? _now();

  List<MultiPostWorkspace> workspaces = const [];
  MultiPostWorkspace? workspace;
  MultiPostState? state;
  bool loading = false;
  String? error;
  String text = '';
  final List<MultiPostMediaSlot> media = [];
  final Set<String> selected = {};
  DateTime? scheduleAt;
  MultiPostComposerPhase phase = MultiPostComposerPhase.idle;
  double progress = 0;
  MultiPostQuickPostResult? result;
  List<MultiPostJob> results = const [];

  bool _disposed = false;
  int _workspaceGeneration = 0;
  bool _noWorkspaces = false;
  MultiPostUploadCancel? _cancel;
  Timer? _poller;
  DateTime? _pollStarted;

  static MultiPostJob jobFrom(RemoteJson json) => MultiPostJob.fromJson(json);

  String? get _threadId => workspace?.threadId ?? chatThreadId;

  List<MultiPostAccount> get accounts => [
    for (final account in state?.accounts ?? const <MultiPostAccount>[])
      if (multiPostAccountReady(account, state!.capabilities)) account,
  ];

  List<MultiPostCaptionWarning> get warnings => multiPostCaptionWarnings(text, [
    for (final account in accounts)
      if (selected.contains(account.id)) account.platformKey,
  ]);

  MultiPostBlock? get block {
    if (!link.online) return MultiPostBlock.offline;
    if (!link.supported) return MultiPostBlock.outdated;
    if (state != null && !state!.runtimeAvailable) {
      return MultiPostBlock.desktopClosed;
    }
    if (state != null && accounts.isEmpty) return MultiPostBlock.noAccounts;
    // No folder on the computer has a ready account, and no chat to ask.
    if (state == null && _noWorkspaces) return MultiPostBlock.noAccounts;
    return null;
  }

  bool get canPost =>
      block == null &&
      state != null &&
      phase == MultiPostComposerPhase.idle &&
      selected.isNotEmpty &&
      (text.trim().isNotEmpty || media.isNotEmpty);

  Future<void> load() async {
    if (!link.online || !link.supported) return _notify();
    loading = true;
    error = null;
    _notify();
    try {
      workspaces = await repository.workspaces(currentThreadId: chatThreadId);
      final chosen =
          workspaces.where((w) => w.current).firstOrNull ??
          workspaces.firstOrNull;
      _noWorkspaces = chosen == null && chatThreadId == null;
      if (chosen != null) {
        await chooseWorkspace(chosen);
      } else if (chatThreadId != null) {
        state = await repository.state(chatThreadId!);
        _selectAll();
      }
    } catch (e) {
      error = '$e';
    } finally {
      loading = false;
      _notify();
    }
  }

  /// Loads [chosen] first, so a failed or overtaken switch changes nothing.
  Future<void> chooseWorkspace(MultiPostWorkspace chosen) async {
    final generation = ++_workspaceGeneration;
    try {
      final next = await repository.state(chosen.threadId);
      if (_disposed || generation != _workspaceGeneration) return;
      if (workspace != null && workspace!.workspaceId != chosen.workspaceId) {
        // Uploads live in the old workspace's media folder.
        for (final slot in media) {
          slot.uploaded = null;
        }
      }
      workspace = chosen;
      state = next;
      error = null;
      _selectAll();
    } catch (e) {
      if (generation != _workspaceGeneration) return;
      error = '$e';
    }
    _notify();
  }

  void _selectAll() => selected
    ..clear()
    ..addAll(accounts.map((a) => a.id));

  void setText(String value) {
    text = value;
    _notify();
  }

  Future<void> addPhotosAndVideos() async =>
      _add(await _picker.pickPhotosAndVideos());

  Future<void> addVideo() async {
    final file = await _picker.pickVideo();
    await _add([?file]);
  }

  Future<void> _add(List<dynamic> files) async {
    error = null;
    for (final file in files) {
      try {
        media.add(MultiPostMediaSlot(await multiPostMediaFromPick(file)));
      } on MultiPostMediaException catch (e) {
        error = switch (e.issue) {
          MultiPostMediaIssue.tooLarge => appStrings.multipostTooLarge,
          MultiPostMediaIssue.heic => appStrings.multipostHeicUnsupported,
          MultiPostMediaIssue.unsupported =>
            appStrings.multipostUnsupportedFile,
        };
      }
    }
    _notify();
  }

  void removeMedia(MultiPostMediaSlot slot) {
    media.remove(slot);
    _notify();
  }

  void toggleAccount(String accountId) {
    if (!selected.remove(accountId)) selected.add(accountId);
    _notify();
  }

  void setSchedule(DateTime? at) {
    if (at != null && !at.isAfter(_now())) {
      error = appStrings.multipostScheduleInPast;
      scheduleAt = null;
    } else {
      error = null;
      scheduleAt = at;
    }
    _notify();
  }

  Future<void> post() async {
    final threadId = _threadId;
    if (!canPost || threadId == null) return;
    error = null;
    final pending = media.where((s) => s.uploaded == null).toList();
    if (pending.isNotEmpty) {
      phase = MultiPostComposerPhase.uploading;
      progress = 0;
      _notify();
      final total = pending.fold<int>(0, (sum, s) => sum + s.media.sizeBytes);
      var done = 0;
      final cancel = _cancel = MultiPostUploadCancel();
      try {
        for (final slot in pending) {
          slot.uploaded = await repository.upload(
            threadId,
            slot.media,
            onProgress: (sent) {
              progress = total == 0 ? 1 : (done + sent) / total;
              _notify();
            },
            cancel: cancel,
          );
          done += slot.media.sizeBytes;
        }
      } on MultiPostUploadCancelled {
        phase = MultiPostComposerPhase.idle;
        progress = 0;
        return _notify();
      } catch (e) {
        phase = MultiPostComposerPhase.idle;
        error = '$e';
        return _notify();
      } finally {
        _cancel = null;
      }
    }
    if (_disposed) return;
    phase = MultiPostComposerPhase.posting;
    _notify();
    try {
      final posted = await repository.quickPost(
        threadId,
        text: text,
        media: [for (final slot in media) ?slot.uploaded],
        accountIds: selected.toList(),
        scheduledAt: scheduleAt,
      );
      result = posted;
      results = posted.jobs;
      phase = MultiPostComposerPhase.done;
      _notify();
      _follow(threadId);
    } catch (e) {
      phase = MultiPostComposerPhase.idle;
      error = '$e';
      _notify();
    }
  }

  bool get _pending =>
      results.any((job) => multiPostTonePending(multiPostTone(job, now)));

  // Re-reads the computer's state until every post settles.
  void _follow(String threadId) {
    _poller?.cancel();
    if (!_pending) return;
    _pollStarted = _now();
    _poller = Timer.periodic(poll, (timer) async {
      if (_disposed ||
          !link.online ||
          !_pending ||
          _now().difference(_pollStarted!) > const Duration(minutes: 10)) {
        timer.cancel();
        return;
      }
      try {
        final next = await repository.state(threadId);
        if (_disposed) return;
        state = next;
        final ids = {for (final job in results) job.id};
        results = [
          for (final job in results)
            next.jobs.where((j) => j.id == job.id).firstOrNull ?? job,
        ];
        if (!ids.any((id) => next.jobs.any((j) => j.id == id))) return;
        _notify();
        if (!_pending) timer.cancel();
      } catch (_) {
        // A missed poll is retried on the next tick.
      }
    });
  }

  void cancelUpload() => _cancel?.cancel();

  Future<void> setAutopilot(MultiPostAccount account, bool enabled) async {
    final threadId = _threadId;
    if (threadId == null) return;
    error = null;
    try {
      final updated = await repository.setAutopilot(
        threadId,
        account.id,
        enabled,
      );
      final current = state;
      if (current != null) {
        state = MultiPostState(
          accounts: [
            for (final a in current.accounts) a.id == updated.id ? updated : a,
          ],
          capabilities: current.capabilities,
          drafts: current.drafts,
          jobs: current.jobs,
          runtimeAvailable: current.runtimeAvailable,
          clockOffset: current.clockOffset,
        );
      }
    } catch (e) {
      error = '$e';
    }
    _notify();
  }

  /// Accounts are connected for this chat's own project when it has one,
  /// even while another project's accounts are shown.
  Future<bool> connectOnComputer() => link.openAccountsOnComputer(
    workspace?.current == true
        ? workspace!.root
        : chatWorkspaceRoot ?? workspace?.root,
  );

  /// Whether the accounts shown belong to another project than this chat's.
  bool get showsOtherProject =>
      workspace != null &&
      !workspace!.current &&
      workspace!.root != chatWorkspaceRoot;

  Future<void> openJob(MultiPostJob job) =>
      _job(() => repository.openJob(_threadId!, job.id));

  Future<void> checkJob(MultiPostJob job) => _job(() async {
    final checked = await repository.verifyJob(_threadId!, job.id);
    results = [for (final j in results) j.id == checked.id ? checked : j];
  });

  Future<void> cancelJob(MultiPostJob job) =>
      _job(() => repository.cancelJob(_threadId!, job.id));

  Future<void> retryJob(MultiPostJob job) => _job(() async {
    await repository.retryJob(_threadId!, job.id);
    _follow(_threadId!);
  });

  Future<void> _job(Future<void> Function() run) async {
    if (_threadId == null) return;
    try {
      await run();
      error = null;
    } catch (e) {
      error = '$e';
    }
    _notify();
  }

  void _linkChanged() => _notify();

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _cancel?.cancel();
    _poller?.cancel();
    link.removeListener(_linkChanged);
    super.dispose();
  }
}
