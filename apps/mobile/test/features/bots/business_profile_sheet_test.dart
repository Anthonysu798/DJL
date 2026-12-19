import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/bots/presentation/bots_controller.dart';
import 'package:djl_mobile/features/bots/presentation/business_profile_sheet.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../core/cloud_client_test.dart' show TestCredentials;
import '../desktop_new_chat_draft_test.dart'
    show draftDesktop, finishDraft, requests;
import '../desktop_overview_test.dart' show showOverview;
import 'bots_page_test.dart' show BotsTransport, botsTab;
import 'fake_bots_link.dart';

/// A screen with one button that opens the business profile sheet.
Future<void> mountProfile(WidgetTester tester, FakeBotsLink link) async {
  tester.view
    ..physicalSize = const Size(390 * 3, 1400 * 3)
    ..devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  final controller = BotsController(link);
  addTearDown(controller.dispose);
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: Builder(
          builder: (context) => TextButton(
            onPressed: () => BusinessProfileSheet.open(context, controller),
            child: const Text('Open'),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('Open'));
  await tester.pumpAndSettle();
}

Finder field(String name) => find.byKey(Key('botsBusiness.$name'));

/// The overview's bots computer, with a business profile.
class ProfileTransport extends BotsTransport {
  ProfileTransport(super.pairings);

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/bots/profile/get') {
      calls.add({'method': method, 'params': params});
      return {
        'profile': {'site': 'https://mugs.example'},
      };
    }
    return super.request(method, params, timeout: timeout);
  }
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('shows what was saved and saves the edits for every bot', (
    tester,
  ) async {
    final link = FakeBotsLink()
      ..profile = {'site': 'https://mugs.example', 'tone': 'Warm'};
    await mountProfile(tester, link);
    expect(find.text('Business profile'), findsOneWidget);
    expect(find.text('Website'), findsOneWidget);
    expect(find.text('What the business does'), findsOneWidget);
    expect(find.text('Anything else'), findsOneWidget);
    expect(
      tester.widget<TextField>(field('site')).controller!.text,
      'https://mugs.example',
    );
    await tester.enterText(field('customers'), '  Cafés in Toronto ');
    await tester.enterText(field('tone'), '');
    await tester.tap(find.byKey(const Key('botsBusiness.save')));
    await tester.pumpAndSettle();
    // Every field goes, so a cleared one is cleared on the computer.
    expect(link.calls('djl/bots/profile/set'), [
      {
        'site': 'https://mugs.example',
        'business': '',
        'products': '',
        'customers': 'Cafés in Toronto',
        'competitors': '',
        'tone': '',
        'notes': '',
      },
    ]);
    expect(
      find.text('Saved. Every buddy uses it from its next message.'),
      findsOneWidget,
    );
    expect(field('site'), findsNothing);
  });

  testWidgets('a failed save says so and keeps what was typed', (tester) async {
    final link = FakeBotsLink();
    await mountProfile(tester, link);
    link.failures['djl/bots/profile/set'] = const RemoteRpcException(
      -32000,
      "Saved, but 1 of your bots couldn't be updated. Save again to retry.",
      null,
    );
    await tester.enterText(field('business'), 'Handmade mugs');
    await tester.tap(find.byKey(const Key('botsBusiness.save')));
    await tester.pumpAndSettle();
    expect(find.text("Couldn't save the business profile"), findsOneWidget);
    expect(
      find.text(
        "Saved, but 1 of your bots couldn't be updated. Save again to retry.",
      ),
      findsOneWidget,
    );
    expect(
      tester.widget<TextField>(field('business')).controller!.text,
      'Handmade mugs',
    );
  });

  testWidgets('a profile that cannot be loaded cannot be saved over', (
    tester,
  ) async {
    final link = FakeBotsLink();
    link.failures['djl/bots/profile/get'] = const RemoteRpcException(
      -32000,
      'offline',
      null,
    );
    await mountProfile(tester, link);
    expect(find.text("Couldn't load the business profile"), findsOneWidget);
    final save = tester.widget<FilledButton>(
      find.byKey(const Key('botsBusiness.save')),
    );
    expect(save.onPressed, isNull);
  });

  testWidgets('the Bots tab ⋯ menu opens the business profile', (tester) async {
    final remote = ProfileTransport(PairingRepository(TestCredentials()));
    final DesktopController desktop = await draftDesktop(remote)
      ..supportsBots = true
      ..supportsBotProfile = true;
    await showOverview(tester, desktop);
    await tester.tap(botsTab());
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('More actions'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Business profile'));
    await tester.pumpAndSettle();
    expect(requests(remote, 'djl/bots/profile/get'), hasLength(1));
    expect(
      tester.widget<TextField>(field('site')).controller!.text,
      'https://mugs.example',
    );
    await finishDraft(tester, desktop);
  });

  testWidgets('without djlBotProfile the menu has no business profile', (
    tester,
  ) async {
    final remote = ProfileTransport(PairingRepository(TestCredentials()));
    final DesktopController desktop = await draftDesktop(remote)
      ..supportsBots = true;
    await showOverview(tester, desktop);
    await tester.tap(botsTab());
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('More actions'));
    await tester.pumpAndSettle();
    expect(find.text('Business profile'), findsNothing);
    await tester.tapAt(const Offset(10, 10));
    await tester.pumpAndSettle();
    await finishDraft(tester, desktop);
  });
}
