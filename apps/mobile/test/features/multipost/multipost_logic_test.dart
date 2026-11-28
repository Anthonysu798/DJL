import 'package:djl_mobile/features/multipost/domain/multipost_logic.dart';
import 'package:djl_mobile/features/multipost/domain/multipost_models.dart';
import 'package:flutter_test/flutter_test.dart';

MultiPostJob job([Map<String, dynamic> extra = const {}]) =>
    MultiPostJob.fromJson({
      'id': 'j',
      'draftId': 'd',
      'revision': 1,
      'accountId': 'a',
      'state': 'published',
      'createdAt': '2026-11-19T23:10:00.000Z',
      'dueAt': '2026-11-19T23:10:00.000Z',
      'text': 'Meet DJL',
      ...extra,
    });

MultiPostAccount account([Map<String, dynamic> extra = const {}]) =>
    MultiPostAccount.fromJson({
      'id': 'a',
      'platformKey': 'instagram',
      'label': 'Instagram 3',
      'status': 'connected',
      'username': 'djl.app',
      ...extra,
    });

void main() {
  test('file sizes read in KB under a megabyte, never 0.0 MB', () {
    expect(multiPostSizeLabel(23062), '23 KB');
    expect(multiPostSizeLabel(500), '1 KB');
    expect(multiPostSizeLabel(1572864), '1.5 MB');
  });

  test(
    'a post-now job due a few seconds ahead is still posting, not scheduled',
    () {
      final now = DateTime.utc(2026, 11, 19, 23, 10);
      final soon = now.add(const Duration(seconds: 4)).toIso8601String();
      final tone = multiPostTone(job({'state': 'queued', 'dueAt': soon}), now);
      expect(tone, MultiPostTone.busy);
      expect(multiPostTonePending(tone), isTrue);
      expect(
        multiPostTone(
          job({'state': 'queued', 'dueAt': soon, 'scheduledAt': soon}),
          now,
        ),
        MultiPostTone.idle,
      );
    },
  );

  group("where 'View it' goes", () {
    test('prefers the link the platform returned', () {
      expect(
        multiPostViewUrl(
          job({
            'evidence': {'postUrl': 'https://www.instagram.com/p/abc/'},
          }),
          account(),
        ),
        'https://www.instagram.com/p/abc/',
      );
    });
    test('falls back to the signed-in profile, where a new post is on top', () {
      expect(
        multiPostViewUrl(job(), account()),
        'https://www.instagram.com/djl.app/',
      );
      expect(
        multiPostViewUrl(
          job(),
          account({'platformKey': 'tiktok', 'username': 'djl'}),
        ),
        'https://www.tiktok.com/@djl',
      );
    });
    test(
      'never builds a link from odd names, and has no home-page fallback on the phone',
      () {
        expect(
          multiPostViewUrl(job(), account({'username': 'a/../b?x'})),
          isNull,
        );
        expect(multiPostViewUrl(job(), account({'username': null})), isNull);
        expect(multiPostViewUrl(job(), null), isNull);
      },
    );
  });

  test('keeps only the newest post and counts the rest', () {
    final shown = multiPostLatest([
      job({
        'id': 'old-failed',
        'state': 'failed',
        'createdAt': '2026-11-19T21:57:00.000Z',
      }),
      job({'id': 'new-ig', 'createdAt': '2026-11-19T23:10:00.000Z'}),
      job({'id': 'new-tiktok', 'createdAt': '2026-11-19T23:10:02.000Z'}),
      job({
        'id': 'cancelled',
        'state': 'cancelled',
        'createdAt': '2026-11-19T23:30:00.000Z',
      }),
    ]);
    expect(shown.latest.map((x) => x.id), ['new-tiktok', 'new-ig']);
    expect(shown.earlier, 1);
    expect(multiPostLatest(const []).latest, isEmpty);
  });

  test(
    'warns before posting when a platform would cut the caption or refuse the hashtags',
    () {
      expect(multiPostCaptionWarnings('a' * 322, ['x', 'instagram', 'x']), [
        (platformKey: 'x', kind: 'too-long', value: 42),
      ]);
      final tags = List.generate(31, (i) => '#t$i').join(' ');
      expect(multiPostCaptionWarnings(tags, ['instagram']), [
        (platformKey: 'instagram', kind: 'too-many-hashtags', value: 30),
      ]);
    },
  );

  test('counts an emoji as one character, like people do', () {
    expect(multiPostCaptionWarnings('👋' * 280, ['x']), isEmpty);
  });

  test('explains a failed post in words a person can act on', () {
    MultiPostProblem? why(String? error) =>
        multiPostProblem(job({'state': 'failed', 'error': error}));
    expect(why('fetch failed'), MultiPostProblem.connection);
    expect(why('Platform preparation timed out'), MultiPostProblem.connection);
    expect(
      why('Autopilot reached its daily limit for this account'),
      MultiPostProblem.limit,
    );
    expect(
      why('Platform account changed before submission'),
      MultiPostProblem.account,
    );
    expect(
      why('Autopilot is off or expired for this account'),
      MultiPostProblem.permission,
    );
    expect(
      why('Prepared page is no longer available'),
      MultiPostProblem.closed,
    );
    expect(why('Could not attach the video'), MultiPostProblem.media);
    expect(why('TypeError: x is not a function'), MultiPostProblem.unknown);
    expect(why(null), MultiPostProblem.unknown);
    expect(multiPostProblem(job()), isNull);
  });

  test('a queued job is never good, and only published or delivered is', () {
    final now = DateTime.utc(2026, 11, 20);
    for (final state in [
      'queued',
      'preparing',
      'prepared',
      'submitting',
      'needs-login',
      'missed',
      'scheduled-on-platform',
      'uncertain',
      'delivered',
      'published',
      'failed',
      'cancelled',
    ]) {
      final tone = multiPostTone(
        job({'state': state, 'dueAt': '2026-11-19T00:00:00Z'}),
        now,
      );
      expect(
        tone == MultiPostTone.good,
        state == 'published' || state == 'delivered',
        reason: state,
      );
    }
  });

  test(
    'an Autopilot post waiting its ten seconds counts down, a retried one says so',
    () {
      final now = DateTime.utc(2026, 11, 20, 12);
      final later = '2026-11-20T12:00:08Z';
      expect(
        multiPostTone(
          job({'state': 'queued', 'dueAt': later, 'autopilot': true}),
          now,
        ),
        MultiPostTone.undo,
      );
      expect(
        multiPostTone(
          job({
            'state': 'queued',
            'dueAt': later,
            'autopilot': true,
            'scheduledAt': later,
          }),
          now,
        ),
        MultiPostTone.idle,
      );
      expect(
        multiPostTone(
          job({
            'state': 'queued',
            'dueAt': later,
            'retriedAt': '2026-11-20T11:59:00Z',
          }),
          now,
        ),
        MultiPostTone.retry,
      );
      expect(multiPostTonePending(MultiPostTone.undo), isTrue);
      expect(
        multiPostTone(
          job({
            'state': 'prepared',
            'evidence': {'requiresManual': true},
          }),
          now,
        ),
        MultiPostTone.warn,
      );
    },
  );

  test("reads the bridge's state, skipping fields it does not know", () {
    final state = MultiPostState.fromJson({
      'accounts': [
        {
          'id': 'a',
          'platformKey': 'x',
          'label': 'X',
          'status': 'connected',
          'username': 'me',
          'autopilot': {'dailyLimit': 5, 'expiresAt': '2099-01-01T00:00:00Z'},
          'surprise': true,
        },
      ],
      'capabilities': [
        {
          'platformKey': 'x',
          'kind': 'dynamic',
          'displayName': 'X',
          'identitySupported': true,
        },
      ],
      'drafts': [
        {
          'id': 'd',
          'revision': 2,
          'approvedRevision': null,
          'kind': 'dynamic',
          'title': '',
          'text': 'Hi',
          'media': [
            {
              'name': 'a.jpg',
              'url': 'Media/x',
              'type': 'image/jpeg',
              'size': 3,
            },
          ],
          'accountIds': ['a'],
          'scheduledAt': null,
        },
      ],
      'jobs': [
        {
          'id': 'j',
          'draftId': 'd',
          'revision': 2,
          'accountId': 'a',
          'state': 'queued',
          'dueAt': '2026-11-20T00:00:00Z',
          'createdAt': '2026-11-20T00:00:00Z',
        },
      ],
      'runtimeAvailable': true,
    });
    expect(state.accounts.single.autopilot!.dailyLimit, 5);
    expect(
      multiPostAutopilotOn(state.accounts.single, DateTime.utc(2026)),
      isTrue,
    );
    expect(
      multiPostAccountReady(state.accounts.single, state.capabilities),
      isTrue,
    );
    expect(state.drafts.single.media.single.url, 'Media/x');
    expect(multiPostWaitingDrafts(state), isEmpty);
    expect(multiPostPlatformName(state.capabilities.single), 'X');
    expect(
      multiPostPlatformName(
        MultiPostCapability.fromJson({
          'platformKey': 'tiktok',
          'kind': 'video',
          'displayName': 'Tiktok',
        }),
      ),
      'TikTok',
    );
  });

  test('a draft the computer says was posted is not waiting', () {
    final posted = MultiPostState.fromJson({
      'accounts': [],
      'capabilities': [],
      'drafts': [
        {'id': 'd1', 'revision': 1, 'text': 'Hi', 'posted': true},
        {'id': 'd2', 'revision': 1, 'text': 'Hi'},
      ],
      'jobs': [],
      'runtimeAvailable': true,
    });
    expect(multiPostWaitingDrafts(posted).map((d) => d.id), ['d2']);
  });
}
