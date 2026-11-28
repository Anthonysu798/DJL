import 'package:djl_mobile/features/settings/domain/rate_limits.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter_test/flutter_test.dart';

final now = DateTime.utc(2099, 4, 8, 18);

Map<String, dynamic> activity(
  String kind,
  Map<String, dynamic> payload, [
  String createdAt = '2099-04-08T18:00:00.000Z',
]) => {'kind': kind, 'createdAt': createdAt, 'payload': payload};

Map<String, dynamic> codexLimits(int usedPercent, [String? createdAt]) =>
    activity('account.rate-limits.updated', {
      'provider': 'codex',
      'rateLimits': {
        'primary': {
          'usedPercent': usedPercent,
          'windowDurationMins': 300,
          'resetsAt': 4102444800,
        },
        'secondary': null,
      },
    }, createdAt ?? '2099-04-08T18:00:00.000Z');

void main() {
  test('derives live limits from rate-limit activities across chats', () {
    final limits = deriveAccountRateLimits([
      codexLimits(92),
      activity('account.rate-limits.updated', {
        'provider': 'claudeAgent',
        'rate_limit_info': {
          'status': 'allowed',
          'rateLimitType': 'seven_day',
          'utilization': 0.4,
        },
      }),
    ], now: now);
    expect(limits.map((l) => l.provider), ['codex', 'claudeAgent']);
    final codex = limits.first.limits.single;
    expect(codex.window, '5h');
    expect(codex.usedPercent, 92);
    expect(codex.windowDurationMins, 300);
    expect(codex.resetsAt, DateTime.utc(2100));
    final claude = limits.last;
    expect(claude.status, 'allowed');
    expect(claude.limits.single.window, 'Weekly');
    expect(claude.limits.single.usedPercent, closeTo(40, 1e-9));
    expect(claude.limits.single.windowDurationMins, 10080);
  });

  test('the newest update per provider wins', () {
    final limits = deriveAccountRateLimits([
      codexLimits(97, '2099-04-08T18:05:00.000Z'),
      codexLimits(50),
    ], now: now);
    expect(limits.single.limits.single.usedPercent, 97);
  });

  test('returns an empty list with no activities', () {
    expect(deriveAccountRateLimits(const [], now: now), isEmpty);
  });

  test('normalizes labels like the desktop', () {
    expect(normalizeRateLimitLabel('five_hour'), '5h');
    expect(normalizeRateLimitLabel('seven_day_opus'), 'Opus');
    expect(normalizeRateLimitLabel('anything', 10080), 'Weekly');
    expect(normalizeRateLimitLabel(null), 'Current');
    expect(normalizeRateLimitLabel('Session'), '5h');
  });

  test(
    'rows keep the most used window per label, ordered like the desktop',
    () {
      final rows = deriveUsageLimitRows([
        ProviderRateLimit(
          provider: 'codex',
          updatedAt: now,
          limits: [
            RateLimitWindow(window: 'Weekly', usedPercent: 30),
            RateLimitWindow(window: '5h', usedPercent: 95),
            RateLimitWindow(window: 'Current'),
          ],
        ),
      ]);
      expect(rows.map((r) => [r.id, r.remainingPercent, r.tone]), [
        ['codex-5h', 5, UsageTone.danger],
        ['codex-Weekly', 70, UsageTone.healthy],
      ]);
      expect(rows.first.label, appStrings.usageWindowFiveHours);
      expect(rows.last.label, appStrings.settingsUsageWeekly);
    },
  );

  test('counts down resets like the desktop', () {
    expect(
      usageResetCountdown(now.add(const Duration(days: 2, hours: 3)), now: now),
      appStrings.usageResetsInDaysHours(2, 3),
    );
    expect(
      usageResetCountdown(
        now.add(const Duration(hours: 2, minutes: 16)),
        now: now,
      ),
      appStrings.usageResetsInHoursMinutes(2, 16),
    );
    expect(
      usageResetCountdown(now.subtract(const Duration(minutes: 1)), now: now),
      appStrings.usageResetsSoon,
    );
  });

  test('merging keeps the newer reading per window', () {
    final merged = mergeProviderRateLimits(
      [
        ProviderRateLimit(
          provider: 'codex',
          updatedAt: now.add(const Duration(minutes: 5)),
          limits: [RateLimitWindow(window: '5h', usedPercent: 95)],
        ),
      ],
      [
        ProviderRateLimit(
          provider: 'codex',
          updatedAt: now,
          limits: [
            RateLimitWindow(window: '5h', usedPercent: 40),
            RateLimitWindow(window: 'Weekly', usedPercent: 30),
          ],
        ),
      ],
    );
    expect(merged.single.limits.map((l) => [l.window, l.usedPercent]), [
      ['5h', 95],
      ['Weekly', 30],
    ]);
  });
}
