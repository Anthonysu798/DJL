import 'dart:async';
import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../core/presentation/djl_glass_menu.dart';
import '../../../core/presentation/djl_switch.dart';
import '../../../l10n/l10n.dart';
import '../../desktop/data/remote_transport.dart';
import '../data/bots_repository.dart';
import 'bot_settings_controller.dart';
import 'bot_sheet_parts.dart';
import 'bots_controller.dart';

String? _locale(BuildContext context) =>
    Localizations.maybeLocaleOf(context)?.toLanguageTag();

T _format<T>(BuildContext context, T Function(String?) make) {
  try {
    return make(_locale(context));
  } catch (_) {
    return make(null);
  }
}

/// A clock time the way this phone shows them.
String botClock(BuildContext context, TimeOfDay time) =>
    MaterialLocalizations.of(context).formatTimeOfDay(
      time,
      alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(context),
    );

TimeOfDay? _parseClock(Object? value) {
  final match = RegExp(r'^(\d{1,2}):(\d{2})$').firstMatch('${value ?? ''}');
  if (match == null) return null;
  return TimeOfDay(
    hour: int.parse(match.group(1)!),
    minute: int.parse(match.group(2)!),
  );
}

/// A weekday's name; 0 is Sunday, as automations store it.
String botDayName(BuildContext context, int day, {bool short = false}) =>
    _format(
      context,
      short ? DateFormat.E : DateFormat.EEEE,
    ).format(DateTime(2026, 1, 4 + day));

String botDate(BuildContext context, DateTime date) =>
    _format(context, DateFormat.MMMd).format(date);

/// When a routine runs, in words: "Daily at 9:00", "Every 3 hours".
String botScheduleLabel(BuildContext context, BotRoutine routine) {
  final l10n = context.l10n;
  final schedule = routine.schedule;
  final time = _parseClock(schedule['timeOfDay']);
  final clock = time == null ? '' : botClock(context, time);
  switch (schedule['type']) {
    case 'daily':
      return l10n.botsScheduleDaily(clock);
    case 'weekdays':
      return l10n.botsScheduleWeekdays(clock);
    case 'weekly':
      final day = (schedule['dayOfWeek'] as num?)?.toInt() ?? 1;
      return l10n.botsScheduleWeekly(botDayName(context, day % 7), clock);
    case 'interval':
      final seconds = (schedule['everySeconds'] as num?)?.toInt() ?? 3600;
      return l10n.botsScheduleEvery((seconds / 3600).round().clamp(1, 168));
    case 'once':
      // The computer's wall time when it says it; its clock runs routines.
      final at =
          routine.localRunAt ??
          DateTime.tryParse('${schedule['runAt']}')?.toLocal();
      if (at == null) return '';
      return l10n.botsScheduleOnce(
        botDate(context, at),
        botClock(context, TimeOfDay.fromDateTime(at)),
      );
  }
  return '';
}

/// One routine as a Grok-style task card: what it does, when, and whether
/// it is scheduled, with a switch to pause it and ⋯ for Run now and Delete.
class BotRoutineCard extends StatelessWidget {
  const BotRoutineCard({
    super.key,
    required this.routine,
    required this.settings,
  });
  final BotRoutine routine;
  final BotSettingsController settings;

  Future<void> _more(BuildContext context, BuildContext anchor) async {
    final l10n = context.l10n;
    final box = anchor.findRenderObject()! as RenderBox;
    final action = await showDjlGlassMenu<String>(
      context,
      anchor: box.localToGlobal(Offset.zero) & box.size,
      label: l10n.botsRoutineMore(routine.name),
      sections: [
        [DjlMenuItem('run', l10n.botsRoutineRunNow, DjlIcons.play)],
        [
          DjlMenuItem(
            'delete',
            l10n.botsRoutineDelete,
            DjlIcons.delete,
            destructive: true,
          ),
        ],
      ],
    );
    if (!context.mounted) return;
    switch (action) {
      case 'run':
        DjlHaptics.impact();
        if (await settings.runRoutineNow(routine) && context.mounted) {
          ScaffoldMessenger.maybeOf(
            context,
          )?.showSnackBar(SnackBar(content: Text(l10n.botsRoutineStarted)));
        }
      case 'delete':
        final confirmed = await showDialog<bool>(
          context: context,
          builder: (dialog) => DjlAlertDialog(
            title: Text(l10n.botsRoutineDeleteTitle),
            content: Text(l10n.botsRoutineDeleteBody(settings.bot.name)),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialog, false),
                child: Text(l10n.commonCancel),
              ),
              FilledButton(
                key: const Key('bots.routine.deleteConfirm'),
                // Destructive: said in ink, not the green of a safe action.
                style: FilledButton.styleFrom(
                  backgroundColor: DjlColors.of(dialog).danger,
                  foregroundColor: DjlColors.of(dialog).onInk,
                ),
                onPressed: () => Navigator.pop(dialog, true),
                child: Text(l10n.botsRoutineDelete),
              ),
            ],
          ),
        );
        if (confirmed == true) {
          DjlHaptics.impact();
          await settings.deleteRoutine(routine);
        }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final schedule = botScheduleLabel(context, routine);
    final editable = settings.editable;
    return Container(
      key: Key('bots.routine.${routine.id}'),
      padding: const EdgeInsets.fromLTRB(
        DjlSpace.lg,
        DjlSpace.md,
        DjlSpace.xs,
        DjlSpace.md,
      ),
      decoration: ShapeDecoration(
        color: botFill(context),
        shape: RoundedSuperellipseBorder(
          borderRadius: BorderRadius.circular(DjlRadius.md),
          side: botOutline(context),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  routine.name.isEmpty ? routine.prompt : routine.name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodyLarge?.copyWith(
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                    height: 1.3,
                  ),
                ),
                if (schedule.isNotEmpty) ...[
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Icon(DjlIcons.clock, size: 14, color: colors.inkMuted),
                      const SizedBox(width: 5),
                      Flexible(
                        child: Text(
                          schedule,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: colors.inkMuted,
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: DjlSpace.sm),
                _StatusPill(
                  label: routine.enabled
                      ? l10n.botsRoutineScheduled
                      : l10n.botsRoutinePaused,
                  on: routine.enabled,
                ),
                if (routine.lastResults.isNotEmpty) ...[
                  const SizedBox(height: DjlSpace.md),
                  BotRoutineResultBlock(
                    key: Key('bots.routine.${routine.id}.result'),
                    results: routine.lastResults,
                  ),
                ],
              ],
            ),
          ),
          Semantics(
            label: l10n.botsRoutineToggle(routine.name),
            child: DjlSwitch(
              key: Key('bots.routine.${routine.id}.switch'),
              value: routine.enabled,
              onChanged: editable
                  ? (on) => settings.setRoutineEnabled(routine, on)
                  : null,
            ),
          ),
          Builder(
            builder: (anchor) => IconButton(
              key: Key('bots.routine.${routine.id}.more'),
              tooltip: l10n.botsRoutineMore(routine.name),
              onPressed: editable ? () => _more(context, anchor) : null,
              iconSize: 20,
              color: colors.inkMuted,
              icon: const Icon(DjlIcons.more),
            ),
          ),
        ],
      ),
    );
  }
}

/// The desktop's warning amber; the phone's tokens have only danger.
const _warning = Color(0xFFD97706);

/// How [metric] moved since the newest of [earlier] (newest first) with a
/// number of the same label, as on the desktop: null when there is none,
/// and no percent when that number was zero.
({String direction, double? percent})? botMetricChange(
  BotRoutineMetric metric,
  Iterable<BotRoutineResult> earlier,
) {
  for (final result in earlier) {
    for (final before in result.metrics) {
      if (before.label != metric.label) continue;
      final difference = metric.value - before.value;
      return (
        direction: difference > 0
            ? 'up'
            : difference < 0
            ? 'down'
            : 'same',
        percent: before.value == 0
            ? null
            : (difference / before.value.abs() * 1000).round() / 10,
      );
    }
  }
  return null;
}

/// A routine's latest result: the headline, a short summary and its numbers
/// with how each moved, tinted when it needs a look.
class BotRoutineResultBlock extends StatelessWidget {
  const BotRoutineResultBlock({super.key, required this.results});

  /// Newest first; the second is only there to compare numbers against.
  final List<BotRoutineResult> results;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final latest = results.first;
    final tint = switch (latest.severity) {
      'error' => colors.danger,
      'warning' => _warning,
      _ => null,
    };
    final at = latest.at;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(DjlSpace.md),
      decoration: ShapeDecoration(
        color:
            tint?.withValues(alpha: .08) ??
            (botIsLight(context) ? colors.surface : colors.surfaceSunken),
        shape: RoundedSuperellipseBorder(
          borderRadius: BorderRadius.circular(DjlRadius.sm),
          side: tint == null
              ? botOutline(context)
              : BorderSide(color: tint.withValues(alpha: .35)),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  l10n.botsRoutineResultTitle,
                  style: theme.textTheme.labelSmall?.copyWith(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: colors.inkMuted,
                  ),
                ),
              ),
              if (at != null)
                Text(
                  '${botDate(context, at)} '
                  '${botClock(context, TimeOfDay.fromDateTime(at))}',
                  style: theme.textTheme.labelSmall?.copyWith(
                    fontSize: 12,
                    color: colors.inkMuted,
                  ),
                ),
            ],
          ),
          // Said in words too, never by the tint alone.
          if (tint != null)
            Text(
              latest.severity == 'error'
                  ? l10n.botsRoutineResultAlert
                  : l10n.botsRoutineResultAttention,
              style: theme.textTheme.labelSmall?.copyWith(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: tint,
              ),
            ),
          const SizedBox(height: 4),
          Text(
            latest.headline,
            style: theme.textTheme.bodyMedium?.copyWith(
              fontSize: 15,
              fontWeight: FontWeight.w600,
              height: 1.3,
            ),
          ),
          if (latest.summary case final summary? when summary.isNotEmpty) ...[
            const SizedBox(height: 2),
            Text(
              summary,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodySmall?.copyWith(
                fontSize: 13,
                color: colors.inkMuted,
              ),
            ),
          ],
          if (latest.metrics.isNotEmpty) ...[
            const SizedBox(height: DjlSpace.sm),
            Wrap(
              spacing: DjlSpace.md,
              runSpacing: 4,
              children: [
                for (final metric in latest.metrics)
                  _MetricLine(
                    metric: metric,
                    change: botMetricChange(metric, results.skip(1)),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _MetricLine extends StatelessWidget {
  const _MetricLine({required this.metric, required this.change});
  final BotRoutineMetric metric;
  final ({String direction, double? percent})? change;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final number = _format(
      context,
      (locale) => NumberFormat.decimalPattern(locale),
    ).format(metric.value);
    final value = metric.unit == null ? number : '$number ${metric.unit}';
    final change = this.change;
    final percent = change?.percent == null
        ? null
        : (_format(
            context,
            (locale) => NumberFormat.percentPattern(locale),
          )..maximumFractionDigits = 1).format(change!.percent!.abs() / 100);
    // Up is not always good (refunds), so the mark stays neutral.
    final mark = switch (change?.direction) {
      'up' => percent == null ? '▲' : '▲ $percent',
      'down' => percent == null ? '▼' : '▼ $percent',
      'same' => '=',
      _ => null,
    };
    final spoken = switch (change?.direction) {
      'up' when percent != null => l10n.botsRoutineResultUp(
        metric.label,
        value,
        percent,
      ),
      'up' => l10n.botsRoutineResultUpNoPercent(metric.label, value),
      'down' when percent != null => l10n.botsRoutineResultDown(
        metric.label,
        value,
        percent,
      ),
      'down' => l10n.botsRoutineResultDownNoPercent(metric.label, value),
      'same' => l10n.botsRoutineResultSame(metric.label, value),
      _ => '${metric.label} $value',
    };
    final small = theme.textTheme.bodySmall?.copyWith(fontSize: 13);
    return Semantics(
      label: spoken,
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(metric.label, style: small?.copyWith(color: colors.inkMuted)),
          const SizedBox(width: 4),
          Text(value, style: small?.copyWith(fontWeight: FontWeight.w600)),
          if (mark != null) ...[
            const SizedBox(width: 4),
            Text(mark, style: small?.copyWith(color: colors.inkMuted)),
          ],
        ],
      ),
    );
  }
}

class _StatusPill extends StatelessWidget {
  const _StatusPill({required this.label, required this.on});
  final String label;
  final bool on;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: ShapeDecoration(
        color: botIsLight(context) ? colors.surface : colors.surfaceSunken,
        shape: StadiumBorder(side: botOutline(context)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Filled while scheduled, hollow while paused: never colour alone.
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: on ? colors.ink : null,
              border: on ? null : Border.all(color: colors.inkMuted),
            ),
          ),
          const SizedBox(width: 5),
          Text(
            label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: on ? colors.ink : colors.inkMuted,
            ),
          ),
        ],
      ),
    );
  }
}

enum RoutineKind { once, daily, weekdays, weekly, every }

/// A ready-made routine for everyday business work. Tapping it fills in the
/// form, to edit before adding.
typedef BotRoutineIdea = ({
  String id,
  String Function(AppLocalizations) label,
  String Function(AppLocalizations) prompt,
  RoutineKind kind,
  TimeOfDay time,
  int day,
});

final List<BotRoutineIdea> botRoutineIdeas = [
  (
    id: 'seoCheck',
    label: (l10n) => l10n.botsRoutineIdeaSeoCheck,
    prompt: (l10n) => l10n.botsRoutineIdeaSeoCheckPrompt,
    kind: RoutineKind.weekly,
    time: const TimeOfDay(hour: 9, minute: 0),
    day: 1,
  ),
  (
    id: 'salesDigest',
    label: (l10n) => l10n.botsRoutineIdeaSalesDigest,
    prompt: (l10n) => l10n.botsRoutineIdeaSalesDigestPrompt,
    kind: RoutineKind.daily,
    time: const TimeOfDay(hour: 8, minute: 0),
    day: 1,
  ),
  (
    id: 'followUps',
    label: (l10n) => l10n.botsRoutineIdeaFollowUps,
    prompt: (l10n) => l10n.botsRoutineIdeaFollowUpsPrompt,
    kind: RoutineKind.weekdays,
    time: const TimeOfDay(hour: 8, minute: 30),
    day: 1,
  ),
  (
    id: 'weeklyPosts',
    label: (l10n) => l10n.botsRoutineIdeaWeeklyPosts,
    prompt: (l10n) => l10n.botsRoutineIdeaWeeklyPostsPrompt,
    kind: RoutineKind.weekly,
    time: const TimeOfDay(hour: 10, minute: 0),
    day: 1,
  ),
  (
    id: 'competitors',
    label: (l10n) => l10n.botsRoutineIdeaCompetitors,
    prompt: (l10n) => l10n.botsRoutineIdeaCompetitorsPrompt,
    kind: RoutineKind.weekly,
    time: const TimeOfDay(hour: 16, minute: 0),
    day: 5,
  ),
];

/// The ideas that fit a bot's template, by idea id.
const _ideasByTemplate = {
  'seo': ['seoCheck', 'competitors'],
  'sales': ['followUps'],
  'money': ['salesDigest'],
  'growth': ['weeklyPosts'],
  'social': ['weeklyPosts'],
};

/// [botRoutineIdeas] with the ones that fit the bot's template first.
List<BotRoutineIdea> botRoutineIdeasFor(String? presetId) {
  final first = _ideasByTemplate[presetId] ?? const [];
  return [
    for (final id in first) ...botRoutineIdeas.where((idea) => idea.id == id),
    ...botRoutineIdeas.where((idea) => !first.contains(idea.id)),
  ];
}

/// The New routine form (Grok's New Task): what the bot should do, then
/// when. A bot that acts on its own warns first and needs a second tap.
class BotRoutineForm extends StatefulWidget {
  const BotRoutineForm({super.key, required this.settings, this.now});
  final BotSettingsController settings;

  /// The clock, for tests.
  final DateTime Function()? now;

  /// Shows the form; true when a routine was added.
  static Future<bool> show(
    BuildContext context,
    BotSettingsController settings,
  ) async =>
      await showDjlSheet<bool>(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        backgroundColor: DjlColors.of(context).surface,
        builder: (_) => BotRoutineForm(settings: settings),
      ) ==
      true;

  @override
  State<BotRoutineForm> createState() => _BotRoutineFormState();
}

class _BotRoutineFormState extends State<BotRoutineForm> {
  final _instruction = TextEditingController();
  RoutineKind _kind = RoutineKind.daily;
  TimeOfDay _time = const TimeOfDay(hour: 9, minute: 0);
  int _day = 1, _hours = 3;
  late DateTime _date = _now().add(const Duration(days: 1));
  bool _confirming = false, _busy = false;

  /// The computer refused for want of the full-access consent: the bot acts
  /// on its own even if the sheet had not heard yet.
  bool _refusedConsent = false;
  String? _error;

  DateTime _now() => (widget.now ?? DateTime.now)();
  BotSettingsController get settings => widget.settings;
  bool get _fullAccess => settings.details?.asks == false || _refusedConsent;

  @override
  void initState() {
    super.initState();
    _instruction.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _instruction.dispose();
    super.dispose();
  }

  String _kindLabel(RoutineKind kind) {
    final l10n = context.l10n;
    return switch (kind) {
      RoutineKind.once => l10n.botsRoutineOnce,
      RoutineKind.daily => l10n.botsRoutineDaily,
      RoutineKind.weekdays => l10n.botsRoutineWeekdays,
      RoutineKind.weekly => l10n.botsRoutineWeekly,
      RoutineKind.every => l10n.botsRoutineEveryFew,
    };
  }

  String get _clock =>
      '${_time.hour.toString().padLeft(2, '0')}:'
      '${_time.minute.toString().padLeft(2, '0')}';

  RoutineWhen get _when => switch (_kind) {
    RoutineKind.daily => RoutineAtTime(time: _clock),
    RoutineKind.weekdays => RoutineAtTime(time: _clock, weekdays: true),
    RoutineKind.weekly => RoutineWeekly(day: _day, time: _clock),
    RoutineKind.every => RoutineEvery(_hours),
    RoutineKind.once => RoutineOnce(
      DateTime(_date.year, _date.month, _date.day, _time.hour, _time.minute),
    ),
  };

  Future<void> _create() async {
    final instruction = _instruction.text.trim();
    if (instruction.isEmpty || _busy) return;
    final when = _when;
    setState(() => _busy = true);
    // A permission change still on its way decides whether this needs consent.
    await settings.idle();
    if (!mounted) return;
    setState(() => _busy = false);
    if (_fullAccess && !_confirming) {
      // The warning is on screen; the next tap goes ahead.
      DjlHaptics.warning();
      setState(() => _confirming = true);
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final l10n = context.l10n;
      // Still an idea's own words: it keeps the idea's short name.
      final idea = botRoutineIdeas
          .where((idea) => idea.prompt(l10n) == instruction)
          .firstOrNull;
      await settings.createRoutine(
        instruction: instruction,
        when: when,
        confirmFullAccess: _fullAccess,
        name: idea?.label(l10n),
      );
      DjlHaptics.success();
      if (mounted) Navigator.pop(context, true);
    } catch (failure) {
      if (!mounted) return;
      final consent =
          failure is RemoteRpcException &&
          failure.message == 'confirm-full-access';
      if (consent) {
        // The bot acts on its own after all: show its real setting and ask
        // for the second tap, which sends the consent.
        unawaited(settings.load());
        DjlHaptics.warning();
      }
      setState(() {
        _busy = false;
        if (consent) {
          _refusedConsent = _confirming = true;
          _error = null;
        } else {
          _error = BotsController.message(failure);
        }
      });
    }
  }

  Future<void> _useIdea(BotRoutineIdea idea) async {
    final l10n = context.l10n;
    final typed = _instruction.text.trim();
    // Words the person wrote are theirs: ask before an idea takes their place.
    if (typed.isNotEmpty &&
        !botRoutineIdeas.any((other) => other.prompt(l10n) == typed)) {
      final replace = await showDialog<bool>(
        context: context,
        builder: (dialog) => DjlAlertDialog(
          title: Text(l10n.botsRoutineIdeaReplaceTitle),
          content: Text(l10n.botsRoutineIdeaReplaceBody),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialog, false),
              child: Text(l10n.commonCancel),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(dialog, true),
              child: Text(l10n.botsRoutineIdeaReplace),
            ),
          ],
        ),
      );
      if (replace != true || !mounted) return;
    }
    final prompt = idea.prompt(l10n);
    _instruction.value = TextEditingValue(
      text: prompt,
      selection: TextSelection.collapsed(offset: prompt.length),
    );
    setState(() {
      _kind = idea.kind;
      _time = idea.time;
      _day = idea.day;
      _error = null;
    });
  }

  Future<void> _pickKind(BuildContext anchor) async {
    final box = anchor.findRenderObject()! as RenderBox;
    final kind = await showDjlGlassMenu<RoutineKind>(
      context,
      anchor: box.localToGlobal(Offset.zero) & box.size,
      label: context.l10n.botsRoutineFrequency,
      sections: [
        [
          for (final kind in RoutineKind.values)
            DjlMenuItem(kind, _kindLabel(kind), null, selected: kind == _kind),
        ],
      ],
    );
    if (kind != null && mounted) {
      setState(() {
        _kind = kind;
        _error = null;
      });
    }
  }

  Future<void> _pick(CupertinoDatePickerMode mode) async {
    final now = _now();
    var picked = mode == CupertinoDatePickerMode.time
        ? DateTime(now.year, now.month, now.day, _time.hour, _time.minute)
        : _date;
    final done = await showDjlSheet<bool>(
      context: context,
      useSafeArea: true,
      backgroundColor: DjlColors.of(context).surface,
      builder: (sheet) => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Align(
            alignment: Alignment.centerRight,
            child: TextButton(
              onPressed: () => Navigator.pop(sheet, true),
              child: Text(sheet.l10n.chatUiDone),
            ),
          ),
          SizedBox(
            height: 216,
            child: CupertinoDatePicker(
              mode: mode,
              initialDateTime: picked,
              minimumDate: mode == CupertinoDatePickerMode.date
                  ? DateTime(now.year, now.month, now.day)
                  : null,
              use24hFormat: MediaQuery.alwaysUse24HourFormatOf(sheet),
              onDateTimeChanged: (value) {
                DjlHaptics.selection();
                picked = value;
              },
            ),
          ),
          SizedBox(height: MediaQuery.paddingOf(sheet).bottom),
        ],
      ),
    );
    if (done != true || !mounted) return;
    setState(() {
      _error = null;
      if (mode == CupertinoDatePickerMode.time) {
        _time = TimeOfDay.fromDateTime(picked);
      } else {
        _date = picked;
      }
    });
  }

  Widget _row(String label, Widget value) => Padding(
    padding: const EdgeInsets.symmetric(
      horizontal: DjlSpace.lg,
      vertical: DjlSpace.xs,
    ),
    child: Row(
      children: [
        Expanded(
          child: Text(
            label,
            style: Theme.of(
              context,
            ).textTheme.bodyLarge?.copyWith(fontWeight: FontWeight.w500),
          ),
        ),
        value,
      ],
    ),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final name = settings.bot.name;
    final ready = _instruction.text.trim().isNotEmpty && !_busy;
    final schedule = <Widget>[
      _row(
        l10n.botsRoutineFrequency,
        Builder(
          builder: (anchor) => BotValueChip(
            key: const Key('bots.routine.frequency'),
            label: _kindLabel(_kind),
            onTap: () => _pickKind(anchor),
          ),
        ),
      ),
      if (_kind == RoutineKind.once)
        _row(
          l10n.botsRoutineDate,
          BotValueChip(
            key: const Key('bots.routine.date'),
            label: botDate(context, _date),
            onTap: () => _pick(CupertinoDatePickerMode.date),
          ),
        ),
      if (_kind == RoutineKind.weekly)
        Padding(
          padding: const EdgeInsets.fromLTRB(
            DjlSpace.lg,
            DjlSpace.sm,
            DjlSpace.lg,
            DjlSpace.xs,
          ),
          child: Semantics(
            label: l10n.botsRoutineDay,
            child: Row(
              children: [
                // Monday first; 0 is Sunday. Each takes a seventh of the row.
                for (final day in const [1, 2, 3, 4, 5, 6, 0])
                  Expanded(
                    child: _DayChip(
                      key: Key('bots.routine.day.$day'),
                      label: botDayName(context, day, short: true),
                      selected: day == _day,
                      onTap: () => setState(() => _day = day),
                    ),
                  ),
              ],
            ),
          ),
        ),
      if (_kind != RoutineKind.every)
        _row(
          l10n.botsRoutineTime,
          BotValueChip(
            key: const Key('bots.routine.time'),
            label: botClock(context, _time),
            onTap: () => _pick(CupertinoDatePickerMode.time),
          ),
        )
      else
        _row(
          l10n.botsRoutineHours,
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                key: const Key('bots.routine.hours.less'),
                tooltip: l10n.botsRoutineFewerHours,
                onPressed: _hours > 1
                    ? () {
                        DjlHaptics.selection();
                        setState(() => _hours--);
                      }
                    : null,
                icon: const Icon(DjlIcons.minus, size: 18),
              ),
              ConstrainedBox(
                constraints: const BoxConstraints(minWidth: 28),
                child: Text(
                  '$_hours',
                  key: const Key('bots.routine.hours'),
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
              IconButton(
                key: const Key('bots.routine.hours.more'),
                tooltip: l10n.botsRoutineMoreHours,
                onPressed: _hours < 168
                    ? () {
                        DjlHaptics.selection();
                        setState(() => _hours++);
                      }
                    : null,
                icon: const Icon(DjlIcons.add, size: 18),
              ),
            ],
          ),
        ),
    ];
    return SizedBox(
      key: const Key('bots.routineForm'),
      height: MediaQuery.sizeOf(context).height * .9,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const BotGrabber(),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              DjlSpace.xs,
              0,
              DjlSpace.lg,
              DjlSpace.xs,
            ),
            // The buttons keep their words and may take up to 40% each;
            // the title gets the rest and gives way first.
            child: LayoutBuilder(
              builder: (context, box) {
                final side = box.maxWidth * .4;
                Widget label(String text) =>
                    Text(text, maxLines: 1, overflow: TextOverflow.ellipsis);
                return Row(
                  children: [
                    ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: side),
                      child: TextButton(
                        onPressed: () => Navigator.pop(context, false),
                        child: label(l10n.commonCancel),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        l10n.botsRoutineNew,
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: side),
                      child: FilledButton(
                        key: const Key('bots.routine.create'),
                        onPressed: ready ? _create : null,
                        style: FilledButton.styleFrom(
                          minimumSize: const Size(0, 40),
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                        ),
                        child: _busy
                            ? SizedBox.square(
                                dimension: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: colors.onInk,
                                ),
                              )
                            : label(
                                _confirming
                                    ? l10n.botsRoutineCreateAnyway
                                    : l10n.botsRoutineCreate,
                              ),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
          Expanded(
            child: ListView(
              padding: EdgeInsets.fromLTRB(
                DjlSpace.lg,
                DjlSpace.sm,
                DjlSpace.lg,
                MediaQuery.viewInsetsOf(context).bottom + DjlSpace.xxxl,
              ),
              children: [
                BotSectionTitle(l10n.botsRoutineIdeas),
                // One row that scrolls sideways, edge to edge.
                SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  clipBehavior: Clip.none,
                  child: Row(
                    children: [
                      for (final idea in botRoutineIdeasFor(
                        settings.details?.bot.presetId,
                      ))
                        Padding(
                          padding: const EdgeInsets.only(right: DjlSpace.sm),
                          child: _IdeaChip(
                            key: Key('bots.routine.idea.${idea.id}'),
                            label: idea.label(l10n),
                            onTap: () => unawaited(_useIdea(idea)),
                          ),
                        ),
                    ],
                  ),
                ),
                BotSectionTitle(l10n.botsRoutineWhat(name)),
                Container(
                  decoration: ShapeDecoration(
                    color: botFill(context),
                    shape: RoundedSuperellipseBorder(
                      borderRadius: BorderRadius.circular(DjlRadius.md),
                      side: botOutline(context),
                    ),
                  ),
                  padding: const EdgeInsets.symmetric(
                    horizontal: DjlSpace.lg,
                    vertical: DjlSpace.xs,
                  ),
                  child: TextField(
                    key: const Key('bots.routine.instruction'),
                    controller: _instruction,
                    autofocus: true,
                    minLines: 4,
                    maxLines: 8,
                    textCapitalization: TextCapitalization.sentences,
                    style: theme.textTheme.bodyLarge?.copyWith(height: 1.4),
                    decoration: InputDecoration(
                      hintText: l10n.botsRoutinePlaceholder,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      filled: false,
                      contentPadding: const EdgeInsets.symmetric(
                        vertical: DjlSpace.md,
                      ),
                    ),
                  ),
                ),
                BotSectionTitle(l10n.botsRoutineSchedule),
                BotGroup(children: schedule),
                Padding(
                  padding: const EdgeInsets.fromLTRB(
                    DjlSpace.xs,
                    DjlSpace.sm,
                    DjlSpace.xs,
                    0,
                  ),
                  child: Text(
                    '${l10n.botsRoutineHint(name)} ${l10n.botsRoutineClock}',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: colors.inkMuted,
                      height: 1.4,
                    ),
                  ),
                ),
                if (_fullAccess)
                  Padding(
                    padding: const EdgeInsets.only(top: DjlSpace.lg),
                    child: AnimatedContainer(
                      key: const Key('bots.routine.fullAccess'),
                      duration: DjlMotion.of(context),
                      padding: const EdgeInsets.all(DjlSpace.lg),
                      decoration: ShapeDecoration(
                        color: _confirming && !botIsLight(context)
                            ? colors.surfaceSunken
                            : botFill(context),
                        shape: RoundedSuperellipseBorder(
                          borderRadius: BorderRadius.circular(DjlRadius.md),
                          side: BorderSide(
                            color: _confirming ? colors.ink : colors.hairline,
                          ),
                        ),
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Icon(DjlIcons.warning, size: 20, color: colors.ink),
                          const SizedBox(width: DjlSpace.md),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  l10n.botsFullAccessTitle,
                                  style: theme.textTheme.bodyLarge?.copyWith(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  l10n.botsFullAccessBody(name),
                                  style: theme.textTheme.bodyMedium?.copyWith(
                                    color: colors.inkMuted,
                                    height: 1.4,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.only(top: DjlSpace.lg),
                    child: Row(
                      key: const Key('bots.routine.error'),
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(DjlIcons.error, size: 16, color: colors.ink),
                        const SizedBox(width: DjlSpace.sm),
                        Expanded(
                          child: Text(
                            _error!,
                            style: theme.textTheme.bodyMedium,
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _IdeaChip extends StatelessWidget {
  const _IdeaChip({super.key, required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    void tap() {
      DjlHaptics.selection();
      onTap();
    }

    return Semantics(
      button: true,
      label: label,
      excludeSemantics: true,
      onTap: tap,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: tap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 40),
          alignment: Alignment.center,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: ShapeDecoration(
            color: botIsLight(context) ? colors.surface : colors.surfaceSunken,
            shape: StadiumBorder(side: botOutline(context)),
          ),
          child: Text(
            label,
            maxLines: 1,
            style: Theme.of(
              context,
            ).textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
          ),
        ),
      ),
    );
  }
}

class _DayChip extends StatelessWidget {
  const _DayChip({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    void tap() {
      DjlHaptics.selection();
      onTap();
    }

    return Semantics(
      button: true,
      selected: selected,
      label: label,
      excludeSemantics: true,
      onTap: tap,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: tap,
        // A circle up to 40 pt, smaller on a narrow screen; the label
        // shrinks to fit it.
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 40),
            child: AspectRatio(
              aspectRatio: 1,
              child: AnimatedContainer(
                duration: DjlMotion.of(context, DjlMotion.fast),
                alignment: Alignment.center,
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: selected
                      ? colors.ink
                      : botIsLight(context)
                      ? colors.surface
                      : colors.surfaceSunken,
                  border: selected
                      ? null
                      : Border.fromBorderSide(botOutline(context)),
                ),
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    label,
                    maxLines: 1,
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                      color: selected ? colors.onInk : colors.ink,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
