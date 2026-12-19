import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/bots/presentation/bots_controller.dart';
import 'package:djl_mobile/features/bots/presentation/new_bot_sheet.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/cloud_client_test.dart' show TestCredentials;
import '../desktop_new_chat_draft_test.dart' show draftDesktop, finishDraft;
import '../desktop_overview_test.dart' show showOverview;
import 'bots_page_test.dart' show BotsTransport, botsTab, mountList;
import 'fake_bots_link.dart';

/// The computer's SEO and Writer templates, and one this phone has no words
/// for yet.
FakeBotsLink templatesLink() =>
    FakeBotsLink(createSupported: true)
      ..templates.addAll([
        fakeTemplate(
          'seo',
          emoji: '📈',
          mascot: 'owl',
          plugins: [
            {'id': 'semrush', 'name': 'Semrush', 'connected': false},
            {'id': 'wordpress', 'name': 'WordPress', 'connected': true},
          ],
          routines: ['weeklyAudit', 'weeklyBriefs'],
        ),
        fakeTemplate('writer', emoji: '✍️', mascot: 'fox'),
        fakeTemplate('future'),
      ]);

/// A screen with one button that opens the New bot sheet.
Future<BotsController> mountSheet(
  WidgetTester tester,
  FakeBotsLink link, {
  Locale? locale,
}) async {
  tester.view
    ..physicalSize = const Size(390 * 3, 1400 * 3)
    ..devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  final controller = BotsController(link);
  addTearDown(controller.dispose);
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      locale: locale,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: Builder(
          builder: (context) => TextButton(
            onPressed: () => NewBotSheet.show(context, controller),
            child: const Text('Open'),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('Open'));
  await tester.pumpAndSettle();
  return controller;
}

Finder template(String id) => find.byKey(Key('bots.new.template.$id'));
Finder routine(String id) => find.byKey(Key('bots.new.routine.$id'));
final create = find.byKey(const Key('bots.new.create'));

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets(
    'makes a template bot with the routines kept, after the warning',
    (tester) async {
      final link = templatesLink();
      await mountSheet(tester, link);
      expect(find.text('Pick a starting point'), findsOneWidget);
      expect(find.text('SEO coach'), findsOneWidget);
      expect(find.text('Writer'), findsOneWidget);
      // A template without words on this phone is left out.
      expect(template('future'), findsNothing);

      await tester.tap(template('seo'));
      await tester.pumpAndSettle();
      expect(find.text('Works best with'), findsOneWidget);
      expect(find.text('Semrush'), findsOneWidget);
      expect(find.text('Connect on your computer'), findsOneWidget);
      expect(find.text('WordPress'), findsOneWidget);
      expect(find.text('Connected'), findsOneWidget);
      expect(find.text('Weekly SEO check, Mondays at 9:00'), findsOneWidget);
      expect(find.text('Two content briefs, Fridays at 10:00'), findsOneWidget);

      await tester.tap(routine('weeklyBriefs'));
      await tester.pumpAndSettle();
      // The first tap shows the full-access warning; nothing is made yet.
      await tester.tap(create);
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.new.fullAccess')), findsOneWidget);
      expect(find.text('Create anyway'), findsOneWidget);
      expect(link.calls('djl/bots/create'), isEmpty);

      await tester.tap(create);
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/create'), [
        {
          'presetId': 'seo',
          'language': 'en',
          'name': 'SEO coach',
          'description':
              'Grows your search traffic with audits, keywords and briefs.',
          'starters': [
            'Audit my homepage for SEO',
            'Find 5 keywords I can win',
            'Write a brief for my next blog post',
          ],
          'routines': [
            {'id': 'weeklyAudit', 'name': 'Weekly SEO check'},
          ],
          'confirmFullAccess': true,
        },
      ]);
      expect(template('seo'), findsNothing);
      expect(find.text('SEO coach is ready.'), findsOneWidget);
    },
  );

  testWidgets('a template without routines needs no warning', (tester) async {
    final link = templatesLink();
    await mountSheet(tester, link);
    await tester.tap(template('writer'));
    await tester.pumpAndSettle();
    expect(find.text('Works best with'), findsNothing);
    expect(find.byKey(const Key('bots.new.fullAccess')), findsNothing);
    await tester.tap(create);
    await tester.pumpAndSettle();
    final [call] = link.calls('djl/bots/create');
    expect(call['routines'], isEmpty);
    expect(call['confirmFullAccess'], false);
    expect(find.text('Writer is ready.'), findsOneWidget);
  });

  testWidgets('Back goes to the templates', (tester) async {
    await mountSheet(tester, templatesLink());
    await tester.tap(template('seo'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Back'));
    await tester.pumpAndSettle();
    expect(template('writer'), findsOneWidget);
  });

  testWidgets('Connect opens the plugin on the computer', (tester) async {
    final link = templatesLink();
    await mountSheet(tester, link);
    await tester.tap(template('seo'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Connect on your computer'));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/openPlugin'), [
      {'pluginId': 'semrush'},
    ]);
    expect(
      find.text('Opened on your computer. Connect it there.'),
      findsOneWidget,
    );

    link.pluginOpens = false;
    await tester.tap(find.text('Connect on your computer'));
    await tester.pumpAndSettle();
    expect(
      find.text('Open DJL on your computer to connect it.'),
      findsOneWidget,
    );
  });

  testWidgets('says which routines could not be set up', (tester) async {
    final link = templatesLink()..failingRoutines.add('weeklyBriefs');
    await mountSheet(tester, link);
    await tester.tap(template('seo'));
    await tester.pumpAndSettle();
    await tester.tap(create);
    await tester.pumpAndSettle();
    await tester.tap(create);
    await tester.pumpAndSettle();
    expect(
      find.text("Couldn't set up 1 routine. Add it in the buddy's Routines."),
      findsOneWidget,
    );
  });

  testWidgets('a failed create keeps the sheet and says why', (tester) async {
    final link = templatesLink()
      ..failures['djl/bots/create'] = Exception('offline');
    await mountSheet(tester, link);
    await tester.tap(template('writer'));
    await tester.pumpAndSettle();
    await tester.tap(create);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('bots.new.error')), findsOneWidget);
    expect(create, findsOneWidget);
  });

  testWidgets('a Chinese phone sends its own words and language', (
    tester,
  ) async {
    const hant = Locale.fromSubtags(languageCode: 'zh', scriptCode: 'Hant');
    final l10n = lookupAppLocalizations(hant);
    final link = templatesLink();
    await mountSheet(tester, link, locale: hant);
    await tester.tap(template('writer'));
    await tester.pumpAndSettle();
    await tester.tap(create);
    await tester.pumpAndSettle();
    final [call] = link.calls('djl/bots/create');
    expect(call['language'], 'zh-Hant');
    expect(call['name'], l10n.botsTemplateWriterName);
    expect(call['description'], l10n.botsTemplateWriterDescription);
  });

  testWidgets('the empty Bots tab offers a new bot', (tester) async {
    final link = templatesLink();
    await mountList(tester, link);
    expect(
      find.text('Pick a template to make your first one.'),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('bots.empty.new')));
    await tester.pumpAndSettle();
    expect(template('seo'), findsOneWidget);
  });

  testWidgets('without djlBotCreate the empty tab sends you to the computer', (
    tester,
  ) async {
    await mountList(tester, FakeBotsLink());
    expect(find.text('Create buddies on your computer.'), findsOneWidget);
    expect(find.byKey(const Key('bots.empty.new')), findsNothing);
  });

  testWidgets('the Bots tab ⋯ menu has New bot', (tester) async {
    final remote = BotsTransport(PairingRepository(TestCredentials()));
    final DesktopController desktop = await draftDesktop(remote)
      ..supportsBots = true
      ..supportsBotCreate = true;
    await showOverview(tester, desktop);
    await tester.tap(botsTab());
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('More actions'));
    await tester.pumpAndSettle();
    // The empty tab offers one too; the menu's is on top.
    expect(find.byKey(const Key('bots.empty.new')), findsOneWidget);
    await tester.tap(find.text('New buddy').last);
    await tester.pumpAndSettle();
    expect(find.text('Pick a starting point'), findsOneWidget);
    await tester.tapAt(const Offset(10, 10));
    await tester.pumpAndSettle();
    await finishDraft(tester, desktop);
  });
}
