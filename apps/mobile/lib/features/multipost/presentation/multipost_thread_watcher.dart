import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../../l10n/l10n.dart';
import '../data/multipost_link.dart';
import '../data/multipost_repository.dart';
import '../domain/multipost_logic.dart';
import '../domain/multipost_models.dart';

/// The chat's MultiPost posts, for the card under the timeline: drafts an
/// agent left waiting for Post, and how the newest post went.
class MultiPostThreadWatcher extends ChangeNotifier {
  MultiPostThreadWatcher({
    required this.repository,
    required this.link,
    this.poll = const Duration(seconds: 3),
    DateTime Function()? now,
  }) : _now = now ?? DateTime.now {
    link.addListener(_linkChanged);
  }

  final MultiPostRepository repository;
  final MultiPostLink link;
  final Duration poll;
  final DateTime Function() _now;

  String? _threadId;
  MultiPostState? state;
  String? error;
  bool busy = false;
  bool _disposed = false, _wasOnline = false;
  int _generation = 0;
  Timer? _timer;

  List<MultiPostDraft> get waiting =>
      state == null ? const [] : multiPostWaitingDrafts(state!);

  ({List<MultiPostJob> latest, int earlier}) get shown =>
      multiPostLatest(state?.jobs ?? const []);

  bool get visible =>
      link.supported && (waiting.isNotEmpty || shown.latest.isNotEmpty);

  bool get _active =>
      waiting.isNotEmpty ||
      shown.latest.any((j) => multiPostTonePending(multiPostTone(j, now)));

  /// The computer's clock, as far as its last state tells.
  DateTime get now => state?.desktopTime(_now()) ?? _now();

  void bind(String? threadId) {
    if (threadId == _threadId) return;
    _threadId = threadId;
    _generation++;
    _timer?.cancel();
    state = null;
    error = null;
    _notify();
    unawaited(_load());
  }

  /// Something in the chat may have changed the posts; look again.
  void nudge() => unawaited(_load());

  Future<void> _load() async {
    final threadId = _threadId, generation = _generation;
    if (threadId == null || !link.online || !link.supported || _disposed) {
      return;
    }
    try {
      final next = await repository.state(threadId);
      if (_disposed || generation != _generation) return;
      state = next;
    } catch (_) {
      // The card simply keeps what it had; the next look may succeed.
    }
    _schedule();
    _notify();
  }

  void _schedule() {
    _timer?.cancel();
    if (_disposed || !_active || !link.online || _threadId == null) return;
    _timer = Timer(poll, () => unawaited(_load()));
  }

  Future<void> post(MultiPostDraft draft) async {
    final threadId = _threadId;
    if (threadId == null || busy) return;
    busy = true;
    error = null;
    _notify();
    try {
      await repository.post(threadId, draft);
    } catch (e) {
      // A draft edited on the computer must not be posted from a stale view.
      error = RegExp('revision', caseSensitive: false).hasMatch('$e')
          ? appStrings.multipostDraftChanged
          : '$e';
    } finally {
      busy = false;
    }
    await _load();
  }

  Future<void> openJob(MultiPostJob job) =>
      _run(() => repository.openJob(_threadId!, job.id));

  Future<void> checkJob(MultiPostJob job) =>
      _run(() => repository.verifyJob(_threadId!, job.id));

  Future<void> cancelJob(MultiPostJob job) =>
      _run(() => repository.cancelJob(_threadId!, job.id));

  Future<void> retryJob(MultiPostJob job) =>
      _run(() => repository.retryJob(_threadId!, job.id));

  Future<void> _run(Future<void> Function() action) async {
    if (_threadId == null) return;
    try {
      await action();
      error = null;
    } catch (e) {
      error = '$e';
    }
    await _load();
  }

  void _linkChanged() {
    final online = link.online;
    if (!online) _timer?.cancel();
    if (online && !_wasOnline) unawaited(_load());
    _wasOnline = online;
    _notify();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    if (_disposed) return;
    _disposed = true;
    _timer?.cancel();
    link.removeListener(_linkChanged);
    super.dispose();
  }
}
