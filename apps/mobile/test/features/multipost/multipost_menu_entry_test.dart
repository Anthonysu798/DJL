import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../../core/cloud_client_test.dart' show TestCredentials;
import '../desktop_composer_send_test.dart' show MixedTransport;
import '../desktop_recovery_test.dart' show RecoveryMemoryStore;

class PostingTransport extends MixedTransport {
  PostingTransport(super.pairings);
  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/multipost/workspaces') {
      calls.add({'method': method, 'params': params});
      return {
        'workspaces': [
          {
            'workspaceId': 'w',
            'root': '/repo',
            'title': 'Repo',
            'threadId': 't1',
            'readyAccounts': 1,
            'current': true,
          },
        ],
      };
    }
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
        'runtimeAvailable': true,
      };
    }
    return super.request(method, params, timeout: timeout);
  }
}

void main() {
  testWidgets('the + menu offers posting and opens the composer', (
    tester,
  ) async {
    final pairs = PairingRepository(TestCredentials());
    final transport = PostingTransport(pairs);
    final desktop =
        DesktopController(
            pairs,
            connection: transport,
            localStore: RecoveryMemoryStore(),
          )
          ..active = const Pairing({'macDeviceId': 'mac-a'})
          ..thread = {'id': 't1', 'cwd': '/repo'}
          ..model = 'qa'
          ..supportsMultiPost = true;
    await desktop.threadList.attach('mac-a');
    addTearDown(() async {
      await tester.pumpWidget(const SizedBox());
      desktop.dispose();
    });
    await tester.pumpWidget(
      MaterialApp(home: DesktopChatPage(controller: desktop)),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Composer options'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Post to social media'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('multipost.text')), findsOneWidget);
    expect(
      transport.calls.any((c) => c['method'] == 'djl/multipost/workspaces'),
      isTrue,
    );
  });
}
