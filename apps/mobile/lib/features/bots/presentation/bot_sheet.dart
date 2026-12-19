import 'package:flutter/material.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../core/presentation/djl_frosted.dart';
import '../../../l10n/l10n.dart';
import '../../desktop/domain/desktop_effort_ladder.dart';
import '../../settings/domain/runtime_defaults.dart';
import '../data/bots_repository.dart';
import 'bot_avatar.dart';
import 'bot_card.dart';
import 'bot_motion.dart';
import 'bot_pickers.dart';
import 'bot_routines.dart';
import 'bot_settings_controller.dart';
import 'bot_sheet_parts.dart';
import 'buddy_figure.dart';
import '../data/buddy_kit.dart';
import '../data/buddy_spec.dart';
import 'bots_controller.dart';
import '../../desktop/presentation/desktop_composer_options_menu.dart';
import '../../desktop/presentation/desktop_model_panel.dart';
import 'bot_model_source.dart';

/// What the person asked the bot sheet to do when it closed.
enum BotSheetAction { chat, newChat }

/// Emoji offered for a bot's picture, as on the desktop.
const botEmojiChoices = [
  '🤖', '🔭', '✍️', '💻', '📊', '🎞️', '📣', '🖱️', //
  '🌐', '🧠', '🦊', '🐼', '🐙', '🦉', '🐝', '🌱',
];

/// Colours offered for a bot's picture, from the desktop's palette.
const botColorChoices = [
  '#6366F1', '#2563EB', '#0891B2', '#059669', //
  '#CA8A04', '#E11D48', '#DB2777', '#475569',
];

/// A bot's sheet (Grok's companion settings): its face and what it is
/// doing, quick actions, then every setting the phone can change.
class BotSheet extends StatefulWidget {
  const BotSheet({super.key, required this.bots, required this.bot});
  final BotsController bots;
  final Bot bot;

  static Future<BotSheetAction?> show(
    BuildContext context,
    BotsController bots,
    Bot bot,
  ) {
    DjlHaptics.tap();
    return showDjlSheet<BotSheetAction>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: DjlColors.of(context).surface,
      builder: (_) => BotSheet(bots: bots, bot: bot),
    );
  }

  @override
  State<BotSheet> createState() => _BotSheetState();
}

class _BotSheetState extends State<BotSheet>
    with SingleTickerProviderStateMixin {
  late final settings = BotSettingsController(widget.bots, widget.bot);
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  final _name = TextEditingController(), _description = TextEditingController();
  final _nameFocus = FocusNode(), _descriptionFocus = FocusNode();
  double? _dragRate;
  late final _toast = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  );

  @override
  void initState() {
    super.initState();
    settings
      ..onSaved = _saved
      ..onFailed = _failed
      ..addListener(_sync);
    _nameFocus.addListener(() {
      if (!_nameFocus.hasFocus) settings.setName(_name.text);
    });
    _descriptionFocus.addListener(() {
      if (!_descriptionFocus.hasFocus) {
        settings.setDescription(_description.text);
      }
    });
    _sync();
    settings.load();
  }

  /// Puts the saved name and description in their fields, unless the person
  /// is typing in them.
  void _sync() {
    final bot = settings.bot;
    if (!_nameFocus.hasFocus && _name.text != bot.name) _name.text = bot.name;
    if (!_descriptionFocus.hasFocus && _description.text != bot.description) {
      _description.text = bot.description;
    }
  }

  void _saved() {
    if (!mounted) return;
    _toast.forward(from: 0);
  }

  void _failed(String message) {
    if (!mounted) return;
    DjlHaptics.warning();
    _messenger.currentState
      ?..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  void dispose() {
    // Closing the sheet keeps what was typed but not yet saved.
    settings
      ..removeListener(_sync)
      ..setName(_name.text)
      ..setDescription(_description.text)
      ..dispose();
    _toast.dispose();
    _name.dispose();
    _description.dispose();
    _nameFocus.dispose();
    _descriptionFocus.dispose();
    super.dispose();
  }

  Future<void> _confirmFullAccess(Future<void> Function() go) async {
    final l10n = context.l10n;
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialog) => DjlAlertDialog(
        title: Text(l10n.botsFullAccessTitle),
        content: Text(l10n.botsFullAccessBody(settings.bot.name)),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialog, false),
            child: Text(l10n.commonCancel),
          ),
          FilledButton(
            key: const Key('bots.sheet.fullAccessConfirm'),
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(l10n.botsTurnOn),
          ),
        ],
      ),
    );
    if (ok == true) await go();
  }

  Future<void> _setTidy(bool on) async {
    // A permission change still on its way decides whether this needs consent.
    await settings.idle();
    if (!mounted) return;
    if (on && settings.details?.asks == false) {
      await _confirmFullAccess(
        () => settings.setTidy(true, confirmFullAccess: true),
      );
    } else {
      await settings.setTidy(on);
    }
  }

  /// The composer's model panel, anchored to the AI row: picking a model
  /// saves it to the bot; the effort slider saves as it moves.
  Future<void> _pickModel(BuildContext anchor, BotDetails details) async {
    final id = await showDesktopComposerPopover<String>(
      context: anchor,
      alignment: DesktopComposerMenuAlignment.trailing,
      allowBelow: true,
      builder: (_) => DesktopModelPanel(
        controller: BotModelSource(settings),
        isCurrent: () => mounted,
      ),
    );
    if (id == null || !mounted) return;
    final picked = settings.models.where((m) => m['id'] == id).firstOrNull;
    final now = settings.details?.model;
    if (picked == null ||
        (picked['djlProvider'] == now?.provider &&
            picked['model'] == now?.model)) {
      return;
    }
    final efforts = modelReasoningEfforts(picked);
    final current = now?.effort;
    final fallback = picked['defaultReasoningEffort'];
    final effort = efforts.contains(current)
        ? current
        : efforts.contains(fallback)
        ? fallback as String
        : efforts.contains('medium')
        ? 'medium'
        : efforts.firstOrNull;
    await settings.setModel(
      BotModel(
        provider: picked['djlProvider'] as String,
        model: picked['model'] as String,
        effort: effort,
      ),
    );
  }

  Future<void> _edit({
    required String title,
    required String text,
    required String hint,
    required Future<bool> Function(String) save,
  }) async {
    final edited = await BotTextEditor.open(
      context,
      title: title,
      initial: text,
      hint: hint,
    );
    if (edited != null && mounted) await save(edited);
  }

  /// Edits the memory as the computer has it now, and never silently
  /// replaces what the bot wrote while the editor was open.
  Future<void> _editMemory() async {
    final l10n = context.l10n;
    final String opened;
    try {
      opened = await settings.readMemory();
    } catch (failure) {
      _failed(BotsController.message(failure));
      return;
    }
    if (!mounted) return;
    await BotTextEditor.open(
      context,
      title: l10n.botsMemory,
      initial: opened,
      hint: l10n.botsMemoryHint(settings.bot.name),
      onSave: (editor, text) async {
        final String current;
        try {
          current = await settings.readMemory();
        } catch (failure) {
          if (editor.mounted) _editorFailed(editor);
          return false;
        }
        if (!editor.mounted) return false;
        if (current != opened && current != text) {
          final overwrite = await _confirmOverwrite(editor);
          if (overwrite == null) return false;
          // Keeping theirs closes the editor; the sheet shows their copy.
          if (!overwrite) return true;
        }
        final saved = await settings.setMemory(text);
        if (!saved && editor.mounted) _editorFailed(editor);
        return saved;
      },
    );
  }

  void _editorFailed(BuildContext editor) => ScaffoldMessenger.of(
    editor,
  ).showSnackBar(SnackBar(content: Text(editor.l10n.botsMemorySaveFailed)));

  /// True to overwrite, false to keep the bot's copy, null to keep editing.
  Future<bool?> _confirmOverwrite(BuildContext editor) {
    final l10n = editor.l10n;
    final colors = DjlColors.of(editor);
    DjlHaptics.warning();
    return showDialog<bool>(
      context: editor,
      builder: (dialog) => DjlAlertDialog(
        title: Text(l10n.botsMemoryChangedTitle),
        content: Text(l10n.botsMemoryChangedBody(settings.bot.name)),
        actions: [
          TextButton(
            key: const Key('bots.memory.keep'),
            onPressed: () => Navigator.pop(dialog, false),
            child: Text(l10n.botsMemoryKeepTheirs),
          ),
          FilledButton(
            key: const Key('bots.memory.overwrite'),
            // Destructive: it replaces what the bot wrote.
            style: FilledButton.styleFrom(
              backgroundColor: colors.danger,
              foregroundColor: colors.onInk,
            ),
            onPressed: () => Navigator.pop(dialog, true),
            child: Text(l10n.botsMemoryOverwrite),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    key: const Key('bots.sheet'),
    height: MediaQuery.sizeOf(context).height * .92,
    child: ScaffoldMessenger(
      key: _messenger,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: ListenableBuilder(
          listenable: settings,
          builder: (context, _) => Stack(
            children: [
              ListView(
                padding: EdgeInsets.fromLTRB(
                  DjlSpace.lg,
                  0,
                  DjlSpace.lg,
                  MediaQuery.viewInsetsOf(context).bottom +
                      MediaQuery.paddingOf(context).bottom +
                      DjlSpace.xxxl,
                ),
                children: [
                  const BotGrabber(),
                  _header(context),
                  _hero(context),
                  const SizedBox(height: DjlSpace.xl),
                  _actions(context),
                  ..._body(context),
                ],
              ),
              Positioned(
                top: DjlSpace.md,
                left: 0,
                right: 0,
                child: IgnorePointer(child: _SavedToast(animation: _toast)),
              ),
            ],
          ),
        ),
      ),
    ),
  );

  Widget _header(BuildContext context) => Align(
    alignment: Alignment.centerRight,
    child: DjlGlassIconButton(
      key: const Key('bots.sheet.close'),
      icon: DjlIcons.close,
      label: context.l10n.botsClose,
      size: 36,
      onPressed: () => Navigator.pop(context),
    ),
  );

  Widget _hero(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final bot = settings.bot;
    final gradient = botGradient(context, bot.color);
    final status = widget.bots.status(bot);
    final label = botStatusLabel(context, status);
    final buddy = buddyFor(bot.mascot);
    return Column(
      children: [
        BotPop(
          child: buddy != null
              // The buddy itself, alive, as on the desktop: no tile.
              ? BuddyFigure(
                  key: Key('bots.sheet.hero.buddy.${buddy.id}'),
                  buddy: buddy,
                  color: bot.color,
                  size: 120,
                  animate: true,
                  interactive: true,
                  mood: buddyMoodFor(status),
                )
              : AnimatedContainer(
                  duration: DjlMotion.of(context),
                  curve: DjlMotion.curve,
                  width: 88,
                  height: 88,
                  alignment: Alignment.center,
                  decoration: ShapeDecoration(
                    shape: RoundedSuperellipseBorder(
                      borderRadius: BorderRadius.circular(28),
                    ),
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: gradient,
                    ),
                    shadows: [
                      BoxShadow(
                        color: gradient.first.withValues(alpha: .35),
                        blurRadius: 40,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: AnimatedSwitcher(
                    duration: DjlMotion.of(context),
                    transitionBuilder: (child, animation) =>
                        ScaleTransition(scale: animation, child: child),
                    child: bot.emoji.isEmpty
                        ? const Icon(
                            DjlIcons.bot,
                            size: 40,
                            color: Colors.white,
                          )
                        : ExcludeSemantics(
                            key: ValueKey(bot.emoji),
                            child: BotEmoji(bot.emoji, size: 48),
                          ),
                  ),
                ),
        ),
        const SizedBox(height: DjlSpace.lg),
        Semantics(
          header: true,
          child: Text(
            bot.name,
            textAlign: TextAlign.center,
            style: theme.textTheme.headlineSmall?.copyWith(
              fontSize: 22,
              fontWeight: FontWeight.w600,
              letterSpacing: -.4,
            ),
          ),
        ),
        if (bot.description.isNotEmpty) ...[
          const SizedBox(height: DjlSpace.xs),
          Text(
            bot.description,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colors.inkMuted,
              height: 1.35,
            ),
          ),
        ],
        if (label != null) ...[
          const SizedBox(height: DjlSpace.md),
          BotStatusChip(
            label: label,
            live: status == BotStatus.working,
            onCard: false,
          ),
        ],
      ],
    );
  }

  Widget _actions(BuildContext context) {
    final l10n = context.l10n;
    final bot = settings.bot;
    final editable = settings.editable;
    // Four equal columns, so the row fits any width.
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: _QuickAction(
            key: const Key('bots.sheet.chat'),
            icon: DjlIcons.chat,
            label: l10n.botsChat,
            onTap: () => Navigator.pop(context, BotSheetAction.chat),
          ),
        ),
        Expanded(
          child: _QuickAction(
            key: const Key('bots.sheet.newChat'),
            icon: DjlIcons.compose,
            label: l10n.chatUiNewChat,
            onTap: () => Navigator.pop(context, BotSheetAction.newChat),
          ),
        ),
        Expanded(
          child: _QuickAction(
            key: const Key('bots.sheet.pin'),
            icon: bot.pinned ? DjlIcons.unpin : DjlIcons.pin,
            label: bot.pinned ? l10n.botsUnpin : l10n.botsPin,
            onTap: editable ? () => settings.setPinned(!bot.pinned) : null,
          ),
        ),
        Expanded(
          child: _QuickAction(
            key: const Key('bots.sheet.hide'),
            icon: bot.hidden ? DjlIcons.visible : DjlIcons.hidden,
            label: bot.hidden ? l10n.botsShow : l10n.botsHide,
            onTap: editable ? () => settings.setHidden(!bot.hidden) : null,
          ),
        ),
      ],
    );
  }

  List<Widget> _body(BuildContext context) {
    final l10n = context.l10n;
    final colors = DjlColors.of(context);
    final theme = Theme.of(context);
    if (!widget.bots.settingsSupported) {
      return [
        const SizedBox(height: DjlSpace.xxl),
        BotGroup(
          children: [
            Padding(
              key: const Key('bots.sheet.readOnly'),
              padding: const EdgeInsets.all(DjlSpace.lg),
              child: Row(
                children: [
                  Icon(DjlIcons.update, size: 20, color: colors.ink),
                  const SizedBox(width: DjlSpace.md),
                  Expanded(
                    child: Text(
                      l10n.desktopFeatureNeedsUpdate,
                      style: theme.textTheme.bodyMedium,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ];
    }
    final details = settings.details;
    if (details == null) {
      return [
        const SizedBox(height: DjlSpace.xxxl),
        if (settings.error == null)
          const Center(
            child: SizedBox.square(
              dimension: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
          )
        else ...[
          Text(
            settings.error!,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium?.copyWith(color: colors.inkMuted),
          ),
          const SizedBox(height: DjlSpace.md),
          Center(
            child: FilledButton(
              onPressed: settings.load,
              child: Text(l10n.commonTryAgain),
            ),
          ),
        ],
      ];
    }
    final bot = details.bot;
    final catalog = details.model?.find(settings.models);
    final efforts = desktopEffortLadder(modelReasoningEfforts(catalog));
    final rate = _dragRate ?? details.rate;
    String preview(String text, String empty) {
      final lines = text
          .split('\n')
          .map((line) => line.trim())
          .where((line) => line.isNotEmpty);
      return lines.isEmpty ? empty : lines.take(3).join('\n');
    }

    return [
      BotSectionTitle(l10n.botsProfile),
      BotGroup(
        children: [
          _Field(
            fieldKey: const Key('bots.sheet.name'),
            label: l10n.botsName,
            hint: l10n.botsNamePlaceholder,
            controller: _name,
            focus: _nameFocus,
          ),
          _Field(
            fieldKey: const Key('bots.sheet.description'),
            label: l10n.botsWhatItDoes,
            hint: l10n.botsWhatItDoesPlaceholder,
            controller: _description,
            focus: _descriptionFocus,
            lines: 3,
          ),
          _Look(
            emoji: bot.emoji,
            color: bot.color,
            mascot: bot.mascot,
            mascots: bot.mascotsSupported,
            onMascot: settings.setMascot,
            onEmoji: settings.setEmoji,
            onColor: settings.setColor,
          ),
        ],
      ),
      const SizedBox(height: DjlSpace.xxl),
      BotGroup(
        children: [
          BotLinkRow(
            key: const Key('bots.sheet.personality'),
            icon: DjlIcons.personality,
            title: l10n.botsPersonality,
            value: preview(details.soul, l10n.botsPersonalityEmpty),
            onTap: () => _edit(
              title: l10n.botsPersonality,
              text: details.soul,
              hint: l10n.botsPersonalityHint(bot.name),
              save: settings.setSoul,
            ),
          ),
          BotLinkRow(
            key: const Key('bots.sheet.memory'),
            icon: DjlIcons.memory,
            title: l10n.botsMemory,
            value: preview(details.memory, l10n.botsMemoryEmpty),
            onTap: _editMemory,
          ),
          BotSwitchRow(
            key: const Key('bots.sheet.tidy'),
            icon: DjlIcons.tidy,
            title: l10n.botsTidy,
            hint: l10n.botsTidyHint(bot.name),
            value: details.tidy,
            onChanged: _setTidy,
          ),
        ],
      ),
      const SizedBox(height: DjlSpace.xxl),
      BotGroup(
        children: [
          Builder(
            builder: (anchor) => BotLinkRow(
              key: const Key('bots.sheet.model'),
              icon: DjlIcons.model,
              title: l10n.botsAi,
              trailing: [
                if (catalog != null)
                  botModelName(catalog)
                else
                  details.model?.model ?? l10n.botsNoModel,
                if (efforts.isNotEmpty && details.model?.effort != null)
                  desktopEffortLabel(details.model!.effort!),
              ].join(' · '),
              onTap: settings.models.isEmpty
                  ? null
                  : () => _pickModel(anchor, details),
            ),
          ),
        ],
      ),
      BotSectionTitle(l10n.botsBehavior),
      BotGroup(
        children: [
          BotSwitchRow(
            key: const Key('bots.sheet.asks'),
            icon: DjlIcons.ask,
            title: l10n.botsAskBeforeActing,
            hint: l10n.botsAskBeforeActingHint(bot.name),
            value: details.asks,
            onChanged: settings.setAsks,
          ),
          BotSwitchRow(
            key: const Key('bots.sheet.computerUse'),
            icon: DjlIcons.computerUse,
            title: l10n.botsComputerUse,
            hint: l10n.botsComputerUseHint(bot.name),
            value: details.computerUse,
            onChanged: settings.setComputerUse,
          ),
        ],
      ),
      BotSectionTitle(l10n.botsVoice),
      BotGroup(
        children: [
          BotSwitchRow(
            key: const Key('bots.sheet.autoRead'),
            icon: DjlIcons.readAloud,
            title: l10n.botsReadAloud,
            hint: l10n.botsReadAloudHint(bot.name),
            value: details.autoRead,
            onChanged: settings.setAutoRead,
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(
              DjlSpace.lg,
              DjlSpace.md,
              DjlSpace.sm,
              DjlSpace.xs,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        l10n.botsSpeed,
                        style: theme.textTheme.bodyLarge?.copyWith(
                          fontSize: 16,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.only(right: DjlSpace.sm),
                      child: Text(
                        _rateLabel(rate),
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: colors.inkMuted,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ),
                  ],
                ),
                SliderTheme(
                  data: SliderTheme.of(context).copyWith(
                    activeTrackColor: colors.ink,
                    inactiveTrackColor: DjlColors.of(context).tint(.12),
                    thumbColor: colors.ink,
                    overlayColor: DjlColors.of(context).tint(.08),
                    activeTickMarkColor: colors.onInk.withValues(alpha: .4),
                    inactiveTickMarkColor: colors.ink.withValues(alpha: .2),
                    valueIndicatorColor: colors.ink,
                    valueIndicatorTextStyle: TextStyle(
                      color: colors.onInk,
                      fontWeight: FontWeight.w600,
                    ),
                    showValueIndicator: ShowValueIndicator.onlyForDiscrete,
                  ),
                  child: Slider(
                    key: const Key('bots.sheet.speed'),
                    min: .5,
                    max: 2,
                    divisions: 15,
                    value: rate,
                    label: _rateLabel(rate),
                    semanticFormatterCallback: _rateLabel,
                    onChanged: (value) {
                      final rounded = (value * 10).round() / 10;
                      if (rounded != _dragRate) DjlHaptics.selection();
                      setState(() => _dragRate = rounded);
                    },
                    onChangeEnd: (value) async {
                      await settings.setRate(value);
                      if (mounted) setState(() => _dragRate = null);
                    },
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      BotSectionTitle(
        l10n.botsRoutines,
        trailing: IconButton(
          key: const Key('bots.routines.new'),
          tooltip: l10n.botsRoutineNew,
          onPressed: () => BotRoutineForm.show(context, settings),
          icon: Icon(DjlIcons.add, size: 22, color: colors.ink),
        ),
      ),
      if (details.routines.isEmpty)
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: DjlSpace.xs),
          child: Text(
            l10n.botsRoutinesEmpty(bot.name),
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colors.inkMuted,
              height: 1.4,
            ),
          ),
        )
      else
        for (final routine in details.routines)
          Padding(
            padding: const EdgeInsets.only(bottom: DjlSpace.sm),
            child: BotRoutineCard(routine: routine, settings: settings),
          ),
    ];
  }

  static String _rateLabel(double rate) => '${rate.toStringAsFixed(1)}×';
}

class _QuickAction extends StatelessWidget {
  const _QuickAction({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
  });
  final IconData icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final enabled = onTap != null;
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: enabled
            ? () {
                DjlHaptics.tap();
                onTap!();
              }
            : null,
        child: BotPressScale(
          scale: .92,
          haptic: false,
          child: AnimatedOpacity(
            opacity: enabled ? 1 : .4,
            duration: DjlMotion.of(context),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 2),
              child: Column(
                children: [
                  Container(
                    width: 56,
                    height: 56,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: botFill(context),
                      shape: BoxShape.circle,
                      border: Border.fromBorderSide(botOutline(context)),
                    ),
                    child: AnimatedSwitcher(
                      duration: DjlMotion.of(context),
                      transitionBuilder: (child, animation) =>
                          ScaleTransition(scale: animation, child: child),
                      child: Icon(
                        icon,
                        key: ValueKey(icon),
                        size: 22,
                        color: colors.ink,
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    label,
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    style: Theme.of(context).textTheme.labelMedium?.copyWith(
                      color: colors.ink,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A labelled text field on a group row. It saves when the keyboard's done
/// key is pressed or focus moves away.
class _Field extends StatelessWidget {
  const _Field({
    required this.fieldKey,
    required this.label,
    required this.hint,
    required this.controller,
    required this.focus,
    this.lines = 1,
  });
  final Key fieldKey;
  final String label, hint;
  final TextEditingController controller;
  final FocusNode focus;
  final int lines;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        DjlSpace.lg,
        DjlSpace.md,
        DjlSpace.lg,
        DjlSpace.xs,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: theme.textTheme.bodySmall?.copyWith(
              color: colors.inkMuted,
              fontWeight: FontWeight.w500,
            ),
          ),
          TextField(
            key: fieldKey,
            controller: controller,
            focusNode: focus,
            minLines: 1,
            maxLines: lines,
            textInputAction: TextInputAction.done,
            textCapitalization: TextCapitalization.sentences,
            onSubmitted: (_) => focus.unfocus(),
            style: theme.textTheme.bodyLarge?.copyWith(fontSize: 16),
            decoration: InputDecoration(
              hintText: hint,
              isDense: true,
              border: InputBorder.none,
              enabledBorder: InputBorder.none,
              focusedBorder: InputBorder.none,
              filled: false,
              contentPadding: const EdgeInsets.symmetric(vertical: 8),
            ),
          ),
        ],
      ),
    );
  }
}

/// The bot's picture: a row of mascots (emoji instead on an older computer
/// without them) and a row of colours.
class _Look extends StatelessWidget {
  const _Look({
    required this.emoji,
    required this.color,
    required this.mascot,
    required this.mascots,
    required this.onMascot,
    required this.onEmoji,
    required this.onColor,
  });
  final String emoji;
  final String? color, mascot;

  /// The computer knows mascots; an older one gets no mascot row.
  final bool mascots;
  final ValueChanged<String> onMascot, onEmoji, onColor;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final colors = DjlColors.of(context);
    final theme = Theme.of(context);
    // The emoji is the face only while no mascot is worn.
    final face = mascot == null ? emoji : null;
    final worn = buddyFor(mascot);
    final emojis = [
      if (emoji.isNotEmpty && !botEmojiChoices.contains(emoji)) emoji,
      ...botEmojiChoices,
    ];
    final current = color?.toUpperCase();
    final swatches = [
      if (current != null &&
          BotAvatar.parse(current) != null &&
          !botColorChoices.contains(current))
        current,
      ...botColorChoices,
    ];
    Widget label(String text) => Padding(
      padding: const EdgeInsets.symmetric(horizontal: DjlSpace.lg),
      child: Text(
        text,
        style: theme.textTheme.bodySmall?.copyWith(
          color: colors.inkMuted,
          fontWeight: FontWeight.w500,
        ),
      ),
    );
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: DjlSpace.md),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          label(l10n.botsLook),
          const SizedBox(height: DjlSpace.sm),
          if (mascots) ...[
            // Room above and below for the picked look's grown outline.
            SizedBox(
              height: 80,
              child: ListView(
                key: const Key('bots.sheet.mascots'),
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(
                  horizontal: DjlSpace.md,
                  vertical: 4,
                ),
                children: [
                  for (final choice in buddyKit)
                    _Choice(
                      key: Key('bots.sheet.mascot.${choice.id}'),
                      label: botMascotLabel(l10n, choice),
                      selected: choice == worn,
                      onTap: () => onMascot(choice.id),
                      child: Container(
                        width: 66,
                        height: 66,
                        alignment: Alignment.center,
                        decoration: ShapeDecoration(
                          shape: RoundedSuperellipseBorder(
                            borderRadius: BorderRadius.circular(DjlRadius.md),
                            side: BorderSide(
                              color: choice == worn
                                  ? colors.ink
                                  : colors.ink.withValues(alpha: 0),
                              width: 1.5,
                            ),
                          ),
                        ),
                        child: BuddyFigure(
                          buddy: choice,
                          color: choice == worn ? color : null,
                          size: 58,
                          animate: true,
                          cheer: choice == worn,
                        ),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: DjlSpace.sm),
          ] else ...[
            // Only an older computer without mascots offers emoji.
            SizedBox(
              height: 48,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: DjlSpace.md),
                children: [
                  for (final choice in emojis)
                    _Choice(
                      key: Key('bots.sheet.emoji.$choice'),
                      label: '${l10n.botsEmoji} $choice',
                      selected: choice == face,
                      onTap: () => onEmoji(choice),
                      child: Container(
                        width: 44,
                        height: 44,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: botIsLight(context)
                              ? colors.surface
                              : choice == face
                              ? colors.surfaceSunken
                              : djlTileColor(context),
                          border: Border.all(
                            color: choice == face
                                ? colors.ink
                                : botIsLight(context)
                                ? colors.hairline
                                : colors.ink.withValues(alpha: 0),
                            width: choice == face ? 1.5 : 1,
                          ),
                        ),
                        child: BotEmoji(choice, size: 24),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: DjlSpace.sm),
          ],
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: DjlSpace.md),
              children: [
                for (final swatch in swatches)
                  _Choice(
                    key: Key('bots.sheet.color.$swatch'),
                    label: '${l10n.botsColor} $swatch',
                    selected: swatch == current,
                    onTap: () => onColor(swatch),
                    child: Container(
                      width: 40,
                      height: 40,
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: swatch == current
                              ? colors.ink
                              : colors.ink.withValues(alpha: 0),
                          width: 2,
                        ),
                      ),
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: BotAvatar.parse(swatch),
                        ),
                      ),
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

class _Choice extends StatelessWidget {
  const _Choice({
    super.key,
    required this.label,
    required this.selected,
    required this.onTap,
    required this.child,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;
  final Widget child;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    label: label,
    excludeSemantics: true,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: selected
          ? null
          : () {
              DjlHaptics.selection();
              onTap();
            },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 2),
        child: AnimatedScale(
          scale: selected ? 1.06 : 1,
          duration: DjlMotion.of(context),
          curve: Curves.easeOutBack,
          child: child,
        ),
      ),
    ),
  );
}

/// "✓ Saved", dropping in from the top and fading away.
class _SavedToast extends StatelessWidget {
  const _SavedToast({required this.animation});
  final Animation<double> animation;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final still = botReduceMotion(context);
    return AnimatedBuilder(
      animation: animation,
      builder: (context, child) {
        final t = animation.value;
        if (t == 0 || t == 1) return const SizedBox.shrink();
        // In over the first 15%, out over the last 20%.
        final opacity = t < .15 ? t / .15 : (t > .8 ? (1 - t) / .2 : 1.0);
        return Opacity(
          opacity: opacity,
          child: Transform.translate(
            offset: Offset(0, still ? 0 : -8 * (1 - opacity)),
            child: child,
          ),
        );
      },
      child: Center(
        child: Container(
          key: const Key('bots.sheet.saved'),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: ShapeDecoration(
            color: colors.ink,
            shape: const StadiumBorder(),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(DjlIcons.check, size: 16, color: colors.onInk),
              const SizedBox(width: 6),
              Text(
                context.l10n.botsSaved,
                style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  color: colors.onInk,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
