// Typed views of what the bridge's `djl/multipost/*` methods return. Every
// field is optional on the wire; unknown fields are ignored.
import '../../pairing/data/pairing_repository.dart';

String _text(Object? value, [String fallback = '']) =>
    value is String ? value : fallback;

String? _maybe(Object? value) =>
    value is String && value.isNotEmpty ? value : null;

int _int(Object? value, [int fallback = 0]) =>
    value is num ? value.toInt() : fallback;

DateTime? _time(Object? value) =>
    value is String ? DateTime.tryParse(value)?.toUtc() : null;

Iterable<RemoteJson> _records(Object? value) => value is List
    ? value.whereType<Map>().map((m) => m.cast<String, dynamic>())
    : const [];

class MultiPostAutopilot {
  const MultiPostAutopilot({required this.dailyLimit, required this.expiresAt});
  factory MultiPostAutopilot.fromJson(RemoteJson json) => MultiPostAutopilot(
    dailyLimit: _int(json['dailyLimit'], 5),
    expiresAt:
        _time(json['expiresAt']) ??
        DateTime.fromMillisecondsSinceEpoch(0, isUtc: true),
  );
  final int dailyLimit;
  final DateTime expiresAt;
}

class MultiPostAccount {
  const MultiPostAccount({
    required this.id,
    required this.platformKey,
    required this.label,
    required this.status,
    this.username,
    this.autopilot,
  });
  factory MultiPostAccount.fromJson(RemoteJson json) => MultiPostAccount(
    id: _text(json['id']),
    platformKey: _text(json['platformKey']),
    label: _text(json['label']),
    status: _text(json['status'], 'disconnected'),
    username: _maybe(json['username']),
    autopilot: json['autopilot'] is Map
        ? MultiPostAutopilot.fromJson(
            (json['autopilot'] as Map).cast<String, dynamic>(),
          )
        : null,
  );
  final String id, platformKey, label, status;
  final String? username;
  final MultiPostAutopilot? autopilot;
}

class MultiPostCapability {
  const MultiPostCapability({
    required this.platformKey,
    required this.kind,
    required this.displayName,
    this.identitySupported = false,
  });
  factory MultiPostCapability.fromJson(RemoteJson json) => MultiPostCapability(
    platformKey: _text(json['platformKey']),
    kind: _text(json['kind']),
    displayName: _text(json['displayName'], _text(json['platformKey'])),
    identitySupported: json['identitySupported'] == true,
  );
  final String platformKey, kind, displayName;
  final bool identitySupported;
}

class MultiPostFile {
  const MultiPostFile({
    required this.name,
    required this.url,
    this.type,
    this.size,
  });
  factory MultiPostFile.fromJson(RemoteJson json) => MultiPostFile(
    name: _text(json['name']),
    url: _text(json['url']),
    type: _maybe(json['type']),
    size: json['size'] is num ? (json['size'] as num).toInt() : null,
  );
  final String name, url;
  final String? type;
  final int? size;
  bool get video => type?.startsWith('video/') == true;
  RemoteJson toJson() => {
    'name': name,
    'url': url,
    'type': ?type,
    'size': ?size,
  };
}

class MultiPostDraft {
  const MultiPostDraft({
    required this.id,
    required this.revision,
    this.approvedRevision,
    this.kind = 'dynamic',
    this.title = '',
    this.text = '',
    this.media = const [],
    this.accountIds = const [],
    this.targets = const [],
    this.reviewOnComputer = false,
    this.posted = false,
    this.scheduledAt,
  });
  factory MultiPostDraft.fromJson(RemoteJson json) => MultiPostDraft(
    id: _text(json['id']),
    revision: _int(json['revision']),
    approvedRevision: json['approvedRevision'] is num
        ? (json['approvedRevision'] as num).toInt()
        : null,
    kind: _text(json['kind'], 'dynamic'),
    title: _text(json['title']),
    text: _text(json['text']),
    media: [
      for (final file in _records(json['media'])) MultiPostFile.fromJson(file),
    ],
    accountIds: [
      for (final id
          in json['accountIds'] is List ? json['accountIds'] as List : const [])
        if (id is String) id,
    ],
    targets: [
      for (final target in _records(json['targets']))
        MultiPostDraftTarget.fromJson(target),
    ],
    reviewOnComputer: json['reviewOnComputer'] == true,
    posted: json['posted'] == true,
    scheduledAt: _time(json['scheduledAt']),
  );
  final String id, kind, title, text;
  final int revision;
  final int? approvedRevision;
  final List<MultiPostFile> media;
  final List<String> accountIds;
  final List<MultiPostDraftTarget> targets;

  /// The post has details only the computer shows, so it is posted there.
  final bool reviewOnComputer;

  /// The computer already made posts from this revision.
  final bool posted;
  final DateTime? scheduledAt;
}

/// One account's own title, text and media, when they differ from the post.
class MultiPostDraftTarget {
  const MultiPostDraftTarget({
    required this.accountId,
    this.title,
    this.text,
    this.media = const [],
  });
  factory MultiPostDraftTarget.fromJson(RemoteJson json) =>
      MultiPostDraftTarget(
        accountId: _text(json['accountId']),
        title: json['title'] is String ? json['title'] as String : null,
        text: json['text'] is String ? json['text'] as String : null,
        media: [
          for (final file in _records(json['media']))
            MultiPostFile.fromJson(file),
        ],
      );
  final String accountId;
  final String? title, text;
  final List<MultiPostFile> media;

  bool get changed =>
      (title?.isNotEmpty ?? false) || text != null || media.isNotEmpty;
}

class MultiPostJob {
  const MultiPostJob({
    required this.id,
    required this.draftId,
    required this.revision,
    required this.accountId,
    required this.state,
    required this.dueAt,
    required this.createdAt,
    this.submittedAt,
    this.autopilot = false,
    this.retriedAt,
    this.error,
    this.scheduledAt,
    this.scheduledPublishTime,
    this.text = '',
    this.postUrl,
    this.requiresManual = false,
  });
  factory MultiPostJob.fromJson(RemoteJson json) {
    final evidence = json['evidence'] is Map
        ? (json['evidence'] as Map).cast<String, dynamic>()
        : const <String, dynamic>{};
    final epoch = DateTime.fromMillisecondsSinceEpoch(0, isUtc: true);
    return MultiPostJob(
      id: _text(json['id']),
      draftId: _text(json['draftId']),
      revision: _int(json['revision']),
      accountId: _text(json['accountId']),
      state: _text(json['state'], 'queued'),
      dueAt: _time(json['dueAt']) ?? epoch,
      createdAt: _time(json['createdAt']) ?? epoch,
      submittedAt: _time(json['submittedAt']),
      autopilot: json['autopilot'] == true,
      retriedAt: _time(json['retriedAt']),
      error: _maybe(json['error']),
      scheduledAt: _time(json['scheduledAt']),
      scheduledPublishTime: json['scheduledPublishTime'] is num
          ? DateTime.fromMillisecondsSinceEpoch(
              (json['scheduledPublishTime'] as num).toInt() * 1000,
              isUtc: true,
            )
          : null,
      text: _text(json['text']),
      postUrl: _maybe(evidence['postUrl']),
      requiresManual: evidence['requiresManual'] == true,
    );
  }
  final String id, draftId, accountId, state, text;
  final int revision;
  final DateTime dueAt, createdAt;
  final DateTime? submittedAt, retriedAt, scheduledAt, scheduledPublishTime;
  final bool autopilot, requiresManual;
  final String? error, postUrl;
}

class MultiPostState {
  const MultiPostState({
    this.accounts = const [],
    this.capabilities = const [],
    this.drafts = const [],
    this.jobs = const [],
    this.runtimeAvailable = false,
    this.clockOffset = Duration.zero,
  });

  /// [receivedAt] is the phone's time when the state arrived; the computer's
  /// own `currentTime` then gives how far its clock is from the phone's.
  factory MultiPostState.fromJson(
    RemoteJson json, {
    DateTime? receivedAt,
  }) => MultiPostState(
    accounts: [
      for (final a in _records(json['accounts'])) MultiPostAccount.fromJson(a),
    ],
    capabilities: [
      for (final c in _records(json['capabilities']))
        MultiPostCapability.fromJson(c),
    ],
    drafts: [
      for (final d in _records(json['drafts'])) MultiPostDraft.fromJson(d),
    ],
    jobs: [for (final j in _records(json['jobs'])) MultiPostJob.fromJson(j)],
    runtimeAvailable: json['runtimeAvailable'] == true,
    clockOffset: switch (DateTime.tryParse('${json['currentTime'] ?? ''}')) {
      final desktop? => desktop.difference(receivedAt ?? DateTime.now()),
      null => Duration.zero,
    },
  );
  final List<MultiPostAccount> accounts;
  final List<MultiPostCapability> capabilities;
  final List<MultiPostDraft> drafts;
  final List<MultiPostJob> jobs;
  final bool runtimeAvailable;
  final Duration clockOffset;

  /// The computer's time, which decides when Autopilot ends and undo closes.
  DateTime desktopTime(DateTime phoneNow) => phoneNow.add(clockOffset);
}

class MultiPostWorkspace {
  const MultiPostWorkspace({
    required this.workspaceId,
    required this.root,
    required this.title,
    required this.threadId,
    this.readyAccounts = 0,
    this.current = false,
  });
  factory MultiPostWorkspace.fromJson(RemoteJson json) => MultiPostWorkspace(
    workspaceId: _text(json['workspaceId']),
    root: _text(json['root']),
    title: _text(json['title']),
    threadId: _text(json['threadId']),
    readyAccounts: _int(json['readyAccounts']),
    current: json['current'] == true,
  );
  final String workspaceId, root, title, threadId;
  final int readyAccounts;
  final bool current;
}

class MultiPostSkipped {
  const MultiPostSkipped({
    required this.accountId,
    required this.label,
    required this.reason,
  });
  factory MultiPostSkipped.fromJson(RemoteJson json) => MultiPostSkipped(
    accountId: _text(json['accountId']),
    label: _text(json['label']),
    reason: _text(json['reason']),
  );
  final String accountId, label, reason;
}

class MultiPostQuickPostResult {
  const MultiPostQuickPostResult({
    this.posted = false,
    this.needsApproval = false,
    this.jobs = const [],
    this.skipped = const [],
    this.message = '',
  });
  factory MultiPostQuickPostResult.fromJson(
    RemoteJson json,
  ) => MultiPostQuickPostResult(
    posted: json['posted'] == true,
    needsApproval: json['needsApproval'] == true,
    jobs: [for (final j in _records(json['jobs'])) MultiPostJob.fromJson(j)],
    skipped: [
      for (final s in _records(json['skipped'])) MultiPostSkipped.fromJson(s),
    ],
    message: _text(json['message']),
  );
  final bool posted, needsApproval;
  final List<MultiPostJob> jobs;
  final List<MultiPostSkipped> skipped;
  final String message;
}
