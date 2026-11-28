import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../l10n/l10n.dart';
import '../../settings/domain/usage_ring.dart' show providerDisplayName;
import '../domain/composer_menu.dart';
import '../domain/skill_origin.dart';
import 'desktop_composer_popup_controller.dart';
import 'desktop_model_panel.dart' show DesktopProviderMark;

/// The floating `$`, `@` and `/` list above the composer, like the desktop's
/// command menu. Taps inside never take focus from the composer.
class DesktopComposerPopup extends StatelessWidget {
  const DesktopComposerPopup({
    super.key,
    required this.controller,
    required this.onSelected,
  });

  final DesktopComposerPopupController controller;
  final ValueChanged<ComposerMenuItem> onSelected;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) {
      if (!controller.visible) return const SizedBox.shrink();
      final l10n = context.l10n;
      final colors = DjlColors.of(context);
      final groups = controller.groups;
      Widget status(String text, {VoidCallback? onTap}) => InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Text(
            text,
            style: TextStyle(fontSize: 14, color: colors.inkMuted),
          ),
        ),
      );
      final children = <Widget>[
        if (controller.unsupported)
          status(l10n.desktopFeatureNeedsUpdate)
        else if (controller.error != null && groups.isEmpty)
          status(l10n.composerPopupError, onTap: controller.retry)
        else if (groups.isEmpty)
          status(
            controller.loading
                ? l10n.composerPopupLoading
                : l10n.composerPopupEmpty,
          )
        else
          for (final group in groups) ...[
            if (group.showHeader)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
                child: Text(
                  _groupLabel(l10n, group.id),
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: colors.inkMuted,
                  ),
                ),
              ),
            for (final item in group.items)
              _Row(
                key: Key('composer_popup_row:${item.id}'),
                item: item,
                source: _source(l10n, item),
                onTap: () => onSelected(item),
              ),
          ],
      ];
      return TextFieldTapRegion(
        onTapOutside: (_) => controller.dismiss(),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.sizeOf(context).height * .45,
            ),
            child: DjlGlassPanel(
              key: const Key('composer_popup'),
              clear: true,
              radius: 22,
              child: ListView(
                shrinkWrap: true,
                padding: const EdgeInsets.symmetric(vertical: 6),
                children: children,
              ),
            ),
          ),
        ),
      );
    },
  );

  String _groupLabel(AppLocalizations l10n, ComposerGroupId id) => switch (id) {
    ComposerGroupId.suggested => l10n.composerPopupGroupSuggested(
      providerDisplayName(controller.envProvider ?? ''),
    ),
    ComposerGroupId.builtin => l10n.composerPopupGroupBuiltIn,
    ComposerGroupId.claude => l10n.composerPopupGroupClaude,
    ComposerGroupId.codex => l10n.composerPopupGroupCodex,
    ComposerGroupId.shared => l10n.composerPopupGroupShared,
    ComposerGroupId.otherSkills => l10n.composerPopupGroupOtherSkills,
    ComposerGroupId.agents => l10n.composerPopupGroupAgents,
    ComposerGroupId.plugins => l10n.composerPopupGroupPlugins,
    ComposerGroupId.mcp => l10n.composerPopupGroupMcp,
    ComposerGroupId.servers => l10n.composerPopupGroupServers,
    ComposerGroupId.subagents => l10n.composerPopupGroupSubagents,
    ComposerGroupId.files => l10n.composerPopupGroupFiles,
    ComposerGroupId.commands => l10n.composerPopupGroupCommands,
    ComposerGroupId.models => l10n.composerPopupGroupModels,
  };

  String? _source(AppLocalizations l10n, ComposerMenuItem item) =>
      switch (item) {
        ComposerSkillItem(:final skill) => () {
          final origin = resolveSkillOrigin(
            scope: skill.scope,
            path: skill.path,
            plugin: skill.plugin,
          );
          final where =
              origin.plugin ??
              (origin.project
                  ? l10n.composerPopupSourceProject
                  : l10n.composerPopupSourcePersonal);
          return switch (origin.kind) {
            SkillOriginKind.builtin => l10n.composerPopupGroupBuiltIn,
            SkillOriginKind.claude => 'Claude · $where',
            SkillOriginKind.codex => 'Codex · $where',
            SkillOriginKind.shared =>
              origin.project
                  ? l10n.composerPopupSourceProject
                  : l10n.composerPopupGroupShared,
            SkillOriginKind.djl => 'DJL',
            SkillOriginKind.other =>
              skill.scope ?? l10n.composerPopupSourcePersonal,
          };
        }(),
        ComposerPluginItem(:final plugin) =>
          plugin.isMcp
              ? (plugin.mcpOf == null
                    ? l10n.composerPopupGroupMcp
                    : l10n.composerPopupMcpServerOf(plugin.mcpOf!))
              : l10n.composerPopupSourcePlugin,
        ComposerServerItem(:final server) => switch (server.permissionTier) {
          'full' => l10n.composerPopupTierFull,
          'read' || 'readOnly' || 'read-only' => l10n.composerPopupTierReadOnly,
          '' => null,
          _ => l10n.composerPopupTierApproveEach,
        },
        ComposerPathItem(:final parent) => parent.isEmpty ? null : parent,
        ComposerAgentItem() => l10n.composerPopupSourceSubagent,
        ComposerNativeCommandItem() => null,
        ComposerCommandItem(:final command) => switch (command) {
          PhoneSlashCommand.clear => l10n.composerPopupCommandClear,
          PhoneSlashCommand.model => l10n.composerPopupCommandModel,
          PhoneSlashCommand.plan => l10n.composerPopupCommandPlan,
          PhoneSlashCommand.defaultMode => l10n.composerPopupCommandDefault,
          PhoneSlashCommand.fast => l10n.composerPopupCommandFast,
          PhoneSlashCommand.fork => l10n.composerPopupCommandFork,
        },
        ComposerHandoffItem() ||
        ComposerModelItem() => l10n.composerPopupGroupModels,
      };
}

class _Row extends StatelessWidget {
  const _Row({
    super.key,
    required this.item,
    required this.source,
    required this.onTap,
  });

  final ComposerMenuItem item;
  final String? source;
  final VoidCallback onTap;

  Widget _icon(DjlColors colors) {
    Widget icon(IconData data) => Icon(data, size: 16, color: colors.inkMuted);
    Widget mark(String? provider, String label) => DesktopProviderMark(
      provider: provider,
      label: label,
      color: colors.ink,
      size: 16,
    );
    return switch (item) {
      ComposerSkillItem(:final skill) => () {
        final provider = resolveSkillOrigin(
          scope: skill.scope,
          path: skill.path,
          plugin: skill.plugin,
        ).provider;
        return provider == null
            ? icon(DjlIcons.book)
            : mark(provider, skill.name);
      }(),
      ComposerPluginItem(:final plugin) => icon(
        plugin.isMcp ? DjlIcons.chip : DjlIcons.tool,
      ),
      ComposerServerItem() => icon(DjlIcons.terminal),
      ComposerPathItem(:final isFolder) => icon(
        isFolder ? DjlIcons.folder : DjlIcons.file,
      ),
      ComposerAgentItem() => icon(DjlIcons.group),
      ComposerHandoffItem(:final provider, :final providerLabel) => mark(
        provider,
        providerLabel,
      ),
      ComposerModelItem(:final provider, :final name) => mark(provider, name),
      ComposerCommandItem() ||
      ComposerNativeCommandItem() => icon(DjlIcons.code),
    };
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final description = item.description;
    return InkWell(
      onTap: onTap,
      canRequestFocus: false,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        child: LayoutBuilder(
          // The name comes first: it takes what it needs, short of the source,
          // and the description gets whatever is left, so nothing overflows.
          builder: (context, constraints) => Row(
            children: [
              SizedBox(width: 20, child: Center(child: _icon(colors))),
              const SizedBox(width: 10),
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxWidth: math.max(
                    0,
                    constraints.maxWidth -
                        30 -
                        (source != null ? 128 : 0) -
                        (description != null ? 8 : 0),
                  ),
                ),
                child: Text(
                  item.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w500,
                    color: colors.ink,
                  ),
                ),
              ),
              if (description != null) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    description,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 13, color: colors.inkMuted),
                  ),
                ),
              ] else
                const Spacer(),
              if (source != null) ...[
                const SizedBox(width: 8),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 120),
                  child: Text(
                    source!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.right,
                    style: TextStyle(fontSize: 12, color: colors.inkMuted),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
