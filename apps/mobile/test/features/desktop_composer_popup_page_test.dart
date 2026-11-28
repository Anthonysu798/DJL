import 'package:djl_mobile/features/desktop/domain/desktop_composer.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_composer_send_test.dart' show MixedTransport;
import 'desktop_recovery_test.dart' show RecoveryMemoryStore;

class CatalogTransport extends MixedTransport {
  CatalogTransport(super.pairings);
  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/composer/catalog') {
      calls.add({'method': method, 'params': params});
      return {
        'provider': 'claudeAgent',
        'cwd': '/repo',
        'skillsSource': 'catalog',
        'skills': [
          {
            'name': 'deploy',
            'path': '/s/deploy',
            'enabled': true,
            'scope': 'claude',
          },
        ],
        'servers': [
          {
            'id': 'srv-1',
            'name': 'hk-edge',
            'host': 'h',
            'mention': {'name': 'hk-edge', 'path': 'ssh://srv-1'},
          },
        ],
      };
    }
    return super.request(method, params, timeout: timeout);
  }
}

Future<({DesktopController desktop, CatalogTransport transport})> showChat(
  WidgetTester tester, {
  bool supported = true,
  bool newChat = false,
}) async {
  final pairs = PairingRepository(TestCredentials());
  final transport = CatalogTransport(pairs);
  final desktop =
      DesktopController(
          pairs,
          connection: transport,
          localStore: RecoveryMemoryStore(),
        )
        ..active = const Pairing({'macDeviceId': 'mac-a'})
        ..thread = newChat
            ? null
            : {'id': 't1', 'cwd': '/repo', 'modelProvider': 'claudeAgent'}
        ..models = [
          {'id': 'qa', 'djlProvider': 'claudeAgent'},
          {'id': 'gpt', 'djlProvider': 'codex'},
        ]
        ..model = 'qa'
        ..supportsPlan = true
        ..supportsComposerCatalog = supported;
  await desktop.threadList.attach('mac-a');
  addTearDown(() async {
    await tester.pumpWidget(const SizedBox());
    desktop.dispose();
  });
  await tester.pumpWidget(
    MaterialApp(home: DesktopChatPage(controller: desktop)),
  );
  await tester.pumpAndSettle();
  return (desktop: desktop, transport: transport);
}

TextField composer(WidgetTester tester) =>
    tester.widget<TextField>(find.byKey(const Key('desktop_composer')));

Future<void> type(WidgetTester tester, String text) async {
  await tester.tap(find.byKey(const Key('desktop_composer')));
  await tester.pump();
  await tester.enterText(find.byKey(const Key('desktop_composer')), text);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets(
    r'typing $ then tapping a skill inserts /deploy and keeps it for sending',
    (tester) async {
      await showChat(tester);
      await type(tester, r'$');
      expect(find.byKey(const Key('composer_popup')), findsOneWidget);
      await tester.tap(
        find.byKey(const Key('composer_popup_row:skill:/s/deploy')),
      );
      await tester.pumpAndSettle();
      expect(composer(tester).controller!.text, '/deploy ');
      expect(composer(tester).focusNode!.hasFocus, isTrue);
      expect(find.byKey(const Key('composer_popup')), findsNothing);
    },
  );

  testWidgets('Add context opens the pop-up on @', (tester) async {
    await showChat(tester);
    await tester.tap(find.byTooltip('Composer options'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Add desktop context'));
    await tester.pumpAndSettle();
    expect(composer(tester).controller!.text, endsWith('@'));
    expect(find.byKey(const Key('composer_popup')), findsOneWidget);
  });

  testWidgets('picking a server sends a mention item', (tester) async {
    final shown = await showChat(tester);
    await type(tester, '@hk');
    await tester.tap(find.byKey(const Key('composer_popup_row:server:srv-1')));
    await tester.pumpAndSettle();
    expect(composer(tester).controller!.text, '@hk-edge ');
    await tester.enterText(
      find.byKey(const Key('desktop_composer')),
      '@hk-edge check',
    );
    await tester.pump();
    await tester.tap(find.byTooltip('Send to desktop'));
    await tester.pumpAndSettle();
    final start = shown.transport.calls.lastWhere(
      (c) => c['method'] == 'turn/start',
    );
    expect(
      (start['params'] as Map)['input'],
      anyElement(
        equals({'type': 'mention', 'name': 'hk-edge', 'path': 'ssh://srv-1'}),
      ),
    );
  });

  testWidgets('/plan runs on the phone and leaves no text', (tester) async {
    final shown = await showChat(tester);
    await type(tester, '/pl');
    await tester.tap(find.byKey(const Key('composer_popup_row:slash:plan')));
    await tester.pumpAndSettle();
    expect(shown.desktop.plan, isTrue);
    expect(composer(tester).controller!.text, '');
  });

  testWidgets('without the capability the pop-up shows the update notice', (
    tester,
  ) async {
    final shown = await showChat(tester, supported: false);
    await type(tester, '@');
    expect(find.text(appStrings.desktopFeatureNeedsUpdate), findsOneWidget);
    expect(
      shown.transport.calls.any((c) => c['method'] == 'djl/composer/catalog'),
      isFalse,
    );
  });

  testWidgets(
    'on a new chat, picking another provider reloads the pop-up for it',
    (tester) async {
      final shown = await showChat(tester, newChat: true);
      List<Object?> providers() => [
        for (final c in shown.transport.calls)
          if (c['method'] == 'djl/composer/catalog')
            (c['params'] as Map)['provider'],
      ];
      await type(tester, r'$');
      expect(providers(), ['claudeAgent']);
      await type(tester, 'hi');
      shown.desktop.setModel('gpt');
      await tester.pumpAndSettle();
      await type(tester, r'$');
      expect(providers(), ['claudeAgent', 'codex']);
    },
  );

  testWidgets(
    'the composer TextField survives the pop-up opening and closing',
    (tester) async {
      await showChat(tester);
      await tester.tap(find.byKey(const Key('desktop_composer')));
      await tester.pump();
      final before = tester.state<EditableTextState>(find.byType(EditableText));
      await tester.enterText(find.byKey(const Key('desktop_composer')), r'$');
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('desktop_composer')),
        'plain',
      );
      await tester.pumpAndSettle();
      expect(
        tester.state<EditableTextState>(find.byType(EditableText)),
        same(before),
      );
      expect(find.byType(DesktopComposerContext), findsNothing);
    },
  );
}
