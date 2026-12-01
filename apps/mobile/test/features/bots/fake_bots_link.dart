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
  final unreadThreads = <String>{};

  final bots = <RemoteJson>[];
  final requests = <(String, RemoteJson)>[];
  int _created = 0;

  @override
  Future<RemoteJson> request(String method, RemoteJson params) async {
    requests.add((method, params));
    switch (method) {
      case 'djl/bots/list':
        return {'bots': bots};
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
