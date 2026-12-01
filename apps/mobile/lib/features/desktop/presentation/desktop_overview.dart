import 'dart:async';
import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../pairing/data/pairing_repository.dart';
import '../data/desktop_overview_repository.dart';
import '../domain/desktop_overview.dart';
import 'desktop_controller.dart';
import 'desktop_composer_options_menu.dart';
import 'desktop_thread_actions.dart';
import 'desktop_thread_menu.dart';
import 'desktop_thread_time.dart';
import '../../groups/presentation/groups_controller.dart';
import '../../groups/presentation/groups_page.dart';
import '../../bots/presentation/bots_controller.dart';
import '../../bots/presentation/bots_page.dart';
import '../../../app/desktop_deep_link.dart';
import '../domain/desktop_attention.dart';
import 'desktop_attention_list.dart';

import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_haptics.dart';

import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_glass_menu.dart';
import '../../../core/presentation/djl_tab_bar.dart';
import '../../../l10n/l10n.dart';

class DesktopOverview extends StatefulWidget {
  const DesktopOverview({
    super.key,
    required this.desktop,
    required this.onNavigation,
    required this.onConnections,
    required this.onSecureDetails,
    required this.onHost,
    required this.onProject,
    required this.onQuickChat,
    required this.onChat,
    required this.emptyPanel,
    required this.feedback,
    this.navigationNotice,
    this.switchOverlay,
    this.groups,
    this.bots,
    this.settings,
  });
  final DesktopController desktop;
  final VoidCallback onNavigation,
      onConnections,
      onSecureDetails,
      onHost,
      onProject,
      onQuickChat;
  final Future<void> Function(
    RemoteJson? thread, {
    String? cwd,
    DesktopDraftSource? source,
  })
  onChat;
  final Widget emptyPanel, feedback;
  final Widget? navigationNotice, switchOverlay;

  /// Group chats on this Mac; adds the Groups tab when present.
  final GroupsController? groups;

  /// Bots on this computer; adds the Bots tab when its DJL serves them.
  final BotsController? bots;

  /// Builds the Settings tab; the tab is hidden when null. `showHome`
  /// returns to the chats.
  final Widget Function(BuildContext context, VoidCallback showHome)? settings;
  @override
  State<DesktopOverview> createState() => _DesktopOverviewState();
}

class _DesktopOverviewState extends State<DesktopOverview> {
  DesktopOverviewScope _scope = DesktopOverviewScope.studio;
  _HomeTab _tab = _HomeTab.chats;
  bool get _groupsScope => _tab == _HomeTab.groups && widget.groups != null;
  final _expandedChildren = <String>{};
  Object? _binding;
  Object? _identity;
  int _metadataRevision = 0;
  List<String> _roots = [];
  late DesktopOverviewRepository _repository;
  DesktopController get desktop => widget.desktop;
  bool get _metadataReady =>
      desktop.connected &&
      desktop.state == 'connected' &&
      desktop.active != null;
  Object get _currentBinding => (
    desktop.active?.macDeviceId,
    desktop.active?.data['macIdentityPublicKey'],
    desktop.host.connectionRevision,
    _metadataReady,
    desktop.threadList.data,
  );
  bool _current(Object binding, int revision) =>
      mounted &&
      _binding == binding &&
      _currentBinding == binding &&
      _metadataRevision == revision;
  VoidCallback _owned(VoidCallback action) {
    final binding = _currentBinding;
    return () {
      if (mounted && _currentBinding == binding) action();
    };
  }

  String? get _defaultProjectPath {
    final projects = projectDesktopOverview(
      desktop.threadList.data.visible(),
      scope: DesktopOverviewScope.projects,
      projectlessRoots: _roots,
    );
    return projects
            .expand((group) => group.threads)
            .where(
              (thread) =>
                  desktopConversationFolder(thread, projectlessRoots: _roots) !=
                  null,
            )
            .firstOrNull?['cwd']
        as String?;
  }

  @override
  void initState() {
    super.initState();
    _listen();
  }

  void _listen() {
    desktop.addListener(_observeBinding);
    _observeBinding();
  }

  void _observeBinding() {
    final binding = _currentBinding;
    if (_binding == binding) return;
    _binding = binding;
    _repository = DesktopOverviewRepository(desktop.transport);
    final identity = (
      desktop.active?.macDeviceId,
      desktop.active?.data['macIdentityPublicKey'],
      desktop.threadList.data,
    );
    if (_identity != identity) {
      _identity = identity;
      _expandedChildren.clear();
    }
    final revision = ++_metadataRevision;
    _roots = List.of(desktop.threadList.data.projectlessChatRoots);
    if (_metadataReady) unawaited(_loadRoots(binding, revision));
  }

  Future<void> _loadRoots(Object binding, int revision) async {
    try {
      final roots = await _repository.projectlessRoots();
      if (!_current(binding, revision)) return;
      if (listEquals(_roots, roots)) return;
      setState(() => _roots = roots);
      desktop.threadList.data.projectlessChatRoots
        ..clear()
        ..addAll(roots);
      desktop.threadList.scheduleSave();
    } catch (_) {
      // Older bridges retain the same generated-path classification fallback.
    }
  }

  @override
  void didUpdateWidget(DesktopOverview oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.desktop != desktop) {
      oldWidget.desktop.removeListener(_observeBinding);
      _binding = null;
      _listen();
    }
  }

  @override
  void dispose() {
    desktop.removeListener(_observeBinding);
    super.dispose();
  }

  List<DesktopOverviewGroup> _groups(DesktopOverviewScope scope) =>
      projectDesktopOverview(
        desktop.threadList.data.visible(
          archived: desktop.threadList.showArchived,
        ),
        scope: scope,
        pinned: desktop.threadList.data.pinned,
        projectlessRoots: _roots,
      );
  void _chooseScope(DesktopOverviewScope scope) {
    setState(() => _scope = scope);
  }

  void _toggleProject(String path) {
    final collapsed = desktop.threadList.data.overviewCollapsedProjects;
    setState(() {
      if (!collapsed.remove(path)) collapsed.add(path);
    });
    desktop.threadList.scheduleSave();
  }

  void _toggleAll(List<DesktopOverviewGroup> groups) {
    final paths = groups.where((g) => g.project).map((g) => g.id).toSet();
    final collapsed = desktop.threadList.data.overviewCollapsedProjects;
    setState(() {
      if (paths.every(collapsed.contains)) {
        collapsed.removeAll(paths);
      } else {
        collapsed.addAll(paths);
      }
    });
    desktop.threadList.scheduleSave();
  }

  Color get _secondary => Theme.of(context).colorScheme.onSurfaceVariant;

  // Header controls sit on one flat neutral fill, like the rest of the page.
  Widget _surface(Widget child) => DjlControlSurface(child: child);
  Widget _button({
    required String label,
    required Widget child,
    required VoidCallback? onTap,
  }) => Tooltip(
    message: label,
    excludeFromSemantics: true,
    child: Semantics(
      container: true,
      label: label,
      button: true,
      enabled: onTap != null,
      onTap: onTap,
      excludeSemantics: true,
      child: _PressScale(
        child: _surface(
          InkWell(
            onTap: onTap == null
                ? null
                : () {
                    DjlHaptics.tap();
                    onTap();
                  },
            child: child,
          ),
        ),
      ),
    ),
  );

  Future<void> _openMore(BuildContext anchor) async {
    final box = anchor.findRenderObject()! as RenderBox;
    final rect = box.localToGlobal(Offset.zero) & box.size;
    final ready = desktop.runtimeReady;
    final bots = _tab == _HomeTab.bots ? widget.bots : null;
    final hiddenBots = bots?.bots.any((bot) => bot.hidden) ?? false;
    final action = await showDjlGlassMenu<String>(
      context,
      anchor: rect,
      label: context.l10n.chatUiMoreActions,
      sections: [
        // The Bots tab shows bot items; chats-only items stay on Chats.
        if (bots != null)
          [
            DjlMenuItem(
              'bot-chat',
              context.l10n.botsMenuNewChatWith,
              DjlIcons.compose,
              enabled: bots.available && bots.bots.isNotEmpty,
            ),
            if (hiddenBots)
              DjlMenuItem(
                'bot-hidden',
                bots.showHidden
                    ? context.l10n.botsMenuHideHidden
                    : context.l10n.botsMenuShowHidden,
                bots.showHidden ? DjlIcons.hidden : DjlIcons.visible,
              ),
            DjlMenuItem(
              'bot-refresh',
              context.l10n.chatUiMenuRefresh,
              DjlIcons.refresh,
              enabled: bots.available,
            ),
          ]
        else
          [
            DjlMenuItem(
              'chat',
              context.l10n.chatUiMenuNewChat,
              DjlIcons.compose,
              enabled: ready,
            ),
            DjlMenuItem(
              'quick-chat',
              context.l10n.chatUiMenuQuickChat,
              DjlIcons.quick,
              enabled: ready,
            ),
            DjlMenuItem(
              'project',
              context.l10n.chatUiMenuNewProject,
              DjlIcons.folderAdd,
              enabled: ready,
            ),
          ],
        [
          DjlMenuItem(
            'connections',
            context.l10n.chatUiMenuConnections,
            DjlIcons.link,
          ),
          DjlMenuItem(
            'secure',
            context.l10n.chatUiMenuSecurePairing,
            DjlIcons.shieldCheck,
            enabled: desktop.canEnterManualPairing,
          ),
          if (desktop.active != null)
            DjlMenuItem(
              'host',
              context.l10n.chatUiMenuYourMac,
              DjlIcons.laptop,
            ),
        ],
        if (bots == null)
          [
            DjlMenuItem(
              'archive',
              desktop.threadList.showArchived
                  ? context.l10n.chatUiMenuActiveChats
                  : context.l10n.chatUiArchivedChats,
              desktop.threadList.showArchived
                  ? DjlIcons.chats
                  : DjlIcons.archive,
            ),
            DjlMenuItem(
              'refresh',
              context.l10n.chatUiMenuRefresh,
              DjlIcons.refresh,
              enabled: desktop.connected,
            ),
          ],
        if (desktop.connected)
          [
            DjlMenuItem(
              'disconnect',
              context.l10n.chatUiMenuDisconnect,
              DjlIcons.power,
              destructive: true,
            ),
          ],
      ],
    );
    if (!mounted) return;
    switch (action) {
      case 'connections':
        widget.onConnections();
      case 'secure':
        widget.onSecureDetails();
      case 'host':
        widget.onHost();
      case 'project':
        widget.onProject();
      case 'chat':
        widget.onChat(
          null,
          cwd: _defaultProjectPath,
          source: DesktopDraftSource.generalChat,
        );
      case 'quick-chat':
        widget.onQuickChat();
      case 'disconnect':
        desktop.disconnect();
      case 'archive':
        desktop.threadList.filter(archived: !desktop.threadList.showArchived);
      case 'refresh':
        desktop.refreshThreads();
      case 'bot-chat':
        await BotsList.startChatWith(context, bots!, _openBotChat);
      case 'bot-hidden':
        bots!.toggleHidden();
      case 'bot-refresh':
        await bots!.refresh();
    }
  }

  Future<void> _openBotChat(String threadId) => widget.onChat({'id': threadId});

  String get _statusLabel {
    if (desktop.connected) {
      return desktop.selectedDeviceName ?? context.l10n.chatUiStatusOffline;
    }
    if (desktop.state == 'connecting' || desktop.state == 'resolving') {
      return context.l10n.chatUiStatusConnecting;
    }
    if (desktop.state == 'desktop offline') {
      return switch (desktop.hostOfflineSince) {
        // Says since when, so a sleeping computer does not read as a lost connection.
        final since? => context.l10n.chatUiStatusDeviceOfflineSince(
          TimeOfDay.fromDateTime(since).format(context),
        ),
        null => context.l10n.chatUiStatusDeviceOffline,
      };
    }
    return context.l10n.chatUiStatusOffline;
  }

  /// [titled]: show DJL and the connection status here; off while the
  /// greeting below carries them.
  Widget _header({bool titled = true}) {
    final scheme = Theme.of(context).colorScheme;
    final online = desktop.connected;
    final label = _statusLabel;
    final groupsTab = _tab == _HomeTab.groups && widget.groups != null;
    final create = switch (_tab) {
      _HomeTab.chats => (
        const Key('home.newChat'),
        context.l10n.chatUiNewChat,
        DjlIcons.compose,
        desktop.runtimeReady ? _owned(_newChat) : null,
      ),
      _HomeTab.groups when groupsTab => (
        const Key('home.newGroup'),
        context.l10n.chatUiNewGroup,
        DjlIcons.add,
        widget.groups!.available
            ? () => GroupsList.create(context, widget.groups!)
            : null,
      ),
      _ => null,
    };
    Widget pillIcon(
      Key? key,
      String tooltip,
      IconData icon,
      VoidCallback? tap,
    ) => _PressScale(
      child: IconButton(
        key: key,
        tooltip: tooltip,
        onPressed: tap,
        constraints: const BoxConstraints.tightFor(width: 44, height: 40),
        padding: EdgeInsets.zero,
        iconSize: 20,
        color: scheme.onSurface,
        disabledColor: DjlColors.of(context).inkFaint,
        icon: Icon(icon),
      ),
    );
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
      child: Row(
        children: [
          _button(
            label: context.l10n.chatUiOpenNavigation,
            onTap: widget.onNavigation,
            child: SizedBox.square(
              dimension: 40,
              child: Center(
                child: SizedBox(
                  width: 18,
                  height: 12,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(height: 2, width: 18, color: scheme.onSurface),
                      Container(height: 2, width: 10, color: scheme.onSurface),
                    ],
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          if (!titled)
            const Spacer()
          else
            Expanded(
              child: Semantics(
                label: context.l10n.chatUiConnectionStatus(label),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    ExcludeSemantics(
                      child: Text(
                        'DJL',
                        style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                          fontSize: 18,
                          fontWeight: FontWeight.w600,
                          height: 1.2,
                        ),
                      ),
                    ),
                    ExcludeSemantics(
                      child: Row(
                        children: [
                          Container(
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: online
                                  ? scheme.onSurface
                                  : _secondary.withValues(alpha: .45),
                            ),
                          ),
                          const SizedBox(width: 5),
                          Flexible(
                            child: Text(
                              label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: Theme.of(context).textTheme.bodySmall!
                                  .copyWith(
                                    fontSize: 12,
                                    height: 1.3,
                                    color: _secondary,
                                  ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          const SizedBox(width: 8),
          _surface(
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (create case (final key, final tip, final icon, final tap))
                  pillIcon(key, tip, icon, tap),
                Builder(
                  builder: (anchor) => pillIcon(
                    null,
                    context.l10n.chatUiMoreActions,
                    DjlIcons.more,
                    () => _openMore(anchor),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  void _newChat() {
    DjlHaptics.tap();
    _startNewChat();
  }

  void _startNewChat() => widget.onChat(
    null,
    cwd: _scope == DesktopOverviewScope.projects ? _defaultProjectPath : null,
    source: DesktopDraftSource.generalChat,
  );

  /// A large, quiet greeting that opens the home, like the first line of a
  /// letter: the time of day, then what DJL is for.
  Widget _greeting() {
    final hour = DateTime.now().hour;
    final l10n = context.l10n;
    final hello = hour < 12
        ? l10n.homeGreetingMorning
        : hour < 18
        ? l10n.homeGreetingAfternoon
        : l10n.homeGreetingEvening;
    final theme = Theme.of(context).textTheme;
    final label = _statusLabel;
    return Padding(
      key: const Key('home.greeting'),
      padding: const EdgeInsets.fromLTRB(20, 6, 20, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(
              hello,
              style: theme.headlineLarge!.copyWith(
                fontSize: 32,
                fontWeight: FontWeight.w600,
                letterSpacing: -.9,
                height: 1.1,
              ),
            ),
          ),
          const SizedBox(height: 8),
          // Which computer the chats come from, and whether it is there.
          Semantics(
            label: l10n.chatUiConnectionStatus(label),
            excludeSemantics: true,
            child: Row(
              children: [
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: desktop.connected
                        ? Theme.of(context).colorScheme.onSurface
                        : _secondary.withValues(alpha: .45),
                  ),
                ),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.bodyMedium!.copyWith(
                      fontSize: 15,
                      color: _secondary,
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

  Widget _scopes(List<DesktopOverviewGroup> groups) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 12, 0),
      child: Row(
        children: [
          // The desktop's two modes, Work and Code, as one quiet toggle.
          Flexible(
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: _ModeToggle(
                key: const Key('home.scope'),
                value: _scope,
                onChanged: _chooseScope,
              ),
            ),
          ),
          const Spacer(),
          if (_scope == DesktopOverviewScope.projects &&
              groups.any((g) => g.project))
            IconButton(
              tooltip:
                  groups
                      .where((g) => g.project)
                      .every(
                        (g) => desktop.threadList.data.overviewCollapsedProjects
                            .contains(g.id),
                      )
                  ? context.l10n.chatUiExpandAll
                  : context.l10n.chatUiCollapseAll,
              iconSize: 15,
              color: _secondary,
              onPressed: _owned(() => _toggleAll(groups)),
              icon: const Icon(DjlIcons.expand),
            ),
        ],
      ),
    );
  }

  Widget _threadRows(
    List<RemoteJson> rows, {
    String? parent,
    int depth = 0,
    Set<String> ancestors = const {},
  }) {
    final ids = rows.map((r) => r['id']).toSet();
    final visible = rows.where(
      (row) => parent == null
          ? row['parentThreadId'] == null ||
                !ids.contains(row['parentThreadId'])
          : row['parentThreadId'] == parent,
    );
    final ordered = visible.toList();
    return Column(
      children: [
        for (final thread in ordered) ...[
          if (depth == 0 && thread != ordered.first)
            Divider(
              height: .5,
              thickness: .5,
              indent: 60,
              color: DjlColors.of(context).hairline,
            ),
          _threadRow(thread, rows, depth),
          if (_expandedChildren.contains(thread['id']) &&
              !ancestors.contains(thread['id']))
            _threadRows(
              rows,
              parent: thread['id'] as String,
              depth: depth + 1,
              ancestors: {...ancestors, thread['id'] as String},
            ),
        ],
      ],
    );
  }

  Widget _threadRow(RemoteJson thread, List<RemoteJson> rows, int depth) {
    final id = thread['id'] as String, title = desktop.titleOf(thread);
    final owner = _currentBinding;
    final children = rows.any((row) => row['parentThreadId'] == id);
    void toggleChildren() {
      if (_currentBinding != owner) return;
      setState(() {
        if (!_expandedChildren.remove(id)) _expandedChildren.add(id);
      });
    }

    final colors = DjlColors.of(context);
    return Padding(
      key: ValueKey('desktop.thread.$id'),
      padding: EdgeInsets.only(left: depth * 14.0),
      child: Material(
        color: desktop.thread?['id'] == id
            ? djlTileColor(context)
            : Colors.transparent,
        child: InkWell(
          onTap: () {
            if (_currentBinding == owner) widget.onChat(thread);
          },
          child: Padding(
            padding: const EdgeInsets.only(left: 14, right: 4),
            child: Row(
              children: [
                // A small tile gives every chat the same clear anchor.
                Container(
                  width: 32,
                  height: 32,
                  decoration: BoxDecoration(
                    color: djlTileColor(context),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    depth == 0 ? DjlIcons.chat : DjlIcons.branch,
                    size: 16,
                    color: colors.inkMuted,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    child: Text(
                      title,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                        fontSize: 15,
                        fontWeight: FontWeight.w500,
                        letterSpacing: -.1,
                      ),
                    ),
                  ),
                ),
                // At very large text the title needs the whole row.
                if (MediaQuery.textScalerOf(context).scale(1) <= 1.5)
                  if (desktopThreadTime(thread) case final time?)
                    Padding(
                      padding: const EdgeInsets.only(left: 8),
                      child: Text(
                        desktopThreadTimeLabel(context, time),
                        style: Theme.of(context).textTheme.bodySmall!.copyWith(
                          fontSize: 12,
                          color: _secondary,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ),
                if (children)
                  Semantics(
                    container: true,
                    excludeSemantics: true,
                    button: true,
                    label: _expandedChildren.contains(id)
                        ? context.l10n.chatUiCollapseChildChats(title)
                        : context.l10n.chatUiExpandChildChats(title),
                    onTap: toggleChildren,
                    child: IconButton(
                      tooltip: _expandedChildren.contains(id)
                          ? context.l10n.chatUiCollapseChildChats(title)
                          : context.l10n.chatUiExpandChildChats(title),
                      iconSize: 12,
                      visualDensity: VisualDensity.compact,
                      icon: Icon(
                        _expandedChildren.contains(id)
                            ? DjlIcons.chevronDown
                            : DjlIcons.chevronRight,
                      ),
                      onPressed: toggleChildren,
                    ),
                  ),
                DjlGlassMenuButton<String>(
                  tooltip: context.l10n.chatUiDesktopChatActions,
                  padding: EdgeInsets.zero,
                  icon: Icon(DjlIcons.more, size: 15, color: _secondary),
                  itemBuilder: (menuContext) =>
                      desktopThreadActions(menuContext, desktop, thread),
                  onSelected: (action) {
                    if (_currentBinding == owner) {
                      performDesktopThreadAction(
                        context,
                        desktop,
                        thread,
                        action,
                        isCurrent: () => mounted && _currentBinding == owner,
                      );
                    }
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Object get _projectActionOwner =>
      (_currentBinding, desktop.transport.connectionRevision);

  Future<void> _projectActions(
    BuildContext anchor,
    DesktopOverviewGroup group,
    Object owner,
  ) async {
    if (!mounted || !anchor.mounted || !group.project) return;
    final pageContext = context;
    bool current() =>
        mounted &&
        pageContext.mounted &&
        _projectActionOwner == owner &&
        ModalRoute.of(pageContext)?.isCurrent == true;
    if (!current()) return;
    final action = await showDesktopComposerMenu(
      context: anchor,
      allowBelow: true,
      items: [
        PopupMenuItem(
          value: 'archive',
          child: DesktopThreadMenuLabel(
            title: anchor.l10n.chatUiArchiveProject,
            icon: DjlIcons.archive,
          ),
        ),
        PopupMenuItem(
          value: 'remove',
          child: DefaultTextStyle.merge(
            style: TextStyle(color: DjlColors.of(anchor).danger),
            child: DesktopThreadMenuLabel(
              title: anchor.l10n.chatUiRemoveFromPhone,
              icon: DjlIcons.delete,
            ),
          ),
        ),
      ],
    );
    if (action == null || !pageContext.mounted || !current()) return;
    final archive = action == 'archive';
    final title = archive
        ? pageContext.l10n.chatUiArchiveProject
        : pageContext.l10n.chatUiRemoveFromPhone;
    if (!pageContext.mounted) return;
    final review = archive
        ? showCupertinoModalPopup<bool>(
            context: pageContext,
            builder: (dialog) => Padding(
              padding: MediaQuery.viewInsetsOf(dialog),
              child: CupertinoActionSheet(
                title: Text(dialog.l10n.chatUiArchiveProjectTitle(group.label)),
                message: Text(dialog.l10n.chatUiArchiveProjectBody),
                actions: [
                  CupertinoActionSheetAction(
                    onPressed: () => Navigator.pop(dialog, true),
                    child: Text(title),
                  ),
                ],
                cancelButton: CupertinoActionSheetAction(
                  onPressed: () => Navigator.pop(dialog, false),
                  child: Text(dialog.l10n.commonCancel),
                ),
              ),
            ),
          )
        : showCupertinoDialog<bool>(
            context: pageContext,
            builder: (dialog) => CupertinoAlertDialog(
              title: Text(dialog.l10n.chatUiRemoveProjectTitle(group.label)),
              content: Text(dialog.l10n.chatUiRemoveProjectBody),
              actions: [
                CupertinoDialogAction(
                  onPressed: () => Navigator.pop(dialog, false),
                  child: Text(dialog.l10n.commonCancel),
                ),
                CupertinoDialogAction(
                  isDestructiveAction: true,
                  onPressed: () => Navigator.pop(dialog, true),
                  child: Text(title),
                ),
              ],
            ),
          );
    final accepted = await review;
    if (accepted != true || !current()) return;
    final ids = desktopProjectThreadIds(
      desktop.threadList.data,
      group,
      liveOnly: archive,
    );
    final affected = archive
        ? await desktop.threadList.archiveGroup(ids)
        : await desktop.threadList.removeGroupLocally(ids);
    if (!current()) return;
    final selected = desktop.thread?['id'];
    if (selected is String && affected.contains(selected)) {
      desktop.closeThread(selected);
    }
  }

  Widget _group(DesktopOverviewGroup group) {
    final path = group.path, label = group.label;
    final owner = _projectActionOwner;
    final toggle = !group.project
        ? null
        : _owned(() => _toggleProject(group.id));
    final collapsed =
        group.project &&
        desktop.threadList.data.overviewCollapsedProjects.contains(group.id);
    return Padding(
      key: ValueKey('desktop.overview.group.${group.id}'),
      padding: const EdgeInsets.only(bottom: 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (group.project || group.pinned)
            Row(
              children: [
                Expanded(
                  child: Builder(
                    builder: (anchor) => Semantics(
                      container: true,
                      button: group.project,
                      excludeSemantics: true,
                      onTap: toggle,
                      onLongPress: group.project
                          ? () => _projectActions(anchor, group, owner)
                          : null,
                      label: !group.project
                          ? label
                          : collapsed
                          ? context.l10n.chatUiExpandProject(label)
                          : context.l10n.chatUiCollapseProject(label),
                      child: InkWell(
                        onTap: toggle,
                        onLongPress: group.project
                            ? () => _projectActions(anchor, group, owner)
                            : null,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 4,
                            vertical: 9,
                          ),
                          child: Row(
                            children: [
                              Icon(
                                group.pinned ? DjlIcons.pin : DjlIcons.folder,
                                size: 17,
                              ),
                              const SizedBox(width: 8),
                              Flexible(
                                child: Text(
                                  label,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: Theme.of(context).textTheme.bodyMedium!
                                      .copyWith(fontWeight: FontWeight.w500),
                                ),
                              ),
                              if (group.project) ...[
                                const SizedBox(width: 6),
                                Icon(
                                  collapsed
                                      ? DjlIcons.chevronRight
                                      : DjlIcons.chevronDown,
                                  size: 12,
                                  color: _secondary,
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                if (group.project)
                  IconButton(
                    tooltip: context.l10n.chatUiNewChatIn(label),
                    iconSize: 18,
                    icon: const Icon(DjlIcons.compose),
                    onPressed: desktop.runtimeReady
                        ? _owned(
                            () => widget.onChat(
                              null,
                              cwd: path,
                              source: DesktopDraftSource.folderChat,
                            ),
                          )
                        : null,
                  ),
              ],
            ),
          if (!collapsed && group.threads.isNotEmpty)
            DjlControlSurface.card(
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
              ),
              child: _threadRows(group.threads),
            ),
        ],
      ),
    );
  }

  /// Opens the chat an attention item points at, if it still waits on the
  /// paired Mac.
  void _review(DesktopAttentionItem item) {
    final pair = desktop.active;
    final mac = pair?.macDeviceId,
        pin = pair?.data['macIdentityPublicKey'] as String?;
    final fingerprint = pin == null
        ? null
        : DesktopLinkTarget.keyFingerprint(pin);
    final fresh = desktop.attentionItems
        .where(
          (value) =>
              value.id == item.id &&
              value.target == item.target &&
              value.requestId == item.requestId,
        )
        .firstOrNull;
    if (mac == null || fingerprint == null || fresh == null) return;
    desktop.queueNavigation(
      DesktopLinkTarget(
        fresh.target.thread,
        turn: fresh.target.turn,
        item: fresh.target.item,
        message: fresh.target.message,
        request: fresh.requestId,
        macId: mac,
        macKeySha256: fingerprint,
      ),
    );
  }

  Widget _attention(double reserve) => ListView(
    key: const Key('home.attention'),
    padding: EdgeInsets.fromLTRB(10, 4, 10, reserve),
    children: [
      DesktopAttentionList(
        items: desktop.attentionItems,
        isFiltering: false,
        onOpen: (item) {
          if (mounted && ModalRoute.of(context)?.isCurrent == true) {
            _review(item);
          }
        },
      ),
    ],
  );

  List<_HomeTab> get _tabs => [
    _HomeTab.chats,
    if (widget.groups != null) _HomeTab.groups,
    if (widget.bots?.supported == true) _HomeTab.bots,
    _HomeTab.attention,
    if (widget.settings != null) _HomeTab.settings,
  ];

  Widget _tabBar() {
    final l10n = context.l10n;
    final tabs = _tabs;
    final current = tabs.contains(_tab) ? _tab : _HomeTab.chats;
    return DjlTabBar(
      index: tabs.indexOf(current),
      onSelected: (index) {
        setState(() => _tab = tabs[index]);
        if (_tab == _HomeTab.bots) unawaited(widget.bots!.refresh());
      },
      tabs: [
        for (final tab in tabs)
          switch (tab) {
            _HomeTab.chats => DjlTab(
              key: const Key('home.tab.chats'),
              icon: DjlIcons.chats,
              selectedIcon: DjlIcons.chatsFill,
              label: l10n.homeTabChats,
            ),
            _HomeTab.groups => DjlTab(
              key: const Key('home.tab.groups'),
              icon: DjlIcons.group,
              selectedIcon: DjlIcons.groupFill,
              label: l10n.chatUiGroups,
            ),
            _HomeTab.bots => DjlTab(
              key: const Key('home.tab.bots'),
              icon: DjlIcons.bot,
              selectedIcon: DjlIcons.botFill,
              label: l10n.botsTab,
            ),
            _HomeTab.attention => DjlTab(
              key: const Key('home.tab.attention'),
              icon: DjlIcons.attention,
              selectedIcon: DjlIcons.attentionFill,
              label: l10n.chatUiAttentionTitle,
              badge: desktop.attentionItems.length,
            ),
            _HomeTab.settings => DjlTab(
              key: const Key('home.tab.settings'),
              icon: DjlIcons.account,
              selectedIcon: DjlIcons.accountFill,
              label: l10n.settingsTitle,
            ),
          },
      ],
    );
  }

  /// A message field that starts a new chat, the way the chat page's
  /// composer looks before it is touched.
  Widget _askBar() {
    final colors = DjlColors.of(context);
    final ready = desktop.runtimeReady;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 10),
      child: Semantics(
        button: true,
        enabled: ready,
        label: context.l10n.chatUiNewChat,
        excludeSemantics: true,
        onTap: ready ? _owned(_newChat) : null,
        child: DjlControlSurface(
          key: const Key('home.ask'),
          child: InkWell(
            borderRadius: BorderRadius.circular(DjlRadius.pill),
            onTap: ready ? _owned(_newChat) : null,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 50),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Row(
                  children: [
                    Icon(DjlIcons.mic, size: 20, color: colors.inkMuted),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        context.l10n.chatUiAskDjl,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                          fontSize: 15,
                          color: colors.inkMuted,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Icon(DjlIcons.add, size: 22, color: colors.ink),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([desktop, widget.groups, widget.bots]),
    builder: (context, _) {
      // A tab that went away (the computer stopped serving bots) leaves the
      // home on Chats, header included.
      if (!_tabs.contains(_tab)) _tab = _HomeTab.chats;
      final history =
          desktop.connected ||
          desktop.active != null &&
              desktop.threadList.data.snapshots.isNotEmpty;
      final groups = _groups(_scope);
      // Read above the Scaffold, which hides the keyboard from its body.
      final keyboard = MediaQuery.viewInsetsOf(context).bottom > 0;
      // The greeting opens the chats when there is room; it then carries the
      // connection status that the header shows otherwise.
      final greeting =
          (_tabs.contains(_tab) ? _tab : _HomeTab.chats) == _HomeTab.chats &&
          history &&
          !keyboard;
      const reserve = 12.0;
      final tab = _tabs.contains(_tab) ? _tab : _HomeTab.chats;
      final bottomBar = keyboard
          ? null
          : Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (tab == _HomeTab.chats && history) _askBar(),
                _tabBar(),
              ],
            );
      // Back from another tab returns to Chats before it leaves the app.
      Widget backToChats(Widget child) => PopScope(
        canPop: tab == _HomeTab.chats,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) setState(() => _tab = _HomeTab.chats);
        },
        child: child,
      );
      if (tab == _HomeTab.settings) {
        return backToChats(
          Scaffold(
            // The page runs under the floating tab bar, so the bar sits
            // on the content with nothing solid around it.
            extendBody: true,
            body: widget.settings!(
              context,
              () => setState(() => _tab = _HomeTab.chats),
            ),
            bottomNavigationBar: bottomBar,
          ),
        );
      }
      // Pull to refresh: reconnects first when the link dropped, then
      // reloads the chats.
      Future<void> refresh() async {
        DjlHaptics.impact();
        if (!desktop.connected) {
          if (!desktop.hasReconnectCandidate || desktop.busy) return;
          await desktop.reconnect();
          if (!mounted || !desktop.connected) return;
        }
        await desktop.refreshThreads();
      }

      // Before the first list arrives the page shows its own shape, not a
      // spinner: placeholder rows where the chats will be.
      final loadingFirst =
          groups.isEmpty &&
          (desktop.threadList.loading ||
              desktop.state == 'connecting' ||
              desktop.state == 'resolving');

      List<Widget> content(double height) => [
        if (widget.navigationNotice != null) widget.navigationNotice!,
        if (desktop.switchNotice != null &&
            ModalRoute.of(context)?.isCurrent == true)
          Text(desktop.switchNotice!),
        if (!history)
          ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: (height - 24).clamp(0, double.infinity),
            ),
            child: Center(child: widget.emptyPanel),
          )
        else ...[
          widget.feedback,
          // The offline state as one calm card: what happened, what you
          // still have, and the way back.
          if (!desktop.connected)
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: DjlControlSurface.card(
                key: const Key('home.offline'),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(18),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 14, 12, 14),
                  child: Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: djlTileColor(context),
                          borderRadius: BorderRadius.circular(11),
                        ),
                        child: Icon(
                          DjlIcons.offline,
                          size: 18,
                          color: DjlColors.of(context).inkMuted,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              desktop.error ??
                                  context.l10n.chatUiStatusDeviceOffline,
                              style: Theme.of(context).textTheme.bodyMedium!
                                  .copyWith(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w500,
                                  ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              context.l10n.chatUiOfflineSavedChats,
                              style: Theme.of(context).textTheme.bodySmall!
                                  .copyWith(fontSize: 13, color: _secondary),
                            ),
                          ],
                        ),
                      ),
                      if (desktop.hasReconnectCandidate) ...[
                        const SizedBox(width: 10),
                        FilledButton(
                          style: FilledButton.styleFrom(
                            minimumSize: const Size(0, 36),
                            padding: const EdgeInsets.symmetric(horizontal: 14),
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            textStyle: Theme.of(context).textTheme.labelLarge!
                                .copyWith(
                                  inherit: false,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                ),
                          ),
                          onPressed: desktop.busy
                              ? null
                              : () {
                                  DjlHaptics.tap();
                                  desktop.reconnect();
                                },
                          child: Text(context.l10n.chatUiReconnect),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          if (desktop.threadList.localError != null)
            Text(desktop.threadList.localError!),
          if (desktop.threadList.syncWarning != null)
            Text(desktop.threadList.syncWarning!),
          if (desktop.threadList.showArchived)
            Text(context.l10n.chatUiArchivedChats),
          if (loadingFirst) const DesktopHomeSkeleton(),
          if (groups.isEmpty && !loadingFirst)
            Padding(
              padding: const EdgeInsets.only(top: 72),
              child: Column(
                children: [
                  Icon(
                    DjlIcons.chats,
                    size: 28,
                    color: DjlColors.of(context).inkFaint,
                  ),
                  const SizedBox(height: 10),
                  Text(
                    _scope == DesktopOverviewScope.studio
                        ? context.l10n.chatUiNoStudioThreads
                        : context.l10n.chatUiNoProjectChats,
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 14, color: _secondary),
                  ),
                ],
              ),
            ),
          for (final group in groups) _group(group),
        ],
      ];
      // The title and the status line under it, each at its own height.
      final scaler = MediaQuery.textScalerOf(context);
      final toolbarHeight =
          16 +
          (scaler.scale(18) * 1.2 + scaler.scale(12) * 1.3 + 2).clamp(
            40.0,
            double.infinity,
          );
      return backToChats(
        DjlAmbientBackground(
          child: Scaffold(
            backgroundColor: Colors.transparent,
            extendBody: true,
            bottomNavigationBar: bottomBar,
            appBar: PreferredSize(
              preferredSize: Size.fromHeight(toolbarHeight),
              child: AnnotatedRegion<SystemUiOverlayStyle>(
                value: Theme.of(context).brightness == Brightness.dark
                    ? SystemUiOverlayStyle.light
                    : SystemUiOverlayStyle.dark,
                child: SafeArea(
                  bottom: false,
                  child: _header(titled: !greeting),
                ),
              ),
            ),
            body: SafeArea(
              top: false,
              bottom: false,
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final scale =
                      (MediaQuery.textScalerOf(context).scale(15) / 15).clamp(
                        1.0,
                        double.infinity,
                      );
                  // Let all controls scroll when the keyboard or large type leaves
                  // less room than the pinned chrome needs.
                  final chats = tab == _HomeTab.chats;
                  final compact = chats && constraints.maxHeight < 260 * scale;
                  final header = [
                    if (chats && history) ...[
                      // The greeting steps aside when the keyboard or very
                      // large type leaves little room, so the list stays usable.
                      if (greeting) _greeting(),
                      _scopes(groups),
                    ],
                  ];
                  if (widget.switchOverlay != null) {
                    return widget.switchOverlay!;
                  }
                  return Stack(
                    children: [
                      if (compact)
                        _PullToRefresh(
                          onRefresh: refresh,
                          children: [
                            ...header,
                            Padding(
                              padding: const EdgeInsets.fromLTRB(
                                16,
                                12,
                                16,
                                12,
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: content(0),
                              ),
                            ),
                            SizedBox(height: reserve),
                          ],
                        )
                      else
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            ...header,
                            if (tab == _HomeTab.attention)
                              Expanded(child: _attention(reserve))
                            else if (_groupsScope)
                              Expanded(
                                child: Padding(
                                  padding: EdgeInsets.only(bottom: reserve),
                                  child: GroupsList(controller: widget.groups!),
                                ),
                              )
                            else if (tab == _HomeTab.bots)
                              Expanded(
                                child: BotsList(
                                  controller: widget.bots!,
                                  onOpen: _openBotChat,
                                ),
                              )
                            else
                              Expanded(
                                child: LayoutBuilder(
                                  builder: (context, body) => _PullToRefresh(
                                    onRefresh: refresh,
                                    padding: EdgeInsets.fromLTRB(
                                      16,
                                      12,
                                      16,
                                      reserve,
                                    ),
                                    // Centre the empty panel above the bar.
                                    children: content(
                                      body.maxHeight - reserve + 12,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      );
    },
  );
}

enum _HomeTab { chats, groups, bots, attention, settings }

/// iOS-style pull to refresh on every platform: the list stretches with a
/// bounce, a small spinner appears in the gap, and the list settles back
/// when the refresh is done.
class _PullToRefresh extends StatelessWidget {
  const _PullToRefresh({
    required this.onRefresh,
    required this.children,
    this.padding = EdgeInsets.zero,
  });
  final Future<void> Function() onRefresh;
  final List<Widget> children;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => CustomScrollView(
    physics: const AlwaysScrollableScrollPhysics(
      parent: BouncingScrollPhysics(),
    ),
    slivers: [
      CupertinoSliverRefreshControl(
        onRefresh: onRefresh,
        builder: (context, mode, pulled, trigger, _) {
          final progress = (pulled / trigger).clamp(0.0, 1.0);
          return Center(
            child: Opacity(
              opacity: mode == RefreshIndicatorMode.inactive ? 0 : 1,
              child: mode == RefreshIndicatorMode.drag
                  ? CupertinoActivityIndicator.partiallyRevealed(
                      radius: 11,
                      progress: progress,
                      color: DjlColors.of(context).inkMuted,
                    )
                  : CupertinoActivityIndicator(
                      radius: 11,
                      color: DjlColors.of(context).inkMuted,
                    ),
            ),
          );
        },
      ),
      SliverPadding(
        padding: padding,
        sliver: SliverList(delegate: SliverChildListDelegate(children)),
      ),
    ],
  );
}

/// Placeholder chats in the exact shape of the real list (a card of rows
/// with an icon tile, a title and a date), breathing softly until the
/// chats arrive.
class DesktopHomeSkeleton extends StatefulWidget {
  const DesktopHomeSkeleton({super.key});

  @override
  State<DesktopHomeSkeleton> createState() => _DesktopHomeSkeletonState();
}

class _DesktopHomeSkeletonState extends State<DesktopHomeSkeleton>
    with SingleTickerProviderStateMixin {
  late final _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _pulse
        ..stop()
        ..value = .5;
    } else if (!_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    Widget bone(double width, double height, double radius) => Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: colors.ink.withValues(alpha: dark ? .10 : .07),
        borderRadius: BorderRadius.circular(radius),
      ),
    );
    // Title widths vary like real chat names do.
    const titles = [.62, .48, .7, .4];
    return Semantics(
      label: MaterialLocalizations.of(context).refreshIndicatorSemanticLabel,
      child: ExcludeSemantics(
        child: FadeTransition(
          opacity: Tween(
            begin: .45,
            end: 1.0,
          ).animate(CurvedAnimation(parent: _pulse, curve: Curves.easeInOut)),
          child: DjlControlSurface.card(
            key: const Key('home.skeleton'),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(18),
            ),
            child: LayoutBuilder(
              builder: (context, box) => Column(
                children: [
                  for (final title in titles)
                    // Same paddings as a chat row: 14 in, a 32 tile, a 14
                    // gap, 15 above and below the title.
                    Padding(
                      padding: const EdgeInsets.fromLTRB(14, 0, 18, 0),
                      child: SizedBox(
                        height: 52,
                        child: Row(
                          children: [
                            bone(32, 32, 10),
                            const SizedBox(width: 14),
                            bone((box.maxWidth - 120) * title, 12, 6),
                            const Spacer(),
                            bone(28, 10, 5),
                          ],
                        ),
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

/// Work | Code: a two-option toggle whose ink thumb slides to the choice.
class _ModeToggle extends StatelessWidget {
  const _ModeToggle({super.key, required this.value, required this.onChanged});
  final DesktopOverviewScope value;
  final ValueChanged<DesktopOverviewScope> onChanged;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final duration = DjlMotion.of(context, const Duration(milliseconds: 240));
    const modes = DesktopOverviewScope.values;
    // A glass capsule with a lens that slides to the choice, like the tab
    // bar.
    return DjlControlSurface(
      clear: true,
      child: Padding(
        padding: const EdgeInsets.all(3),
        child: IntrinsicWidth(
          child: Stack(
            children: [
              // The thumb slides under the selected label.
              Positioned.fill(
                child: AnimatedAlign(
                  duration: duration,
                  curve: Curves.easeInOutCubic,
                  alignment: value == modes.first
                      ? AlignmentDirectional.centerStart
                      : AlignmentDirectional.centerEnd,
                  child: FractionallySizedBox(
                    widthFactor: 1 / modes.length,
                    heightFactor: 1,
                    child: const DjlLens(),
                  ),
                ),
              ),
              Row(
                children: [
                  for (final mode in modes)
                    Expanded(
                      child: Semantics(
                        button: true,
                        selected: mode == value,
                        label: mode.title,
                        excludeSemantics: true,
                        onTap: () => onChanged(mode),
                        child: GestureDetector(
                          key: Key('home.scope.${mode.name}'),
                          behavior: HitTestBehavior.opaque,
                          onTap: () {
                            if (mode == value) return;
                            DjlHaptics.selection();
                            onChanged(mode);
                          },
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(minHeight: 36),
                            child: Center(
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 18,
                                ),
                                child: AnimatedDefaultTextStyle(
                                  duration: duration,
                                  style: Theme.of(context).textTheme.bodyMedium!
                                      .copyWith(
                                        fontSize: 14,
                                        fontWeight: mode == value
                                            ? FontWeight.w600
                                            : FontWeight.w500,
                                        color: mode == value
                                            ? colors.ink
                                            : colors.inkMuted,
                                      ),
                                  child: Text(
                                    mode.title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Shrinks a control slightly while it is pressed, for a tactile response.
class _PressScale extends StatefulWidget {
  const _PressScale({required this.child});
  final Widget child;

  @override
  State<_PressScale> createState() => _PressScaleState();
}

class _PressScaleState extends State<_PressScale> {
  bool _pressed = false;

  void _set(bool pressed) {
    if (_pressed != pressed) setState(() => _pressed = pressed);
  }

  @override
  Widget build(BuildContext context) => Listener(
    onPointerDown: (_) => _set(true),
    onPointerUp: (_) => _set(false),
    onPointerCancel: (_) => _set(false),
    child: AnimatedScale(
      scale: _pressed ? .96 : 1,
      duration: DjlMotion.of(context, DjlMotion.fast),
      curve: DjlMotion.curve,
      child: widget.child,
    ),
  );
}
