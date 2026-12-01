import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:djl_mobile/features/bots/data/bots_repository.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart'
    show RemoteJson;

/// A computer that answers `djl/bots/*` from memory.
class FakeBotsLink extends ChangeNotifier implements BotsLink {
  FakeBotsLink({this.supported = true, this.online = true});

  @override
  bool supported;
  @override
  bool online;
  @override
  String? computerId = 'mac-1';
  @override
  final unreadThreads = <String>{};

  /// While set, `djl/bots/list` waits on it.
  Completer<void>? listGate;

  final bots = <RemoteJson>[];
  final requests = <(String, RemoteJson)>[];

  /// Set to make the next request for a method fail.
  final failures = <String, Object>{};

  /// Threads tagged as bot chats, with whether a missing one was created.
  final marks = <(String, String, bool)>[];
  int _created = 0;

  @override
  void markBotThread(String threadId, String botId, {bool create = true}) =>
      marks.add((threadId, botId, create));

  @override
  Future<RemoteJson> request(String method, RemoteJson params) async {
    requests.add((method, params));
    final failure = failures.remove(method);
    if (failure != null) throw failure;
    switch (method) {
      case 'djl/bots/list':
        final snapshot = [...bots];
        await listGate?.future;
        return {'bots': snapshot};
      case 'djl/bots/newChat':
        final threadId = 'new-thread-${++_created}';
        for (final bot in bots) {
          if (bot['id'] == params['botId']) bot['latestThreadId'] = threadId;
        }
        return {
          'threadId': threadId,
          'djlMutation': {'id': 'm', 'status': 'confirmed', 'sequence': 1},
        };
      default:
        return {};
    }
  }

  List<RemoteJson> calls(String method) => [
    for (final (name, params) in requests)
      if (name == method) params,
  ];
}

RemoteJson fakeBot(
  String id,
  String name, {
  String description = '',
  String emoji = '🤖',
  String? color = '#3366ff',
  String? latestThreadId,
  String status = 'idle',
  bool pinned = false,
  bool hidden = false,
}) => {
  'id': id,
  'name': name,
  'description': description,
  'emoji': emoji,
  'color': color,
  'projectId': 'project-$id',
  'latestThreadId': latestThreadId,
  'status': status,
  'pinned': pinned,
  'hidden': hidden,
};
