import 'package:djl_mobile/features/multipost/data/multipost_repository.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_thread_watcher.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter_test/flutter_test.dart';

import 'fake_multipost_link.dart';

Map<String, dynamic> draft({int revision = 2}) => {
  'id': 'd1',
  'revision': revision,
  'kind': 'dynamic',
  'text': 'Hello from the agent',
  'accountIds': ['a1'],
};

Map<String, dynamic> state({
  List<Map<String, dynamic>> drafts = const [],
  List<Map<String, dynamic>> jobs = const [],
}) => {
  'accounts': [
    {'id': 'a1', 'platformKey': 'x', 'label': 'X', 'status': 'connected'},
  ],
  'capabilities': [
    {
      'platformKey': 'x',
      'kind': 'dynamic',
      'displayName': 'X',
      'identitySupported': true,
    },
  ],
  'drafts': drafts,
  'jobs': jobs,
  'runtimeAvailable': true,
};

Map<String, dynamic> job(String s) => {
  'id': 'j1',
  'draftId': 'd1',
  'revision': 2,
  'accountId': 'a1',
  'state': s,
  'dueAt': '2000-01-01T00:00:00Z',
  'createdAt': '2026-11-27T00:00:00Z',
};

int stateCalls(FakeMultiPostLink link) =>
    link.requests.where((r) => r.method == 'djl/multipost/state').length;

void main() {
  test("fetches the chat's posts when bound and when nudged", () async {
    final link = FakeMultiPostLink()
      ..respond('djl/multipost/state', state(drafts: [draft()]))
      ..respond('djl/multipost/state', state(drafts: [draft()]));
    final w = MultiPostThreadWatcher(
      repository: MultiPostRepository(link),
      link: link,
      poll: const Duration(hours: 1),
    );
    addTearDown(w.dispose);
    w.bind('t1');
    await Future<void>.delayed(Duration.zero);
    expect(w.waiting.single.id, 'd1');
    expect(w.visible, isTrue);
    w.nudge();
    await Future<void>.delayed(Duration.zero);
    expect(stateCalls(link), 2);
  });

  test('polls only while something is waiting or posting', () async {
    final link = FakeMultiPostLink();
    for (var i = 0; i < 3; i++) {
      link.respond('djl/multipost/state', state(jobs: [job('submitting')]));
    }
    for (var i = 0; i < 20; i++) {
      link.respond('djl/multipost/state', state(jobs: [job('published')]));
    }
    final w = MultiPostThreadWatcher(
      repository: MultiPostRepository(link),
      link: link,
      poll: const Duration(milliseconds: 5),
    );
    addTearDown(w.dispose);
    w.bind('t1');
    // Waits for the post to settle rather than a fixed time, so a busy
    // machine running the whole suite cannot make it flaky.
    final deadline = DateTime.now().add(const Duration(seconds: 10));
    while (w.shown.latest.firstOrNull?.state != 'published' &&
        DateTime.now().isBefore(deadline)) {
      await Future<void>.delayed(const Duration(milliseconds: 5));
    }
    await Future<void>.delayed(const Duration(milliseconds: 20));
    final settled = stateCalls(link);
    await Future<void>.delayed(const Duration(milliseconds: 40));
    expect(stateCalls(link), settled);
    expect(w.shown.latest.single.state, 'published');
  });

  test('Post approves then submits the draft revision shown', () async {
    final link = FakeMultiPostLink()
      ..respond('djl/multipost/state', state(drafts: [draft()]))
      ..respond('djl/multipost/submitDraft', {'value': []});
    final w = MultiPostThreadWatcher(
      repository: MultiPostRepository(link),
      link: link,
      poll: const Duration(hours: 1),
    );
    addTearDown(w.dispose);
    w.bind('t1');
    await Future<void>.delayed(Duration.zero);
    await w.post(w.waiting.single);
    final posts = [
      for (final r in link.requests)
        if (r.method != 'djl/multipost/state') (r.method, r.params['revision']),
    ];
    expect(posts, [
      ('djl/multipost/approveDraft', 2),
      ('djl/multipost/submitDraft', 2),
    ]);
  });

  test(
    'a draft changed on the computer since it was shown is refreshed, not posted',
    () async {
      final link = FakeMultiPostLink()
        ..respond('djl/multipost/state', state(drafts: [draft()]))
        ..respond(
          'djl/multipost/approveDraft',
          StateError('Draft revision changed'),
        )
        ..respond('djl/multipost/state', state(drafts: [draft(revision: 3)]));
      final w = MultiPostThreadWatcher(
        repository: MultiPostRepository(link),
        link: link,
        poll: const Duration(hours: 1),
      );
      addTearDown(w.dispose);
      w.bind('t1');
      await Future<void>.delayed(Duration.zero);
      await w.post(w.waiting.single);
      expect(
        link.requests.any((r) => r.method == 'djl/multipost/submitDraft'),
        isFalse,
      );
      expect(w.error, appStrings.multipostDraftChanged);
      expect(w.waiting.single.revision, 3);
    },
  );

  test(
    'stops when the computer goes offline and resumes when it is back',
    () async {
      final link = FakeMultiPostLink();
      for (var i = 0; i < 40; i++) {
        link.respond('djl/multipost/state', state(drafts: [draft()]));
      }
      final w = MultiPostThreadWatcher(
        repository: MultiPostRepository(link),
        link: link,
        poll: const Duration(milliseconds: 5),
      );
      addTearDown(w.dispose);
      w.bind('t1');
      await Future<void>.delayed(const Duration(milliseconds: 20));
      link.online = false;
      link.notifyListeners();
      final paused = stateCalls(link);
      await Future<void>.delayed(const Duration(milliseconds: 30));
      expect(stateCalls(link), paused);
      link.online = true;
      link.notifyListeners();
      await Future<void>.delayed(const Duration(milliseconds: 30));
      expect(stateCalls(link), greaterThan(paused));
    },
  );
}
