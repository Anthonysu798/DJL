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

  /// The hidden bots' fold is open.
  bool showHidden = false;
  String? error;
  bool _online = false, _disposed = false;
  String? _computer;
  // Bumped when the phone switches computers, so a list asked of the old one never lands.
  int _generation = 0;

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
    final online = link.online, computer = link.computerId;
    final switched = computer != _computer;
    if (!switched && online == _online) return;
    _online = online;
    if (switched) {
      // Another computer has other bots: never show the last one's.
      _computer = computer;
      _generation++;
      bots = const [];
      loaded = loading = showHidden = false;
      error = null;
    }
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
    final generation = _generation;
    loading = true;
    error = null;
    _change();
    try {
      final listed = await _repository.list();
      if (generation != _generation) return;
      bots = listed;
      loaded = true;
      for (final bot in bots) {
        final threadId = bot.latestThreadId;
        if (threadId != null) {
          link.markBotThread(threadId, bot.id, create: false);
        }
      }
    } catch (failure) {
      if (generation == _generation) error = message(failure);
    } finally {
      if (generation == _generation) {
        loading = false;
        _change();
      }
    }
  }

  /// The computer lets the phone change bot settings.
  bool get settingsSupported => link.settingsSupported;

  void toggleHidden() {
    showHidden = !showHidden;
    _change();
  }

  /// Shows a bot's new settings in the list before the next refresh.
  void replace(Bot bot) {
    if (!bots.any((row) => row.id == bot.id)) return;
    bots = [for (final row in bots) row.id == bot.id ? bot : row];
    _change();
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
