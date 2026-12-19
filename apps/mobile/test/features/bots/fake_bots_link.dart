import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:djl_mobile/features/bots/data/bots_repository.dart';
import 'package:djl_mobile/features/bots/data/buddy_spec.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart'
    show RemoteJson;

/// A computer that answers `djl/bots/*` from memory.
class FakeBotsLink extends ChangeNotifier implements BotsLink {
  FakeBotsLink({
    this.supported = true,
    this.online = true,
    this.settingsSupported = true,
    this.approvalsSupported = true,
    this.profileSupported = true,
    this.createSupported = false,
  });

  @override
  bool supported;
  @override
  bool settingsSupported;
  @override
  bool approvalsSupported;
  @override
  bool profileSupported;
  @override
  bool createSupported;

  /// `djl/bots/templates` rows.
  final templates = <RemoteJson>[];

  /// Routine ids `djl/bots/create` fails to set up.
  final failingRoutines = <String>{};

  /// Whether `djl/bots/openPlugin` finds a desktop window to show it on.
  bool pluginOpens = true;

  /// The business profile `djl/bots/profile/*` reads and saves.
  RemoteJson profile = {};

  /// While set, `djl/bots/profile/set` waits on it.
  Completer<void>? profileGate;

  /// `djl/bots/approvals/list` rows; an answer changes their status, like the
  /// computer, which answers each draft once.
  final approvals = <RemoteJson>[];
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
              if (value != null && !isBotMascot(value)) {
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
      case 'djl/bots/approvals/list':
        return {
          'approvals': [
            for (final row in approvals) {...row},
          ],
        };
      case 'djl/bots/approvals/resolve':
        final row = approvals.firstWhere((row) => row['id'] == params['id']);
        if (row['status'] != 'pending') {
          throw RemoteRpcException(
            -32000,
            'This draft was already ${row['status']}.',
            null,
          );
        }
        final approve = params['action'] == 'approve';
        row['status'] = approve ? 'approved' : 'skipped';
        row['finalBody'] = approve ? params['body'] ?? row['body'] : null;
        return {
          'approval': {...row},
          'djlMutation': {'id': 'm', 'status': 'confirmed', 'sequence': 2},
        };
      case 'djl/bots/profile/get':
        return {
          'profile': {...profile},
        };
      case 'djl/bots/profile/set':
        await profileGate?.future;
        // Like the computer: empty fields are left out.
        profile = {
          for (final MapEntry(:key, :value) in params.entries)
            if (value is String && value.isNotEmpty) key: value,
        };
        return {
          'profile': {...profile},
          'djlMutation': {'id': 'm', 'status': 'confirmed', 'sequence': 3},
        };
      case 'djl/bots/templates':
        return {
          'templates': [
            for (final row in templates) {...row},
          ],
        };
      case 'djl/bots/create':
        final routines = params['routines'] as List;
        // Like the gateway: a new bot acts on its own, so routines need the
        // full-access consent.
        if (routines.isNotEmpty && params['confirmFullAccess'] != true) {
          throw const RemoteRpcException(-32000, 'confirm-full-access', null);
        }
        final made = fakeBot(
          'made-${bots.length + 1}',
          params['name'] as String,
          description: params['description'] as String,
        )..['presetId'] = params['presetId'];
        bots.add(made);
        return {
          'bot': {...made},
          'routines': [
            for (final routine in routines)
              {
                'id': (routine as Map)['id'],
                'ok': !failingRoutines.contains(routine['id']),
              },
          ],
          'djlMutation': {'id': 'm', 'status': 'confirmed', 'sequence': 4},
        };
      case 'djl/bots/openPlugin':
        return {'opened': pluginOpens};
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

RemoteJson fakeApproval(
  String id, {
  String botId = 'writer',
  String? botName = 'Writer',
  String kind = 'email',
  String? title,
  String body = 'Hi Dana,\n\nThe refund is on its way.',
  String? recipient = 'dana@example.com',
  String status = 'pending',
}) => {
  'id': id,
  'botId': botId,
  'threadId': 'thread-$botId',
  'kind': kind,
  'title': title ?? 'Draft $id',
  'body': body,
  'recipient': recipient,
  'status': status,
  'createdAt': '2026-12-02T10:00:00.000Z',
  'resolvedAt': null,
  'finalBody': null,
  'botName': botName,
  'emoji': botName == null ? null : '✍️',
  'color': botName == null ? null : '#3366ff',
  'mascot': null,
};

RemoteJson fakeTemplate(
  String id, {
  String emoji = '🤖',
  String color = '#3366ff',
  String? mascot,
  List<RemoteJson> plugins = const [],
  List<String> routines = const [],
}) => {
  'id': id,
  'emoji': emoji,
  'mascot': mascot,
  'color': color,
  'plugins': plugins,
  'routines': [
    for (final routine in routines)
      {
        'id': routine,
        'when': {'kind': 'daily', 'time': '09:00'},
      },
  ],
};
