import 'package:flutter/foundation.dart';
import '../../desktop/domain/desktop_attention.dart';
import '../../desktop/presentation/desktop_controller.dart';
import '../../pairing/data/pairing_repository.dart' show RemoteJson;

/// What a bot is doing, as the computer reports it. `done` is a finished
/// reply nobody has opened yet.
enum BotStatus {
  idle,
  working,
  waiting,
  failed,
  done;

  static BotStatus parse(Object? value) =>
      values.where((status) => status.name == value).firstOrNull ?? idle;
}

/// One bot on the paired computer, a row of `djl/bots/list`.
class Bot {
  const Bot({
    required this.id,
    required this.name,
    required this.description,
    required this.emoji,
    required this.color,
    required this.latestThreadId,
    required this.status,
    required this.pinned,
    required this.hidden,
  });

  factory Bot.fromJson(RemoteJson json) => Bot(
    id: json['id'] as String,
    name: json['name'] as String? ?? '',
    description: json['description'] as String? ?? '',
    emoji: json['emoji'] as String? ?? '',
    color: json['color'] as String?,
    latestThreadId: json['latestThreadId'] as String?,
    status: BotStatus.parse(json['status']),
    pinned: json['pinned'] == true,
    hidden: json['hidden'] == true,
  );

  final String id, name, description, emoji;

  /// A `#rrggbb` colour for the avatar tile, when the bot has one.
  final String? color;

  /// The bot's most recent chat; null when it has none yet.
  final String? latestThreadId;
  final BotStatus status;
  final bool pinned, hidden;
}

/// What the bots tab needs from the connection to the paired computer.
abstract interface class BotsLink implements Listenable {
  /// The computer's DJL serves bots to the phone.
  bool get supported;

  /// Connected to a computer that serves bots.
  bool get online;

  /// The paired computer the bots come from; another one has other bots.
  String? get computerId;
  Future<RemoteJson> request(String method, RemoteJson params);

  /// Chats with a finished reply the phone has not opened yet.
  Set<String> get unreadThreads;

  /// Tags a chat in the phone's saved chat list as [botId]'s, so it stays
  /// out of the regular chats before `thread/list` tags it. With [create]
  /// false, a chat the phone has not seen is left alone.
  void markBotThread(String threadId, String botId, {bool create = true});
}

class DesktopBotsLink implements BotsLink {
  const DesktopBotsLink(this.desktop);
  final DesktopController desktop;
  @override
  bool get supported => desktop.supportsBots;
  @override
  bool get online => desktop.state == 'connected' && desktop.supportsBots;
  @override
  String? get computerId => desktop.active?.macDeviceId;
  @override
  Future<RemoteJson> request(String method, RemoteJson params) =>
      desktop.transport.request(method, params);
  @override
  Set<String> get unreadThreads => {
    for (final item in desktop.attentionItems)
      if (item.kind == DesktopAttentionKind.completedRun) item.target.thread,
  };
  @override
  void markBotThread(String threadId, String botId, {bool create = true}) {
    final data = desktop.threadList.data, known = data.find(threadId);
    if (known == null && !create || known?['botId'] == botId) return;
    data.upsert({'id': threadId, 'botId': botId});
    desktop.threadList.scheduleSave();
  }

  @override
  void addListener(VoidCallback listener) => desktop.addListener(listener);
  @override
  void removeListener(VoidCallback listener) =>
      desktop.removeListener(listener);
}

/// The computer's `djl/bots/*` methods.
class BotsRepository {
  const BotsRepository(this.link);
  final BotsLink link;

  /// Pinned bots first, then the others, then hidden ones.
  Future<List<Bot>> list() async {
    final result = await link.request('djl/bots/list', {});
    return [
      for (final value in result['bots'] as List? ?? const [])
        Bot.fromJson(Map<String, dynamic>.from(value as Map)),
    ];
  }

  /// Starts a chat with [botId] and returns its thread id.
  Future<String> newChat(String botId) async {
    final result = await link.request('djl/bots/newChat', {'botId': botId});
    return result['threadId'] as String;
  }
}
