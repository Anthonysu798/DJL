import 'package:flutter/material.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';
import '../../pairing/data/pairing_repository.dart';
import '../domain/desktop_model_order.dart';
import 'desktop_chats_inbox.dart' show DesktopAgentLogo, desktopAgentTint;
import 'desktop_controller.dart';
import 'desktop_runtime_labels.dart';
import 'desktop_runtime_menu.dart' show openDesktopModelPanel;

/// One agent the dock offers: its mark, its name and the model a tap on it
/// picks (its newest).
typedef DesktopDockAgent = ({String? provider, String name, RemoteJson model});

/// The agents the computer offers, newest model first inside each, in the
/// order the model panel lists them.
List<DesktopDockAgent> desktopDockAgents(List<RemoteJson> models) {
  final ordered = sortModelsNewestFirst(
    orderedDesktopModels(models),
    (m) => desktopModelTitle(m).toLowerCase().startsWith('default')
        ? 'default'
        : desktopModelSortName(m),
  );
  final seen = <String>{};
  return [
    for (final m in ordered)
      if (seen.add(_key(m)))
        (
          provider: m['djlProvider'] as String?,
          name: desktopModelProvider(m) ?? desktopModelTitle(m),
          model: m,
        ),
  ];
}

String _key(RemoteJson m) =>
    (m['djlProvider'] as String?) ?? desktopModelProvider(m) ?? '${m['id']}';

/// The model's name without the agent's own name in front ("Opus 5.5").
String desktopDockModelLabel(RemoteJson model, String agent) {
  final title = desktopModelTitle(model);
  return title.toLowerCase().startsWith('${agent.toLowerCase()} ')
      ? title.substring(agent.length + 1)
      : title;
}

/// A row of agents over a new thread's composer. The one that will answer
/// shows its name and model, and a tap on it opens the model panel; a tap on
/// another switches to it.
class DesktopAgentDock extends StatelessWidget {
  const DesktopAgentDock({
    super.key,
    required this.controller,
    required this.isCurrent,
  });
  final DesktopController controller;
  final bool Function() isCurrent;

  @override
  Widget build(BuildContext context) {
    final desktop = controller;
    final selected = desktop.selectedModel;
    final current = selected == null ? null : _key(selected);
    // The agent that will answer leads the row, the rest keep their order.
    final agents = desktopDockAgents(desktop.models)
      ..sort(
        (a, b) =>
            (_key(b.model) == current ? 1 : 0) -
            (_key(a.model) == current ? 1 : 0),
      );
    if (agents.isEmpty) return const SizedBox.shrink();
    final enabled =
        desktop.runtimeReady && !desktop.busy && desktop.turnId == null;
    final colors = DjlColors.of(context);
    final l10n = context.l10n;
    // Large text keeps the row to one line; it scrolls instead.
    return MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.3,
      child: SingleChildScrollView(
        // A new key per answering agent starts the row at its front, where
        // that agent now sits, so it never jumps out of view.
        key: ValueKey(('composer.agentDock', current)),
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.fromLTRB(4, 0, 4, 10),
        child: Semantics(
          container: true,
          label: l10n.chatUiAgentDock,
          child: Row(
            children: [
              // Nothing picked yet: a chip that opens the model panel.
              if (current == null)
                Builder(
                  builder: (anchor) => _Chip(
                    key: const Key('composer.agent.choose'),
                    selected: true,
                    enabled: enabled,
                    label: l10n.chatUiSelectModel,
                    tooltip: l10n.chatUiChatControls,
                    onTap: () =>
                        openDesktopModelPanel(anchor, desktop, isCurrent),
                    child: Padding(
                      padding: const EdgeInsets.only(left: 9),
                      child: Text(
                        l10n.chatUiSelectModel,
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: colors.ink,
                        ),
                      ),
                    ),
                  ),
                ),
              for (final (i, agent) in agents.indexed) ...[
                if (i > 0 || current == null) const SizedBox(width: 8),
                if (_key(agent.model) == current)
                  Builder(
                    builder: (anchor) => _Chip(
                      tooltip: l10n.chatUiChatControls,
                      key: Key('composer.agent.${_key(agent.model)}'),
                      selected: true,
                      enabled: enabled,
                      label: l10n.chatUiAgentChooseModel(
                        agent.name,
                        desktopDockModelLabel(selected!, agent.name),
                      ),
                      onTap: () =>
                          openDesktopModelPanel(anchor, desktop, isCurrent),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 32,
                            height: 32,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: desktopAgentTint(context, agent.provider),
                              shape: BoxShape.circle,
                            ),
                            child: DesktopAgentLogo(
                              provider: agent.provider,
                              size: 18,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            agent.name,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: colors.ink,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            desktopDockModelLabel(selected, agent.name),
                            style: TextStyle(
                              fontFamily: 'GeistMono',
                              fontSize: 11.5,
                              color: colors.inkMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                else
                  _Chip(
                    key: Key('composer.agent.${_key(agent.model)}'),
                    selected: false,
                    enabled: enabled,
                    label: agent.name,
                    tooltip: agent.name,
                    tint: desktopAgentTint(context, agent.provider),
                    onTap: () {
                      if (!isCurrent()) return;
                      DjlHaptics.selection();
                      desktop.setModel(agent.model['id'] as String);
                    },
                    child: DesktopAgentLogo(provider: agent.provider, size: 20),
                  ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({
    super.key,
    required this.selected,
    required this.enabled,
    required this.label,
    required this.onTap,
    required this.child,
    this.tint,
    this.tooltip,
  });
  final bool selected, enabled;
  final String label;
  final VoidCallback onTap;
  final Widget child;
  final Color? tint;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final chip = Semantics(
      button: true,
      selected: selected,
      enabled: enabled,
      label: label,
      excludeSemantics: true,
      onTap: enabled ? onTap : null,
      child: Opacity(
        opacity: enabled ? 1 : .5,
        child: Material(
          color: selected ? colors.surface : tint,
          shape: StadiumBorder(
            side: BorderSide(
              color: selected ? colors.ink : colors.hairline,
              width: selected ? 1.5 : 1,
            ),
          ),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: enabled ? onTap : null,
            child: Container(
              height: 44,
              constraints: const BoxConstraints(minWidth: 44),
              padding: selected
                  ? const EdgeInsets.fromLTRB(5, 0, 14, 0)
                  : EdgeInsets.zero,
              alignment: Alignment.center,
              child: child,
            ),
          ),
        ),
      ),
    );
    return tooltip == null
        ? chip
        : Tooltip(message: tooltip, excludeFromSemantics: true, child: chip);
  }
}
