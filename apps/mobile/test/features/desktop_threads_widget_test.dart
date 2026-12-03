import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/pairing/presentation/pairing_page.dart';
import 'desktop_threads_controller_test.dart' show ThreadTransport;
import 'desktop_recovery_test.dart' show RecoveryMemoryStore;
import 'desktop_new_chat_draft_test.dart' show tapDrawerChat;
import 'desktop_root_routing_test.dart' show savedPair;
import '../core/cloud_client_test.dart' show TestCredentials;

/// Picks one of the open chat's thread actions; the home has no chat rows,
/// so a chat is opened from the drawer first.
Future<void> action(WidgetTester tester, String label) async {
  await tester.tap(find.byTooltip('Thread actions'));
  await tester.pumpAndSettle();
  await tester.tap(find.text('More actions'));
  await tester.pumpAndSettle();
  await tester.ensureVisible(find.text(label));
  await tester.pumpAndSettle();
  await tester.tap(find.text(label));
  await tester.pumpAndSettle();
}

Future<void> open(WidgetTester tester, String id) async {
  await tapDrawerChat(tester, id);
  await tester.pumpAndSettle();
  expect(find.byType(DesktopChatPage), findsOneWidget);
}

void main() {
  testWidgets(
    'offline chat menus rename, pin, archive and remove without network mutations',
    (tester) async {
      final transport = ThreadTransport()..online = false;
      // A trusted computer: the drawer opens only its chats.
      final pair = savedPair('qa-mac');
      final desktop =
          DesktopController(
              PairingRepository(TestCredentials()),
              connection: transport,
              localStore: RecoveryMemoryStore(),
            )
            ..active = pair
            ..trusted = [pair];
      await desktop.threadList.attach('qa-mac');
      desktop.threadList.data.mergeServer([
        {'id': 't1', 'name': 'Original offline chat', 'cwd': '/repo'},
        {'id': 't2', 'name': 'Second offline chat', 'cwd': '/repo'},
      ]);
      await tester.pumpWidget(
        MaterialApp(home: PairingPage(controller: desktop)),
      );
      await tester.pumpAndSettle();
      expect(find.text('Offline · showing saved chats'), findsOneWidget);
      await open(tester, 't1');
      await action(tester, 'Rename chat');
      await tester.enterText(
        find.byKey(const Key('desktop_chat_name')),
        'Renamed offline chat',
      );
      await tester.tap(find.text('Save name'));
      await tester.pumpAndSettle();
      expect(desktop.threadList.data.renames['t1'], 'Renamed offline chat');
      expect(find.text('Renamed offline chat'), findsWidgets);
      await action(tester, 'Pin chat');
      expect(desktop.threadList.data.isPinned('t1'), isTrue);
      await action(tester, 'Archive chat');
      expect(desktop.threadList.data.isArchived('t1'), isTrue);
      // Archiving closes the chat.
      expect(find.byType(DesktopChatPage), findsNothing);
      await open(tester, 't2');
      await action(tester, 'Remove from this device');
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(desktop.threadList.data.deleted, isEmpty);
      await action(tester, 'Remove from this device');
      await tester.tap(find.text('Remove chat'));
      await tester.pumpAndSettle();
      expect(desktop.threadList.data.deleted, contains('t2'));
      expect(find.byType(DesktopChatPage), findsNothing);
      expect(transport.calls, isEmpty);
      expect(tester.takeException(), isNull);
      await tester.pumpWidget(const SizedBox());
      desktop.dispose();
    },
  );
}
