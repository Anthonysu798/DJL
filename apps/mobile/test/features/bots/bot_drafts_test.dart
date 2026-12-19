import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/bots/presentation/bot_drafts.dart';
import 'package:djl_mobile/features/bots/presentation/bots_controller.dart';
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
import 'bots_page_test.dart' show BotsTransport;
import 'fake_bots_link.dart';

/// Mounts the Bot drafts section on a phone-sized screen.
Future<BotsController> mountDrafts(
  WidgetTester tester,
  FakeBotsLink link,
) async {
  tester.view
    ..physicalSize = const Size(390 * 3, 1200 * 3)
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
        body: ListView(children: [BotDraftsSection(controller: controller)]),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return controller;
}

/// The overview's bots computer, plus the drafts its bots asked to send.
class DraftsTransport extends BotsTransport {
  DraftsTransport(super.pairings);
  final approvals = <RemoteJson>[];

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/bots/approvals/list') {
      calls.add({'method': method, 'params': params});
      return {'approvals': approvals};
    }
    return super.request(method, params, timeout: timeout);
  }
}

List<(String, RemoteJson)> resolves(FakeBotsLink link) => [
  for (final params in link.calls('djl/bots/approvals/resolve'))
    (params['action'] as String, params),
];

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('a draft shows its bot, kind, title, recipient and text', (
    tester,
  ) async {
    final link = FakeBotsLink()
      ..approvals.addAll([
        fakeApproval('a1', title: 'Reply to Dana'),
        fakeApproval(
          'a2',
          kind: 'post',
          title: 'Launch post',
          recipient: null,
          botName: null,
        ),
        fakeApproval('old', status: 'approved'),
      ]);
    await mountDrafts(tester, link);
    expect(find.text('Buddy drafts'), findsOneWidget);
    final first = find.byKey(const ValueKey('botDraft.a1'));
    expect(
      find.descendant(of: first, matching: find.text('Writer')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: first, matching: find.text('Email')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: first, matching: find.text('To: dana@example.com')),
      findsOneWidget,
    );
    expect(
      find.descendant(
        of: first,
        matching: find.text('Hi Dana,\n\nThe refund is on its way.'),
      ),
      findsOneWidget,
    );
    // A bot deleted since still shows its draft; an answered one does not.
    final second = find.byKey(const ValueKey('botDraft.a2'));
    expect(
      find.descendant(of: second, matching: find.text('A buddy')),
      findsOneWidget,
    );
    expect(
      find.descendant(of: second, matching: find.text('Post')),
      findsOneWidget,
    );
    expect(find.byKey(const ValueKey('botDraft.old')), findsNothing);
  });

  testWidgets('Approve sends the draft as it is and the card leaves', (
    tester,
  ) async {
    final link = FakeBotsLink()..approvals.add(fakeApproval('a1'));
    await mountDrafts(tester, link);
    await tester.tap(find.byKey(const Key('botDraft.approve.a1')));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/approvals/resolve'), [
      {'id': 'a1', 'action': 'approve'},
    ]);
    expect(find.text('Approved. The buddy will send it now.'), findsOneWidget);
    expect(find.byKey(const ValueKey('botDraft.a1')), findsNothing);
    expect(find.text('Buddy drafts'), findsNothing);
  });

  testWidgets('Edit approves the edited text; unchanged text sends none', (
    tester,
  ) async {
    final link = FakeBotsLink()
      ..approvals.addAll([fakeApproval('a1'), fakeApproval('a2')]);
    await mountDrafts(tester, link);
    await tester.tap(find.byKey(const Key('botDraft.edit.a1')));
    await tester.pumpAndSettle();
    expect(find.text('Edit before approving'), findsOneWidget);
    final field = find.byKey(const Key('botDraft.editField'));
    expect(
      tester.widget<TextField>(field).controller!.text,
      'Hi Dana,\n\nThe refund is on its way.',
    );
    await tester.enterText(field, '  Hi Dana, it went out today.  ');
    await tester.tap(find.byKey(const Key('botDraft.editApprove')));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/approvals/resolve').last, {
      'id': 'a1',
      'action': 'approve',
      'body': 'Hi Dana, it went out today.',
    });

    await tester.tap(find.byKey(const Key('botDraft.edit.a2')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('botDraft.editApprove')));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/approvals/resolve').last, {
      'id': 'a2',
      'action': 'approve',
    });
  });

  testWidgets('Edit can be cancelled, and empty text cannot be approved', (
    tester,
  ) async {
    final link = FakeBotsLink()..approvals.add(fakeApproval('a1'));
    await mountDrafts(tester, link);
    await tester.tap(find.byKey(const Key('botDraft.edit.a1')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('botDraft.editField')), '  ');
    await tester.pump();
    expect(
      tester
          .widget<FilledButton>(find.byKey(const Key('botDraft.editApprove')))
          .onPressed,
      isNull,
    );
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/approvals/resolve'), isEmpty);
    expect(find.byKey(const ValueKey('botDraft.a1')), findsOneWidget);
  });

  testWidgets('Skip tells the computer not to send it', (tester) async {
    final link = FakeBotsLink()..approvals.add(fakeApproval('a1'));
    await mountDrafts(tester, link);
    await tester.tap(find.byKey(const Key('botDraft.skip.a1')));
    await tester.pumpAndSettle();
    expect(resolves(link).single.$2, {'id': 'a1', 'action': 'skip'});
    expect(find.text("Skipped. The buddy won't send it."), findsOneWidget);
    expect(find.byKey(const ValueKey('botDraft.a1')), findsNothing);
  });

  testWidgets('a draft answered on the computer meanwhile says so and goes', (
    tester,
  ) async {
    final link = FakeBotsLink()..approvals.add(fakeApproval('a1'));
    await mountDrafts(tester, link);
    link.approvals.single['status'] = 'approved';
    await tester.tap(find.byKey(const Key('botDraft.approve.a1')));
    await tester.pumpAndSettle();
    expect(find.text('This draft was already approved.'), findsOneWidget);
    expect(find.byKey(const ValueKey('botDraft.a1')), findsNothing);
  });

  testWidgets('nothing is asked or shown without the capability', (
    tester,
  ) async {
    final link = FakeBotsLink(approvalsSupported: false)
      ..approvals.add(fakeApproval('a1'));
    await mountDrafts(tester, link);
    expect(find.text('Buddy drafts'), findsNothing);
    expect(link.calls('djl/bots/approvals/list'), isEmpty);
  });

  testWidgets('the Needs-you tab counts bot drafts and shows them first', (
    tester,
  ) async {
    final remote = DraftsTransport(PairingRepository(TestCredentials()))
      ..approvals.add(fakeApproval('a1', title: 'Reply to Dana'));
    final DesktopController desktop = await draftDesktop(remote)
      ..supportsBots = true
      ..supportsBotApprovals = true;
    await showOverview(tester, desktop);
    final attention = find.byKey(const Key('home.tab.attention'));
    expect(
      find.descendant(of: attention, matching: find.text('1')),
      findsOneWidget,
    );
    await tester.tap(attention);
    await tester.pumpAndSettle();
    expect(find.text('Buddy drafts'), findsOneWidget);
    expect(find.text('Reply to Dana'), findsOneWidget);
    // Nothing else waits, but the drafts do: not "all caught up".
    expect(find.text("You're all caught up"), findsNothing);
    await finishDraft(tester, desktop);
  });

  testWidgets('without djlBotApprovals the Needs-you tab never asks', (
    tester,
  ) async {
    final remote = DraftsTransport(PairingRepository(TestCredentials()))
      ..approvals.add(fakeApproval('a1', title: 'Reply to Dana'));
    final DesktopController desktop = await draftDesktop(remote)
      ..supportsBots = true;
    await showOverview(tester, desktop);
    await tester.tap(find.byKey(const Key('home.tab.attention')));
    await tester.pumpAndSettle();
    expect(find.text('Buddy drafts'), findsNothing);
    expect(requests(remote, 'djl/bots/approvals/list'), isEmpty);
    await finishDraft(tester, desktop);
  });
}
