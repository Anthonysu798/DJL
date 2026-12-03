import 'package:flutter/foundation.dart';
import '../../desktop/domain/desktop_attention.dart';
import '../../desktop/presentation/desktop_controller.dart';
import '../../pairing/data/pairing_repository.dart' show RemoteJson;

/// What a bot is doing, as the computer reports it. `done` is a finished
/// reply nobody has opened yet.
enum BotStatus {
  idle,
  working,
  waiting,
  failed,
  done;

  static BotStatus parse(Object? value) =>
      values.where((status) => status.name == value).firstOrNull ?? idle;
}

/// The mascot pictures a bot can wear, in the order the picker shows them
/// (`BOT_MASCOTS` in the contracts). Each is `assets/mascots/<id>.webp`.
const botMascots = [
  'fox', 'owl', 'panda', 'bunny', 'cat', 'penguin', 'bear', 'octopus', //
  'bee', 'frog', 'koala', 'dragon', 'robot', 'unicorn', 'hedgehog', 'otter',
];

/// One bot on the paired computer, a row of `djl/bots/list`.
class Bot {
  const Bot({
    required this.id,
    required this.name,
    required this.description,
    required this.emoji,
    required this.color,
    this.mascot,
    this.mascotsSupported = false,
    required this.latestThreadId,
    required this.status,
    required this.pinned,
    required this.hidden,
    this.presetId,
  });

  factory Bot.fromJson(RemoteJson json) => Bot(
    id: json['id'] as String,
    name: json['name'] as String? ?? '',
    description: json['description'] as String? ?? '',
    emoji: json['emoji'] as String? ?? '',
    color: json['color'] as String?,
    // A mascot this phone does not have falls back to the emoji.
    mascot: botMascots.contains(json['mascot'])
        ? json['mascot'] as String
        : null,
    mascotsSupported: json.containsKey('mascot'),
    latestThreadId: json['latestThreadId'] as String?,
    status: BotStatus.parse(json['status']),
    pinned: json['pinned'] == true,
    hidden: json['hidden'] == true,
    presetId: json['presetId'] as String?,
  );

  Bot copyWith({
    String? name,
    String? description,
    String? emoji,
    String? color,
    String? Function()? mascot,
    bool? pinned,
    bool? hidden,
  }) => Bot(
    id: id,
    name: name ?? this.name,
    description: description ?? this.description,
    emoji: emoji ?? this.emoji,
    color: color ?? this.color,
    mascot: mascot == null ? this.mascot : mascot(),
    mascotsSupported: mascotsSupported,
    latestThreadId: latestThreadId,
    status: status,
    pinned: pinned ?? this.pinned,
    hidden: hidden ?? this.hidden,
    presetId: presetId,
  );

  final String id, name, description, emoji;

  /// A `#rrggbb` colour for the avatar tile, when the bot has one.
  final String? color;

  /// One of [botMascots], drawn on the colour tile in place of the emoji;
  /// null shows the emoji.
  final String? mascot;

  /// The computer knows mascots: its rows carry a `mascot` key, even null.
  final bool mascotsSupported;

  /// The bot's most recent chat; null when it has none yet.
  final String? latestThreadId;
  final BotStatus status;
  final bool pinned, hidden;

  /// The template the bot was made from (`seo`, `sales`, ...); null for a
  /// blank or imported bot, or an older computer.
  final String? presetId;
}

/// What the bots tab needs from the connection to the paired computer.
abstract interface class BotsLink implements Listenable {
  /// The computer's DJL serves bots to the phone.
  bool get supported;

  /// The computer's DJL lets the phone change a bot's settings
  /// (`djl/bots/get`, `update`, routines).
  bool get settingsSupported;

  /// The computer lists the drafts bots asked to send and takes the phone's
  /// approve or skip (`djl/bots/approvals/*`).
  bool get approvalsSupported;

  /// The computer serves the business profile every bot reads
  /// (`djl/bots/profile/*`).
  bool get profileSupported;

  /// The computer makes a bot from a template for the phone
  /// (`djl/bots/templates`, `create`, `openPlugin`).
  bool get createSupported;

  /// The computer's model catalog (`model/list`), for the bot's AI picker.
  List<RemoteJson> get models;

  /// The model catalog is being fetched again.
  bool get loadingModels;

  /// Fetches the computer's model catalog again.
  Future<void> refreshModels();

  /// Connected to a computer that serves bots.
  bool get online;

  /// The paired computer the bots come from; another one has other bots.
  String? get computerId;
  Future<RemoteJson> request(String method, RemoteJson params);

  /// Chats with a finished reply the phone has not opened yet.
  Set<String> get unreadThreads;

  /// Tags a chat in the phone's saved chat list as [botId]'s, so it stays
  /// out of the regular chats before `thread/list` tags it. With [create]
  /// false, a chat the phone has not seen is left alone.
  void markBotThread(String threadId, String botId, {bool create = true});
}

class DesktopBotsLink implements BotsLink {
  const DesktopBotsLink(this.desktop);
  final DesktopController desktop;
  @override
  bool get supported => desktop.supportsBots;
  @override
  bool get settingsSupported => desktop.supportsBotSettings;
  @override
  bool get approvalsSupported =>
      desktop.supportsBots && desktop.supportsBotApprovals;
  @override
  bool get profileSupported =>
      desktop.supportsBots && desktop.supportsBotProfile;
  @override
  bool get createSupported => desktop.supportsBots && desktop.supportsBotCreate;
  @override
  List<RemoteJson> get models => desktop.models;
  @override
  bool get loadingModels => desktop.isLoadingModels;
  @override
  Future<void> refreshModels() => desktop.refreshModels();
  @override
  bool get online => desktop.state == 'connected' && desktop.supportsBots;
  @override
  String? get computerId => desktop.active?.macDeviceId;
  @override
  Future<RemoteJson> request(String method, RemoteJson params) =>
      desktop.transport.request(method, params);
  @override
  Set<String> get unreadThreads => {
    for (final item in desktop.attentionItems)
      if (item.kind == DesktopAttentionKind.completedRun) item.target.thread,
  };
  @override
  void markBotThread(String threadId, String botId, {bool create = true}) {
    final data = desktop.threadList.data, known = data.find(threadId);
    if (known == null && !create || known?['botId'] == botId) return;
    data.upsert({'id': threadId, 'botId': botId});
    desktop.threadList.scheduleSave();
  }

  @override
  void addListener(VoidCallback listener) => desktop.addListener(listener);
  @override
  void removeListener(VoidCallback listener) =>
      desktop.removeListener(listener);
}

/// The computer's `djl/bots/*` methods.
class BotsRepository {
  const BotsRepository(this.link);
  final BotsLink link;

  /// Pinned bots first, then the others, then hidden ones.
  Future<List<Bot>> list() async {
    final result = await link.request('djl/bots/list', {});
    return [
      for (final value in result['bots'] as List? ?? const [])
        Bot.fromJson(Map<String, dynamic>.from(value as Map)),
    ];
  }

  /// Starts a chat with [botId] and returns its thread id.
  Future<String> newChat(String botId) async {
    final result = await link.request('djl/bots/newChat', {'botId': botId});
    return result['threadId'] as String;
  }

  /// Everything the bot sheet shows.
  Future<BotDetails> get(String botId) async =>
      BotDetails.fromJson(await link.request('djl/bots/get', {'botId': botId}));

  /// Changes the given fields and returns the bot as the computer saved it.
  Future<BotDetails> update(BotDetails current, RemoteJson changes) async {
    final result = await link.request('djl/bots/update', {
      'botId': current.bot.id,
      ...changes,
    });
    final row = result['bot'];
    return row is Map
        ? current.withRow(Map<String, dynamic>.from(row))
        : current;
  }

  Future<void> writeMemory(String botId, String memory) =>
      link.request('djl/bots/memory/write', {'botId': botId, 'memory': memory});

  /// The computer's time zone is used: the phone has no IANA zone name.
  Future<BotRoutine> createRoutine(
    String botId, {
    required String instruction,
    required RoutineWhen when,
    required bool confirmFullAccess,
    String? name,
  }) async {
    final result = await link.request('djl/bots/routines/create', {
      'botId': botId,
      'instruction': instruction,
      // Its own short name (a routine idea's); otherwise the computer names
      // it after the instruction.
      'name': ?name,
      'when': when.toJson(),
      'confirmFullAccess': confirmFullAccess,
    });
    return BotRoutine.fromJson(
      Map<String, dynamic>.from(result['routine'] as Map),
    );
  }

  Future<void> setRoutineEnabled(String routineId, bool enabled) =>
      link.request('djl/bots/routines/update', {
        'routineId': routineId,
        'enabled': enabled,
      });

  Future<void> runRoutineNow(String routineId) =>
      link.request('djl/bots/routines/runNow', {'routineId': routineId});

  Future<void> deleteRoutine(String routineId) =>
      link.request('djl/bots/routines/delete', {'routineId': routineId});

  /// The drafts bots asked to send, waiting for an answer, oldest first.
  Future<List<BotApproval>> pendingApprovals() async {
    final result = await link.request('djl/bots/approvals/list', {});
    return [
      for (final value in result['approvals'] as List? ?? const [])
        BotApproval.fromJson(Map<String, dynamic>.from(value as Map)),
    ].where((approval) => approval.pending).toList();
  }

  /// Approves the draft, with [body] when the person edited it, or skips it.
  Future<void> resolveApproval(
    String id, {
    required bool approve,
    String? body,
  }) => link.request('djl/bots/approvals/resolve', {
    'id': id,
    'action': approve ? 'approve' : 'skip',
    if (approve) 'body': ?body,
  });

  /// The owner's business profile: each filled-in field ([businessProfileFields])
  /// by name.
  Future<Map<String, String>> profile() async =>
      _profileOf(await link.request('djl/bots/profile/get', {}));

  /// Replaces the profile; an empty field is cleared. Every bot reads the
  /// saved one from its next message.
  Future<Map<String, String>> saveProfile(Map<String, String> profile) async =>
      _profileOf(
        await link.request('djl/bots/profile/set', {
          for (final field in businessProfileFields)
            field: profile[field]?.trim() ?? '',
        }),
      );

  static Map<String, String> _profileOf(RemoteJson result) {
    final profile = result['profile'];
    return {
      if (profile is Map)
        for (final field in businessProfileFields)
          if (profile[field] case final String value when value.isNotEmpty)
            field: value,
    };
  }

  /// The computer's bot templates, with each plugin's state there.
  Future<List<BotTemplate>> templates() async {
    final result = await link.request('djl/bots/templates', {});
    return [
      for (final value in result['templates'] as List? ?? const [])
        BotTemplate.fromJson(Map<String, dynamic>.from(value as Map)),
    ];
  }

  /// Makes a bot from [templateId] in the phone's words ([language] is its
  /// locale, e.g. `zh-Hant`), with the template routines in [routines] by id
  /// and the short name each gets.
  Future<BotCreated> create({
    required String templateId,
    required String language,
    required String name,
    required String description,
    required List<String> starters,
    required Map<String, String> routines,
    required bool confirmFullAccess,
  }) async {
    final result = await link.request('djl/bots/create', {
      'presetId': templateId,
      'language': language,
      'name': name,
      'description': description,
      'starters': starters,
      'routines': [
        for (final MapEntry(:key, :value) in routines.entries)
          {'id': key, 'name': value},
      ],
      'confirmFullAccess': confirmFullAccess,
    });
    return BotCreated(
      bot: Bot.fromJson(Map<String, dynamic>.from(result['bot'] as Map)),
      failedRoutines: [
        for (final row in result['routines'] as List? ?? const [])
          if (row is Map && row['ok'] != true) row['id'] as String,
      ],
    );
  }

  /// Shows the plugin's page on the computer, to add and sign in to there.
  /// False when no DJL window is open to show it.
  Future<bool> openPlugin(String pluginId) async {
    final result = await link.request('djl/bots/openPlugin', {
      'pluginId': pluginId,
    });
    return result['opened'] == true;
  }

  /// Turns the nightly memory tidy-up on or off.
  Future<void> setTidy(
    String botId, {
    required bool enabled,
    required bool confirmFullAccess,
  }) => link.request('djl/bots/tidy', {
    'botId': botId,
    'enabled': enabled,
    'confirmFullAccess': confirmFullAccess,
  });
}

/// A plugin a template works best with, as the computer has it.
class BotTemplatePlugin {
  const BotTemplatePlugin({
    required this.id,
    required this.name,
    required this.connected,
  });
  final String id, name;

  /// Added and signed in to on the computer.
  final bool connected;
}

/// One of the computer's bot templates (`djl/bots/templates`). Its name,
/// one-liner, questions and routine names are the phone's own words.
class BotTemplate {
  const BotTemplate({
    required this.id,
    required this.emoji,
    required this.color,
    required this.mascot,
    required this.plugins,
    required this.routines,
  });

  factory BotTemplate.fromJson(RemoteJson json) => BotTemplate(
    id: json['id'] as String,
    emoji: json['emoji'] as String? ?? '',
    color: json['color'] as String?,
    mascot: botMascots.contains(json['mascot'])
        ? json['mascot'] as String
        : null,
    plugins: [
      for (final row in json['plugins'] as List? ?? const [])
        if (row is Map && row['id'] is String)
          BotTemplatePlugin(
            id: row['id'] as String,
            name: row['name'] as String? ?? row['id'] as String,
            connected: row['connected'] == true,
          ),
    ],
    routines: [
      for (final row in json['routines'] as List? ?? const [])
        if (row is Map && row['id'] is String) row['id'] as String,
    ],
  );

  final String id, emoji;
  final String? color, mascot;
  final List<BotTemplatePlugin> plugins;

  /// The routines it suggests, by id.
  final List<String> routines;
}

/// A bot the computer made from a template, and the routines it couldn't
/// set up (the bot stays either way).
class BotCreated {
  const BotCreated({required this.bot, required this.failedRoutines});
  final Bot bot;
  final List<String> failedRoutines;
}

/// The business profile's fields, in the order the form shows them
/// (`BUSINESS_PROFILE_FIELDS` in the contracts).
const businessProfileFields = [
  'site',
  'business',
  'products',
  'customers',
  'competitors',
  'tone',
  'notes', //
];

/// What a bot asked to send: an email, post, message or invoice.
enum BotApprovalKind {
  email,
  post,
  message,
  invoice,
  other;

  static BotApprovalKind parse(Object? value) =>
      values.where((kind) => kind.name == value).firstOrNull ?? other;
}

/// A draft a bot asked its owner to approve (`djl_request_approval`), a row of
/// `djl/bots/approvals/list` with its bot's look.
class BotApproval {
  const BotApproval({
    required this.id,
    required this.botId,
    required this.kind,
    required this.title,
    required this.body,
    this.recipient,
    this.botName,
    this.emoji,
    this.color,
    this.mascot,
    required this.pending,
  });

  factory BotApproval.fromJson(RemoteJson json) => BotApproval(
    id: json['id'] as String,
    botId: json['botId'] as String? ?? '',
    kind: BotApprovalKind.parse(json['kind']),
    title: json['title'] as String? ?? '',
    body: json['body'] as String? ?? '',
    recipient: json['recipient'] as String?,
    botName: json['botName'] as String?,
    emoji: json['emoji'] as String?,
    color: json['color'] as String?,
    mascot: botMascots.contains(json['mascot'])
        ? json['mascot'] as String
        : null,
    pending: json['status'] == 'pending',
  );

  final String id, botId, title, body;
  final BotApprovalKind kind;

  /// Who it goes to, when there is someone.
  final String? recipient;

  /// The bot's name and look; null when the bot is gone.
  final String? botName, emoji, color, mascot;

  /// Not answered yet.
  final bool pending;
}

/// The bot's AI: a provider and model from the computer's catalog, with the
/// thinking effort when the model has one.
class BotModel {
  const BotModel({required this.provider, required this.model, this.effort});
  static BotModel? fromJson(Object? json) {
    if (json is! Map) return null;
    final provider = json['provider'], model = json['model'];
    if (provider is! String || model is! String) return null;
    return BotModel(
      provider: provider,
      model: model,
      effort: json['effort'] as String?,
    );
  }

  final String provider, model;
  final String? effort;
  RemoteJson toJson() => {
    'provider': provider,
    'model': model,
    if (effort != null) 'effort': effort,
  };

  /// The catalog row for this model, when the computer still lists it.
  RemoteJson? find(List<RemoteJson> models) => models
      .where((m) => m['djlProvider'] == provider && m['model'] == model)
      .firstOrNull;

  @override
  bool operator ==(Object other) =>
      other is BotModel &&
      other.provider == provider &&
      other.model == model &&
      other.effort == effort;
  @override
  int get hashCode => Object.hash(provider, model, effort);
}

/// When a routine runs, as the New routine form picks it (the web's
/// `RoutineWhen`).
sealed class RoutineWhen {
  const RoutineWhen();
  RemoteJson toJson();
}

/// Every day, or Monday to Friday, at [time] ("HH:MM").
class RoutineAtTime extends RoutineWhen {
  const RoutineAtTime({required this.time, this.weekdays = false});
  final String time;
  final bool weekdays;
  @override
  RemoteJson toJson() => {
    'kind': weekdays ? 'weekdays' : 'daily',
    'time': time,
  };
}

/// Every week on [day] (0 is Sunday) at [time].
class RoutineWeekly extends RoutineWhen {
  const RoutineWeekly({required this.day, required this.time});
  final int day;
  final String time;
  @override
  RemoteJson toJson() => {'kind': 'weekly', 'day': day, 'time': time};
}

/// Every [hours] hours.
class RoutineEvery extends RoutineWhen {
  const RoutineEvery(this.hours);
  final int hours;
  @override
  RemoteJson toJson() => {'kind': 'every', 'hours': hours};
}

/// Once, at the wall time [at] on the computer's clock: only its date and
/// time of day are sent, never a zone.
class RoutineOnce extends RoutineWhen {
  const RoutineOnce(this.at);
  final DateTime at;
  @override
  RemoteJson toJson() {
    String two(int value) => value.toString().padLeft(2, '0');
    return {
      'kind': 'once',
      'date': '${at.year}-${two(at.month)}-${two(at.day)}',
      'time': '${two(at.hour)}:${two(at.minute)}',
    };
  }
}

/// One of the bot's routines: an automation in its project.
/// One number a routine reported, e.g. "Leads 12".
class BotRoutineMetric {
  const BotRoutineMetric({required this.label, required this.value, this.unit});
  final String label;
  final num value;
  final String? unit;
}

/// What a routine reported at the end of one run (`djl_report_result`).
class BotRoutineResult {
  const BotRoutineResult({
    required this.headline,
    required this.severity,
    required this.metrics,
    this.summary,
    this.at,
  });

  /// Null when the row is not a result the phone can show.
  static BotRoutineResult? tryParse(Object? raw) {
    if (raw is! Map) return null;
    final headline = raw['headline'];
    if (headline is! String || headline.isEmpty) return null;
    final severity = raw['severity'];
    return BotRoutineResult(
      headline: headline,
      summary: raw['summary'] as String?,
      severity: severity == 'warning' || severity == 'error'
          ? severity
          : 'info',
      metrics: [
        for (final metric in raw['metrics'] as List? ?? const [])
          if (metric is Map &&
              metric['label'] is String &&
              metric['value'] is num)
            BotRoutineMetric(
              label: metric['label'] as String,
              value: metric['value'] as num,
              unit: metric['unit'] as String?,
            ),
      ],
      at: DateTime.tryParse(raw['at'] as String? ?? '')?.toLocal(),
    );
  }

  final String headline;
  final String? summary;

  /// "info", "warning" (needs a look) or "error" (an alert).
  final String severity;
  final List<BotRoutineMetric> metrics;
  final DateTime? at;
}

class BotRoutine {
  const BotRoutine({
    required this.id,
    required this.name,
    required this.prompt,
    required this.schedule,
    required this.enabled,
    this.nextRunAt,
    this.localRunAt,
    this.lastResults = const [],
  });
  factory BotRoutine.fromJson(RemoteJson json) => BotRoutine(
    id: json['id'] as String,
    name: json['name'] as String? ?? '',
    prompt: json['prompt'] as String? ?? '',
    schedule: json['schedule'] is Map
        ? Map<String, dynamic>.from(json['schedule'] as Map)
        : const {},
    enabled: json['enabled'] != false,
    nextRunAt: DateTime.tryParse(json['nextRunAt'] as String? ?? '')?.toLocal(),
    localRunAt: DateTime.tryParse(json['localRunAt'] as String? ?? ''),
    lastResults: [
      for (final raw in json['lastResults'] as List? ?? const [])
        ?BotRoutineResult.tryParse(raw),
    ],
  );

  final String id, name, prompt;

  /// The stored automation schedule: `daily`/`weekdays` (`timeOfDay`),
  /// `weekly` (`dayOfWeek`, `timeOfDay`), `interval` (`everySeconds`) or
  /// `once` (`runAt`).
  final RemoteJson schedule;
  final bool enabled;
  final DateTime? nextRunAt;

  /// A once routine's time on the computer's clock ("YYYY-MM-DDTHH:MM"),
  /// shown as is, so the phone never moves it into its own time zone.
  final DateTime? localRunAt;

  /// The newest results first; empty until the routine reports one, or on an
  /// older computer.
  final List<BotRoutineResult> lastResults;

  BotRoutine copyWith({bool? enabled}) => BotRoutine(
    id: id,
    name: name,
    prompt: prompt,
    schedule: schedule,
    enabled: enabled ?? this.enabled,
    nextRunAt: nextRunAt,
    localRunAt: localRunAt,
    lastResults: lastResults,
  );
}

/// A bot as its sheet shows it: the list row plus every setting, its soul,
/// memory and routines (`djl/bots/get`).
class BotDetails {
  const BotDetails({
    required this.bot,
    required this.permission,
    required this.computerUse,
    required this.autoRead,
    required this.rate,
    required this.model,
    required this.soul,
    required this.memory,
    required this.tidy,
    required this.routines,
  });

  factory BotDetails.fromJson(RemoteJson json) => BotDetails._row(
    Map<String, dynamic>.from(json['bot'] as Map),
    soul: json['soul'] as String? ?? '',
    memory: json['memory'] as String? ?? '',
    tidy: json['tidy'] == true,
    routines: [
      for (final row in json['routines'] as List? ?? const [])
        BotRoutine.fromJson(Map<String, dynamic>.from(row as Map)),
    ],
  );

  /// The settings of a `bot` row from `get` or `update`.
  factory BotDetails._row(
    RemoteJson row, {
    required String soul,
    required String memory,
    required bool tidy,
    required List<BotRoutine> routines,
  }) {
    final voice = row['voice'] is Map ? row['voice'] as Map : const {};
    return BotDetails(
      bot: Bot.fromJson(row),
      permission: row['permission'] == 'auto' ? 'auto' : 'ask',
      computerUse: row['computerUse'] == true,
      autoRead: voice['autoRead'] == true,
      rate: ((voice['rate'] as num?)?.toDouble() ?? 1).clamp(.5, 2),
      model: BotModel.fromJson(row['model']),
      soul: soul,
      memory: memory,
      tidy: tidy,
      routines: routines,
    );
  }

  final Bot bot;

  /// "ask" (asks before acting) or "auto" (acts on its own).
  final String permission;
  final bool computerUse, autoRead, tidy;

  /// Speaking speed, 0.5 to 2.
  final double rate;
  final BotModel? model;
  final String soul, memory;
  final List<BotRoutine> routines;

  bool get asks => permission != 'auto';

  /// This bot with the settings of a fresh `bot` row from `update`.
  BotDetails withRow(RemoteJson row) => BotDetails._row(
    row,
    soul: soul,
    memory: memory,
    tidy: tidy,
    routines: routines,
  );

  BotDetails copyWith({
    Bot? bot,
    String? permission,
    bool? computerUse,
    bool? autoRead,
    double? rate,
    BotModel? Function()? model,
    String? soul,
    String? memory,
    bool? tidy,
    List<BotRoutine>? routines,
  }) => BotDetails(
    bot: bot ?? this.bot,
    permission: permission ?? this.permission,
    computerUse: computerUse ?? this.computerUse,
    autoRead: autoRead ?? this.autoRead,
    rate: rate ?? this.rate,
    model: model == null ? this.model : model(),
    soul: soul ?? this.soul,
    memory: memory ?? this.memory,
    tidy: tidy ?? this.tidy,
    routines: routines ?? this.routines,
  );
}
