import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../l10n/l10n.dart';
import '../../desktop/presentation/desktop_controller.dart';
import '../../desktop/presentation/desktop_model_panel.dart'
    show DesktopProviderMark;
import '../domain/rate_limits.dart';
import '../domain/usage_ring.dart';
import 'usage_line_text.dart';
import 'settings_group.dart';

/// Every AI subscription signed in on the paired computer, one glass card
/// each, as the desktop's usage popover shows them.
class UsageAccountsCard extends StatefulWidget {
  const UsageAccountsCard({super.key, required this.desktop});
  final DesktopController desktop;

  @override
  State<UsageAccountsCard> createState() => _UsageAccountsCardState();
}

class _UsageAccountsCardState extends State<UsageAccountsCard>
    with WidgetsBindingObserver {
  late int _binding;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.desktop.usage.addListener(_changed);
    _binding = widget.desktop.usage.bindingRevision;
    _refreshIfNeeded();
  }

  void _refreshIfNeeded() {
    final usage = widget.desktop.usage;
    scheduleMicrotask(() {
      if (mounted && identical(usage, widget.desktop.usage)) {
        unawaited(usage.refreshIfNeeded());
      }
    });
  }

  void _changed() {
    if (_binding == widget.desktop.usage.bindingRevision) return;
    _binding = widget.desktop.usage.bindingRevision;
    _refreshIfNeeded();
  }

  @override
  void didUpdateWidget(UsageAccountsCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.desktop.usage != widget.desktop.usage) {
      oldWidget.desktop.usage.removeListener(_changed);
      widget.desktop.usage.addListener(_changed);
      _binding = widget.desktop.usage.bindingRevision;
      _refreshIfNeeded();
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(widget.desktop.usage.refreshAfterResume());
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    widget.desktop.usage.removeListener(_changed);
    super.dispose();
  }

  Future<void> _openActions({
    required String provider,
    required String? accountId,
    required String name,
    required bool canMakeActive,
  }) async {
    final desktop = widget.desktop;
    final choice = await showDjlSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) {
        final l10n = context.l10n;
        Widget action(String value, String label) => ListTile(
          title: Text(label, style: settingsTextStyle(context, 16)),
          onTap: () => Navigator.of(context).pop(value),
        );
        return SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(8, 0, 8, 12),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                  child: Text(
                    name,
                    style: settingsTextStyle(
                      context,
                      15,
                      weight: FontWeight.w600,
                    ),
                  ),
                ),
                if (canMakeActive) action('active', l10n.usageMakeActive),
                action('signIn', l10n.usageSignInOnComputer),
              ],
            ),
          ),
        );
      },
    );
    if (!mounted) return;
    if (choice == 'active') {
      await desktop.setActiveAiAccount(provider, accountId ?? 'default');
    } else if (choice == 'signIn') {
      final opened = await desktop.openScreenOnComputer(
        'aiAccountSignIn',
        provider: provider,
        accountId: accountId,
      );
      if (opened) {
        desktop.usage.noteSignInStarted();
      } else {
        desktop.usage.report(appStrings.usageOpenOnComputerFailed);
      }
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.desktop.usage,
    builder: (context, _) {
      final usage = widget.desktop.usage;
      final colors = DjlColors.of(context);
      final l10n = context.l10n;
      final entries = usage.entries, signedOut = usage.signedOut;
      final message =
          usage.error ??
          usage.notice ??
          (entries.isEmpty && signedOut.isEmpty
              ? (usage.loading
                    ? l10n.settingsUsageLoading
                    : !usage.canRead
                    ? l10n.settingsUsageConnect
                    : l10n.settingsUsageUnavailable)
              : null);
      return SettingsGroup(
        title: l10n.settingsUsage,
        footer: l10n.usageAccountsFooter,
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (message != null)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(4, 0, 4, 10),
                    child: Text(
                      message,
                      style: settingsTextStyle(
                        context,
                        13,
                        color: colors.inkMuted,
                      ),
                    ),
                  ),
                for (var i = 0; i < entries.length; i++) ...[
                  if (i > 0) const SizedBox(height: 10),
                  _EntryCard(
                    entry: entries[i],
                    onTap: () => _openActions(
                      provider: entries[i].provider,
                      accountId: entries[i].accountId,
                      name: entries[i].name,
                      canMakeActive:
                          (entries[i].provider == 'claudeAgent' ||
                              entries[i].provider == 'codex') &&
                          entries[i].inUse == false &&
                          (entries[i].status == 'ok' || entries[i].cliSignedIn),
                    ),
                  ),
                ],
                if (signedOut.isNotEmpty) ...[
                  if (entries.isNotEmpty) const SizedBox(height: 10),
                  DjlControlSurface.card(
                    child: Column(
                      children: [
                        for (final row in signedOut)
                          _SignedOutRow(
                            key: ValueKey('usage.signedOut.${row.key}'),
                            row: row,
                            onTap: () => _openActions(
                              provider: row.provider,
                              accountId: row.accountId,
                              name: row.name,
                              canMakeActive: false,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      );
    },
  );
}

class _Pill extends StatelessWidget {
  const _Pill(this.text, {this.dot, this.solid});
  final String text;
  final Color? dot;

  /// A filled pill in this colour with white text, for a state that needs
  /// action (not signed in).
  final Color? solid;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: solid ?? (dot ?? colors.ink).withValues(alpha: .08),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (dot != null) ...[
              Container(
                width: 6,
                height: 6,
                decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
              ),
              const SizedBox(width: 5),
            ],
            Text(
              text,
              style: settingsTextStyle(
                context,
                12,
                weight: FontWeight.w500,
                color: solid != null
                    ? const Color(0xffffffff)
                    : dot ?? colors.inkMuted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

const _healthy = Color(0xff10b981);
const _warning = Color(0xfff59e0b);
const _danger = Color(0xffef4444);

/// Solid red with white text: reads clearly on white, unlike amber.
const _signedOut = Color(0xffdc2626);

class _EntryCard extends StatelessWidget {
  const _EntryCard({required this.entry, required this.onTap});
  final UsageRingEntry entry;
  final VoidCallback onTap;

  String? _statusPill(BuildContext context) {
    final l10n = context.l10n;
    return switch (entry.status) {
      'needs-auth' =>
        entry.cliSignedIn
            ? l10n.usageStatusSignedIn
            : l10n.usageStatusNotSignedIn,
      'unsupported' => l10n.usageStatusUnsupported,
      'error' => l10n.usageStatusUnavailable,
      _ => entry.planName,
    };
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final l10n = context.l10n;
    final pill = _statusPill(context);
    final now = DateTime.now();
    final extra =
        entry.rows.isNotEmpty ||
        entry.usageLines.isNotEmpty ||
        entry.credits != null;
    return DjlControlSurface.card(
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  DesktopProviderMark(
                    provider: entry.provider,
                    label: entry.name,
                    color: colors.ink,
                    size: 18,
                  ),
                  const SizedBox(width: 10),
                  Flexible(
                    child: Text(
                      entry.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: settingsTextStyle(
                        context,
                        15,
                        weight: FontWeight.w600,
                        color: colors.ink,
                      ),
                    ),
                  ),
                  if (entry.inUse == true) ...[
                    const SizedBox(width: 8),
                    _Pill(l10n.usageInUse, dot: _healthy),
                  ],
                  const Spacer(),
                  if (pill != null) ...[const SizedBox(width: 8), _Pill(pill)],
                ],
              ),
              for (final row in entry.rows) ...[
                const SizedBox(height: 12),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.baseline,
                  textBaseline: TextBaseline.alphabetic,
                  children: [
                    Text(
                      row.label,
                      style: settingsTextStyle(
                        context,
                        14,
                        weight: FontWeight.w600,
                        color: colors.ink,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        l10n.settingsUsageLeft(row.remainingPercent),
                        style: settingsTextStyle(
                          context,
                          13,
                          color: colors.inkMuted,
                        ),
                      ),
                    ),
                    if (row.resetsAt case final reset?)
                      Flexible(
                        child: Text(
                          usageResetCountdown(reset, now: now),
                          textAlign: TextAlign.right,
                          style: settingsTextStyle(
                            context,
                            12,
                            color: colors.inkMuted,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 6),
                ExcludeSemantics(
                  child: LinearProgressIndicator(
                    value: row.remainingPercent.clamp(0, 100) / 100,
                    minHeight: 6,
                    borderRadius: BorderRadius.circular(6),
                    color: switch (row.tone) {
                      UsageTone.healthy => _healthy,
                      UsageTone.warning => _warning,
                      UsageTone.danger => _danger,
                    },
                    backgroundColor: DjlColors.of(context).tint(.08),
                  ),
                ),
              ],
              for (final line in entry.usageLines) ...[
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        usageLineText(context.l10n, line.label),
                        style: settingsTextStyle(
                          context,
                          14,
                          weight: FontWeight.w600,
                          color: colors.ink,
                        ),
                      ),
                    ),
                    Text(
                      usageLineText(context.l10n, line.value),
                      style: settingsTextStyle(
                        context,
                        13,
                        color: colors.inkMuted,
                      ),
                    ),
                  ],
                ),
                if (line.subtitle case final subtitle?)
                  Text(
                    usageLineText(context.l10n, subtitle),
                    style: settingsTextStyle(
                      context,
                      12,
                      color: colors.inkMuted,
                    ),
                  ),
              ],
              if (entry.credits case final credits?) ...[
                const SizedBox(height: 8),
                Text(
                  l10n.usageCredits(credits),
                  style: settingsTextStyle(context, 13, color: colors.inkMuted),
                ),
              ],
              if (entry.status == 'ok' && !extra) ...[
                const SizedBox(height: 6),
                Text(
                  l10n.usageNoLimitData,
                  style: settingsTextStyle(context, 13, color: colors.inkMuted),
                ),
              ],
              if (entry.source case final source?) ...[
                const SizedBox(height: 8),
                Text(
                  l10n.usageSource(source),
                  style: settingsTextStyle(context, 11, color: colors.inkMuted),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _SignedOutRow extends StatelessWidget {
  const _SignedOutRow({super.key, required this.row, required this.onTap});
  final UsageSignedOutRow row;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            DesktopProviderMark(
              provider: row.provider,
              label: row.name,
              color: colors.ink,
              size: 18,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                row.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: settingsTextStyle(
                  context,
                  15,
                  weight: FontWeight.w600,
                  color: colors.ink,
                ),
              ),
            ),
            _Pill(context.l10n.usageStatusNotSignedIn, solid: _signedOut),
          ],
        ),
      ),
    );
  }
}
