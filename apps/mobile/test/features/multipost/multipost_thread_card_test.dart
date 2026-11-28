import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/multipost/data/multipost_repository.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_thread_card.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_thread_watcher.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_multipost_link.dart';
import 'multipost_thread_watcher_test.dart' show draft, job, state;

Future<({MultiPostThreadWatcher w, FakeMultiPostLink link})> show(
  WidgetTester tester,
  Map<String, dynamic> first, {
  bool supported = true,
}) async {
  final link = FakeMultiPostLink(supported: supported)
    ..respond('djl/multipost/state', first);
  final repository = MultiPostRepository(link);
  final w = MultiPostThreadWatcher(
    repository: repository,
    link: link,
    poll: const Duration(hours: 1),
  );
  addTearDown(w.dispose);
  w.bind('t1');
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      home: Scaffold(
        body: SingleChildScrollView(
          child: MultiPostThreadCard(
            watcher: w,
            repository: repository,
            threadId: 't1',
          ),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return (w: w, link: link);
}

void main() {
  testWidgets(
    'shows the waiting post with its text, accounts and Post button',
    (tester) async {
      final s = await show(tester, state(drafts: [draft()]));
      expect(find.text(appStrings.multipostCardTitle), findsOneWidget);
      expect(find.text('Hello from the agent'), findsOneWidget);
      expect(find.text(appStrings.multipostCardWaiting), findsOneWidget);
      s.link.respond('djl/multipost/submitDraft', {'value': []});
      await tester.tap(find.byKey(const Key('multipost.card.post.d1')));
      await tester.pumpAndSettle();
      expect(
        s.link.requests.any((r) => r.method == 'djl/multipost/submitDraft'),
        isTrue,
      );
    },
  );

  testWidgets(
    "after posting it shows each account's status, and View it only once posted",
    (tester) async {
      final busy = await show(tester, state(jobs: [job('submitting')]));
      expect(find.text(appStrings.multipostPosting('X')), findsOneWidget);
      expect(find.text(appStrings.multipostViewIt), findsNothing);
      await tester.pumpWidget(const SizedBox());
      busy.w.dispose();
      await show(
        tester,
        state(
          jobs: [
            {
              ...job('published'),
              'evidence': {'postUrl': 'https://x.com/p/1'},
            },
          ],
        ),
      );
      expect(find.text(appStrings.multipostPosted('X')), findsOneWidget);
      expect(find.text(appStrings.multipostViewIt), findsOneWidget);
    },
  );

  testWidgets('a scheduled post shows its date and time, not just waiting', (
    tester,
  ) async {
    final at = DateTime.utc(2099, 1, 1, 15, 30);
    final s = await show(
      tester,
      state(
        jobs: [
          {
            ...job('queued'),
            'dueAt': at.toIso8601String(),
            'scheduledAt': at.toIso8601String(),
          },
        ],
      ),
    );
    final context = tester.element(find.byType(MultiPostThreadCard));
    expect(
      find.text(
        appStrings.multipostScheduledLine('X', multiPostWhen(context, at)),
      ),
      findsOneWidget,
    );
    expect(find.text(appStrings.multipostQueued('X')), findsNothing);
    await tester.pumpWidget(const SizedBox());
    s.w.dispose();
  });

  testWidgets(
    'shows nothing when the chat has no posts or the computer is outdated',
    (tester) async {
      await show(tester, state());
      expect(find.text(appStrings.multipostCardTitle), findsNothing);
      await tester.pumpWidget(const SizedBox());
      await show(tester, state(drafts: [draft()]), supported: false);
      expect(find.text(appStrings.multipostCardTitle), findsNothing);
    },
  );

  testWidgets(
    "shows each account's own text and the scheduled time before Post",
    (tester) async {
      final s = await show(
        tester,
        state(
          drafts: [
            {
              ...draft(),
              'scheduledAt': DateTime(
                2026,
                12,
                1,
                9,
                30,
              ).toUtc().toIso8601String(),
              'targets': [
                {
                  'accountId': 'a1',
                  'title': 'For X',
                  'text': 'Short one',
                  'media': [],
                },
              ],
            },
          ],
        ),
      );
      expect(find.text('For X'), findsOneWidget);
      expect(find.text('Short one'), findsOneWidget);
      expect(find.textContaining('9:30'), findsOneWidget);
      expect(find.byKey(const Key('multipost.card.post.d1')), findsOneWidget);
      s.w.dispose();
    },
  );

  testWidgets(
    'a post with details the phone cannot show has no Post button and says where to review it',
    (tester) async {
      final s = await show(
        tester,
        state(
          drafts: [
            {...draft(), 'reviewOnComputer': true},
          ],
        ),
      );
      expect(find.byKey(const Key('multipost.card.post.d1')), findsNothing);
      expect(
        find.text(appStrings.multipostCardReviewOnComputer),
        findsOneWidget,
      );
      s.w.dispose();
    },
  );
}
