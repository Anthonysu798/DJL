import 'package:djl_mobile/features/settings/domain/usage_ring.dart';
import 'package:flutter_test/flutter_test.dart';

const at = '2099-04-08T18:00:00.000Z';
final now = DateTime.utc(2099, 4, 8, 18);

Map<String, dynamic> snapshot(
  String provider, [
  Map<String, dynamic> extra = const {},
]) => {
  'provider': provider,
  'updatedAt': at,
  'limits': <Object>[],
  'usageLines': <Object>[],
  'source': 'test',
  ...extra,
};

Map<String, dynamic> status(
  String provider, [
  Map<String, dynamic> extra = const {},
]) => {
  'provider': provider,
  'status': 'ready',
  'available': true,
  'authStatus': 'authenticated',
  ...extra,
};

Map<String, dynamic> cloud(
  List<String>? fiveHour,
  List<String>? week, [
  Map<String, dynamic> extra = const {},
]) => {
  'signedIn': true,
  'checkedAt': at,
  if (fiveHour != null)
    'usage': {
      'planId': 'starter',
      'windows': {
        'fiveHour': {
          'kind': 'five_hour',
          'limit': fiveHour[0],
          'remaining': fiveHour[1],
          'resetsAt': null,
        },
        'week': {
          'kind': 'week',
          'limit': week![0],
          'remaining': week[1],
          'resetsAt': '2099-04-14T18:00:00.000Z',
        },
      },
    },
  ...extra,
};

({List<UsageRingEntry> entries, List<UsageSignedOutRow> signedOut}) derive(
  Map<String, dynamic> json,
) => deriveUsageAccounts(
  UsageReadPayload.fromJson(json),
  mainLabel: 'Main account',
  now: now,
);

List<List<Object?>> rowsOf(UsageRingEntry e) =>
    e.rows.map((r) => <Object?>[r.id, r.remainingPercent]).toList();

void main() {
  test(
    'uses whichever of the snapshot or the live turn limits is newer, per window',
    () {
      final result = derive({
        'providerUsage': [
          snapshot('codex', {
            'limits': [
              {'window': '5h', 'usedPercent': 40},
              {'window': 'Weekly', 'usedPercent': 30},
            ],
          }),
          snapshot('claudeAgent', {
            'limits': [
              {'window': '5h', 'usedPercent': 20},
            ],
          }),
        ],
        'liveRateLimitActivities': [
          {
            'kind': 'account.rate-limits.updated',
            'createdAt': '2099-04-08T18:05:00.000Z',
            'payload': {
              'provider': 'codex',
              'limits': [
                {'window': '5h', 'usedPercent': 95},
              ],
            },
          },
          {
            'kind': 'account.rate-limits.updated',
            'createdAt': '2099-04-08T17:00:00.000Z',
            'payload': {
              'provider': 'claudeAgent',
              'limits': [
                {'window': '5h', 'usedPercent': 99},
              ],
            },
          },
        ],
      });
      expect(result.entries.map(rowsOf), [
        [
          ['codex-5h', 5],
          ['codex-Weekly', 70],
        ],
        [
          ['claudeAgent-5h', 80],
        ],
      ]);
    },
  );

  test('ignores live limits for a provider whose snapshot is not ok', () {
    final result = derive({
      'providerUsage': [
        snapshot('codex', {'status': 'error'}),
      ],
      'liveRateLimitActivities': [
        {
          'kind': 'account.rate-limits.updated',
          'createdAt': at,
          'payload': {
            'provider': 'codex',
            'limits': [
              {'window': '5h', 'usedPercent': 50},
            ],
          },
        },
      ],
    });
    expect(result.entries.single.rows, isEmpty);
  });

  test('folds DJL Cloud windows and credits in', () {
    final result = derive({
      'cloud': cloud(['1000000', '50000'], ['2000000', '1500000'], {
        'credits': {
          'display': {'total': '2000.00'},
        },
      }),
      'providerUsage': [
        snapshot('codex', {
          'limits': [
            {'window': 'Weekly', 'usedPercent': 50},
          ],
        }),
      ],
    });
    expect(result.entries.map((e) => e.provider), ['djlCloud', 'codex']);
    final djl = result.entries.first;
    expect(djl.planName, 'starter');
    expect(djl.credits, '2000.00');
    expect(djl.rows.map((r) => [r.window, r.remainingPercent]), [
      ['5h', 5],
      ['Weekly', 75],
    ]);
  });

  test('omits DJL Cloud when signed out or the session expired', () {
    for (final value in [
      {'signedIn': false, 'checkedAt': at},
      cloud(['100', '1'], ['100', '1'], {'problem': 'session_expired'}),
      null,
    ]) {
      expect(derive({'cloud': value}).entries, isEmpty);
    }
  });

  test(
    'gives a window with a zero limit no row instead of a made-up percentage',
    () {
      final result = derive({
        'cloud': cloud(['0', '0'], ['0', '0']),
      });
      expect(result.entries.single.status, 'ok');
      expect(result.entries.single.rows, isEmpty);
    },
  );

  test('reports a fully used limit as zero left', () {
    final result = derive({
      'cloud': cloud(['1000', '0'], ['1000', '900']),
    });
    expect(result.entries.single.rows.first.remainingPercent, 0);
  });

  test('keeps errored providers listed', () {
    const limits = [
      {'window': 'Weekly', 'usedPercent': 99},
    ];
    final result = derive({
      'cloud': cloud(['100', '1'], ['100', '1'], {'problem': 'unreachable'}),
      'providerUsage': [
        snapshot('codex', {
          'status': 'error',
          'limits': limits,
          'planName': 'Pro',
        }),
        snapshot('claudeAgent', {'status': 'needs-auth', 'limits': limits}),
        snapshot('cursor', {'status': 'unsupported', 'limits': limits}),
        snapshot('gemini', {
          'limits': [
            {'window': 'Current', 'usedPercent': 20},
          ],
        }),
      ],
    });
    expect(result.entries.map((e) => [e.provider, e.status, e.rows.length]), [
      ['djlCloud', 'error', 0],
      ['codex', 'error', 0],
      ['cursor', 'unsupported', 0],
      ['gemini', 'ok', 1],
    ]);
    expect(result.entries[1].planName, isNull);
    // Signed out and the CLI does not say otherwise: a single row.
    expect(result.signedOut.map((r) => r.provider), ['claudeAgent']);
  });

  test(
    'lists signed-in agents without limit data and never gives them a number',
    () {
      final result = derive({
        'providerUsage': [
          snapshot('codex', {
            'limits': [
              {'window': 'Weekly'},
            ],
          }),
        ],
        'providerStatuses': [
          status('codex'),
          status('opencode'),
          status('pi'),
          status('kimi', {'authStatus': 'unauthenticated'}),
          status('qwen', {'authStatus': 'unknown'}),
          status('grok', {'available': false}),
          status('djlCloud'),
          status('group'),
        ],
      });
      expect(result.entries.map((e) => e.provider), [
        'codex',
        'opencode',
        'pi',
      ]);
      expect(
        result.entries.every((e) => e.status == 'ok' && e.rows.isEmpty),
        isTrue,
      );
    },
  );

  test(
    "trusts the CLI's own sign-in over a usage fetch that could not read its token",
    () {
      final result = derive({
        'providerUsage': [
          snapshot('claudeAgent', {'status': 'needs-auth'}),
          snapshot('cursor', {'status': 'needs-auth'}),
        ],
        'providerStatuses': [
          status('claudeAgent'),
          status('cursor', {'authStatus': 'unauthenticated'}),
        ],
      });
      expect(result.entries.map((e) => [e.provider, e.status, e.cliSignedIn]), [
        ['claudeAgent', 'needs-auth', true],
      ]);
      expect(result.signedOut.map((r) => r.provider), ['cursor']);
    },
  );

  test('has nothing to show before any data arrives', () {
    final result = derive({});
    expect(result.entries, isEmpty);
    expect(result.signedOut, isEmpty);
  });

  group('AI accounts', () {
    Map<String, dynamic> limit(int used) => {
      'limits': [
        {
          'window': '5h',
          'usedPercent': used,
          'resetsAt': '2099-04-08T20:00:00.000Z',
        },
      ],
    };
    Map<String, dynamic> accounts(String active) => {
      'providerUsage': [snapshot('claudeAgent', limit(20))],
      'providerStatuses': [status('claudeAgent')],
      'cliAccountSettings': {
        'accounts': [
          {'id': 'claude-work', 'provider': 'claudeAgent', 'name': 'Work'},
        ],
        'active': {'claudeAgent': active},
        'autoSwitch': true,
      },
      'cliAccountUsage': [
        {
          'accountId': 'claude-work',
          'provider': 'claudeAgent',
          'snapshot': snapshot('claudeAgent', limit(95)),
        },
      ],
    };

    test(
      'lists every account of a provider by name and marks the one in use',
      () {
        final result = derive(accounts('claude-work'));
        expect(
          result.entries.map((e) => [e.key, e.name, e.inUse, e.accountId]),
          [
            ['claudeAgent', 'Claude · Main account', false, null],
            ['claudeAgent:claude-work', 'Claude · Work', true, 'claude-work'],
          ],
        );
      },
    );

    test('keeps the plain provider name when there are no extra accounts', () {
      final result = derive({
        'providerUsage': [snapshot('claudeAgent', limit(20))],
        'providerStatuses': [status('claudeAgent')],
      });
      expect(result.entries.map((e) => [e.name, e.inUse]), [
        ['Claude', null],
      ]);
    });

    test('never merges same-named windows across accounts', () {
      final json = accounts('default');
      json['providerUsage'] = [
        snapshot('claudeAgent', {
          'limits': [
            {'window': 'Weekly', 'usedPercent': 10},
          ],
        }),
        snapshot('codex', {
          'limits': [
            {'window': 'Weekly', 'usedPercent': 60},
          ],
        }),
      ];
      (json['cliAccountUsage'] as List).first['snapshot'] = snapshot(
        'claudeAgent',
        {
          'limits': [
            {'window': 'Weekly', 'usedPercent': 80},
          ],
        },
      );
      final result = derive(json);
      expect(
        result.entries.map(
          (e) => [e.key, e.rows.single.window, e.rows.single.remainingPercent],
        ),
        [
          ['codex', 'Weekly', 40],
          ['claudeAgent', 'Weekly', 90],
          ['claudeAgent:claude-work', 'Weekly', 20],
        ],
      );
    });
  });

  test(
    'lists signed-out accounts as single rows without duplicating a provider',
    () {
      final result = derive({
        'providerUsage': [
          snapshot('codex', {
            'limits': [
              {'window': '5h', 'usedPercent': 10},
            ],
          }),
        ],
        'harnessAccounts': [
          {
            'id': 'cursor',
            'installed': true,
            'enabled': true,
            'status': 'required',
          },
          {
            'id': 'codex',
            'installed': true,
            'enabled': true,
            'status': 'required',
          },
          {
            'id': 'gemini',
            'installed': false,
            'enabled': true,
            'status': 'required',
          },
        ],
        'cliAccounts': [
          {
            'id': 'spare',
            'provider': 'codex',
            'name': 'Spare',
            'status': 'signedOut',
          },
        ],
      });
      expect(
        result.signedOut.map((r) => [r.key, r.provider, r.accountId, r.name]),
        [
          ['codex:spare', 'codex', 'spare', 'Codex · Spare'],
          ['cursor', 'cursor', null, 'Cursor'],
        ],
      );
    },
  );

  test('connected coding plans show as signed-in entries', () {
    final result = derive({
      'codingPlans': [
        {'planId': 'zai-coding-plan', 'connected': true},
        {'planId': 'kimi-for-coding', 'connected': false},
      ],
    });
    expect(
      result.entries.map(
        (e) => [e.key, e.provider, e.name, e.status, e.rows.length],
      ),
      [
        [
          'codingPlan:zai-coding-plan',
          'codingPlan:zai-coding-plan',
          'Z.AI Coding Plan',
          'ok',
          0,
        ],
      ],
    );
  });

  test('derive tolerates null sources', () {
    final payload = UsageReadPayload.fromJson({
      'providerUsage': null,
      'errors': {'cloud': 'x'},
      'cliAccountSettings': 'garbage',
      'liveRateLimitActivities': [1, 'x', null],
    });
    final result = deriveUsageAccounts(payload, mainLabel: 'Main', now: now);
    expect(result.entries, isEmpty);
  });
}
