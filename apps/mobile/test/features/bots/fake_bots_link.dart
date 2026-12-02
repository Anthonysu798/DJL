import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:djl_mobile/features/bots/data/bots_repository.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart'
    show RemoteJson;

/// A computer that answers `djl/bots/*` from memory.
class FakeBotsLink extends ChangeNotifier implements BotsLink {
  FakeBotsLink({
    this.supported = true,
    this.online = true,
    this.settingsSupported = true,
  });

  @override
  bool supported;
  @override
  bool settingsSupported;
  @override
  List<RemoteJson> models = [
    fakeModel('claude', 'Claude', 'claude-opus', 'Opus', ['low', 'high']),
    fakeModel('claude', 'Claude', 'claude-haiku', 'Haiku', []),
    fakeModel('codex', 'Codex', 'gpt-5.5', 'GPT-5.5', ['medium', 'xhigh']),
  ];

  @override
  bool loadingModels = false;

  /// How many times the AI picker asked for the catalog again.
  int modelRefreshes = 0;
  @override
  Future<void> refreshModels() async {
    modelRefreshes++;
  }

  /// `djl/bots/get` answers, by bot id; made from [bots] when missing.
  final details = <String, RemoteJson>{};
  int _routines = 0;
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
      case 'djl/bots/get':
        return detailsOf(params['botId'] as String);
      case 'djl/bots/update':
        final entry = detailsOf(params['botId'] as String);
        final row = entry['bot'] as RemoteJson;
        for (final MapEntry(:key, :value) in params.entries) {
          switch (key) {
            case 'botId':
              break;
            case 'soul':
              entry['soul'] = value;
            case 'autoRead' || 'rate':
              (row['voice'] as RemoteJson)[key] = value;
            // Like the gateway: a mascot sent is kept as sent; otherwise a
            // different emoji clears it and anything else keeps it.
            case 'emoji':
              if (!params.containsKey('mascot') && value != row['emoji']) {
                row['mascot'] = null;
              }
              row['emoji'] = value;
            case 'mascot':
              if (value != null && !botMascots.contains(value)) {
                throw const RemoteRpcException(
                  -32000,
                  'Pick one of the mascots.',
                  null,
                );
              }
              row['mascot'] = value;
            default:
              row[key] = value;
          }
        }
        return {
          'bot': {...row},
        };
      case 'djl/bots/memory/write':
        detailsOf(params['botId'] as String)['memory'] = params['memory'];
        return {'ok': true};
      case 'djl/bots/tidy':
        final botId = params['botId'] as String;
        _refuseWithoutConsent(botId, params);
        detailsOf(botId)['tidy'] = params['enabled'];
        _giveChat(botId);
        return {'tidy': params['enabled']};
      case 'djl/bots/routines/create':
        _refuseWithoutConsent(params['botId'] as String, params);
        _giveChat(params['botId'] as String);
        final routine = {
          'id': 'routine-${++_routines}',
          'name': params['instruction'],
          'prompt': params['instruction'],
          'schedule': {'type': 'daily', 'timeOfDay': '09:00'},
          'enabled': true,
          'nextRunAt': null,
        };
        (detailsOf(params['botId'] as String)['routines'] as List).add(routine);
        return {'routine': routine};
      default:
        return {};
    }
  }

  // Like the gateway: a bot that acts on its own needs the full-access consent.
  void _refuseWithoutConsent(String botId, RemoteJson params) {
    final bot = detailsOf(botId)['bot'] as RemoteJson;
    if (bot['permission'] == 'auto' &&
        params['confirmFullAccess'] != true &&
        params['enabled'] != false) {
      throw const RemoteRpcException(-32000, 'confirm-full-access', null);
    }
  }

  // Like the gateway: a bot's first routine or tidy-up starts its chat.
  void _giveChat(String botId) {
    for (final bot in bots) {
      if (bot['id'] == botId) bot['latestThreadId'] ??= 'routine-chat-$botId';
    }
  }

  RemoteJson detailsOf(String botId) => details[botId] ??= {
    'bot': {
      ...bots.firstWhere((bot) => bot['id'] == botId),
      'permission': 'ask',
      'computerUse': false,
      'voice': {'autoRead': false, 'rate': 1.0},
      'model': {'provider': 'claude', 'model': 'claude-opus', 'effort': 'low'},
      'starters': <String>[],
    },
    'soul': 'You are calm.\nYou answer briefly.',
    'memory': 'Likes tea.',
    'tidy': false,
    'routines': <RemoteJson>[],
  };

  List<RemoteJson> calls(String method) => [
    for (final (name, params) in requests)
      if (name == method) params,
  ];
}

RemoteJson fakeModel(
  String provider,
  String providerLabel,
  String model,
  String name,
  List<String> efforts,
) => {
  'id': '$provider::$model',
  'model': model,
  'displayName': name,
  'djlProvider': provider,
  'providerDisplayName': providerLabel,
  'supportedReasoningEfforts': efforts,
};

RemoteJson fakeBot(
  String id,
  String name, {
  String description = '',
  String emoji = '🤖',
  String? color = '#3366ff',
  String? mascot,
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
  'mascot': mascot,
  'projectId': 'project-$id',
  'latestThreadId': latestThreadId,
  'status': status,
  'pinned': pinned,
  'hidden': hidden,
};
