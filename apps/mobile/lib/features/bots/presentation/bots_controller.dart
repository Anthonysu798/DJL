import 'dart:async';
import 'package:flutter/foundation.dart';
import '../../desktop/data/remote_transport.dart';
import '../data/bots_repository.dart';
import '../../../l10n/l10n.dart';

/// The bots on the paired computer, loaded when it connects and on refresh.
class BotsController extends ChangeNotifier {
  BotsController(this.link) : _repository = BotsRepository(link) {
    link.addListener(_linkChanged);
    _linkChanged();
  }

  final BotsLink link;
  final BotsRepository _repository;

  List<Bot> bots = const [];
  bool loading = false, loaded = false;
  String? error;
  bool _online = false, _disposed = false;

  /// The computer's DJL serves bots; the tab is hidden otherwise.
  bool get supported => link.supported;

  /// Connected to a computer that serves bots.
  bool get available => _online;

  /// What the row says the bot is doing. The computer never reports `done`;
  /// a finished reply the phone has not opened shows as done here.
  BotStatus status(Bot bot) =>
      bot.status == BotStatus.idle &&
          bot.latestThreadId != null &&
          link.unreadThreads.contains(bot.latestThreadId)
      ? BotStatus.done
      : bot.status;

  void _linkChanged() {
    final online = link.online;
    if (online == _online) return;
    _online = online;
    if (online) {
      unawaited(refresh());
    } else {
      _change();
    }
  }

  void _change() {
    if (!_disposed) notifyListeners();
  }

  Future<void> refresh() async {
    if (!_online || loading) return;
    loading = true;
    error = null;
    _change();
    try {
      bots = await _repository.list();
      loaded = true;
      for (final bot in bots) {
        final threadId = bot.latestThreadId;
        if (threadId != null) {
          link.markBotThread(threadId, bot.id, create: false);
        }
      }
    } catch (failure) {
      error = message(failure);
    } finally {
      loading = false;
      _change();
    }
  }

  /// Starts a new chat with [bot] and returns its thread id.
  Future<String> newChat(Bot bot) async {
    final threadId = await _repository.newChat(bot.id);
    link.markBotThread(threadId, bot.id);
    unawaited(refresh());
    return threadId;
  }

  // The computer's own errors are plain sentences; its backend timeout is not.
  static String message(Object failure) =>
      failure is RemoteRpcException && !failure.message.contains('timed out')
      ? failure.message
      : failure is TimeoutException || failure is RemoteRpcException
      ? appStrings.groupsMacTimeout
      : appStrings.groupsMacNotConnected;

  @override
  void dispose() {
    _disposed = true;
    link.removeListener(_linkChanged);
    super.dispose();
  }
}
