// Port of apps/web/src/lib/usageRing.ts (`deriveUsageRingEntries`): one entry
// per connected AI subscription, from what the bridge's `djl/usage/read`
// returns. Two phone additions: signed-out accounts become single rows, and
// connected coding plans are listed.
import 'rate_limits.dart';

const usageProviderOrder = ['codex', 'claudeAgent', 'cursor', 'gemini'];
const _cliAccountProviders = {'claudeAgent', 'codex'};
const _defaultAccountId = 'default';

const _providerNames = {
  'kimi': 'Kimi Code',
  'iflow': 'iFlow',
  'qwen': 'Qwen Code',
  'copilot': 'GitHub Copilot',
  'codebuddy': 'CodeBuddy Code',
  'doubao': 'Doubao',
  'deepseek': 'DeepSeek',
  'muse': 'Muse Code',
  'codex': 'Codex',
  'claudeAgent': 'Claude',
  'cursor': 'Cursor',
  'gemini': 'Gemini',
  'grok': 'Grok',
  'droid': 'Droid',
  'kilo': 'Kilo',
  'opencode': 'DJL',
  'pi': 'Pi',
  'djlCloud': 'DJL Cloud',
  'group': 'Group',
};

const _codingPlanNames = {
  'zai-coding-plan': 'Z.AI Coding Plan',
  'zhipuai-coding-plan': 'Zhipu GLM Coding Plan',
  'kimi-for-coding': 'Kimi For Coding',
  'kimi-for-coding-cn': 'Kimi For Coding',
  'minimax-coding-plan': 'MiniMax Coding Plan',
  'minimax-cn-coding-plan': 'MiniMax Coding Plan',
};

String providerDisplayName(String provider) =>
    _providerNames[provider] ?? provider;

String codingPlanName(String planId) => _codingPlanNames[planId] ?? planId;

typedef UsageLine = ({String label, String value, String? subtitle});

class UsageRingEntry {
  UsageRingEntry({
    required this.key,
    required this.provider,
    required this.name,
    required this.status,
    this.accountId,
    this.inUse,
    this.planName,
    this.cliSignedIn = false,
    this.rows = const [],
    this.usageLines = const [],
    this.credits,
    this.source,
  });

  /// The provider, or `provider:accountId` for an extra AI account.
  String key;
  final String provider;

  /// Null for a provider's main login.
  String? accountId;
  String name;

  /// Set only when the provider has extra accounts: whether new chats use it.
  bool? inUse;
  final String? planName;

  /// `ok`, `needs-auth`, `unsupported` or `error`.
  final String status;
  final bool cliSignedIn;
  final List<UsageLimitRow> rows;
  final List<UsageLine> usageLines;
  final String? credits;
  final String? source;
}

class UsageSignedOutRow {
  UsageSignedOutRow({
    required this.key,
    required this.provider,
    required this.name,
    this.accountId,
  });

  final String key;
  final String provider;
  final String? accountId;
  final String name;
}

Map<String, dynamic>? _record(Object? value) =>
    value is Map ? value.cast<String, dynamic>() : null;

List<Map<String, dynamic>>? _records(Object? value) => value is List
    ? value.map(_record).whereType<Map<String, dynamic>>().toList()
    : null;

String? _text(Object? value) =>
    value is String && value.isNotEmpty ? value : null;

/// What `djl/usage/read` returned. Missing or malformed parts are null.
class UsageReadPayload {
  UsageReadPayload({
    this.providerUsage,
    this.providerStatuses,
    this.cliAccounts,
    this.cliAccountUsage,
    this.cliAccountSettings,
    this.harnessAccounts,
    this.codingPlans,
    this.cloud,
    this.liveRateLimitActivities = const [],
  });

  factory UsageReadPayload.fromJson(Map<String, dynamic> json) =>
      UsageReadPayload(
        providerUsage: _records(json['providerUsage']),
        providerStatuses: _records(json['providerStatuses']),
        cliAccounts: _records(json['cliAccounts']),
        cliAccountUsage: _records(json['cliAccountUsage']),
        cliAccountSettings: _record(json['cliAccountSettings']),
        harnessAccounts: _records(json['harnessAccounts']),
        codingPlans: _records(json['codingPlans']),
        cloud: _record(json['cloud']),
        liveRateLimitActivities:
            _records(json['liveRateLimitActivities']) ?? const [],
      );

  final List<Map<String, dynamic>>? providerUsage;
  final List<Map<String, dynamic>>? providerStatuses;
  final List<Map<String, dynamic>>? cliAccounts;
  final List<Map<String, dynamic>>? cliAccountUsage;
  final Map<String, dynamic>? cliAccountSettings;
  final List<Map<String, dynamic>>? harnessAccounts;
  final List<Map<String, dynamic>>? codingPlans;
  final Map<String, dynamic>? cloud;
  final List<Map<String, dynamic>> liveRateLimitActivities;
}

ProviderRateLimit? _snapshotRateLimit(Map<String, dynamic> snapshot) {
  final limits = _records(snapshot['limits']) ?? const [];
  if (limits.isEmpty) return null;
  return ProviderRateLimit(
    provider: snapshot['provider'] as String,
    updatedAt:
        DateTime.tryParse('${snapshot['updatedAt']}') ??
        DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
    limits: [
      for (final limit in limits)
        RateLimitWindow(
          window: _text(limit['window']) ?? 'Current',
          usedPercent: (limit['usedPercent'] as num?)?.toDouble(),
          resetsAt: limit['resetsAt'] is String
              ? DateTime.tryParse(limit['resetsAt'] as String)
              : null,
          windowDurationMins: (limit['windowDurationMins'] as num?)?.toInt(),
        ),
    ],
  );
}

List<UsageLine> _usageLines(Map<String, dynamic> snapshot) => [
  for (final line
      in _records(snapshot['usageLines']) ?? const <Map<String, dynamic>>[])
    if (_text(line['label']) case final label?)
      (
        label: label,
        value: '${line['value'] ?? ''}',
        subtitle: _text(line['subtitle']),
      ),
];

UsageRingEntry _snapshotEntry(
  Map<String, dynamic> snapshot,
  List<ProviderRateLimit> live,
  bool cliSignedIn,
) {
  final provider = snapshot['provider'] as String;
  final status = _text(snapshot['status']) ?? 'ok';
  final ok = status == 'ok';
  final own = ok ? _snapshotRateLimit(snapshot) : null;
  final merged = ok
      ? mergeProviderRateLimits(
          live.where((l) => l.provider == provider).toList(),
          [?own],
        )
      : const <ProviderRateLimit>[];
  return UsageRingEntry(
    key: provider,
    provider: provider,
    name: providerDisplayName(provider),
    status: status,
    planName: ok ? _text(snapshot['planName']) : null,
    cliSignedIn: cliSignedIn,
    rows: merged.isEmpty ? const [] : deriveUsageLimitRows([merged.first]),
    usageLines: ok ? _usageLines(snapshot) : const [],
    source: ok ? _text(snapshot['source']) : null,
  );
}

UsageRingEntry _cloudEntry(Map<String, dynamic> cloud, DateTime now) {
  final problem = _text(cloud['problem']);
  final usage = problem == null ? _record(cloud['usage']) : null;
  final windows = _record(usage?['windows']);
  final limits = <RateLimitWindow>[];
  for (final window in [
    _record(windows?['fiveHour']),
    _record(windows?['week']),
  ]) {
    if (window == null) continue;
    final limit = num.tryParse('${window['limit']}');
    final remaining = num.tryParse('${window['remaining']}');
    if (limit == null || remaining == null || !(limit > 0)) continue;
    limits.add(
      RateLimitWindow(
        window: window['kind'] == 'five_hour' ? '5h' : 'Weekly',
        usedPercent: 100 - (remaining / limit * 100).clamp(0, 100).toDouble(),
        resetsAt: window['resetsAt'] is String
            ? DateTime.tryParse(window['resetsAt'] as String)
            : null,
      ),
    );
  }
  return UsageRingEntry(
    key: 'djlCloud',
    provider: 'djlCloud',
    name: providerDisplayName('djlCloud'),
    status: problem == null ? 'ok' : 'error',
    planName: _text(usage?['planId']),
    cliSignedIn: true,
    rows: deriveUsageLimitRows([
      ProviderRateLimit(provider: 'djlCloud', updatedAt: now, limits: limits),
    ]),
    credits: problem == null
        ? _text(_record(_record(cloud['credits'])?['display'])?['total'])
        : null,
  );
}

/// The usage cards, in the desktop popover's order, and signed-out rows.
({List<UsageRingEntry> entries, List<UsageSignedOutRow> signedOut})
deriveUsageAccounts(
  UsageReadPayload payload, {
  required String mainLabel,
  required DateTime now,
}) {
  final entries = <UsageRingEntry>[];
  final statuses = payload.providerStatuses ?? const <Map<String, dynamic>>[];
  bool cliSignedIn(String provider) => statuses.any(
    (s) => s['provider'] == provider && s['authStatus'] == 'authenticated',
  );
  final cloud = payload.cloud;
  if (cloud != null &&
      cloud['signedIn'] == true &&
      cloud['problem'] != 'session_expired') {
    entries.add(_cloudEntry(cloud, now));
  }

  final live = deriveAccountRateLimits(
    payload.liveRateLimitActivities,
    now: now,
  );
  final settings = payload.cliAccountSettings;
  final extrasAll =
      _records(settings?['accounts']) ?? const <Map<String, dynamic>>[];
  final active = _record(settings?['active']) ?? const {};
  final snapshots = payload.providerUsage ?? const <Map<String, dynamic>>[];
  for (final provider in usageProviderOrder) {
    final snapshot = snapshots
        .where((s) => s['provider'] == provider)
        .firstOrNull;
    final isCli = _cliAccountProviders.contains(provider);
    final extras = isCli
        ? extrasAll
              .where((a) => a['provider'] == provider && _text(a['id']) != null)
              .toList()
        : const <Map<String, dynamic>>[];
    final activeId = isCli
        ? (_text(active[provider]) ?? _defaultAccountId)
        : _defaultAccountId;
    final mainInUse = !extras.any((a) => a['id'] == activeId);
    // Limits reported mid-turn belong to whichever account chats are using.
    List<ProviderRateLimit> liveFor(bool inUse) => inUse ? live : const [];
    if (snapshot != null) {
      final entry = _snapshotEntry(
        snapshot,
        liveFor(mainInUse),
        cliSignedIn(provider),
      );
      if (extras.isNotEmpty) {
        entry.name = '${entry.name} · $mainLabel';
        entry.inUse = mainInUse;
      }
      entries.add(entry);
    }
    for (final account in extras) {
      final id = account['id'] as String;
      final usage = _record(
        (payload.cliAccountUsage ?? const <Map<String, dynamic>>[])
            .where((u) => u['provider'] == provider && u['accountId'] == id)
            .firstOrNull?['snapshot'],
      );
      if (usage == null || usage['provider'] is! String) continue;
      final inUse = id == activeId;
      final entry = _snapshotEntry(usage, liveFor(inUse), false)
        ..key = '$provider:$id'
        ..accountId = id
        ..name =
            '${providerDisplayName(provider)} · ${_text(account['name']) ?? id}'
        ..inUse = inUse;
      entries.add(entry);
    }
  }

  for (final status in statuses) {
    final provider = _text(status['provider']);
    if (provider == null ||
        status['available'] != true ||
        status['authStatus'] != 'authenticated' ||
        provider == 'djlCloud' ||
        provider == 'group' ||
        usageProviderOrder.contains(provider)) {
      continue;
    }
    entries.add(
      UsageRingEntry(
        key: provider,
        provider: provider,
        name: providerDisplayName(provider),
        status: 'ok',
        cliSignedIn: true,
      ),
    );
  }

  for (final plan in payload.codingPlans ?? const <Map<String, dynamic>>[]) {
    final planId = _text(plan['planId']);
    if (planId == null || plan['connected'] != true) continue;
    entries.add(
      UsageRingEntry(
        key: 'codingPlan:$planId',
        provider: 'codingPlan:$planId',
        name: codingPlanName(planId),
        status: 'ok',
        cliSignedIn: true,
      ),
    );
  }

  // Signed out: one row each, never a duplicate of a card.
  final signedOut = <UsageSignedOutRow>[];
  for (final entry in entries.where(
    (e) => e.status == 'needs-auth' && !e.cliSignedIn,
  )) {
    signedOut.add(
      UsageSignedOutRow(
        key: entry.key,
        provider: entry.provider,
        accountId: entry.accountId,
        name: entry.name,
      ),
    );
  }
  entries.removeWhere((e) => e.status == 'needs-auth' && !e.cliSignedIn);
  final taken = {...entries.map((e) => e.key), ...signedOut.map((r) => r.key)};
  for (final account in payload.cliAccounts ?? const <Map<String, dynamic>>[]) {
    final provider = _text(account['provider']), id = _text(account['id']);
    if (provider == null || id == null || account['status'] != 'signedOut') {
      continue;
    }
    if (id == _defaultAccountId || !taken.add('$provider:$id')) continue;
    signedOut.add(
      UsageSignedOutRow(
        key: '$provider:$id',
        provider: provider,
        accountId: id,
        name:
            '${providerDisplayName(provider)} · ${_text(account['name']) ?? id}',
      ),
    );
  }
  final providersShown = {
    ...entries.map((e) => e.provider),
    ...signedOut.where((r) => r.accountId == null).map((r) => r.provider),
  };
  for (final account
      in payload.harnessAccounts ?? const <Map<String, dynamic>>[]) {
    final provider = _text(account['id']);
    if (provider == null ||
        account['installed'] != true ||
        account['enabled'] != true ||
        account['status'] != 'required' ||
        !providersShown.add(provider)) {
      continue;
    }
    signedOut.add(
      UsageSignedOutRow(
        key: provider,
        provider: provider,
        name: providerDisplayName(provider),
      ),
    );
  }
  return (entries: entries, signedOut: signedOut);
}
