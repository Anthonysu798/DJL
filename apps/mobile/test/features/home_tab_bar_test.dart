import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/presentation/djl_tab_bar.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_conversation_view.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/pairing/presentation/pairing_page.dart';
import 'package:djl_mobile/features/settings/presentation/archived_chats_page.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_activity_test.dart' show ActivityCacheStore;
import 'desktop_new_chat_draft_test.dart'
    show DraftTransport, draftDesktop, finishDraft;
import 'pairing_presentation_test.dart'
    show PairingWrites, ObservedPairingTransport, finish;

Future<DesktopController> mountHome(
  WidgetTester tester, {
  Size size = const Size(402, 874),
  double textScale = 1,
  DesktopController? controller,
  bool settings = true,
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = size;
  addTearDown(tester.view.reset);
  final DesktopController desktop;
  if (controller != null) {
    desktop = controller;
  } else {
    final pairs = PairingRepository(PairingWrites());
    desktop = DesktopController(
      pairs,
      connection: ObservedPairingTransport(pairs),
      localStore: ActivityCacheStore(),
    );
  }
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(
          context,
        ).copyWith(textScaler: TextScaler.linear(textScale)),
        child: child!,
      ),
      home: PairingPage(
        controller: desktop,
        settings: settings
            ? (_, showHome) => Center(
                child: TextButton(
                  onPressed: showHome,
                  child: const Text('settings body'),
                ),
              )
            : null,
      ),
    ),
  );
  await tester.pumpAndSettle();
  return desktop;
}

Finder tab(String name) => find.byKey(Key('home.tab.$name'));

/// The bar's selected tab; Chats is the first.
int selectedTab(WidgetTester tester) =>
    tester.widget<DjlTabBar>(find.byType(DjlTabBar)).index;

void main() {
  testWidgets(
    'the bar switches between Chats, Groups, Attention and Settings',
    (tester) async {
      final desktop = await mountHome(tester);
      expect(find.byType(DjlTabBar), findsOneWidget);
      expect(selectedTab(tester), 0);
      // Chats starts a chat from Ask DJL, not from the header.
      expect(find.byKey(const Key('home.newChat')), findsNothing);
      expect(find.byKey(const Key('home.newGroup')), findsNothing);
      expect(find.byTooltip('More actions'), findsOneWidget);
      expect(find.byKey(const Key('home.scope')), findsNothing);
      expect(find.byKey(const Key('home.ask')), findsNothing);
      // The old home search field and Settings gear are gone.
      expect(find.text('Search conversations'), findsNothing);
      expect(find.byTooltip('Settings'), findsNothing);

      await tester.tap(tab('groups'));
      await tester.pumpAndSettle();
      expect(find.text('Connect to your computer'), findsOneWidget);
      expect(find.byKey(const Key('home.newGroup')), findsOneWidget);
      expect(find.byTooltip('New group'), findsOneWidget);
      expect(find.byKey(const Key('home.newChat')), findsNothing);
      expect(find.byTooltip('More actions'), findsOneWidget);

      await tester.tap(tab('attention'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('home.attention')), findsOneWidget);
      expect(find.byKey(const Key('home.newGroup')), findsNothing);
      expect(find.byKey(const Key('home.newChat')), findsNothing);
      expect(find.byTooltip('More actions'), findsOneWidget);

      await tester.tap(tab('settings'));
      await tester.pumpAndSettle();
      expect(find.text('settings body'), findsOneWidget);
      expect(find.byKey(const Key('home.attention')), findsNothing);
      expect(find.byTooltip('Open navigation'), findsNothing);
      expect(find.byType(DjlTabBar), findsOneWidget);

      // The builder's showHome callback returns to the chats.
      await tester.tap(find.text('settings body'));
      await tester.pumpAndSettle();
      expect(find.text('settings body'), findsNothing);
      expect(selectedTab(tester), 0);

      await tester.tap(tab('settings'));
      await tester.pumpAndSettle();
      await tester.tap(tab('chats'));
      await tester.pumpAndSettle();
      expect(find.text('settings body'), findsNothing);
      expect(selectedTab(tester), 0);
      expect(tester.takeException(), isNull);
      await finish(tester, desktop);
    },
  );

  testWidgets('the Settings tab is hidden without a settings builder', (
    tester,
  ) async {
    final desktop = await mountHome(tester, settings: false);
    expect(tab('chats'), findsOneWidget);
    expect(tab('groups'), findsOneWidget);
    expect(tab('attention'), findsOneWidget);
    expect(tab('settings'), findsNothing);
    await finish(tester, desktop);
  });

  testWidgets(
    'Ask DJL sits above the bar on Chats only, once there is history',
    (tester) async {
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final paired = await draftDesktop(remote);
      await mountHome(tester, controller: paired);
      final ask = find.byKey(const Key('home.ask'));
      expect(ask, findsOneWidget);
      expect(
        tester.getRect(ask).bottom,
        lessThanOrEqualTo(tester.getRect(find.byType(DjlTabBar)).top),
      );
      await tester.tap(tab('attention'));
      await tester.pumpAndSettle();
      expect(ask, findsNothing);
      await tester.tap(tab('settings'));
      await tester.pumpAndSettle();
      expect(ask, findsNothing);
      await tester.tap(tab('chats'));
      await tester.pumpAndSettle();
      expect(ask, findsOneWidget);
      await finishDraft(tester, paired);
    },
  );

  testWidgets('the Chats home is the greeting, the composer and the bar', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final paired = await draftDesktop(remote);
    await mountHome(tester, controller: paired);
    // No chat list, no Work | Code switch, no second new-chat button.
    expect(find.byKey(const Key('home.scope')), findsNothing);
    expect(find.byKey(const Key('home.newChat')), findsNothing);
    final hero = find.byKey(const Key('home.hero'));
    expect(hero, findsOneWidget);
    // In the middle of the room between the header and the composer.
    final ask = tester.getRect(find.byKey(const Key('home.ask')));
    final header = tester.getRect(find.byTooltip('More actions')).bottom;
    final middle = tester.getCenter(find.byType(DesktopConversationHero)).dy;
    expect(middle, closeTo((header + ask.top) / 2, 40));
    await finishDraft(tester, paired);
  });

  testWidgets('Archived chats in the home menu opens the archive page', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final paired = await draftDesktop(remote);
    await mountHome(tester, controller: paired);
    await tester.tap(find.byTooltip('More actions'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Archived chats'));
    await tester.pumpAndSettle();
    expect(find.byType(ArchivedChatsPage), findsOneWidget);
    await tester.pageBack();
    await tester.pumpAndSettle();
    await finishDraft(tester, paired);
  });

  testWidgets('system Back on another tab returns to Chats, not out of home', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final desktop = await mountHome(tester);
    final chatsSelected = matchesSemantics(
      label: 'Chats',
      isButton: true,
      isSelected: true,
      hasSelectedState: true,
      hasTapAction: true,
    );
    for (final name in ['attention', 'groups', 'settings']) {
      await tester.tap(tab(name));
      await tester.pumpAndSettle();
      expect(tester.getSemantics(tab('chats')), isNot(chatsSelected));
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(find.byType(PairingPage), findsOneWidget, reason: name);
      expect(tester.getSemantics(tab('chats')), chatsSelected, reason: name);
      expect(selectedTab(tester), 0, reason: name);
      expect(find.text('settings body'), findsNothing);
      expect(find.byKey(const Key('home.attention')), findsNothing);
    }
    expect(tester.takeException(), isNull);
    semantics.dispose();
    await finish(tester, desktop);
  });

  testWidgets('the tabs report their selection to screen readers', (
    tester,
  ) async {
    final semantics = tester.ensureSemantics();
    final desktop = await mountHome(tester);
    expect(
      tester.getSemantics(tab('chats')),
      matchesSemantics(
        label: 'Chats',
        isButton: true,
        isSelected: true,
        hasSelectedState: true,
        hasTapAction: true,
      ),
    );
    for (final (key, label) in [
      ('groups', 'Groups'),
      ('attention', 'Attention'),
      ('settings', 'Settings'),
    ]) {
      expect(
        tester.getSemantics(tab(key)),
        matchesSemantics(
          label: label,
          isButton: true,
          hasSelectedState: true,
          hasTapAction: true,
        ),
      );
    }
    tester.semantics.tap(find.semantics.byLabel('Settings'));
    await tester.pumpAndSettle();
    expect(find.text('settings body'), findsOneWidget);
    expect(
      tester.getSemantics(tab('settings')),
      matchesSemantics(
        label: 'Settings',
        isButton: true,
        isSelected: true,
        hasSelectedState: true,
        hasTapAction: true,
      ),
    );
    expect(
      tester.getSemantics(tab('chats')),
      matchesSemantics(
        label: 'Chats',
        isButton: true,
        hasSelectedState: true,
        hasTapAction: true,
      ),
    );
    semantics.dispose();
    await finish(tester, desktop);
  });

  testWidgets('the bar fits a small phone at double text size', (tester) async {
    final desktop = await mountHome(
      tester,
      size: const Size(320, 568),
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
    final bar = tester.getRect(find.byType(DjlTabBar));
    expect(bar.left, 0);
    expect(bar.right, 320);
    expect(bar.bottom, lessThanOrEqualTo(568));
    for (final name in ['chats', 'groups', 'attention', 'settings']) {
      final rect = tester.getRect(tab(name));
      expect(rect.left, greaterThanOrEqualTo(0));
      expect(rect.right, lessThanOrEqualTo(320));
      expect(rect.top, greaterThanOrEqualTo(bar.top));
    }
    final more = tester.getRect(find.byTooltip('More actions'));
    expect(more.left, greaterThanOrEqualTo(0));
    expect(more.right, lessThanOrEqualTo(320));
    for (final name in ['groups', 'attention', 'settings', 'chats']) {
      await tester.tap(tab(name));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull, reason: 'Overflow on $name');
    }
    final group = find.byKey(const Key('home.newGroup'));
    await tester.tap(tab('groups'));
    await tester.pumpAndSettle();
    expect(tester.getRect(group).right, lessThanOrEqualTo(320));
    await finish(tester, desktop);
  });
}
