import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_navigation_menu.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart' show DraftTransport, draftDesktop;

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('recent chats show the logo of every provider the chat used', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    desktop.threadList.data
      ..upsert({
        'id': 'mixed',
        'title': 'Mobile workspace QA',
        'createdAt': 1700000002,
        'modelProvider': 'gemini',
        'modelProviders': ['codex', 'claudeAgent', 'gemini'],
      })
      ..upsert({
        'id': 'solo',
        'title': 'Release notes',
        'createdAt': 1700000001,
        'modelProvider': 'codex',
      });
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        home: Scaffold(
          body: SizedBox(
            width: 300,
            child: DesktopNavigationMenu(
              controller: desktop,
              onThread: (_) {},
              onNewChat: () {},
              onRemote: () {},
              isCurrent: () => true,
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final mixed = find.byKey(const Key('navigation.thread-providers.mixed'));
    expect(
      find.descendant(of: mixed, matching: find.byType(SvgPicture)),
      findsNWidgets(3),
    );
    final solo = find.byKey(const Key('navigation.thread-providers.solo'));
    expect(
      find.descendant(of: solo, matching: find.byType(SvgPicture)),
      findsOneWidget,
    );
    // The logos sit before the chat name.
    expect(
      tester.getRect(mixed).right,
      lessThan(tester.getRect(find.text('Mobile workspace QA')).left),
    );
  });
}
