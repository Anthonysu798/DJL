import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../l10n/l10n.dart';
import '../../pairing/data/pairing_repository.dart';
import '../domain/desktop_effort_ladder.dart';
import '../domain/desktop_model_order.dart';
import 'desktop_model_panel_source.dart';
import 'desktop_effort_slider.dart';
import 'desktop_runtime_labels.dart';

/// Providers with a real mark in `assets/agents/`. Everything else gets a
/// neutral monogram rather than an invented logo.
const _providerMarks = {
  'codex',
  'claudeAgent',
  'cursor',
  'gemini',
  'grok',
  'kimi',
  'iflow',
  'qwen',
  'codebuddy',
  'pi',
  'opencode',
  'droid',
  'kilo',
  'muse',
  'copilot',
  'djlCloud',
};

/// Marks that keep their own brand colour; the rest follow the ink.
const _colourMarks = {'claudeAgent', 'gemini'};

/// The desktop's fast-mode amber.
const _fastAmber = Color(0xfffbbf24);

const _tabSize = 40.0, _tabGap = 2.0, _stripPad = 6.0, _underline = 16.0;

/// The desktop's model and effort picker on liquid glass: provider tabs,
/// search, the model list and the effort slider. Picking a model closes it
/// with the model's id; effort and speed apply in place.
class DesktopModelPanel extends StatefulWidget {
  const DesktopModelPanel({
    super.key,
    required this.controller,
    required this.isCurrent,
  });
  final DesktopModelPanelSource controller;
  final bool Function() isCurrent;

  static const double width = 312, radius = 22;

  @override
  State<DesktopModelPanel> createState() => _DesktopModelPanelState();
}

class _DesktopModelPanelState extends State<DesktopModelPanel> {
  final _search = TextEditingController();
  final _focus = FocusNode();
  final _tabKeys = <String, GlobalKey>{};
  final _selectedRow = GlobalKey();
  String? _tab, _error, _shownTab;
  bool _revealedSelection = false;

  bool get _current =>
      mounted &&
      widget.isCurrent() &&
      ModalRoute.of(context)?.isCurrent == true;

  @override
  void dispose() {
    _search.dispose();
    _focus.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    if (!_current || widget.controller.isLoadingModels) return;
    setState(() => _error = null);
    try {
      await widget.controller.refreshModels();
    } catch (e) {
      if (_current) setState(() => _error = e.toString());
    }
  }

  void _chooseModel(String id) {
    final desktop = widget.controller;
    if (_current &&
        !desktop.isLoadingModels &&
        desktop.models.any((m) => m['id'] == id)) {
      DjlHaptics.selection();
      Navigator.pop(context, id);
    }
  }

  void _chooseTab(String group) {
    if (!_current) return;
    if (group != _tab) DjlHaptics.selection();
    // Choosing a tab clears the search, as on the desktop.
    setState(() {
      _tab = group;
      _search.clear();
    });
  }

  /// [model] is the model the slider was built for: a menu left open over a
  /// model that changed since must not set its effort on the new one.
  void _commitEffort(String value, String? model) {
    final desktop = widget.controller;
    if (!_current ||
        model != desktop.model ||
        !desktop.reasoningEfforts.contains(value)) {
      return;
    }
    desktop.setEffort(value);
  }

  void _toggleFast(String? model) {
    final desktop = widget.controller;
    if (!_current || model != desktop.model) return;
    final next = desktop.serviceTier == 'fast' ? 'default' : 'fast';
    if (next == 'fast' && !desktop.supportsFastMode) return;
    DjlHaptics.selection();
    desktop.setServiceTier(next);
  }

  void _clearSearch() {
    if (!_current) return;
    DjlHaptics.tap();
    setState(_search.clear);
  }

  /// Scrolls the chosen tab and, on opening, the selected model into view.
  void _reveal(String? tab) {
    final revealRow = !_revealedSelection;
    _revealedSelection = true;
    if (tab == _shownTab && !revealRow) return;
    _shownTab = tab;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final duration = DjlMotion.of(context);
      final chip = _tabKeys[tab]?.currentContext;
      if (chip != null && chip.mounted) {
        Scrollable.ensureVisible(
          chip,
          alignment: .5,
          duration: revealRow ? Duration.zero : duration,
          curve: DjlMotion.curve,
        );
      }
      final row = _selectedRow.currentContext;
      if (revealRow && row != null && row.mounted) {
        Scrollable.ensureVisible(
          row,
          alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    key: const Key('composer.runtime.popover'),
    width: DesktopModelPanel.width,
    child: DjlGlassPanel(
      clear: true,
      radius: DesktopModelPanel.radius,
      child: Semantics(
        scopesRoute: true,
        namesRoute: true,
        explicitChildNodes: true,
        label: context.l10n.chatUiChatControls,
        child: LayoutBuilder(
          builder: (context, box) => ListenableBuilder(
            listenable: widget.controller,
            builder: (context, _) => _content(box.maxHeight),
          ),
        ),
      ),
    ),
  );

  Widget _content(double maxHeight) {
    final desktop = widget.controller;
    final colors = DjlColors.of(context);
    final l10n = context.l10n;
    if (!widget.isCurrent()) {
      return Padding(
        padding: const EdgeInsets.all(16),
        child: Text(
          l10n.chatUiControlsConnectionChanged,
          style: TextStyle(fontSize: 15, color: colors.ink),
        ),
      );
    }
    final untagged = l10n.chatUiModelsGroup;
    String group(RemoteJson m) => desktopModelProvider(m) ?? untagged;
    // Newest first inside every provider.
    // Claude's "Default" alias carries the id of the model it resolves
    // to; it stays at the end, where the desktop lists it.
    final models = sortModelsNewestFirst(
      orderedDesktopModels(desktop.models),
      (m) => desktopModelTitle(m).toLowerCase().startsWith('default')
          ? 'default'
          : desktopModelSortName(m),
    );
    final groups = models.map(group).toSet().toList()..sort();
    final marks = <String, String?>{};
    for (final m in models) {
      final id = m['djlProvider'];
      marks.putIfAbsent(group(m), () => id is String ? id : null);
    }
    final selected = desktop.selectedModel;
    final tab = _tab != null && groups.contains(_tab)
        ? _tab
        : selected != null && groups.contains(group(selected))
        ? group(selected)
        : groups.firstOrNull;
    final query = _search.text.trim().toLowerCase();
    final searching = query.isNotEmpty;
    bool matches(RemoteJson m) => [
      desktopModelTitle(m),
      m['displayName'] ?? m['display_name'] ?? '',
      desktopModelProvider(m) ?? '',
      m['model'] ?? '',
    ].join(' ').toLowerCase().contains(query);
    // A search looks through every provider, grouped by provider.
    final sections = [
      for (final name in groups)
        if (searching || name == tab)
          if (models
                  .where((m) => group(m) == name && (!searching || matches(m)))
                  .toList()
              case final rows when rows.isNotEmpty)
            (name, rows),
    ];
    final showTabs = groups.length > 1 || marks.values.any((m) => m != null);
    _reveal(tab);

    final model = desktop.model;
    final efforts = desktopEffortLadder(desktop.reasoningEfforts);
    final recommended =
        '${selected?['defaultReasoningEffort'] ?? selected?['default_reasoning_effort'] ?? ''}';
    final bolt = model != null && desktop.supportsFastMode
        ? _bolt(desktop.serviceTier == 'fast', model)
        : null;
    final Widget? footer = model != null && efforts.length > 1
        ? KeyedSubtree(
            // A new model is a new ladder, as on the desktop.
            key: ValueKey('runtime.effort.$model'),
            child: DesktopEffortSlider(
              key: const Key('runtime.effort.slider'),
              levels: efforts,
              value: desktop.effort,
              recommended: efforts.contains(recommended)
                  ? recommended
                  : efforts.first,
              top: desktopTopEffort(efforts),
              headerAction: bolt,
              onCommit: (value) => _commitEffort(value, model),
            ),
          )
        : bolt == null
        ? null
        : Padding(
            padding: const EdgeInsets.fromLTRB(14, 6, 10, 6),
            child: Row(
              children: [
                Text(
                  l10n.chatUiSpeed,
                  style: TextStyle(fontSize: 15, color: colors.inkMuted),
                ),
                const Spacer(),
                bolt,
              ],
            ),
          );
    final scaler = MediaQuery.textScalerOf(context);
    final fixed =
        (showTabs ? 48 : 0) +
        scaler.scale(15) +
        30 +
        (footer == null ? 0 : scaler.scale(15) * 3 + 90) +
        (_error == null ? 0 : 40);
    final listMax = (maxHeight - fixed).clamp(96.0, 264.0);
    final hairline = BorderSide(color: colors.ink.withValues(alpha: .08));
    // The whole panel scrolls only when large text leaves the list no room.
    return SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (showTabs)
            DecoratedBox(
              decoration: BoxDecoration(border: Border(bottom: hairline)),
              child: _tabStrip(groups, marks, tab, searching, colors),
            ),
          DecoratedBox(
            decoration: BoxDecoration(border: Border(bottom: hairline)),
            child: _searchRow(desktop, colors),
          ),
          if (_error != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 8, 14, 0),
              child: Text(
                _error!,
                style: TextStyle(fontSize: 13, color: colors.danger),
              ),
            ),
          KeyedSubtree(
            key: const Key('desktop_runtime_model'),
            child: ConstrainedBox(
              constraints: BoxConstraints(maxHeight: listMax, minHeight: 80),
              child: _list(desktop, models, sections, searching, tab, marks),
            ),
          ),
          if (footer != null)
            DecoratedBox(
              decoration: BoxDecoration(border: Border(top: hairline)),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 2),
                child: footer,
              ),
            ),
        ],
      ),
    );
  }

  Widget _tabStrip(
    List<String> groups,
    Map<String, String?> marks,
    String? tab,
    bool searching,
    DjlColors colors,
  ) {
    final index = tab == null ? -1 : groups.indexOf(tab);
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: _stripPad),
      child: Stack(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(
              spacing: _tabGap,
              children: [
                for (final name in groups)
                  _providerTab(name, marks[name], name == tab, colors),
              ],
            ),
          ),
          // The underline glides between tabs; a search hides it.
          AnimatedPositioned(
            duration: DjlMotion.of(context, const Duration(milliseconds: 300)),
            curve: DjlMotion.curve,
            left:
                (index < 0 ? 0 : index) * (_tabSize + _tabGap) +
                (_tabSize - _underline) / 2,
            bottom: 0,
            width: _underline,
            height: 2,
            child: AnimatedOpacity(
              opacity: searching || index < 0 ? 0 : 1,
              duration: DjlMotion.of(context, DjlMotion.fast),
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: colors.ink,
                  borderRadius: BorderRadius.circular(1),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _providerTab(
    String name,
    String? mark,
    bool selected,
    DjlColors colors,
  ) => KeyedSubtree(
    key: _tabKeys.putIfAbsent(name, GlobalKey.new),
    child: Tooltip(
      message: name,
      child: MergeSemantics(
        child: Semantics(
          selected: selected,
          label: name,
          child: TextButton(
            key: ValueKey('runtime.provider.$name'),
            onPressed: () => _chooseTab(name),
            style: TextButton.styleFrom(
              foregroundColor: colors.ink,
              overlayColor: colors.ink,
              minimumSize: const Size.square(_tabSize),
              maximumSize: const Size.square(_tabSize),
              padding: EdgeInsets.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            child: AnimatedOpacity(
              opacity: selected ? 1 : .6,
              duration: DjlMotion.of(context, DjlMotion.fast),
              child: DesktopProviderMark(
                provider: mark,
                label: name,
                color: colors.ink,
                size: 18,
              ),
            ),
          ),
        ),
      ),
    ),
  );

  Widget _searchRow(DesktopModelPanelSource desktop, DjlColors colors) {
    final hasText = _search.text.isNotEmpty;
    return ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 46),
      child: Padding(
        padding: const EdgeInsetsDirectional.only(start: 14, end: 4),
        child: Row(
          children: [
            Icon(DjlIcons.search, size: 16, color: colors.inkMuted),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                key: const Key('runtime.catalog.search'),
                controller: _search,
                focusNode: _focus,
                autocorrect: false,
                enableSuggestions: false,
                textCapitalization: TextCapitalization.none,
                textInputAction: TextInputAction.search,
                cursorColor: colors.ink,
                style: TextStyle(fontSize: 15, color: colors.ink),
                onChanged: (_) {
                  if (_current) setState(() {});
                },
                onSubmitted: (_) {
                  if (_current) _focus.unfocus();
                },
                decoration: InputDecoration(
                  hintText: context.l10n.chatUiSearchModels,
                  hintStyle: TextStyle(fontSize: 15, color: colors.inkMuted),
                  hintMaxLines: 1,
                  isDense: true,
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 12),
                ),
              ),
            ),
            ExcludeSemantics(
              excluding: !hasText,
              child: IgnorePointer(
                ignoring: !hasText,
                child: AnimatedOpacity(
                  opacity: hasText ? 1 : 0,
                  duration: DjlMotion.of(context, DjlMotion.fast),
                  curve: DjlMotion.curve,
                  child: _iconButton(
                    tooltip: context.l10n.chatUiClearModelSearch,
                    onPressed: _clearSearch,
                    color: colors.inkMuted,
                    child: const Icon(DjlIcons.clear, size: 16),
                  ),
                ),
              ),
            ),
            _iconButton(
              tooltip: context.l10n.chatUiRefreshModels,
              color: colors.inkMuted,
              onPressed:
                  _current && desktop.connected && !desktop.isLoadingModels
                  ? () {
                      DjlHaptics.tap();
                      _refresh();
                    }
                  : null,
              child: desktop.isLoadingModels
                  ? SizedBox.square(
                      dimension: 14,
                      child: CircularProgressIndicator(
                        strokeWidth: 1.6,
                        color: colors.inkMuted,
                      ),
                    )
                  : const Icon(DjlIcons.refresh, size: 17),
            ),
          ],
        ),
      ),
    );
  }

  Widget _iconButton({
    required String tooltip,
    required VoidCallback? onPressed,
    required Color color,
    required Widget child,
  }) => IconButton(
    tooltip: tooltip,
    onPressed: onPressed,
    color: color,
    disabledColor: DjlColors.of(context).inkFaint,
    padding: EdgeInsets.zero,
    style: IconButton.styleFrom(
      minimumSize: const Size.square(36),
      maximumSize: const Size.square(36),
      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
    ),
    icon: child,
  );

  /// The desktop's fast-mode bolt: amber when on.
  Widget _bolt(bool on, String model) {
    final colors = DjlColors.of(context);
    // Merged, so the toggled state lands on the button's own node.
    return MergeSemantics(
      child: Semantics(
        toggled: on,
        child: IconButton(
          key: const Key('runtime.speed'),
          tooltip: context.l10n.chatUiFastMode,
          onPressed: () => _toggleFast(model),
          padding: EdgeInsets.zero,
          style: IconButton.styleFrom(
            minimumSize: const Size.square(32),
            maximumSize: const Size.square(32),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
            ),
          ),
          icon: SvgPicture.asset(
            'assets/icons/runtime/zap.svg',
            width: 16,
            height: 16,
            excludeFromSemantics: true,
            colorFilter: ColorFilter.mode(
              on ? _fastAmber : colors.inkMuted,
              BlendMode.srcIn,
            ),
          ),
        ),
      ),
    );
  }

  Widget _list(
    DesktopModelPanelSource desktop,
    List<RemoteJson> models,
    List<(String, List<RemoteJson>)> sections,
    bool searching,
    String? tab,
    Map<String, String?> marks,
  ) {
    final colors = DjlColors.of(context);
    final l10n = context.l10n;
    if (desktop.isLoadingModels) {
      return Semantics(
        label: l10n.chatUiLoadingModels,
        child: ExcludeSemantics(
          child: ListView(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            padding: const EdgeInsets.all(6),
            children: [
              for (var i = 0; i < 6; i++)
                SizedBox(
                  height: 44,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Container(
                        width: i % 3 == 2 ? 96 : 144,
                        height: 14,
                        decoration: BoxDecoration(
                          color: colors.ink.withValues(alpha: .06),
                          borderRadius: BorderRadius.circular(7),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      );
    }
    if (models.isEmpty) {
      return _message(l10n.chatUiNoModels, hint: l10n.chatUiNoModelsHint);
    }
    if (sections.isEmpty) return _message(l10n.chatUiNoMatchingModels);
    final labels = searching || sections.length > 1;
    // Re-keyed on every tab or search change, so the rows ease in.
    return TweenAnimationBuilder<double>(
      key: ValueKey('${tab ?? ''}|${_search.text.trim()}'),
      tween: Tween(begin: 0, end: 1),
      duration: DjlMotion.of(context, const Duration(milliseconds: 180)),
      curve: DjlMotion.curve,
      builder: (context, value, child) => Opacity(
        opacity: value,
        child: Transform.translate(
          offset: Offset(0, 3 * (1 - value)),
          child: child,
        ),
      ),
      child: ListView(
        key: const Key('runtime.catalog.list'),
        shrinkWrap: true,
        padding: const EdgeInsets.all(6),
        keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
        children: [
          for (final (index, (name, rows)) in sections.indexed) ...[
            if (labels) _sectionLabel(name, marks[name], top: index == 0),
            for (final model in rows) _row(model),
          ],
        ],
      ),
    );
  }

  Widget _sectionLabel(String name, String? mark, {required bool top}) {
    final colors = DjlColors.of(context);
    return Padding(
      padding: EdgeInsets.fromLTRB(12, top ? 6 : 12, 12, 4),
      child: Semantics(
        header: true,
        child: Row(
          children: [
            DesktopProviderMark(
              provider: mark,
              label: name,
              color: colors.inkMuted,
              size: 13,
            ),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                  color: colors.inkMuted,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _row(RemoteJson model) {
    final colors = DjlColors.of(context);
    final selected = model['id'] == widget.controller.model;
    return KeyedSubtree(
      key: selected ? _selectedRow : null,
      child: MergeSemantics(
        child: Semantics(
          selected: selected,
          child: TextButton(
            key: ValueKey('runtime.model.${model['id']}'),
            onPressed: () => _chooseModel(model['id'] as String),
            style: TextButton.styleFrom(
              foregroundColor: colors.ink,
              backgroundColor: selected
                  ? colors.ink.withValues(alpha: .08)
                  : null,
              overlayColor: colors.ink,
              splashFactory: NoSplash.splashFactory,
              alignment: AlignmentDirectional.centerStart,
              padding: const EdgeInsetsDirectional.only(start: 12, end: 10),
              minimumSize: const Size(0, 44),
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              shape: RoundedSuperellipseBorder(
                borderRadius: BorderRadius.circular(
                  DesktopModelPanel.radius - 6,
                ),
              ),
            ),
            child: Text(
              desktopModelTitle(model),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 15,
                height: 1.25,
                fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
                color: selected ? colors.ink : colors.ink.withValues(alpha: .8),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _message(String text, {String? hint}) {
    final colors = DjlColors.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            text,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w500,
              color: colors.ink,
            ),
          ),
          if (hint != null) ...[
            const SizedBox(height: 6),
            Text(
              hint,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13,
                height: 1.4,
                color: colors.inkMuted,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

/// A provider's real mark, or a neutral monogram when none ships with the app.
class DesktopProviderMark extends StatelessWidget {
  const DesktopProviderMark({
    super.key,
    required this.provider,
    required this.label,
    required this.color,
    required this.size,
  });
  final String? provider;
  final String label;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final mark = provider;
    if (mark != null && _providerMarks.contains(mark)) {
      return SvgPicture.asset(
        'assets/agents/$mark.svg',
        width: size,
        height: size,
        excludeFromSemantics: true,
        colorFilter: _colourMarks.contains(mark)
            ? null
            : ColorFilter.mode(color, BlendMode.srcIn),
      );
    }
    final letter = label.trim().isEmpty
        ? '?'
        : label.trim().characters.first.toUpperCase();
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: color.withValues(alpha: .45)),
        ),
        child: Text(
          letter,
          textScaler: TextScaler.noScaling,
          style: TextStyle(
            fontSize: size * .56,
            fontWeight: FontWeight.w600,
            height: 1,
            color: color,
          ),
        ),
      ),
    );
  }
}
