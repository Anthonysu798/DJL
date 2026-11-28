import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../../../core/presentation/djl_dialog.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'desktop_composer_options_menu.dart';
import 'desktop_controller.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';

List<(String, String, String, String)> _modes(AppLocalizations l10n) => [
  (
    'on-request',
    l10n.chatUiAccessAskTitle,
    l10n.chatUiAccessAskDetail,
    'raising-hand-5-finger',
  ),
  (
    'auto-review',
    l10n.chatUiAccessAutoTitle,
    l10n.chatUiAccessAutoDetail,
    'shield-check-3',
  ),
  (
    'full-access',
    l10n.chatUiAccessFullTitle,
    l10n.chatUiAccessFullDetail,
    'shield-access',
  ),
];

class DesktopAccessControl extends StatelessWidget {
  const DesktopAccessControl({
    super.key,
    required this.controller,
    required this.isCurrent,
  });
  final DesktopController controller;
  final bool Function() isCurrent;

  @override
  Widget build(BuildContext context) {
    final modes = _modes(context.l10n);
    final mode = modes.firstWhere(
      (m) => m.$1 == controller.access,
      orElse: () => modes.first,
    );
    final color = mode.$1 == 'full-access'
        ? Theme.of(context).colorScheme.onSurface
        : Theme.of(context).colorScheme.onSurfaceVariant;
    return Builder(
      builder: (buttonContext) => Semantics(
        hint: context.l10n.chatUiAccessHint,
        child: IconButton(
          key: const Key('composer.access'),
          tooltip: mode.$2,
          constraints: const BoxConstraints.tightFor(width: 32, height: 32),
          padding: EdgeInsets.zero,
          style: IconButton.styleFrom(
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          icon: SvgPicture.asset(
            'assets/icons/access/${mode.$4}.svg',
            width: 20,
            height: 20,
            colorFilter: ColorFilter.mode(color, BlendMode.srcIn),
            excludeFromSemantics: true,
          ),
          onPressed: () async {
            final owner = isCurrent, desktop = controller;
            final page = ModalRoute.of(buttonContext);
            if (!owner() || page?.isCurrent != true) return;
            final value = await showDesktopComposerPopover<String>(
              context: buttonContext,
              screenMargin: 10,
              alignment: DesktopComposerMenuAlignment.center,
              builder: (menuContext) => _AccessPopover(
                selected: desktop.access,
                onSelected: (value) {
                  if (menuContext.mounted &&
                      owner() &&
                      ModalRoute.of(menuContext)?.isCurrent == true) {
                    DjlHaptics.selection();
                    Navigator.pop(menuContext, value);
                  }
                },
              ),
            );
            if (value == null ||
                !buttonContext.mounted ||
                !owner() ||
                page?.isCurrent != true) {
              return;
            }
            if (value == 'full-access') {
              final yes = await showDialog<bool>(
                context: buttonContext,
                builder: (dialogContext) => DjlAlertDialog(
                  title: Text(dialogContext.l10n.chatUiAccessFullConfirmTitle),
                  content: Text(dialogContext.l10n.chatUiAccessFullConfirmBody),
                  actions: [
                    TextButton(
                      onPressed: () {
                        if (dialogContext.mounted &&
                            ModalRoute.of(dialogContext)?.isCurrent == true) {
                          Navigator.pop(dialogContext, false);
                        }
                      },
                      child: Text(dialogContext.l10n.commonCancel),
                    ),
                    FilledButton(
                      onPressed: () {
                        if (dialogContext.mounted &&
                            ModalRoute.of(dialogContext)?.isCurrent == true) {
                          Navigator.pop(dialogContext, true);
                        }
                      },
                      child: Text(dialogContext.l10n.chatUiAccessFullConfirm),
                    ),
                  ],
                ),
              );
              if (yes != true) return;
            }
            if (owner() && page?.isCurrent == true) {
              await desktop.setAccess(value);
            }
          },
        ),
      ),
    );
  }
}

class _AccessPopover extends StatelessWidget {
  const _AccessPopover({required this.selected, required this.onSelected});
  final String selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return LayoutBuilder(
      builder: (context, constraints) => SizedBox(
        key: const Key('composer.access.popover'),
        width: math.min(312.0, constraints.maxWidth),
        child: DesktopMenuPanel(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final mode in _modes(context.l10n))
                DesktopMenuRow(
                  buttonKey: ValueKey('composer.access.${mode.$1}'),
                  leadingWidth: 34,
                  // A neutral tile, so the mode's glyph reads as an
                  // object and every mode, Full access too, stays ink.
                  leading: Container(
                    width: 34,
                    height: 34,
                    alignment: Alignment.center,
                    decoration: ShapeDecoration(
                      color: colors.ink.withValues(alpha: .06),
                      shape: const RoundedSuperellipseBorder(
                        borderRadius: BorderRadius.all(Radius.circular(10)),
                      ),
                    ),
                    child: Builder(
                      builder: (context) => SvgPicture.asset(
                        'assets/icons/access/${mode.$4}.svg',
                        width: 19,
                        height: 19,
                        excludeFromSemantics: true,
                        colorFilter: ColorFilter.mode(
                          IconTheme.of(context).color!,
                          BlendMode.srcIn,
                        ),
                      ),
                    ),
                  ),
                  title: Text(mode.$2, style: const TextStyle(fontSize: 15.5)),
                  subtitle: mode.$3,
                  check: mode.$1 == selected,
                  onPressed: () => onSelected(mode.$1),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
