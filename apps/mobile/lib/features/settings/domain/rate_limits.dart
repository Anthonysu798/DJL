// Port of the parts of apps/web/src/lib/rateLimits.ts the usage card needs:
// label normalisation, live limits reported during turns, merging and the
// visible rows. Rows are per provider and are never merged across accounts.
import '../../../l10n/l10n.dart';

class RateLimitWindow {
  RateLimitWindow({
    required this.window,
    this.usedPercent,
    this.utilization,
    this.resetsAt,
    this.windowDurationMins,
  });

  final String window;
  final double? usedPercent;
  final double? utilization;
  final DateTime? resetsAt;
  final int? windowDurationMins;

  RateLimitWindow copyWith({String? window}) => RateLimitWindow(
    window: window ?? this.window,
    usedPercent: usedPercent,
    utilization: utilization,
    resetsAt: resetsAt,
    windowDurationMins: windowDurationMins,
  );
}

class ProviderRateLimit {
  ProviderRateLimit({
    required this.provider,
    required this.updatedAt,
    required this.limits,
    this.status,
  });

  final String provider;
  final DateTime updatedAt;
  final List<RateLimitWindow> limits;
  final String? status;
}

enum UsageTone { healthy, warning, danger }

class UsageLimitRow {
  UsageLimitRow({
    required this.id,
    required this.window,
    required this.label,
    required this.remainingPercent,
    this.resetsAt,
    this.windowDurationMins,
  });

  final String id;

  /// The normalised window name (`5h`, `Weekly`, `Current`, …).
  final String window;

  /// [window] in the app language.
  final String label;
  final int remainingPercent;
  final DateTime? resetsAt;
  final int? windowDurationMins;

  UsageTone get tone => remainingPercent <= 10
      ? UsageTone.danger
      : remainingPercent <= 25
      ? UsageTone.warning
      : UsageTone.healthy;
}

const _windowOrder = {
  '5h': 0,
  'Weekly': 1,
  'Sonnet': 2,
  'Opus': 3,
  'Current': 4,
};

int _compareWindows(String a, String b) =>
    (_windowOrder[a] ?? 99).compareTo(_windowOrder[b] ?? 99);

Map<String, dynamic>? _record(Object? value) =>
    value is Map ? value.cast<String, dynamic>() : null;

double? _clamp(double? value) =>
    value == null || !value.isFinite ? null : value.clamp(0, 100).toDouble();

double? _usedPercent({Object? usedPercent, Object? utilization}) {
  if (usedPercent is num) return _clamp(usedPercent.toDouble());
  if (utilization is num) {
    final value = utilization.toDouble();
    return _clamp(value <= 1 ? value * 100 : value);
  }
  return null;
}

DateTime? _reset(Object? value) {
  if (value is num) {
    return DateTime.fromMillisecondsSinceEpoch(
      (value * 1000).round(),
      isUtc: true,
    );
  }
  if (value is String) return DateTime.tryParse(value);
  return null;
}

int? _int(Object? value) => value is num ? value.toInt() : null;

String normalizeRateLimitLabel(String? label, [int? windowDurationMins]) {
  if (windowDurationMins == 300) return '5h';
  if (windowDurationMins == 10080) return 'Weekly';
  if (label == null || label.isEmpty) return 'Current';
  final normalized = label.trim().toLowerCase().replaceAll(
    RegExp(r'[_\s-]+'),
    '_',
  );
  if (const {'session', 'five_hour', '5h'}.contains(normalized)) return '5h';
  if (const {'weekly', 'seven_day', '7d'}.contains(normalized)) return 'Weekly';
  if (const {
    'seven_day_sonnet',
    'weekly_sonnet',
    'sonnet',
  }.contains(normalized)) {
    return 'Sonnet';
  }
  if (const {'seven_day_opus', 'weekly_opus', 'opus'}.contains(normalized)) {
    return 'Opus';
  }
  return label;
}

RateLimitWindow? _normalizeWindow(String label, Map<String, dynamic> raw) {
  final used = _usedPercent(
    usedPercent: raw['usedPercent'],
    utilization: raw['utilization'],
  );
  final minutes = _int(raw['windowDurationMins']);
  final resetsAt = _reset(raw['resetsAt']);
  if (used == null && resetsAt == null) return null;
  return RateLimitWindow(
    window: normalizeRateLimitLabel(label, minutes),
    usedPercent: used,
    resetsAt: resetsAt,
    windowDurationMins: minutes,
  );
}

List<RateLimitWindow>? _nonEmpty(List<RateLimitWindow> limits) =>
    limits.isEmpty ? null : limits;

List<RateLimitWindow>? _fromById(Map<String, dynamic> payload) {
  final byId = _record(payload['rateLimitsByLimitId']);
  if (byId == null) return null;
  return _nonEmpty([
    for (final entry
        in byId.values.map(_record).whereType<Map<String, dynamic>>())
      if (_record(entry['primary']) case final primary?)
        ?_normalizeWindow(
          entry['label'] is String
              ? entry['label'] as String
              : entry['window'] is String
              ? entry['window'] as String
              : '',
          primary,
        ),
  ]);
}

List<RateLimitWindow>? _fromArray(Map<String, dynamic> payload) {
  final limits = payload['limits'];
  if (limits is! List) return null;
  return _nonEmpty([
    for (final entry in limits.map(_record).whereType<Map<String, dynamic>>())
      if (entry['window'] is String)
        ?_normalizeWindow(entry['window'] as String, entry),
  ]);
}

List<RateLimitWindow>? _fromCodex(Map<String, dynamic> payload) {
  final root = _record(payload['rateLimits']);
  final nested = root != null && _record(root['rateLimits']) != null
      ? _record(root['rateLimits'])
      : (root ?? payload);
  if (nested == null) return null;
  final limits = <RateLimitWindow>[];
  for (final (label, key) in [
    ('Session', 'primary'),
    ('Weekly', 'secondary'),
  ]) {
    final raw = _record(nested[key]);
    if (raw == null) continue;
    final window = _normalizeWindow(label, {
      'usedPercent': raw['usedPercent'],
      'resetsAt': raw['resetsAt'],
      'windowDurationMins': raw['windowDurationMins'],
    });
    if (window != null) limits.add(window);
  }
  return _nonEmpty(limits);
}

({List<RateLimitWindow>? limits, String? status})? _fromClaude(
  Map<String, dynamic> payload,
) {
  final info = _record(payload['rate_limit_info']);
  if (info == null) return null;
  final type = info['rateLimitType'] is String
      ? info['rateLimitType'] as String
      : null;
  final minutes = type == 'five_hour'
      ? 300
      : type == 'seven_day'
      ? 10080
      : null;
  final window = _normalizeWindow(type ?? 'Current', {
    'utilization': info['utilization'],
    'resetsAt': info['resetsAt'],
    'windowDurationMins': ?minutes,
  });
  return (
    limits: window == null ? null : [window],
    status: info['status'] is String ? info['status'] as String : null,
  );
}

List<RateLimitWindow>? _fallback(Map<String, dynamic> payload) {
  final used = _usedPercent(
    usedPercent: payload['usedPercent'],
    utilization: payload['utilization'],
  );
  final resetsAt = _reset(payload['resetsAt']);
  final minutes = _int(payload['windowDurationMins']);
  if (used == null && resetsAt == null) return null;
  return [
    RateLimitWindow(
      window: normalizeRateLimitLabel(null, minutes),
      usedPercent: used,
      resetsAt: resetsAt,
      windowDurationMins: minutes,
    ),
  ];
}

/// Limits the agents reported during turns, newest per provider, from the
/// bridge's `liveRateLimitActivities`.
List<ProviderRateLimit> deriveAccountRateLimits(
  List<Map<String, dynamic>> activities, {
  required DateTime now,
}) {
  final byProvider = <String, ProviderRateLimit>{};
  for (final activity in activities) {
    final kind = activity['kind'];
    if (kind != 'account.rate-limits.updated' &&
        kind != 'account.rate-limited') {
      continue;
    }
    final payload = _record(activity['payload']);
    final createdAt = activity['createdAt'] is String
        ? DateTime.tryParse(activity['createdAt'] as String)
        : null;
    if (payload == null || createdAt == null) continue;
    final provider = payload['provider'] is String
        ? payload['provider'] as String
        : 'unknown';
    final existing = byProvider[provider];
    if (existing != null && existing.updatedAt.isAfter(createdAt)) continue;
    final claude = _fromClaude(payload);
    final limits =
        (_fromById(payload) ??
                _fromArray(payload) ??
                _fromCodex(payload) ??
                claude?.limits ??
                _fallback(payload))
            ?.where((l) => l.resetsAt == null || !l.resetsAt!.isBefore(now))
            .toList()
          ?..sort((a, b) => _compareWindows(a.window, b.window));
    if (limits == null || limits.isEmpty) continue;
    byProvider[provider] = ProviderRateLimit(
      provider: provider,
      updatedAt: createdAt,
      limits: limits,
      status: claude?.status,
    );
  }
  return byProvider.values.toList();
}

List<RateLimitWindow> _mergeWindows(
  List<RateLimitWindow> preferred,
  List<RateLimitWindow> fallback,
  DateTime preferredAt,
  DateTime fallbackAt,
) {
  final merged = <String, RateLimitWindow>{};
  final preferredWins = !preferredAt.isBefore(fallbackAt);
  for (final limit in fallback) {
    final label = normalizeRateLimitLabel(
      limit.window,
      limit.windowDurationMins,
    );
    merged[label] = limit.copyWith(window: label);
  }
  for (final limit in preferred) {
    final label = normalizeRateLimitLabel(
      limit.window,
      limit.windowDurationMins,
    );
    final existing = merged[label];
    if (existing != null && !preferredWins) continue;
    merged[label] = limit.copyWith(window: label);
  }
  return merged.values.toList()
    ..sort((a, b) => _compareWindows(a.window, b.window));
}

List<ProviderRateLimit> mergeProviderRateLimits(
  List<ProviderRateLimit> preferred,
  List<ProviderRateLimit> fallback,
) {
  final merged = {for (final limit in fallback) limit.provider: limit};
  for (final limit in preferred) {
    final other = merged[limit.provider];
    merged[limit.provider] = other == null
        ? limit
        : ProviderRateLimit(
            provider: limit.provider,
            updatedAt: limit.updatedAt.isBefore(other.updatedAt)
                ? other.updatedAt
                : limit.updatedAt,
            limits: _mergeWindows(
              limit.limits,
              other.limits,
              limit.updatedAt,
              other.updatedAt,
            ),
            status: limit.status ?? other.status,
          );
  }
  return merged.values.toList();
}

String usageWindowLabel(String window) => switch (window) {
  '5h' => appStrings.usageWindowFiveHours,
  'Weekly' => appStrings.settingsUsageWeekly,
  'Current' => appStrings.usageWindowCurrent,
  _ => window,
};

/// One row per window label within these limits, the most used one kept.
List<UsageLimitRow> deriveUsageLimitRows(List<ProviderRateLimit> rateLimits) {
  final rows = <String, (UsageLimitRow, double)>{};
  for (final rateLimit in rateLimits) {
    for (final limit in rateLimit.limits) {
      final used = _usedPercent(
        usedPercent: limit.usedPercent,
        utilization: limit.utilization,
      );
      if (used == null) continue;
      final window = normalizeRateLimitLabel(
        limit.window,
        limit.windowDurationMins,
      );
      final row = UsageLimitRow(
        id: '${rateLimit.provider}-$window',
        window: window,
        label: usageWindowLabel(window),
        remainingPercent: (100 - used).round(),
        resetsAt: limit.resetsAt,
        windowDurationMins: limit.windowDurationMins,
      );
      final existing = rows[window];
      if (existing == null || used > existing.$2) rows[window] = (row, used);
    }
  }
  return rows.values.map((entry) => entry.$1).toList()
    ..sort((a, b) => _compareWindows(a.window, b.window));
}

/// "Resets in 2h 16m" / "Resets in 5d 11h", like the desktop.
String usageResetCountdown(DateTime resetsAt, {required DateTime now}) {
  final diff = resetsAt.difference(now);
  if (diff.inMilliseconds <= 0) return appStrings.usageResetsSoon;
  final total = diff.inMinutes;
  final days = total ~/ 1440,
      hours = (total % 1440) ~/ 60,
      minutes = total % 60;
  if (days > 0) return appStrings.usageResetsInDaysHours(days, hours);
  if (hours > 0) return appStrings.usageResetsInHoursMinutes(hours, minutes);
  if (minutes > 0) return appStrings.usageResetsInMinutes(minutes);
  return appStrings.usageResetsSoon;
}
