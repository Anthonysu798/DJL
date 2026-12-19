import 'package:djl_mobile/app/desktop_deep_link.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_attention.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chats_inbox.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart'
    show draftDesktop, finishDraft, requests;
import 'desktop_overview_test.dart'
    show OverviewTransport, seedOverview, showOverview;

DesktopAttentionItem _item(String thread, DesktopAttentionKind kind) =>
    DesktopAttentionItem(
      id: '$thread-${kind.name}',
      kind: kind,
      threadTitle: thread,
      projectTitle: null,
      summary: 'Wants to run tests',
      date: 1,
      sourceOrder: 0,
      target: DesktopLinkTarget(thread),
    );

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('a chat that waits on you outranks a run and a finished run', () {
    final threads = [
      for (final id in ['a', 'b', 'c', 'd'])
        <String, dynamic>{'id': id, 'name': id},
    ];
    final rows = desktopInboxRows(
      threads,
      running: {'a', 'b'},
      attention: [
        _item('a', DesktopAttentionKind.approval),
        _item('c', DesktopAttentionKind.completedRun),
      ],
    );
    expect(rows.map((row) => row.status), [
      DesktopInboxStatus.needsYou,
      DesktopInboxStatus.running,
      DesktopInboxStatus.review,
      DesktopInboxStatus.idle,
    ]);
    expect(rows.first.waiting?.kind, DesktopAttentionKind.approval);
    expect(
      rows.where((row) => desktopInboxShows(DesktopInboxFilter.running, row)),
      hasLength(1),
    );
    expect(
      rows.where((row) => desktopInboxShows(DesktopInboxFilter.needsYou, row)),
      hasLength(1),
    );
  });

  testWidgets('the home lists the chats and filters them', (tester) async {
    final remote = OverviewTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    seedOverview(desktop);
    await showOverview(tester, desktop);
    expect(find.byKey(const Key('home.starters')), findsNothing);
    // Sub-chats stay inside their parent; the rest are listed.
    expect(find.byKey(const Key('home.inbox.alpha')), findsOneWidget);
    expect(find.byKey(const Key('home.inbox.child')), findsNothing);
    Finder count(String filter, String value) => find.descendant(
      of: find.byKey(Key('home.filter.$filter')),
      matching: find.text(value),
    );
    expect(count('all', '5'), findsOneWidget);
    expect(count('running', '0'), findsOneWidget);
    expect(count('needsYou', '0'), findsOneWidget);
    expect(count('review', '0'), findsOneWidget);
    // Nothing in progress: the chats are listed as Recent, none folded away.
    expect(find.text('Recent'), findsOneWidget);
    expect(find.byKey(const Key('home.finished')), findsNothing);
    // Detailed adds the folder under each title.
    await tester.tap(find.byKey(const Key('home.view.detailed')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home.inbox.alpha')), findsOneWidget);
    await tester.tap(find.byKey(const Key('home.view.simple')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('home.filter.running')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home.inbox.alpha')), findsNothing);
    expect(find.text('Nothing is running right now.'), findsOneWidget);
    await tester.tap(find.byKey(const Key('home.filter.all')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('home.inbox.beta')));
    await tester.pumpAndSettle();
    expect(find.byType(DesktopChatPage), findsOneWidget);
    expect(desktop.thread?['id'], 'beta');
    await finishDraft(tester, desktop);
  });

  testWidgets('with no chats yet, a starter opens a new chat with it written', (
    tester,
  ) async {
    final remote = OverviewTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    await showOverview(tester, desktop);
    expect(find.byKey(const Key('home.starters')), findsOneWidget);
    expect(find.text('What should we work on?'), findsOneWidget);
    await tester.tap(find.byKey(const Key('home.starter.1')));
    await tester.pumpAndSettle();
    final draft = desktop.newChatDraft;
    expect(draft, isNotNull);
    expect(find.byType(DesktopChatPage), findsOneWidget);
    expect(
      desktop.threadList.data.composerDraft(draft!.storageKey).text,
      'Review my uncommitted changes',
    );
    expect(find.text('Review my uncommitted changes'), findsWidgets);
    expect(requests(remote, 'thread/start'), isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('a row says where its chat stands and approves in place', (
    tester,
  ) async {
    final rows = desktopInboxRows(
      [
        for (final id in ['a', 'b', 'c'])
          <String, dynamic>{
            'id': id,
            'name': 'Chat $id',
            'modelProvider': id == 'a' ? 'codex' : 'claudeAgent',
          },
      ],
      running: {'b'},
      attention: [
        _item('a', DesktopAttentionKind.approval),
        _item('c', DesktopAttentionKind.completedRun),
      ],
    );
    var approved = 0, opened = 0;
    Future<void> show(DesktopInboxView view) => tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: ListView(
            children: [
              for (final row in rows)
                DesktopInboxTile(
                  row: row,
                  view: view,
                  onOpen: () => opened++,
                  onApprove: row.status == DesktopInboxStatus.needsYou
                      ? () => approved++
                      : null,
                ),
            ],
          ),
        ),
      ),
    );
    await show(DesktopInboxView.simple);
    await tester.pumpAndSettle();
    expect(find.text('Codex is working'), findsNothing);
    expect(find.text('Claude is working'), findsOneWidget);
    expect(find.text('Ready'), findsOneWidget);
    await tester.tap(find.text('Approve'));
    expect(approved, 1);
    await tester.tap(find.text('Ask why'));
    expect(opened, 1);
    // Detailed shows the command the agent wants to run.
    await show(DesktopInboxView.detailed);
    await tester.pumpAndSettle();
    expect(find.text(r'$ Wants to run tests'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
