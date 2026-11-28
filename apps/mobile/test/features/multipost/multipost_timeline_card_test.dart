import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/cloud_client_test.dart' show TestCredentials;
import '../desktop_composer_send_test.dart' show MixedTransport;
import '../desktop_recovery_test.dart' show RecoveryMemoryStore;

class WaitingDraftTransport extends MixedTransport {
  WaitingDraftTransport(super.pairings);
  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/multipost/state') {
      calls.add({'method': method, 'params': params});
      return {
        'accounts': [
          {'id': 'a1', 'platformKey': 'x', 'label': 'X', 'status': 'connected'},
        ],
        'capabilities': [
          {
            'platformKey': 'x',
            'kind': 'dynamic',
            'displayName': 'X',
            'identitySupported': true,
          },
        ],
        'drafts': [
          {
            'id': 'd1',
            'revision': 1,
            'kind': 'dynamic',
            'text': 'Agent draft',
            'accountIds': ['a1'],
          },
        ],
        'jobs': <Object>[],
        'runtimeAvailable': true,
      };
    }
    return super.request(method, params, timeout: timeout);
  }
}

void main() {
  testWidgets(
    'a chat with a waiting post shows the card at the end of the timeline',
    (tester) async {
      final pairs = PairingRepository(TestCredentials());
      final transport = WaitingDraftTransport(pairs);
      final desktop =
          DesktopController(
              pairs,
              connection: transport,
              localStore: RecoveryMemoryStore(),
            )
            ..active = const Pairing({'macDeviceId': 'mac-a'})
            ..thread = {'id': 't1', 'cwd': '/repo'}
            ..model = 'qa'
            ..supportsMultiPost = true
            ..timeline = [
              {
                'id': 'u1',
                'type': 'userMessage',
                'content': [
                  {'type': 'text', 'text': 'Post hello'},
                ],
              },
              {'id': 'a1', 'type': 'agentMessage', 'text': 'I drafted it.'},
            ];
      await desktop.threadList.attach('mac-a');
      addTearDown(() async {
        await tester.pumpWidget(const SizedBox());
        desktop.dispose();
      });
      await tester.pumpWidget(
        MaterialApp(home: DesktopChatPage(controller: desktop)),
      );
      desktop.notifyListeners();
      await tester.pumpAndSettle();
      final card = find.text(appStrings.multipostCardTitle);
      expect(card, findsOneWidget);
      expect(
        tester.getRect(card).top,
        greaterThan(tester.getRect(find.text('I drafted it.')).bottom),
      );
    },
  );

  testWidgets('a chat with posts but no messages still shows the card', (
    tester,
  ) async {
    final pairs = PairingRepository(TestCredentials());
    final transport = WaitingDraftTransport(pairs);
    final desktop =
        DesktopController(
            pairs,
            connection: transport,
            localStore: RecoveryMemoryStore(),
          )
          ..active = const Pairing({'macDeviceId': 'mac-a'})
          ..thread = {'id': 't1', 'cwd': '/repo'}
          ..model = 'qa'
          ..state = 'connected'
          ..supportsMultiPost = true;
    await desktop.threadList.attach('mac-a');
    await tester.pumpWidget(
      MaterialApp(home: DesktopChatPage(controller: desktop)),
    );
    // Opening a chat that is already loaded sends no change from the desktop.
    await tester.pumpAndSettle();
    final card = find.text(appStrings.multipostCardTitle, skipOffstage: false);
    expect(card, findsOneWidget);
    expect(
      (Offset.zero & tester.view.physicalSize / tester.view.devicePixelRatio)
          .contains(tester.getRect(card).center),
      isTrue,
    );
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox());
    desktop.dispose();
    await tester.pump(const Duration(seconds: 5));
  });
}
