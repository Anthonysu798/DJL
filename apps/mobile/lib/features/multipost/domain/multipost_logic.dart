// Ports of the desktop MultiPost helpers (apps/web/src/components/multipost):
// chatResult.ts, postLook.ts, problems.ts, shared.ts and the card's tone().
import 'multipost_models.dart';

enum MultiPostTone { good, busy, idle, bad, warn, undo, retry }

MultiPostTone multiPostTone(MultiPostJob job, DateTime now) {
  final state = job.state;
  if (state == 'published' || state == 'delivered') return MultiPostTone.good;
  if (state == 'failed') return MultiPostTone.bad;
  if (state == 'scheduled-on-platform') return MultiPostTone.idle;
  final waiting = state == 'queued' && job.dueAt.isAfter(now);
  // The connection dropped before anything was sent; DJL tries once more.
  if (waiting && job.retriedAt != null) return MultiPostTone.retry;
  // Only a post given a time waits; a post-now due a few seconds ahead is
  // already on its way. An Autopilot post waits so it can be stopped.
  if (waiting) {
    if (job.scheduledAt != null) return MultiPostTone.idle;
    return job.autopilot ? MultiPostTone.undo : MultiPostTone.busy;
  }
  if (state == 'queued' || state == 'preparing' || state == 'submitting') {
    return MultiPostTone.busy;
  }
  return state == 'prepared' && !job.requiresManual
      ? MultiPostTone.busy
      : MultiPostTone.warn;
}

bool multiPostTonePending(MultiPostTone tone) =>
    tone == MultiPostTone.busy ||
    tone == MultiPostTone.undo ||
    tone == MultiPostTone.retry;

/// The chat shows the newest post (one press can queue several accounts a
/// moment apart); everything before it is counted.
({List<MultiPostJob> latest, int earlier}) multiPostLatest(
  Iterable<MultiPostJob> jobs,
) {
  final live = jobs.where((j) => j.state != 'cancelled').toList()
    ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  if (live.isEmpty) return (latest: const [], earlier: 0);
  final newest = live.first.createdAt;
  final latest = live
      .where((j) => newest.difference(j.createdAt).inMilliseconds < 10000)
      .toList();
  return (latest: latest, earlier: live.length - latest.length);
}

const _profiles = <String, String Function(String)>{
  'instagram': _instagram,
  'tiktok': _tiktok,
  'x': _x,
  'threads': _threads,
};
String _instagram(String name) => 'https://www.instagram.com/$name/';
String _tiktok(String name) => 'https://www.tiktok.com/@$name';
String _x(String name) => 'https://x.com/$name';
String _threads(String name) => 'https://www.threads.net/@$name';

/// The post itself when the platform returned its link, else the profile it
/// now tops. The phone never sees an account's home URL.
String? multiPostViewUrl(MultiPostJob job, MultiPostAccount? account) {
  if (job.postUrl != null) return job.postUrl;
  final username = account?.username?.replaceFirst(RegExp('^@'), '') ?? '';
  final profile = account == null ? null : _profiles[account.platformKey];
  return profile != null && RegExp(r'^[\w.-]+$').hasMatch(username)
      ? profile(username)
      : null;
}

typedef MultiPostCaptionWarning = ({
  String platformKey,
  String kind,
  int value,
});

const _limits = <String, ({int? limit, int? hashtags})>{
  'instagram': (limit: 2200, hashtags: 30),
  'tiktok': (limit: 2200, hashtags: null),
  'douyin': (limit: 1000, hashtags: null),
  'x': (limit: 280, hashtags: null),
  'threads': (limit: 500, hashtags: null),
  'linkedin': (limit: 3000, hashtags: null),
  'youtube': (limit: 5000, hashtags: null),
  'pinterest': (limit: 500, hashtags: null),
  'rednote': (limit: 1000, hashtags: null),
  'weibo': (limit: 2000, hashtags: null),
  'bilibili': (limit: 2000, hashtags: null),
};

/// What a platform would cut off or refuse, found before posting.
List<MultiPostCaptionWarning> multiPostCaptionWarnings(
  String text,
  Iterable<String> platformKeys,
) {
  final length = text.trim().runes.length;
  final tags = RegExp(
    r'#[\p{L}\p{N}_]+',
    unicode: true,
  ).allMatches(text).length;
  final warnings = <MultiPostCaptionWarning>[];
  for (final key in platformKeys.toSet()) {
    final look = _limits[key];
    if (look == null) continue;
    if (look.limit != null && length > look.limit!) {
      warnings.add((
        platformKey: key,
        kind: 'too-long',
        value: length - look.limit!,
      ));
    }
    if (look.hashtags != null && tags > look.hashtags!) {
      warnings.add((
        platformKey: key,
        kind: 'too-many-hashtags',
        value: look.hashtags!,
      ));
    }
  }
  return warnings;
}

/// Signed in, or on a platform where the person presses Publish themselves.
bool multiPostAccountReady(
  MultiPostAccount account,
  List<MultiPostCapability> capabilities,
) =>
    account.status == 'connected' ||
    (account.status == 'needs-login' &&
        !capabilities.any(
          (c) => c.platformKey == account.platformKey && c.identitySupported,
        ));

bool multiPostAutopilotOn(MultiPostAccount account, DateTime now) =>
    account.autopilot != null &&
    account.status == 'connected' &&
    account.autopilot!.expiresAt.isAfter(now);

String multiPostPlatformName(MultiPostCapability capability) =>
    const {'tiktok': 'TikTok', 'rednote': 'RedNote'}[capability.platformKey] ??
    capability.displayName;

/// Drafts with no job for their current revision: still waiting for Post.
List<MultiPostDraft> multiPostWaitingDrafts(MultiPostState state) => [
  for (final draft in state.drafts)
    if (!draft.posted &&
        !state.jobs.any(
          (j) => j.draftId == draft.id && j.revision == draft.revision,
        ))
      draft,
];

enum MultiPostProblem {
  limit,
  account,
  permission,
  connection,
  closed,
  media,
  unknown,
}

final _causes = <(RegExp, MultiPostProblem)>[
  (RegExp('daily limit|quota', caseSensitive: false), MultiPostProblem.limit),
  (
    RegExp(
      'account changed|verify the selected|connect the selected|identity',
      caseSensitive: false,
    ),
    MultiPostProblem.account,
  ),
  (
    RegExp(
      'autopilot is off|approval is no longer|authorization expired|revoked',
      caseSensitive: false,
    ),
    MultiPostProblem.permission,
  ),
  (
    RegExp(
      'fetch failed|econn|enotfound|network|offline|timed out|timeout|open djl desktop',
      caseSensitive: false,
    ),
    MultiPostProblem.connection,
  ),
  (
    RegExp('prepared page|window|cancelled', caseSensitive: false),
    MultiPostProblem.closed,
  ),
  (
    RegExp('media|file|image|photo|video|upload', caseSensitive: false),
    MultiPostProblem.media,
  ),
];

/// Why a failed post failed, in a form the UI can put into words.
MultiPostProblem? multiPostProblem(MultiPostJob job) {
  if (job.state != 'failed') return null;
  final error = job.error ?? '';
  for (final (pattern, problem) in _causes) {
    if (pattern.hasMatch(error)) return problem;
  }
  return MultiPostProblem.unknown;
}

/// A file size the way a person reads it: KB under a megabyte, else MB.
String multiPostSizeLabel(int bytes) {
  const mb = 1024 * 1024;
  if (bytes < mb) return '${(bytes / 1024).ceil()} KB';
  return '${(bytes / mb).toStringAsFixed(1)} MB';
}
