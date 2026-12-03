import 'package:flutter/material.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../l10n/l10n.dart';
import '../../desktop/data/remote_transport.dart';
import '../data/bots_repository.dart';
import 'bot_avatar.dart';
import 'bot_sheet_parts.dart';
import 'bot_templates.dart';
import 'bots_controller.dart';

/// New bot from a template, as on the computer: pick one, then see the
/// plugins it works best with (connected on the computer, or a button that
/// opens it there) and keep or drop its routines. A new bot acts on its own,
/// so routines need the same two-tap full-access consent as the routine form.
class NewBotSheet extends StatefulWidget {
  const NewBotSheet({super.key, required this.controller});
  final BotsController controller;

  /// Shows the sheet and says when the bot is made; the new bot, if any.
  static Future<Bot?> show(
    BuildContext context,
    BotsController controller,
  ) async {
    final messenger = ScaffoldMessenger.maybeOf(context);
    final l10n = context.l10n;
    final created = await showDjlSheet<BotCreated>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: DjlColors.of(context).surface,
      builder: (_) => NewBotSheet(controller: controller),
    );
    if (created == null) return null;
    final failed = created.failedRoutines.length;
    messenger
      ?..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            failed > 0
                ? l10n.botsNewBotRoutinesFailed(failed)
                : l10n.botsNewBotCreated(created.bot.name),
          ),
        ),
      );
    return created.bot;
  }

  @override
  State<NewBotSheet> createState() => _NewBotSheetState();
}

class _NewBotSheetState extends State<NewBotSheet> {
  List<BotTemplate>? _templates;
  String? _loadError, _error, _pluginNote;
  BotTemplate? _picked;

  /// The picked template's routines still checked.
  Set<String> _routines = {};
  bool _confirming = false, _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loadError = null);
    try {
      final templates = await widget.controller.templates();
      if (mounted) setState(() => _templates = templates);
    } catch (failure) {
      if (mounted) setState(() => _loadError = BotsController.message(failure));
    }
  }

  void _pick(BotTemplate? template) {
    DjlHaptics.selection();
    setState(() {
      _picked = template;
      // Every suggested routine starts checked, as on the computer.
      _routines = {...?template?.routines};
      _confirming = false;
      _error = _pluginNote = null;
    });
  }

  void _toggle(String routineId) {
    DjlHaptics.selection();
    setState(() {
      if (!_routines.remove(routineId)) _routines.add(routineId);
      // The warning covers what was checked when it was shown.
      _confirming = false;
    });
  }

  Future<void> _connect(BotTemplatePlugin plugin) async {
    DjlHaptics.tap();
    final l10n = context.l10n;
    String note;
    try {
      note = await widget.controller.openPlugin(plugin.id)
          ? l10n.botsNewBotConnectOpened
          : l10n.botsNewBotConnectNoDesktop;
    } catch (failure) {
      note = BotsController.message(failure);
    }
    if (mounted) setState(() => _pluginNote = note);
  }

  Future<void> _create() async {
    final template = _picked;
    if (template == null || _busy) return;
    final l10n = context.l10n;
    final text = botTemplateText(l10n, template.id)!;
    final routines = {
      for (final id in template.routines)
        if (_routines.contains(id))
          id: botTemplateRoutineText(l10n, template.id, id)?.name ?? '',
    };
    if (routines.isNotEmpty && !_confirming) {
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
      final created = await widget.controller.create(
        templateId: template.id,
        language: Localizations.localeOf(context).toLanguageTag(),
        name: text.name,
        description: text.description,
        starters: text.starters,
        routines: routines,
        confirmFullAccess: routines.isNotEmpty,
      );
      DjlHaptics.success();
      if (mounted) Navigator.pop(context, created);
    } catch (failure) {
      if (!mounted) return;
      DjlHaptics.warning();
      final consent =
          failure is RemoteRpcException &&
          failure.message == 'confirm-full-access';
      setState(() {
        _busy = false;
        if (consent) {
          _confirming = true;
        } else {
          _error = BotsController.message(failure);
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final picked = _picked;
    final text = picked == null ? null : botTemplateText(l10n, picked.id);
    return SizedBox(
      key: const Key('bots.newBot'),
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
                        onPressed: picked == null
                            ? () => Navigator.pop(context)
                            : _busy
                            ? null
                            : () => _pick(null),
                        child: label(
                          picked == null
                              ? l10n.commonCancel
                              : l10n.botsNewBotBack,
                        ),
                      ),
                    ),
                    Expanded(
                      child: Text(
                        text?.name ?? l10n.botsNewBot,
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
                      child: picked == null
                          // Keeps the title centred.
                          ? const SizedBox(width: 64)
                          : FilledButton(
                              key: const Key('bots.new.create'),
                              onPressed: _busy ? null : _create,
                              style: FilledButton.styleFrom(
                                minimumSize: const Size(0, 40),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 16,
                                ),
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
                                          : l10n.botsNewBotCreate,
                                    ),
                            ),
                    ),
                  ],
                );
              },
            ),
          ),
          Expanded(
            child: picked == null || text == null
                ? _templateList(context)
                : _review(context, picked, text),
          ),
        ],
      ),
    );
  }

  Widget _templateList(BuildContext context) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final templates = _templates;
    if (templates == null) {
      return Center(
        child: _loadError == null
            ? const SizedBox.square(
                dimension: 20,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : Padding(
                padding: const EdgeInsets.all(DjlSpace.xxl),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(_loadError!, textAlign: TextAlign.center),
                    const SizedBox(height: DjlSpace.lg),
                    FilledButton(
                      onPressed: _load,
                      child: Text(l10n.commonTryAgain),
                    ),
                  ],
                ),
              ),
      );
    }
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        DjlSpace.lg,
        0,
        DjlSpace.lg,
        DjlSpace.xxxl,
      ),
      children: [
        BotSectionTitle(l10n.botsNewBotPick),
        BotGroup(
          children: [
            for (final template in templates)
              if (botTemplateText(l10n, template.id) case final text?)
                InkWell(
                  key: Key('bots.new.template.${template.id}'),
                  onTap: () => _pick(template),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: DjlSpace.lg,
                      vertical: DjlSpace.md,
                    ),
                    child: Row(
                      children: [
                        BotAvatar(
                          emoji: template.emoji,
                          color: template.color,
                          mascot: template.mascot,
                          size: 44,
                        ),
                        const SizedBox(width: DjlSpace.md),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                text.name,
                                style: theme.textTheme.bodyLarge?.copyWith(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                text.description,
                                style: theme.textTheme.bodySmall?.copyWith(
                                  color: colors.inkMuted,
                                  height: 1.35,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: DjlSpace.sm),
                        Icon(
                          DjlIcons.chevronRight,
                          size: 14,
                          color: colors.inkMuted,
                        ),
                      ],
                    ),
                  ),
                ),
          ],
        ),
      ],
    );
  }

  Widget _review(
    BuildContext context,
    BotTemplate template,
    ({String name, String description, List<String> starters}) text,
  ) {
    final l10n = context.l10n;
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: colors.inkMuted,
      height: 1.4,
    );
    final routines = [
      for (final id in template.routines)
        if (botTemplateRoutineText(l10n, template.id, id) case final routine?)
          (id: id, label: routine.label),
    ];
    return ListView(
      padding: EdgeInsets.fromLTRB(
        DjlSpace.lg,
        DjlSpace.lg,
        DjlSpace.lg,
        MediaQuery.paddingOf(context).bottom + DjlSpace.xxxl,
      ),
      children: [
        Center(
          child: BotAvatar(
            emoji: template.emoji,
            color: template.color,
            mascot: template.mascot,
            size: 72,
          ),
        ),
        const SizedBox(height: DjlSpace.md),
        Text(
          text.description,
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium?.copyWith(
            color: colors.inkMuted,
            height: 1.4,
          ),
        ),
        if (template.plugins.isNotEmpty) ...[
          BotSectionTitle(l10n.botsNewBotPlugins),
          BotGroup(
            children: [
              for (final plugin in template.plugins)
                Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: DjlSpace.lg,
                    vertical: DjlSpace.sm,
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          plugin.name,
                          style: theme.textTheme.bodyLarge,
                        ),
                      ),
                      // The name keeps room; long words wrap here instead.
                      if (plugin.connected) ...[
                        Icon(
                          DjlIcons.checkCircleFill,
                          size: 16,
                          color: colors.inkMuted,
                        ),
                        const SizedBox(width: DjlSpace.xs),
                        Flexible(
                          child: Text(l10n.botsNewBotConnected, style: muted),
                        ),
                      ] else
                        Flexible(
                          child: TextButton(
                            key: Key('bots.new.connect.${plugin.id}'),
                            onPressed: () => _connect(plugin),
                            child: Text(
                              l10n.botsNewBotConnect,
                              textAlign: TextAlign.end,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
            ],
          ),
          if (_pluginNote != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(
                DjlSpace.xs,
                DjlSpace.sm,
                DjlSpace.xs,
                0,
              ),
              child: Text(
                _pluginNote!,
                key: const Key('bots.new.pluginNote'),
                style: muted,
              ),
            ),
        ],
        if (routines.isNotEmpty) ...[
          BotSectionTitle(l10n.botsNewBotRoutines),
          BotGroup(
            children: [
              for (final routine in routines)
                CheckboxListTile(
                  key: Key('bots.new.routine.${routine.id}'),
                  value: _routines.contains(routine.id),
                  onChanged: _busy ? null : (_) => _toggle(routine.id),
                  controlAffinity: ListTileControlAffinity.leading,
                  title: Text(routine.label),
                ),
            ],
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              DjlSpace.xs,
              DjlSpace.sm,
              DjlSpace.xs,
              0,
            ),
            child: Text(l10n.botsNewBotRoutinesHint, style: muted),
          ),
        ],
        if (_routines.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: DjlSpace.lg),
            child: AnimatedContainer(
              key: const Key('bots.new.fullAccess'),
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
                          l10n.botsFullAccessBody(text.name),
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
              key: const Key('bots.new.error'),
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(DjlIcons.error, size: 16, color: colors.ink),
                const SizedBox(width: DjlSpace.sm),
                Expanded(
                  child: Text(_error!, style: theme.textTheme.bodyMedium),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
