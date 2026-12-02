// Events that arrive many times a second never redraw the chat page for each
// one: the ones the phone doesn't show change nothing, and command output and
// the turn's diff catch up a few times a second.
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import '../../integration_test/support/paired_voice_fixture.dart'
    show VolatileVoiceCredentials, VoicePageMemoryStore;

class _Mac extends RemoteTransport {
  _Mac(super.pairings);
  final events = StreamController<RemoteJson>.broadcast(sync: true);
  @override
  bool get connected => true;
  @override
  String? get macDeviceId => 'live-mac';
  @override
  Stream<RemoteJson> get messages => events.stream;
  @override
  Future<void> send(RemoteJson message) async {}
  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async => method == 'turn/start'
      ? {
          'turn': {'id': 'live-turn', 'status': 'inProgress', 'items': []},
        }
      : {'data': []};
  void emit(String method, RemoteJson params) => events.add({
    'method': method,
    'params': {'threadId': 'live-thread', 'turnId': 'live-turn', ...params},
  });
  @override
  Future<void> dispose() async => events.close();
}

Future<(DesktopController, _Mac)> _openChat(WidgetTester tester) async {
  final pairs = PairingRepository(VolatileVoiceCredentials());
  final mac = _Mac(pairs);
  const pair = Pairing({
    'macDeviceId': 'live-mac',
    'macIdentityPublicKey': 'pin',
  });
  final desktop =
      DesktopController(
          pairs,
          connection: mac,
          localStore: VoicePageMemoryStore(VolatileVoiceCredentials()),
        )
        ..active = pair
        ..trusted = [pair]
        ..state = 'connected'
        ..model = 'live'
        ..models = [
          {
            'id': 'live',
            'model': 'live',
            'displayName': 'Live',
            'djlProvider': 'codex',
          },
        ];
  await desktop.threadList.attach('live-mac');
  desktop.thread = {'id': 'live-thread', 'cwd': '/live', 'turns': []};
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      home: DesktopChatPage(controller: desktop),
    ),
  );
  await tester.pumpAndSettle();
  unawaited(desktop.send('Hello'));
  await tester.pump(const Duration(milliseconds: 50));
  mac.emit('turn/started', {
    'turn': {'id': 'live-turn', 'status': 'inProgress', 'items': []},
  });
  await tester.pump();
  return (desktop, mac);
}

Future<int> _updatesDuring(
  WidgetTester tester,
  DesktopController desktop,
  Future<void> Function() run,
) async {
  var updates = 0;
  void counted() => updates++;
  desktop.addListener(counted);
  await run();
  desktop.removeListener(counted);
  return updates;
}

Future<void> _close(WidgetTester tester, DesktopController desktop) async {
  await tester.pumpWidget(const SizedBox());
  desktop.dispose();
}

void main() {
  testWidgets('token counts and tool progress leave the page alone', (
    tester,
  ) async {
    final (desktop, mac) = await _openChat(tester);
    final updates = await _updatesDuring(tester, desktop, () async {
      for (var i = 0; i < 10; i++) {
        mac.emit('thread/tokenUsage/updated', {
          'tokenUsage': {
            'total': {'totalTokens': 10 * i},
          },
        });
        mac.emit('item/mcpToolCall/progress', {
          'itemId': 'tool',
          'message': 'step $i',
        });
        await tester.pump(const Duration(milliseconds: 50));
      }
      await tester.pump(const Duration(milliseconds: 300));
    });
    expect(updates, 0);
    await _close(tester, desktop);
  });

  testWidgets('command output and the diff redraw a few times a second', (
    tester,
  ) async {
    final (desktop, mac) = await _openChat(tester);
    final updates = await _updatesDuring(tester, desktop, () async {
      // One second of a busy command: an output line and a diff every 50 ms.
      for (var i = 0; i < 20; i++) {
        mac.emit('item/commandExecution/outputDelta', {
          'itemId': 'command',
          'delta': 'line $i\n',
        });
        mac.emit('turn/diff/updated', {'diff': 'diff $i'});
        await tester.pump(const Duration(milliseconds: 50));
      }
      await tester.pump(const Duration(milliseconds: 300));
    });
    // 40 events in a second: at most one update per 250 ms, and the last
    // one still lands.
    expect(updates, inInclusiveRange(1, 5));
    // Nothing is lost: the last line is in the chat once it caught up.
    expect(desktop.timeline.toString(), contains('line 19'));
    await _close(tester, desktop);
  });
}
