import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import '../domain/desktop_effort_ladder.dart';
import 'desktop_composer_options_menu.dart';
import 'desktop_controller.dart';
import 'desktop_model_panel.dart';
import 'desktop_runtime_labels.dart';

import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';
import 'desktop_model_panel_source.dart';

class DesktopRuntimeControl extends StatelessWidget {
  const DesktopRuntimeControl({
    super.key,
    required this.controller,
    required this.isCurrent,
  });
  final DesktopController controller;
  final bool Function() isCurrent;

  @override
  Widget build(BuildContext context) {
    final desktop = controller, selected = desktop.selectedModel;
    final title = selected == null
        ? desktop.model == null
              ? desktop.isLoadingModels
                    ? context.l10n.chatUiLoading
                    : context.l10n.chatUiSelectModel
              : desktopModelName(desktop.model!)
        : desktopModelTitle(selected);
    final words = title
        .replaceAll(RegExp('[-_]'), ' ')
        .split(RegExp(r'\s+'))
        .where((word) => !{'gpt', 'codex'}.contains(word.toLowerCase()))
        .toList();
    final compact = words.isEmpty ? title : words.join(' ');
    final provider = selected == null ? null : desktopModelProvider(selected);
    final label = provider == null ? compact : '$provider · $compact';
    final effort = desktop.model == null || desktop.effort == null
        ? null
        // The slider's own label, as on the desktop.
        : desktopEffortLabel(desktop.effort!);
    final fast = desktop.supportsFastMode && desktop.serviceTier == 'fast';
    final colors = Theme.of(context).colorScheme;
    return Builder(
      builder: (anchorContext) {
        Future<void> open() async {
          if (!anchorContext.mounted || !isCurrent()) return;
          final owner = isCurrent, page = ModalRoute.of(anchorContext);
          if (!owner() || page?.isCurrent != true) return;
          // Effort and speed apply inside the panel; a picked model comes
          // back as its id.
          final model = await showDesktopComposerPopover<String>(
            context: anchorContext,
            alignment: DesktopComposerMenuAlignment.trailing,
            coverAnchor: true,
            builder: (_) => DesktopModelPanel(
              controller: DesktopChatModelSource(desktop),
              // Not tied to the chip: focusing the search field collapses
              // the composer and unmounts it, but the chat is unchanged.
              isCurrent: () => owner() && page?.isActive == true,
            ),
          );
          if (model == null || !owner() || page?.isCurrent != true) {
            return;
          }
          if (!desktop.isLoadingModels &&
              desktop.models.any((m) => m['id'] == model)) {
            desktop.setModel(model);
          }
        }

        return Tooltip(
          message: context.l10n.chatUiChatControls,
          child: Semantics(
            label: [
              ?provider,
              title,
              ?effort,
              if (fast) context.l10n.chatUiSpeedFast,
            ].join(', '),
            button: true,
            onTap: open,
            excludeSemantics: true,
            child: TextButton(
              key: const Key('composer.runtime'),
              onPressed: open,
              // A quiet chip, so the model reads as something to change.
              style: TextButton.styleFrom(
                minimumSize: const Size(0, 34),
                padding: const EdgeInsets.fromLTRB(12, 6, 10, 6),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                foregroundColor: colors.onSurface,
                // One step off the composer card in either theme.
                backgroundColor: Theme.of(context).brightness == Brightness.dark
                    ? DjlColors.of(context).surfaceSunken
                    : DjlColors.of(context).surfaceRaised,
                shape: StadiumBorder(side: DjlColors.of(context).raisedSide),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (fast) ...[
                    SvgPicture.asset(
                      'assets/icons/runtime/zap.svg',
                      width: 16,
                      height: 16,
                      excludeFromSemantics: true,
                      colorFilter: ColorFilter.mode(
                        colors.onSurface,
                        BlendMode.srcIn,
                      ),
                    ),
                    const SizedBox(width: 6),
                  ],
                  Flexible(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        height: 1.2,
                      ),
                    ),
                  ),
                  if (effort != null && effort.isNotEmpty) ...[
                    const SizedBox(width: 4),
                    Flexible(
                      child: Text(
                        effort,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w400,
                          height: 1.2,
                          color: DjlColors.of(context).inkMuted,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(width: 4),
                  Icon(
                    DjlIcons.chevronDown,
                    size: 12,
                    color: DjlColors.of(context).inkMuted,
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}
