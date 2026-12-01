import 'package:flutter/material.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_dialog.dart';
import '../../../core/presentation/djl_frosted.dart';
import '../../../l10n/l10n.dart';
import '../../pairing/data/pairing_repository.dart' show RemoteJson;
import '../data/bots_repository.dart';
import 'bot_avatar.dart';
import 'bot_sheet_parts.dart';
import 'bots_controller.dart';

/// A sheet with a grabber, a centred title and a round close button over a
/// list of rows.
class _PickerSheet extends StatelessWidget {
  const _PickerSheet({required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: BoxConstraints(
      maxHeight: MediaQuery.sizeOf(context).height * .8,
    ),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const BotGrabber(),
        Padding(
          padding: const EdgeInsets.fromLTRB(60, 0, DjlSpace.md, DjlSpace.sm),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  title,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              DjlGlassIconButton(
                icon: DjlIcons.close,
                label: context.l10n.botsClose,
                size: 36,
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
        ),
        Flexible(
          child: ListView(
            shrinkWrap: true,
            padding: EdgeInsets.fromLTRB(
              DjlSpace.sm,
              0,
              DjlSpace.sm,
              MediaQuery.paddingOf(context).bottom + DjlSpace.lg,
            ),
            children: children,
          ),
        ),
      ],
    ),
  );
}

class _PickerRow extends StatelessWidget {
  const _PickerRow({
    super.key,
    required this.title,
    required this.onTap,
    this.leading,
    this.subtitle,
    this.selected = false,
  });
  final Widget? leading;
  final String title;
  final String? subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    return Semantics(
      selected: selected,
      child: InkWell(
        borderRadius: BorderRadius.circular(DjlRadius.md),
        onTap: () {
          DjlHaptics.selection();
          onTap();
        },
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 52),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: DjlSpace.md,
              vertical: DjlSpace.sm,
            ),
            child: Row(
              children: [
                if (leading != null) ...[
                  leading!,
                  const SizedBox(width: DjlSpace.md),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodyLarge?.copyWith(
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      if (subtitle != null && subtitle!.isNotEmpty)
                        Text(
                          subtitle!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: colors.inkMuted,
                          ),
                        ),
                    ],
                  ),
                ),
                if (selected) Icon(DjlIcons.check, size: 20, color: colors.ink),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Asks which bot to start a chat with: the visible ones first, then the
/// hidden ones.
Future<Bot?> showBotPicker(BuildContext context, BotsController controller) {
  final bots = [
    ...controller.bots.where((bot) => !bot.hidden),
    ...controller.bots.where((bot) => bot.hidden),
  ];
  return showDjlSheet<Bot>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: DjlColors.of(context).surface,
    builder: (sheet) => _PickerSheet(
      title: sheet.l10n.botsPickTitle,
      children: [
        for (final bot in bots)
          _PickerRow(
            key: Key('bots.pick.${bot.id}'),
            leading: BotAvatar(emoji: bot.emoji, color: bot.color, size: 36),
            title: bot.name,
            subtitle: bot.description,
            onTap: () => Navigator.pop(sheet, bot),
          ),
      ],
    ),
  );
}

/// The model's name as the picker shows it.
String botModelName(RemoteJson model) =>
    (model['displayName'] as String?) ?? (model['model'] as String? ?? '');

/// Picks one of the computer's models, grouped by provider.
Future<RemoteJson?> showBotModelPicker(
  BuildContext context, {
  required List<RemoteJson> models,
  required BotModel? selected,
}) {
  final groups = <String, List<RemoteJson>>{};
  for (final model in models) {
    final provider =
        (model['providerDisplayName'] as String?) ??
        (model['djlProvider'] as String? ?? '');
    (groups[provider] ??= []).add(model);
  }
  return showDjlSheet<RemoteJson>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: DjlColors.of(context).surface,
    builder: (sheet) {
      final colors = DjlColors.of(sheet);
      return _PickerSheet(
        title: sheet.l10n.botsChangeAi,
        children: [
          for (final MapEntry(key: provider, value: rows)
              in groups.entries) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(
                DjlSpace.md,
                DjlSpace.md,
                DjlSpace.md,
                DjlSpace.xs,
              ),
              child: Text(
                provider,
                style: Theme.of(sheet).textTheme.bodySmall?.copyWith(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: colors.inkMuted,
                ),
              ),
            ),
            for (final model in rows)
              _PickerRow(
                key: Key('bots.model.${model['id']}'),
                title: botModelName(model),
                selected:
                    selected?.provider == model['djlProvider'] &&
                    selected?.model == model['model'],
                onTap: () => Navigator.pop(sheet, model),
              ),
          ],
        ],
      );
    },
  );
}

/// A full-screen editor for a bot's personality or memory. Returns the new
/// text on Save, null when closed without saving.
class BotTextEditor extends StatefulWidget {
  const BotTextEditor({
    super.key,
    required this.title,
    required this.initial,
    this.hint,
    this.onSave,
  });
  final String title, initial;
  final String? hint;

  /// Saves before the editor closes; false keeps it open with the text.
  /// Without it, Save just returns the text.
  final Future<bool> Function(BuildContext editor, String text)? onSave;

  static Future<String?> open(
    BuildContext context, {
    required String title,
    required String initial,
    String? hint,
    Future<bool> Function(BuildContext editor, String text)? onSave,
  }) => Navigator.of(context, rootNavigator: true).push<String>(
    MaterialPageRoute(
      fullscreenDialog: true,
      builder: (_) => BotTextEditor(
        title: title,
        initial: initial,
        hint: hint,
        onSave: onSave,
      ),
    ),
  );

  @override
  State<BotTextEditor> createState() => _BotTextEditorState();
}

class _BotTextEditorState extends State<BotTextEditor> {
  late final _text = TextEditingController(text: widget.initial)
    ..addListener(() => setState(() {}));
  bool _saving = false;

  Future<void> _save() async {
    DjlHaptics.impact();
    final text = _text.text, onSave = widget.onSave;
    if (onSave != null) {
      setState(() => _saving = true);
      final saved = await onSave(context, text);
      if (!mounted) return;
      setState(() => _saving = false);
      if (!saved) return;
    }
    Navigator.pop(context, text);
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final changed = _text.text != widget.initial;
    return Scaffold(
      key: const Key('bots.editor'),
      body: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                DjlSpace.md,
                DjlSpace.sm,
                DjlSpace.md,
                DjlSpace.sm,
              ),
              child: Row(
                children: [
                  DjlGlassIconButton(
                    icon: DjlIcons.close,
                    label: context.l10n.botsClose,
                    onPressed: () => Navigator.pop(context),
                  ),
                  Expanded(
                    child: Text(
                      widget.title,
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  FilledButton(
                    key: const Key('bots.editor.save'),
                    onPressed: changed && !_saving ? _save : null,
                    style: FilledButton.styleFrom(
                      minimumSize: const Size(0, 44),
                    ),
                    child: Text(context.l10n.botsSave),
                  ),
                ],
              ),
            ),
            if (widget.hint != null)
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: DjlSpace.page,
                  vertical: DjlSpace.xs,
                ),
                child: Text(
                  widget.hint!,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: colors.inkMuted,
                  ),
                ),
              ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: DjlSpace.page),
                child: TextField(
                  key: const Key('bots.editor.field'),
                  controller: _text,
                  autofocus: true,
                  expands: true,
                  maxLines: null,
                  textAlignVertical: TextAlignVertical.top,
                  keyboardType: TextInputType.multiline,
                  style: theme.textTheme.bodyLarge?.copyWith(height: 1.5),
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    filled: false,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
