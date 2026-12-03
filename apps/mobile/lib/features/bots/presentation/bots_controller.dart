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

  /// Drafts bots asked to send, waiting for the person, oldest first.
  List<BotApproval> approvals = const [];

  /// Drafts whose answer is on its way to the computer.
  final answering = <String>{};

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
      approvals = const [];
      loaded = loading = showHidden = false;
      error = null;
    }
    if (online) {
      unawaited(refresh());
      unawaited(refreshApprovals());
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

  /// The computer serves the drafts bots asked to send.
  bool get approvalsSupported => link.approvalsSupported;

  /// Fetches the drafts waiting for the person. A failed read keeps what the
  /// phone last saw, so the Needs-you tab still shows the rest.
  Future<void> refreshApprovals() async {
    if (!_online || !approvalsSupported) return;
    final generation = _generation;
    try {
      final listed = await _repository.pendingApprovals();
      if (generation != _generation) return;
      approvals = listed;
      _change();
    } catch (_) {}
  }

  /// Approves [approval], with [body] when the person edited it, or skips
  /// it. Returns what went wrong, or null. The computer answers each draft
  /// once, so a draft answered on the computer meanwhile fails here.
  Future<String?> answer(
    BotApproval approval, {
    required bool approve,
    String? body,
  }) async {
    if (!answering.add(approval.id)) return null;
    _change();
    try {
      await _repository.resolveApproval(
        approval.id,
        approve: approve,
        body: body,
      );
      approvals = [
        for (final entry in approvals)
          if (entry.id != approval.id) entry,
      ];
      return null;
    } catch (failure) {
      return message(failure);
    } finally {
      answering.remove(approval.id);
      _change();
      unawaited(refreshApprovals());
    }
  }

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

  /// The computer serves the business profile every bot reads.
  bool get profileSupported => link.profileSupported;

  /// The business profile, each filled-in field by name.
  Future<Map<String, String>> loadProfile() => _repository.profile();

  /// Saves the business profile and returns it as the computer saved it.
  Future<Map<String, String>> saveProfile(Map<String, String> profile) =>
      _repository.saveProfile(profile);

  /// The computer makes a bot from a template for the phone.
  bool get createSupported => link.createSupported;

  /// The computer's bot templates, with each plugin's state there.
  Future<List<BotTemplate>> templates() => _repository.templates();

  /// Makes a bot from a template; the list shows it once the computer has.
  Future<BotCreated> create({
    required String templateId,
    required String language,
    required String name,
    required String description,
    required List<String> starters,
    required Map<String, String> routines,
    required bool confirmFullAccess,
  }) async {
    final created = await _repository.create(
      templateId: templateId,
      language: language,
      name: name,
      description: description,
      starters: starters,
      routines: routines,
      confirmFullAccess: confirmFullAccess,
    );
    unawaited(refresh());
    return created;
  }

  /// Shows a plugin's page on the computer; false when nothing could show it.
  Future<bool> openPlugin(String pluginId) => _repository.openPlugin(pluginId);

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
