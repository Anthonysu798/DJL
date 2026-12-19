import 'dart:async';
import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../pairing/data/pairing_repository.dart';
import '../data/desktop_overview_repository.dart';
import '../domain/desktop_overview.dart';
import 'desktop_controller.dart';
import '../../groups/presentation/groups_controller.dart';
import '../../groups/presentation/groups_page.dart';
import '../../bots/presentation/bots_controller.dart';
import '../../bots/presentation/bots_page.dart';
import '../../bots/presentation/live_tab_icon.dart';
import '../../bots/presentation/bot_drafts.dart';
import '../../bots/presentation/business_profile_sheet.dart';
import '../../bots/presentation/new_bot_sheet.dart';
import '../../../app/desktop_deep_link.dart';
import '../domain/desktop_attention.dart';
import 'desktop_attention_list.dart';
import '../../settings/presentation/archived_chats_page.dart';
import 'desktop_phone_drawer.dart' show DesktopComposerHero;
import 'desktop_chats_inbox.dart';
import 'desktop_navigation_menu.dart' show desktopPhoneThreads;
import '../../status/domain/run_status.dart';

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
    this.newChatsInCode,
    this.runStatus,
  });
  final DesktopController desktop;

  /// Which chats run on the computer, for the inbox's Running tags.
  final RunStatusProjector? runStatus;

  /// Whether the home composer starts chats in Code (the latest project
  /// folder) rather than Work; Code when absent.
  final bool Function()? newChatsInCode;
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
    bool fromComposer,
    String? prompt,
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
  _HomeTab _tab = _HomeTab.chats;
  DesktopInboxFilter _filter = DesktopInboxFilter.all;
  DesktopInboxView _view = DesktopInboxView.simple;
  bool _finishedOpen = false;
  bool get _groupsScope => _tab == _HomeTab.groups && widget.groups != null;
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
            if (bots.createSupported)
              DjlMenuItem(
                'bot-new',
                context.l10n.botsNewBot,
                DjlIcons.add,
                enabled: bots.available,
              ),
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
            if (bots.profileSupported)
              DjlMenuItem(
                'bot-profile',
                context.l10n.botsBusinessProfile,
                DjlIcons.globe,
                enabled: bots.available,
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
              context.l10n.chatUiArchivedChats,
              DjlIcons.archive,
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
          cwd: (widget.newChatsInCode?.call() ?? true)
              ? _defaultProjectPath
              : null,
          source: DesktopDraftSource.generalChat,
        );
      case 'quick-chat':
        widget.onQuickChat();
      case 'disconnect':
        desktop.disconnect();
      case 'archive':
        // The home no longer lists chats; archived ones open on their own
        // page, where they can be restored.
        unawaited(
          Navigator.push<void>(
            context,
            MaterialPageRoute(
              builder: (_) => ArchivedChatsPage(desktop: desktop),
            ),
          ),
        );
      case 'refresh':
        desktop.refreshThreads();
      case 'bot-new':
        await NewBotSheet.show(context, bots!);
      case 'bot-chat':
        await BotsList.startChatWith(context, bots!, _openBotChat);
      case 'bot-hidden':
        bots!.toggleHidden();
      case 'bot-profile':
        await BusinessProfileSheet.open(context, bots!);
      case 'bot-refresh':
        await bots!.refresh();
    }
  }

  Future<void> _openBotChat(String threadId) => widget.onChat({'id': threadId});

  String get _statusLabel {
    if (desktop.connected) {
      return desktop.targetServer?.name ??
          desktop.selectedDeviceName ??
          context.l10n.chatUiStatusOffline;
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
                excludeSemantics: true,
                // Which computer the chats are on, and whether it answers.
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: _surface(
                    ConstrainedBox(
                      constraints: const BoxConstraints(minHeight: 40),
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(14, 0, 16, 0),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 8,
                              height: 8,
                              decoration: BoxDecoration(
                                color: online
                                    ? scheme.onSurface
                                    : _secondary.withValues(alpha: .45),
                                borderRadius: BorderRadius.circular(2),
                              ),
                            ),
                            const SizedBox(width: 9),
                            Flexible(
                              child: Text(
                                label,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: Theme.of(context).textTheme.bodyMedium!
                                    .copyWith(
                                      fontFamily: 'GeistMono',
                                      fontSize: 14,
                                      fontWeight: FontWeight.w500,
                                      color: online
                                          ? scheme.onSurface
                                          : _secondary,
                                    ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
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

  // The home composer grows into the new chat's composer, in the mode the
  // settings choose.
  void _startNewChat({String? prompt}) => widget.onChat(
    null,
    cwd: (widget.newChatsInCode?.call() ?? true) ? _defaultProjectPath : null,
    source: DesktopDraftSource.generalChat,
    fromComposer: true,
    prompt: prompt,
  );

  /// The chats the inbox lists, each with where it stands.
  List<DesktopInboxRow> _inboxRows() {
    final pair = desktop.active;
    final mac = pair?.macDeviceId,
        pin = pair?.data['macIdentityPublicKey'] as String?;
    if (mac == null || desktop.threadList.macDeviceId != mac) return const [];
    final running = {
      if (pin != null)
        ...?widget.runStatus
            ?.liveRunningThreads(
              mac: mac,
              fingerprint: DesktopLinkTarget.keyFingerprint(pin) ?? '',
            )
            .ids,
      // The open chat's own turn, which this phone started or watches.
      if (desktop.turnId != null)
        if (desktop.thread?['id'] case final String id) id,
    };
    return desktopInboxRows(
      desktopPhoneThreads(desktop.threadList.data),
      running: running,
      attention: desktop.attentionItems,
    );
  }

  /// The inbox's way to a new chat: a composer over the tab bar with the
  /// agent it will ask. A tap grows it into the new chat's composer.
  Widget _newChatPill() {
    final colors = DjlColors.of(context);
    final ready = desktop.runtimeReady;
    final provider = desktop.selectedModel?['djlProvider'] as String?;
    final agent = desktopAgentName(provider);
    return DesktopComposerHero(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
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
              child: Padding(
                padding: const EdgeInsets.all(6),
                child: Row(
                  children: [
                    Container(
                      height: 44,
                      padding: const EdgeInsets.fromLTRB(4, 4, 8, 4),
                      decoration: BoxDecoration(
                        color: desktopAgentTint(context, provider),
                        borderRadius: BorderRadius.circular(DjlRadius.pill),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 36,
                            height: 36,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: colors.surface,
                              shape: BoxShape.circle,
                            ),
                            child: DesktopAgentLogo(
                              provider: provider,
                              size: 19,
                            ),
                          ),
                          const SizedBox(width: 4),
                          Icon(
                            DjlIcons.chevronDown,
                            size: 15,
                            color: colors.inkMuted,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        provider == null
                            ? context.l10n.chatUiAskDjl
                            : context.l10n.chatsAskAgent(agent),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodyMedium!.copyWith(
                          fontSize: 16,
                          color: colors.inkMuted,
                        ),
                      ),
                    ),
                    Icon(DjlIcons.mic, size: 21, color: colors.ink),
                    const SizedBox(width: 12),
                    Container(
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        color: ready ? colors.ink : colors.inkFaint,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        DjlIcons.arrowUp,
                        size: 20,
                        color: colors.onInk,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// Answers an approval from the list, when the request is still live here.
  VoidCallback? _approveFor(DesktopInboxRow row) {
    final item = row.waiting;
    if (item?.kind != DesktopAttentionKind.approval) return null;
    final request = desktop.approvals
        .where((value) => value['id'] == item!.requestId)
        .firstOrNull;
    if (request == null || !desktop.canRespond(request)) return null;
    return () => desktop.approve(request, 'accept');
  }

  /// The inbox under its title: the count tiles, then the chats. On All, the
  /// chats in progress come first and the finished ones fold into a card.
  List<Widget> _inbox(List<DesktopInboxRow> inbox, double covered) {
    Widget tile(DesktopInboxRow row) => DesktopInboxTile(
      key: ValueKey('home.inbox.${row.id}'),
      row: row,
      view: _view,
      projectlessRoots: _roots,
      onApprove: _approveFor(row),
      onOpen: _owned(() {
        if (row.status == DesktopInboxStatus.needsYou) {
          _review(row.waiting!);
        } else {
          widget.onChat(row.thread);
        }
      }),
    );
    List<String?> agents(Iterable<DesktopInboxRow> rows) =>
        {for (final row in rows) row.provider}.toList();
    const order = [
      DesktopInboxStatus.needsYou,
      DesktopInboxStatus.running,
      DesktopInboxStatus.review,
    ];
    final shown = inbox.where((row) => desktopInboxShows(_filter, row));
    final active = [
      for (final status in order) ...shown.where((row) => row.status == status),
    ];
    final idle = shown
        .where((row) => row.status == DesktopInboxStatus.idle)
        .toList();
    return [
      Padding(
        padding: const EdgeInsets.only(top: 6, bottom: 14),
        child: DesktopChatsTitle(
          view: _view,
          onView: (value) => setState(() => _view = value),
        ),
      ),
      DesktopInboxFilters(
        rows: inbox,
        filter: _filter,
        onFilter: (value) => setState(() => _filter = value),
      ),
      if (active.isNotEmpty) ...[
        DesktopInboxHeading(
          label: context.l10n.chatsSectionNow,
          providers: agents(active),
        ),
        for (final row in active) tile(row),
        if (idle.isNotEmpty)
          DesktopInboxFinished(
            count: idle.length,
            providers: agents(idle),
            open: _finishedOpen,
            onToggle: () => setState(() => _finishedOpen = !_finishedOpen),
          ),
        if (_finishedOpen)
          for (final row in idle) tile(row),
      ] else if (idle.isNotEmpty) ...[
        DesktopInboxHeading(
          label: context.l10n.chatsSectionRecent,
          providers: agents(idle),
        ),
        for (final row in idle) tile(row),
      ] else
        DesktopInboxEmpty(filter: _filter),
      // Room to scroll the last chat above the composer.
      SizedBox(height: covered + 76),
    ];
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

  /// Drafts bots asked to send, when the computer serves them.
  int get _botDrafts => widget.bots?.approvalsSupported == true
      ? widget.bots!.approvals.length
      : 0;

  Widget _attention(double reserve) => ListView(
    key: const Key('home.attention'),
    padding: EdgeInsets.fromLTRB(10, 4, 10, reserve),
    children: [
      if (widget.bots != null) BotDraftsSection(controller: widget.bots!),
      // "All caught up" would be wrong with drafts waiting above it.
      if (_botDrafts == 0 || desktop.attentionItems.isNotEmpty)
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
        if (_tab == _HomeTab.attention) {
          unawaited(widget.bots?.refreshApprovals());
        }
      },
      tabs: [
        for (final tab in tabs)
          switch (tab) {
            _HomeTab.chats => DjlTab(
              key: const Key('home.tab.chats'),
              icon: DjlIcons.chats,
              selectedIcon: DjlIcons.chatsFill,
              iconBuilder: (color, selected) =>
                  ChatTabIcon(color: color, selected: selected),
              label: l10n.homeTabChats,
            ),
            _HomeTab.groups => DjlTab(
              key: const Key('home.tab.groups'),
              icon: DjlIcons.group,
              selectedIcon: DjlIcons.groupFill,
              iconBuilder: (color, selected) =>
                  GroupTabIcon(color: color, selected: selected),
              label: l10n.chatUiGroups,
            ),
            _HomeTab.bots => DjlTab(
              key: const Key('home.tab.bots'),
              icon: DjlIcons.bot,
              selectedIcon: DjlIcons.botFill,
              iconBuilder: (color, selected) =>
                  BuddyTabIcon(color: color, selected: selected),
              label: l10n.botsTab,
            ),
            _HomeTab.attention => DjlTab(
              key: const Key('home.tab.attention'),
              icon: DjlIcons.attention,
              selectedIcon: DjlIcons.attentionFill,
              iconBuilder: (color, selected) =>
                  AttentionTabIcon(color: color, selected: selected),
              label: l10n.chatUiAttentionTitle,
              badge: desktop.attentionItems.length + _botDrafts,
            ),
            _HomeTab.settings => DjlTab(
              key: const Key('home.tab.settings'),
              icon: DjlIcons.settings,
              selectedIcon: DjlIcons.settingsFill,
              iconBuilder: (color, selected) =>
                  SettingsTabIcon(color: color, selected: selected),
              label: l10n.settingsTitle,
            ),
          },
      ],
    );
  }

  /// A message field that starts a new chat, the way the chat page's
  /// composer looks before it is touched.
  Widget _askBar({
    EdgeInsets padding = const EdgeInsets.fromLTRB(16, 6, 16, 10),
  }) {
    final colors = DjlColors.of(context);
    final ready = desktop.runtimeReady;
    // The same composer the new chat shows, flown up into place on a tap.
    return DesktopComposerHero(
      child: Padding(
        padding: padding,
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
                          style: Theme.of(context).textTheme.bodyMedium!
                              .copyWith(fontSize: 15, color: colors.inkMuted),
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
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([
      desktop,
      widget.groups,
      widget.bots,
      widget.runStatus,
    ]),
    builder: (context, _) {
      // A tab that went away (the computer stopped serving bots) leaves the
      // home on Chats, header included.
      if (!_tabs.contains(_tab)) _tab = _HomeTab.chats;
      final history =
          desktop.connected ||
          desktop.active != null &&
              desktop.threadList.data.snapshots.isNotEmpty;
      // Read above the Scaffold, which hides the keyboard from its body.
      final keyboard = MediaQuery.viewInsetsOf(context).bottom > 0;
      // The greeting opens the chats when there is room; it then carries the
      // connection status that the header shows otherwise.
      const reserve = 12.0;
      final tab = _tabs.contains(_tab) ? _tab : _HomeTab.chats;
      // The chats as an inbox; before the first one, the starters.
      final inbox = history ? _inboxRows() : const <DesktopInboxRow>[];
      final starters = history && inbox.isEmpty && desktop.connected;
      final bottomBar = keyboard
          ? null
          : Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (tab == _HomeTab.chats && history && !starters)
                  _newChatPill(),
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

      List<Widget> content(double height, {double covered = 0}) => [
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
          if (starters)
            // Before the first chat: the question, the composer and a few
            // things to try, in the middle of the room above the tab bar.
            ConstrainedBox(
              constraints: BoxConstraints(
                minHeight: (height - 24 - covered).clamp(0, double.infinity),
              ),
              child: Center(
                child: DesktopChatStarters(
                  composer: _askBar(padding: const EdgeInsets.only(bottom: 4)),
                  onStarter: desktop.runtimeReady
                      ? (text) => _owned(() => _startNewChat(prompt: text))()
                      : null,
                ),
              ),
            )
          else
            ..._inbox(inbox, covered),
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
                  // The Chats home is the greeting in the middle, the composer
                  // and the tab bar; the header keeps DJL and the status.
                  child: _header(),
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
                  if (widget.switchOverlay != null) {
                    return widget.switchOverlay!;
                  }
                  return Stack(
                    children: [
                      if (compact)
                        _PullToRefresh(
                          onRefresh: refresh,
                          children: [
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
                                      // Read here: the list below consumes it.
                                      covered: MediaQuery.paddingOf(
                                        context,
                                      ).bottom,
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
