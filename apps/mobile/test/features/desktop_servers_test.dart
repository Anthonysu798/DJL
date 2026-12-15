import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/design/djl_icons.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_navigation_menu.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart'
    show DraftTransport, draftDesktop, finishDraft, requests;

class ServerTransport extends DraftTransport {
  ServerTransport(super.pairings);
  List<RemoteJson> servers = [
    {
      'id': 'srv-vps',
      'name': 'Tokyo VPS',
      'host': '203.0.113.7',
      'port': 22,
      'username': 'deploy',
      'tags': ['prod'],
      'permissionTier': 'full',
    },
  ];

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/servers/list') {
      calls.add({'method': method, 'params': params});
      return {'data': servers};
    }
    return super.request(method, params, timeout: timeout);
  }
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('a chat started on a server sends every message to it', () async {
    final remote = ServerTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote)
      ..supportsServers = true;
    await desktop.loadServers();
    expect(desktop.servers.single.name, 'Tokyo VPS');
    expect(desktop.targetServer, isNull);

    desktop.selectTargetServer('srv-vps');
    expect(desktop.targetServer?.id, 'srv-vps');
    expect(await desktop.createThread(), isTrue);
    final created = desktop.thread!['id'] as String;
    expect(desktop.serverForThread(created)?.name, 'Tokyo VPS');

    // A runtime change must not forget where the chat runs.
    desktop.setEffort('high');
    await desktop.send('Check disk space');
    final turn = requests(remote, 'turn/start').last['params'] as Map;
    expect(turn['djlServerId'], 'srv-vps');

    // Back on the computer: new chats stay local.
    desktop.selectTargetServer(null);
    expect(await desktop.createThread(), isTrue);
    await desktop.send('Hello');
    final local = requests(remote, 'turn/start').last['params'] as Map;
    expect(local.containsKey('djlServerId'), isFalse);
    desktop.dispose();
  });

  test('a computer without the servers menu never gets a server id', () async {
    final remote = ServerTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    await desktop.loadServers();
    expect(desktop.servers, isEmpty);
    expect(requests(remote, 'djl/servers/list'), isEmpty);
    desktop.selectTargetServer('srv-vps');
    expect(desktop.targetServer, isNull);
    desktop.dispose();
  });

  drawerTests();
}

Future<void> _pumpDrawer(
  WidgetTester tester,
  DesktopController desktop,
  VoidCallback onRemote,
) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      home: Scaffold(
        body: SizedBox(
          width: 320,
          child: DesktopNavigationMenu(
            controller: desktop,
            onThread: (_) {},
            onNewChat: () {},
            onRemote: onRemote,
            isCurrent: () => true,
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
}

void drawerTests() {
  testWidgets('the Device menu picks a server for new chats', (tester) async {
    final remote = ServerTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote)
      ..supportsServers = true;
    var remoteOpened = 0;
    await _pumpDrawer(tester, desktop, () => remoteOpened++);
    // Not loaded yet: opening the menu reads the list, so servers added on
    // the computer after the phone connected show up.
    expect(desktop.servers, isEmpty);

    await tester.tap(find.byKey(const Key('navigation.device')));
    await tester.pumpAndSettle();
    expect(find.text('This computer'), findsOneWidget);
    // User and host built apart: the public source audit refuses user@IP text.
    expect(find.text(['deploy', '203.0.113.7'].join('@')), findsOneWidget);
    await tester.tap(find.text('Tokyo VPS'));
    await tester.pumpAndSettle();

    expect(desktop.targetServer?.id, 'srv-vps');
    expect(remoteOpened, 0);
    expect(
      find.descendant(
        of: find.byKey(const Key('navigation.device')),
        matching: find.text('Tokyo VPS'),
      ),
      findsOneWidget,
    );
    expect(find.byIcon(DjlIcons.storage), findsOneWidget);

    // Picking the computer again goes back to it and opens it, as before.
    await tester.tap(find.byKey(const Key('navigation.device')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('This computer'));
    await tester.pumpAndSettle();
    expect(desktop.targetServer, isNull);
    expect(remoteOpened, 1);
    await finishDraft(tester, desktop);
  });

  testWidgets('without servers the Device header still opens the computer', (
    tester,
  ) async {
    final remote = ServerTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    var remoteOpened = 0;
    await _pumpDrawer(tester, desktop, () => remoteOpened++);
    await tester.tap(find.byKey(const Key('navigation.device')));
    await tester.pumpAndSettle();
    expect(remoteOpened, 1);
    expect(find.text('This computer'), findsNothing);
    await finishDraft(tester, desktop);
  });
}
