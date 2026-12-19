import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';
import '../../groups/presentation/agent_avatar.dart'
    show colourAgentMarks, knownAgentMarks;
import '../../pairing/data/pairing_repository.dart';
import '../domain/desktop_attention.dart';
import '../domain/desktop_overview.dart'
    show desktopConversationFolder, desktopThreadTime;
import '../domain/thread_local_state.dart';
import 'desktop_thread_time.dart';

/// Which chats the home's inbox shows.
enum DesktopInboxFilter { all, needsYou, running, review }

/// Where a chat stands, for its badge in the inbox.
enum DesktopInboxStatus { idle, running, needsYou, review }

/// Simple says what happens in plain words; Detailed adds the folder and the
/// agent's own words, in code type.
enum DesktopInboxView { simple, detailed }

/// One chat in the inbox: the chat, where it stands and, when something
/// waits on it, what.
class DesktopInboxRow {
  const DesktopInboxRow(this.thread, this.status, {this.waiting});
  final RemoteJson thread;
  final DesktopInboxStatus status;
  final DesktopAttentionItem? waiting;
  String get id => thread['id'] as String;

  /// The agent on the chat now, for its logo.
  String? get provider => threadProviders(thread).lastOrNull;
}

/// The chats as the inbox shows them, most recent first ([threads] keeps
/// that order). Something waiting on you outranks a run in progress, which
/// outranks a finished run to review.
List<DesktopInboxRow> desktopInboxRows(
  List<RemoteJson> threads, {
  required Set<String> running,
  required List<DesktopAttentionItem> attention,
}) {
  final needs = <String, DesktopAttentionItem>{};
  final review = <String, DesktopAttentionItem>{};
  for (final item in attention) {
    final into = item.section == DesktopAttentionSection.needsYou
        ? needs
        : review;
    into.putIfAbsent(item.target.thread, () => item);
  }
  return [
    for (final thread in threads)
      if (thread['id'] case final String id)
        needs[id] != null
            ? DesktopInboxRow(
                thread,
                DesktopInboxStatus.needsYou,
                waiting: needs[id],
              )
            : running.contains(id)
            ? DesktopInboxRow(thread, DesktopInboxStatus.running)
            : review[id] != null
            ? DesktopInboxRow(
                thread,
                DesktopInboxStatus.review,
                waiting: review[id],
              )
            : DesktopInboxRow(thread, DesktopInboxStatus.idle),
  ];
}

bool desktopInboxShows(DesktopInboxFilter filter, DesktopInboxRow row) =>
    switch (filter) {
      DesktopInboxFilter.all => true,
      DesktopInboxFilter.needsYou => row.status == DesktopInboxStatus.needsYou,
      DesktopInboxFilter.running => row.status == DesktopInboxStatus.running,
      DesktopInboxFilter.review => row.status == DesktopInboxStatus.review,
    };

/// An agent's name as people say it, for "Ask Claude to…".
String desktopAgentName(String? provider) => switch (provider) {
  'claudeAgent' => 'Claude',
  'codex' => 'Codex',
  'gemini' => 'Gemini',
  'kimi' => 'Kimi',
  'qwen' => 'Qwen',
  'cursor' => 'Cursor',
  'grok' => 'Grok',
  'copilot' => 'Copilot',
  'opencode' => 'OpenCode',
  'iflow' => 'iFlow',
  'codebuddy' => 'CodeBuddy',
  'pi' => 'Pi',
  'droid' => 'Droid',
  'kilo' => 'Kilo',
  'muse' => 'Muse',
  _ => 'DJL',
};

/// The one colour each state wears: orange waits on you, blue works, green
/// is ready to check. Everything else stays black and white.
class DesktopInboxTone {
  const DesktopInboxTone(this.solid, this.tint, this.text);
  final Color solid, tint, text;

  static DesktopInboxTone? of(BuildContext context, DesktopInboxStatus s) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    DesktopInboxTone tone(int solid, int tint, int text, int darkText) =>
        DesktopInboxTone(
          Color(solid),
          dark ? Color(solid).withValues(alpha: .2) : Color(tint),
          Color(dark ? darkText : text),
        );
    return switch (s) {
      DesktopInboxStatus.needsYou => tone(
        0xffea580c,
        0xfffff1e7,
        0xffc2410c,
        0xfffdba74,
      ),
      DesktopInboxStatus.running => tone(
        0xff2563eb,
        0xffeaf1ff,
        0xff1d4ed8,
        0xff93b4fd,
      ),
      DesktopInboxStatus.review => tone(
        0xff16a34a,
        0xffe8f7ee,
        0xff15803d,
        0xff86efac,
      ),
      DesktopInboxStatus.idle => null,
    };
  }
}

/// An agent's real logo, or a neutral letter for one without a mark.
class DesktopAgentLogo extends StatelessWidget {
  const DesktopAgentLogo({super.key, required this.provider, this.size = 20});
  final String? provider;
  final double size;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final p = provider;
    if (p != null && knownAgentMarks.contains(p)) {
      return SvgPicture.asset(
        'assets/agents/$p.svg',
        width: size,
        height: size,
        excludeFromSemantics: true,
        colorFilter: colourAgentMarks.contains(p)
            ? null
            : ColorFilter.mode(colors.ink, BlendMode.srcIn),
      );
    }
    // No agent chosen yet: DJL's own mark.
    if (p == null) {
      return Image.asset(
        'assets/djl-logo.png',
        width: size,
        height: size,
        excludeFromSemantics: true,
        color: Theme.of(context).brightness == Brightness.dark
            ? colors.ink
            : null,
      );
    }
    return Text(
      desktopAgentName(p).characters.first,
      textScaler: TextScaler.noScaling,
      style: TextStyle(
        fontSize: size * .8,
        fontWeight: FontWeight.w700,
        color: colors.ink,
      ),
    );
  }
}

/// The soft ground behind an agent's logo: its brand's own light tint for the
/// colour marks, grey for the rest.
Color desktopAgentTint(BuildContext context, String? provider) {
  if (Theme.of(context).brightness == Brightness.dark) {
    return DjlColors.of(context).surfaceSunken;
  }
  return switch (provider) {
    'claudeAgent' => const Color(0xfffbefe9),
    'gemini' => const Color(0xffedf2fd),
    _ => const Color(0xfff3f3f1),
  };
}

/// A few agents' logos, overlapping, for a group of chats.
class DesktopAgentStack extends StatelessWidget {
  const DesktopAgentStack({super.key, required this.providers, this.size = 30});
  final List<String?> providers;
  final double size;

  @override
  Widget build(BuildContext context) {
    final shown = providers.take(5).toList();
    if (shown.isEmpty) return const SizedBox.shrink();
    final ring = Theme.of(context).scaffoldBackgroundColor;
    final step = size * .72;
    return ExcludeSemantics(
      child: SizedBox(
        width: step * (shown.length - 1) + size,
        height: size,
        child: Stack(
          children: [
            for (final (i, p) in shown.indexed)
              Positioned(
                left: step * i,
                child: Container(
                  width: size,
                  height: size,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: desktopAgentTint(context, p),
                    borderRadius: BorderRadius.circular(size * .3),
                    border: Border.all(color: ring, width: 2),
                  ),
                  child: DesktopAgentLogo(provider: p, size: size * .5),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// The big title of the Chats home and the Simple / Detailed switch.
class DesktopChatsTitle extends StatelessWidget {
  const DesktopChatsTitle({
    super.key,
    required this.view,
    required this.onView,
  });
  final DesktopInboxView view;
  final ValueChanged<DesktopInboxView> onView;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final l10n = context.l10n;
    final text = Theme.of(context).textTheme;
    Widget option(DesktopInboxView value, String label) {
      final on = value == view;
      return Semantics(
        button: true,
        selected: on,
        child: GestureDetector(
          key: Key('home.view.${value.name}'),
          behavior: HitTestBehavior.opaque,
          onTap: () {
            if (on) return;
            DjlHaptics.tap();
            onView(value);
          },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOutCubic,
            constraints: const BoxConstraints(minHeight: 36),
            padding: const EdgeInsets.symmetric(horizontal: 13),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: on ? colors.surface : Colors.transparent,
              borderRadius: BorderRadius.circular(DjlRadius.pill),
              boxShadow: on
                  ? [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: .08),
                        blurRadius: 6,
                        offset: const Offset(0, 1),
                      ),
                    ]
                  : null,
            ),
            child: Text(
              label,
              style: text.labelLarge!.copyWith(
                fontSize: 14,
                fontWeight: on ? FontWeight.w700 : FontWeight.w500,
                color: colors.ink,
              ),
            ),
          ),
        ),
      );
    }

    // At large text the switch moves under the title instead of off screen.
    return Wrap(
      alignment: WrapAlignment.spaceBetween,
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 10,
      runSpacing: 10,
      children: [
        Semantics(
          header: true,
          child: Text(
            l10n.homeTabChats,
            style: text.headlineMedium!.copyWith(
              fontSize: 34,
              height: 1.1,
              fontWeight: FontWeight.w700,
              letterSpacing: -1.4,
            ),
          ),
        ),
        MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.2,
          child: Container(
            padding: const EdgeInsets.all(3),
            decoration: BoxDecoration(
              color: DjlColors.of(context).tint(.08),
              borderRadius: BorderRadius.circular(DjlRadius.pill),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                option(DesktopInboxView.simple, l10n.chatsViewSimple),
                option(DesktopInboxView.detailed, l10n.chatsViewDetailed),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// All, Your turn, Working and To check, each a tile with its count.
class DesktopInboxFilters extends StatelessWidget {
  const DesktopInboxFilters({
    super.key,
    required this.rows,
    required this.filter,
    required this.onFilter,
  });
  final List<DesktopInboxRow> rows;
  final DesktopInboxFilter filter;
  final ValueChanged<DesktopInboxFilter> onFilter;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final l10n = context.l10n;
    final text = Theme.of(context).textTheme;
    Widget cell(DesktopInboxFilter value) {
      final on = value == filter;
      final count = rows.where((row) => desktopInboxShows(value, row)).length;
      final tone = DesktopInboxTone.of(context, switch (value) {
        DesktopInboxFilter.all => DesktopInboxStatus.idle,
        DesktopInboxFilter.needsYou => DesktopInboxStatus.needsYou,
        DesktopInboxFilter.running => DesktopInboxStatus.running,
        DesktopInboxFilter.review => DesktopInboxStatus.review,
      });
      final label = switch (value) {
        DesktopInboxFilter.all => l10n.chatsFilterAll,
        DesktopInboxFilter.needsYou => l10n.chatsFilterYourTurn,
        DesktopInboxFilter.running => l10n.chatsFilterWorking,
        DesktopInboxFilter.review => l10n.chatsFilterToCheck,
      };
      final bg = on
          ? (tone?.solid ?? colors.ink)
          : (tone?.tint ?? colors.tint(.08));
      final fg = on ? Colors.white : (tone?.text ?? colors.ink);
      return Expanded(
        child: Semantics(
          button: true,
          selected: on,
          label: '$label, $count',
          excludeSemantics: true,
          child: GestureDetector(
            key: Key('home.filter.${value.name}'),
            behavior: HitTestBehavior.opaque,
            onTap: () {
              if (on) return;
              DjlHaptics.tap();
              onFilter(value);
            },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              constraints: const BoxConstraints(minHeight: 66),
              padding: const EdgeInsets.fromLTRB(10, 8, 8, 9),
              decoration: BoxDecoration(
                color: bg,
                borderRadius: BorderRadius.circular(18),
              ),
              child: Stack(
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '$count',
                        style: text.headlineSmall!.copyWith(
                          fontSize: 26,
                          height: 1.05,
                          fontWeight: FontWeight.w700,
                          letterSpacing: -0.8,
                          color: on && tone == null ? colors.onInk : fg,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: text.labelMedium!.copyWith(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: on && tone == null ? colors.onInk : fg,
                        ),
                      ),
                    ],
                  ),
                  if (count > 0 && value == DesktopInboxFilter.needsYou)
                    Positioned(
                      top: 4,
                      right: 2,
                      child: _Pulse(color: on ? Colors.white : tone!.solid),
                    ),
                  if (count > 0 && value == DesktopInboxFilter.running)
                    Positioned(
                      top: 2,
                      right: 0,
                      child: _Spinner(
                        color: on ? Colors.white : tone!.solid,
                        size: 14,
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Row(
      children: [
        for (final (i, value) in DesktopInboxFilter.values.indexed) ...[
          if (i > 0) const SizedBox(width: 7),
          cell(value),
        ],
      ],
    );
  }
}

/// A group's heading: its name and the logos of the agents in it.
class DesktopInboxHeading extends StatelessWidget {
  const DesktopInboxHeading({
    super.key,
    required this.label,
    this.providers = const [],
  });
  final String label;
  final List<String?> providers;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 18, bottom: 8),
    child: Row(
      children: [
        Semantics(
          header: true,
          child: Text(
            label,
            style: Theme.of(context).textTheme.titleSmall!.copyWith(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              letterSpacing: -0.2,
            ),
          ),
        ),
        const SizedBox(width: 10),
        DesktopAgentStack(providers: providers, size: 26),
      ],
    ),
  );
}

/// One chat in the inbox: the agent's logo with a badge for where it stands,
/// the title, a plain line, and what to do next right in the row.
class DesktopInboxTile extends StatelessWidget {
  const DesktopInboxTile({
    super.key,
    required this.row,
    required this.onOpen,
    this.view = DesktopInboxView.simple,
    this.onApprove,
    this.projectlessRoots = const [],
  });
  final DesktopInboxRow row;
  final VoidCallback onOpen;
  final DesktopInboxView view;

  /// Approves the waiting request from the list; null when it needs the chat.
  final VoidCallback? onApprove;
  final List<String> projectlessRoots;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final text = Theme.of(context).textTheme;
    final l10n = context.l10n;
    final thread = row.thread;
    final detailed = view == DesktopInboxView.detailed;
    final tone = DesktopInboxTone.of(context, row.status);
    final agent = desktopAgentName(row.provider);
    final folder = desktopConversationFolder(
      thread,
      projectlessRoots: projectlessRoots,
    );
    final time = desktopThreadTime(thread);
    final summary = row.waiting?.summary;
    final line = switch (row.status) {
      DesktopInboxStatus.needsYou => summary,
      DesktopInboxStatus.running => l10n.chatsAgentWorking(agent),
      DesktopInboxStatus.review => summary ?? folder,
      DesktopInboxStatus.idle => folder,
    };
    final mono = text.bodySmall!.copyWith(
      fontFamily: 'GeistMono',
      fontSize: 12.5,
      height: 1.35,
      color: colors.inkMuted,
    );
    final approval = row.waiting?.kind == DesktopAttentionKind.approval;

    Widget pill(String label, {required bool strong, VoidCallback? onTap}) =>
        Semantics(
          button: true,
          child: Material(
            color: strong ? tone!.solid : tone!.tint,
            shape: const StadiumBorder(),
            child: InkWell(
              customBorder: const StadiumBorder(),
              onTap: onTap,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 44),
                child: Padding(
                  padding: EdgeInsets.fromLTRB(strong ? 16 : 18, 0, 18, 0),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (strong) ...[
                        const Icon(
                          DjlIcons.check,
                          size: 18,
                          color: Colors.white,
                        ),
                        const SizedBox(width: 7),
                      ],
                      Text(
                        label,
                        style: text.labelLarge!.copyWith(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: strong ? Colors.white : tone.text,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );

    final extra = <Widget>[
      if (detailed && folder != null) ...[
        const SizedBox(height: 3),
        Text(folder, maxLines: 1, overflow: TextOverflow.ellipsis, style: mono),
      ],
      if (row.status == DesktopInboxStatus.needsYou) ...[
        if (detailed && summary != null) ...[
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(11, 8, 11, 8),
            decoration: BoxDecoration(
              color: tone!.tint,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: tone.solid.withValues(alpha: .5)),
            ),
            child: Text(
              approval ? '\$ $summary' : summary,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: mono.copyWith(color: colors.ink),
            ),
          ),
        ],
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (approval && onApprove != null)
              pill(
                l10n.chatsApprove,
                strong: true,
                onTap: () {
                  DjlHaptics.success();
                  onApprove!();
                },
              ),
            pill(
              approval && onApprove != null
                  ? l10n.chatsAskWhy
                  : l10n.chatsOpenChat,
              strong: !(approval && onApprove != null),
              onTap: () {
                DjlHaptics.tap();
                onOpen();
              },
            ),
          ],
        ),
      ],
      if (row.status == DesktopInboxStatus.running) ...[
        const SizedBox(height: 9),
        if (detailed)
          Row(
            children: [
              _Spinner(color: tone!.solid, size: 12),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  l10n.chatsAgentWorking(agent),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: mono.copyWith(color: tone.text),
                ),
              ),
            ],
          )
        else
          _WorkingBar(color: tone!.solid, track: tone.tint),
      ],
      if (row.status == DesktopInboxStatus.review) ...[
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.fromLTRB(8, 3, 10, 3),
          decoration: BoxDecoration(
            color: tone!.tint,
            borderRadius: BorderRadius.circular(DjlRadius.pill),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(DjlIcons.check, size: 13, color: tone.text),
              const SizedBox(width: 4),
              Text(
                l10n.chatsReady,
                style: text.labelSmall!.copyWith(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: tone.text,
                ),
              ),
            ],
          ),
        ),
      ],
    ];

    return Semantics(
      container: true,
      child: InkWell(
        key: Key('home.thread.${row.id}'),
        onTap: () {
          DjlHaptics.tap();
          onOpen();
        },
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 14),
          decoration: BoxDecoration(
            border: Border(top: BorderSide(color: colors.hairline)),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _Avatar(provider: row.provider, status: row.status, tone: tone),
              const SizedBox(width: 13),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Expanded(
                          child: Text(
                            threadTitle(thread),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: text.bodyLarge!.copyWith(
                              fontSize: 16.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: -0.3,
                            ),
                          ),
                        ),
                        // At very large text the title needs the whole row.
                        if (time != null &&
                            MediaQuery.textScalerOf(context).scale(1) <=
                                1.5) ...[
                          const SizedBox(width: 8),
                          Text(
                            desktopThreadTimeLabel(context, time),
                            style: text.bodySmall!.copyWith(
                              fontSize: 13,
                              color: colors.inkMuted,
                              fontFeatures: const [
                                FontFeature.tabularFigures(),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                    // Detailed says these in code type below instead.
                    if (line != null &&
                        !(detailed &&
                            (line == folder ||
                                row.status == DesktopInboxStatus.running ||
                                row.status == DesktopInboxStatus.needsYou &&
                                    summary != null))) ...[
                      const SizedBox(height: 2),
                      Text(
                        line,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: text.bodyMedium!.copyWith(
                          fontSize: 14.5,
                          color: colors.inkMuted,
                        ),
                      ),
                    ],
                    ...extra,
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Avatar extends StatelessWidget {
  const _Avatar({required this.provider, required this.status, this.tone});
  final String? provider;
  final DesktopInboxStatus status;
  final DesktopInboxTone? tone;

  @override
  Widget build(BuildContext context) {
    final ring = Theme.of(context).scaffoldBackgroundColor;
    final t = tone;
    return SizedBox(
      width: 48,
      height: 48,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: desktopAgentTint(context, provider),
              borderRadius: BorderRadius.circular(14),
            ),
            child: DesktopAgentLogo(provider: provider, size: 24),
          ),
          if (t != null)
            Positioned(
              right: 0,
              bottom: 0,
              child: Container(
                width: 21,
                height: 21,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: t.solid,
                  borderRadius: BorderRadius.circular(7),
                  border: Border.all(color: ring, width: 2),
                ),
                child: switch (status) {
                  DesktopInboxStatus.needsYou => const Text(
                    '!',
                    textScaler: TextScaler.noScaling,
                    style: TextStyle(
                      fontSize: 12,
                      height: 1,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                  DesktopInboxStatus.running => const _Spinner(
                    color: Colors.white,
                    size: 10,
                  ),
                  _ => const Icon(
                    DjlIcons.check,
                    size: 12,
                    color: Colors.white,
                  ),
                },
              ),
            ),
        ],
      ),
    );
  }
}

/// The card under the chats in progress that folds away the finished ones.
class DesktopInboxFinished extends StatelessWidget {
  const DesktopInboxFinished({
    super.key,
    required this.count,
    required this.providers,
    required this.open,
    required this.onToggle,
  });
  final int count;
  final List<String?> providers;
  final bool open;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final tone = DesktopInboxTone.of(context, DesktopInboxStatus.review)!;
    return Padding(
      padding: const EdgeInsets.only(top: 12, bottom: 4),
      child: Semantics(
        button: true,
        expanded: open,
        child: Material(
          color: tone.tint,
          borderRadius: BorderRadius.circular(20),
          child: InkWell(
            key: const Key('home.finished'),
            borderRadius: BorderRadius.circular(20),
            onTap: () {
              DjlHaptics.tap();
              onToggle();
            },
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 56),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(14, 8, 12, 8),
                child: Row(
                  children: [
                    Container(
                      width: 22,
                      height: 22,
                      decoration: BoxDecoration(
                        color: tone.solid,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        DjlIcons.check,
                        size: 14,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        context.l10n.chatsFinished(count),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.labelLarge!.copyWith(
                          fontSize: 15.5,
                          fontWeight: FontWeight.w700,
                          color: tone.text,
                        ),
                      ),
                    ),
                    DesktopAgentStack(providers: providers, size: 28),
                    const SizedBox(width: 8),
                    AnimatedRotation(
                      turns: open ? .25 : 0,
                      duration: const Duration(milliseconds: 200),
                      child: Icon(
                        DjlIcons.chevronRight,
                        size: 18,
                        color: tone.text,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

bool _still(BuildContext context) =>
    MediaQuery.maybeDisableAnimationsOf(context) ?? false;

/// Moves a few times when it appears, then rests, so the home does not keep
/// repainting (or the battery draining) while agents work for an hour.
const _cycles = 4;

/// A small turning arc; it rests after a few turns and under Reduce Motion.
class _Spinner extends StatefulWidget {
  const _Spinner({required this.color, required this.size});
  final Color color;
  final double size;

  @override
  State<_Spinner> createState() => _SpinnerState();
}

class _SpinnerState extends State<_Spinner>
    with SingleTickerProviderStateMixin {
  late final _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _still(context) ? _c.stop() : _c.repeat(count: _cycles * 2);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: widget.size,
    child: RepaintBoundary(
      child: RotationTransition(
        turns: _c,
        child: CircularProgressIndicator(
          value: .7,
          strokeWidth: widget.size < 12 ? 1.8 : 2,
          strokeCap: StrokeCap.round,
          color: widget.color,
          backgroundColor: widget.color.withValues(alpha: .25),
        ),
      ),
    ),
  );
}

/// A dot that breathes, for something waiting on you.
class _Pulse extends StatefulWidget {
  const _Pulse({required this.color});
  final Color color;

  @override
  State<_Pulse> createState() => _PulseState();
}

class _PulseState extends State<_Pulse> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _still(context) ? _c.stop() : _c.repeat(count: _cycles);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: AnimatedBuilder(
      animation: _c,
      builder: (context, _) => Container(
        width: 9,
        height: 9,
        decoration: BoxDecoration(
          color: widget.color,
          shape: BoxShape.circle,
          boxShadow: [
            BoxShadow(
              color: widget.color.withValues(alpha: .45 * (1 - _c.value)),
              spreadRadius: 7 * _c.value,
            ),
          ],
        ),
      ),
    ),
  );
}

/// A bar with light running across it: the agent is at work. There is no
/// real progress to show, so it never pretends to fill.
class _WorkingBar extends StatefulWidget {
  const _WorkingBar({required this.color, required this.track});
  final Color color, track;

  @override
  State<_WorkingBar> createState() => _WorkingBarState();
}

class _WorkingBarState extends State<_WorkingBar>
    with SingleTickerProviderStateMixin {
  late final _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1800),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _still(context) ? _c.stop() : _c.repeat(count: _cycles);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: ClipRRect(
      borderRadius: BorderRadius.circular(3),
      child: SizedBox(
        height: 6,
        child: LayoutBuilder(
          builder: (context, box) => AnimatedBuilder(
            animation: _c,
            builder: (context, _) {
              final w = box.maxWidth * .38;
              final t = Curves.easeInOut.transform(_c.value);
              // At rest the light sits at the start of the bar.
              final left = _c.isAnimating ? -w + (box.maxWidth + w) * t : 0.0;
              return Stack(
                children: [
                  Container(color: widget.track),
                  Positioned(
                    left: left,
                    width: math.max(w, 24),
                    top: 0,
                    bottom: 0,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(3),
                        gradient: LinearGradient(
                          colors: [
                            widget.color.withValues(alpha: .5),
                            widget.color,
                            widget.color.withValues(alpha: .5),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    ),
  );
}

/// The line under the filters when a filter shows nothing.
class DesktopInboxEmpty extends StatelessWidget {
  const DesktopInboxEmpty({super.key, required this.filter});
  final DesktopInboxFilter filter;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 40),
    child: Text(
      switch (filter) {
        DesktopInboxFilter.running => context.l10n.chatsEmptyRunning,
        DesktopInboxFilter.review => context.l10n.chatsEmptyToCheck,
        _ => context.l10n.chatsEmptyNeedsYou,
      },
      textAlign: TextAlign.center,
      style: Theme.of(
        context,
      ).textTheme.bodyMedium!.copyWith(color: DjlColors.of(context).inkMuted),
    ),
  );
}

/// The home before the first chat: the question, the composer in the middle
/// of the page and a few things to try.
class DesktopChatStarters extends StatelessWidget {
  const DesktopChatStarters({
    super.key,
    required this.composer,
    required this.onStarter,
  });

  /// The home's composer, which grows into the new chat's on a tap.
  final Widget composer;
  final ValueChanged<String>? onStarter;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final text = Theme.of(context).textTheme;
    final l10n = context.l10n;
    final starters = [
      l10n.chatsStarterTests,
      l10n.chatsStarterChanges,
      l10n.chatsStarterExplain,
      l10n.chatsStarterReleaseNotes,
    ];
    Widget card(int i) => Expanded(
      // Dimmed until the computer is ready to start a chat.
      child: AnimatedOpacity(
        opacity: onStarter == null ? .5 : 1,
        duration: const Duration(milliseconds: 200),
        child: Semantics(
          button: true,
          enabled: onStarter != null,
          child: Material(
            color: colors.surfaceRaised,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(20),
              side: BorderSide(color: colors.hairline),
            ),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              key: Key('home.starter.$i'),
              onTap: onStarter == null
                  ? null
                  : () {
                      DjlHaptics.tap();
                      onStarter!(starters[i]);
                    },
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 92),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Align(
                    alignment: Alignment.topLeft,
                    child: Text(
                      starters[i],
                      style: text.bodyMedium!.copyWith(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w500,
                        height: 1.3,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return Column(
      key: const Key('home.starters'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SizedBox(height: 24),
        Icon(DjlIcons.chats, size: 36, color: colors.ink),
        const SizedBox(height: 12),
        Text(
          l10n.chatUiEmptyGeneralTitle,
          textAlign: TextAlign.center,
          style: text.headlineSmall!.copyWith(
            fontSize: 25,
            fontWeight: FontWeight.w600,
            letterSpacing: -0.6,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          l10n.chatUiEncryptedCaption,
          textAlign: TextAlign.center,
          style: text.bodySmall!.copyWith(fontSize: 13, color: colors.inkMuted),
        ),
        const SizedBox(height: 22),
        composer,
        const SizedBox(height: 22),
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 10),
          child: Semantics(
            header: true,
            child: Text(
              l10n.chatsStartersTitle,
              style: text.titleSmall!.copyWith(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: colors.inkMuted,
              ),
            ),
          ),
        ),
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [card(0), const SizedBox(width: 10), card(1)],
          ),
        ),
        const SizedBox(height: 10),
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [card(2), const SizedBox(width: 10), card(3)],
          ),
        ),
      ],
    );
  }
}
