import 'dart:async';
import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/material.dart';
import '../../../app/desktop_deep_link.dart';
import '../../../core/platform/native_text_search.dart';
import '../../pairing/data/pairing_repository.dart';
import '../../status/domain/run_status.dart';
import '../../settings/domain/appearance.dart';
import '../domain/thread_local_state.dart';
import '../domain/desktop_attention.dart';
import 'desktop_attention_page.dart';
import 'desktop_controller.dart';
import 'desktop_thread_pin_menu.dart';
import 'desktop_thread_time.dart';
import '../domain/desktop_overview.dart'
    show desktopThreadTime, isDesktopBotThread;

import '../../groups/presentation/agent_avatar.dart';
import '../../../core/presentation/djl_glass_menu.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';

// Match the wire parser used by CodexThread: seconds, ms, us, ns or ISO-8601.
double? _timestamp(Object? value) {
  final number = value is num
      ? value.toDouble()
      : value is String
      ? double.tryParse(value.trim())
      : null;
  if (number != null && number.isFinite) {
    final absolute = number.abs();
    return number /
        (absolute >= 1e18
            ? 1e9
            : absolute >= 1e15
            ? 1e6
            : absolute >= 1e10
            ? 1e3
            : 1);
  }
  final date = value is String ? DateTime.tryParse(value.trim()) : null;
  return date == null ? null : date.microsecondsSinceEpoch / 1e6;
}

double? _recentDate(RemoteJson thread) =>
    _timestamp(thread['updatedAt']) ??
    _timestamp(thread['updated_at']) ??
    _timestamp(thread['createdAt']) ??
    _timestamp(thread['created_at']);

List<RemoteJson> desktopPhoneThreads(ThreadLocalState data) {
  final result = data.snapshots.where((thread) {
    final id = thread['id'];
    return id is String &&
        !data.deleted.contains(id) &&
        !data.isArchived(id) &&
        thread['syncState'] != 'archivedLocal' &&
        thread['sync_state'] != 'archivedLocal' &&
        normalizeThread(thread)['parentThreadId'] == null &&
        !isDesktopBotThread(thread);
  }).toList();
  result.sort((a, b) {
    final left = _recentDate(a), right = _recentDate(b);
    final date = left == null
        ? (right == null ? 0 : 1)
        : right == null
        ? -1
        : right.compareTo(left);
    return date != 0 ? date : (a['id'] as String).compareTo(b['id'] as String);
  });
  return result;
}

class DesktopNavigationMenu extends StatefulWidget {
  const DesktopNavigationMenu({
    super.key,
    required this.controller,
    required this.onThread,
    required this.onNewChat,
    required this.onRemote,
    required this.isCurrent,
    this.onCloud,
    this.onReview,
    this.selectedThreadId,
    this.remoteSelected = false,
    this.runStatus,
    this.visible = true,
  });
  final DesktopController controller;
  final ValueChanged<RemoteJson> onThread;
  final VoidCallback onNewChat, onRemote;
  final VoidCallback? onCloud, onReview;
  final bool Function() isCurrent;
  final String? selectedThreadId;
  final bool remoteSelected, visible;
  final RunStatusProjector? runStatus;
  @override
  State<DesktopNavigationMenu> createState() => _DesktopNavigationMenuState();
}

class _DesktopNavigationMenuState extends State<DesktopNavigationMenu>
    with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  final _search = TextEditingController();
  final _listScroll = ScrollController();
  bool _showsSearch = false;
  String? _previewThread;
  String? _pressedThread;
  late final AnimationController _press;
  double get _pressScale =>
      1 + .06 * Curves.easeOutQuad.transform(_press.value);
  final _header = GlobalKey();
  double _headerHeight = 74;
  String? _matchQuery;
  List<String>? _matchTitles;
  Future<List<int>>? _matches;

  Future<List<int>> _matchingRows(List<RemoteJson> rows) {
    final titles = rows.map(threadTitle).toList();
    if (_matchQuery != _search.text || !listEquals(_matchTitles, titles)) {
      _matchQuery = _search.text;
      _matchTitles = titles;
      _matches = nativeSearchMatches(titles, _search.text);
    }
    return _matches!;
  }

  Timer? _expiry;
  DateTime? _deadline;
  bool _resumed = true;
  @override
  void initState() {
    super.initState();
    _press = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 600),
      reverseDuration: const Duration(milliseconds: 150),
    );
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    setState(() => _resumed = state == AppLifecycleState.resumed);
    if (!_resumed) {
      _expiry?.cancel();
      _expiry = null;
      _deadline = null;
    }
  }

  void _scheduleExpiry(DateTime? deadline) {
    if (_deadline == deadline) return;
    _expiry?.cancel();
    _deadline = deadline;
    if (deadline == null) return;
    final delay = deadline.difference(widget.runStatus!.now());
    _expiry = Timer(delay.isNegative ? Duration.zero : delay, () {
      _deadline = null;
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _expiry?.cancel();
    _search.dispose();
    _listScroll.dispose();
    _press.dispose();
    super.dispose();
  }

  /// The field is the list's first row: opening it brings the list back to
  /// the top so the field is in view even after scrolling down.
  void _toggleSearch() {
    DjlHaptics.tap();
    setState(() {
      _showsSearch = !_showsSearch;
      if (!_showsSearch) _search.clear();
    });
    if (_showsSearch && _listScroll.hasClients && _listScroll.offset > 0) {
      if (MediaQuery.disableAnimationsOf(context)) {
        _listScroll.jumpTo(0);
      } else {
        _listScroll.animateTo(
          0,
          duration: const Duration(milliseconds: 280),
          curve: Curves.easeInOutCubic,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([widget.controller, ?widget.runStatus]),
    builder: (context, _) {
      final desktop = widget.controller,
          pair = desktop.active,
          data = desktop.threadList.data;
      final mac = pair?.macDeviceId,
          pin = pair?.data['macIdentityPublicKey'] as String?;
      final revision = desktop.navigationRevision,
          selection = desktop.selectionRevision;
      bool owner() =>
          mounted &&
          desktop.active?.macDeviceId == mac &&
          desktop.active?.data['macIdentityPublicKey'] == pin &&
          desktop.navigationRevision == revision &&
          desktop.selectionRevision == selection &&
          identical(desktop.threadList.data, data) &&
          desktop.navigationTarget == null &&
          (pair == null ||
              pin != null &&
                  desktop.trusted.any(
                    (p) => p.macDeviceId == mac && p.publicKey == pin,
                  ));
      bool current() => owner() && widget.isCurrent();
      final rows = mac != null && desktop.threadList.macDeviceId == mac
          ? desktopPhoneThreads(data)
          : <RemoteJson>[];
      final attention = desktop.attentionItems;
      void review(DesktopAttentionItem item) {
        if (!current() || mac == null || pin == null) return;
        final fresh = desktop.attentionItems
            .where(
              (value) =>
                  value.id == item.id &&
                  value.target == item.target &&
                  value.requestId == item.requestId,
            )
            .firstOrNull;
        final fingerprint = DesktopLinkTarget.keyFingerprint(pin);
        if (fresh == null || fingerprint == null) return;
        widget.onReview?.call();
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

      Future<void> openAttention() async {
        if (!current()) return;
        FocusManager.instance.primaryFocus?.unfocus();
        final item = await Navigator.of(context).push<DesktopAttentionItem>(
          MaterialPageRoute(
            builder: (_) =>
                DesktopAttentionPage(controller: desktop, isCurrent: owner),
          ),
        );
        if (item != null) review(item);
      }

      final live = mac == null || pin == null || !widget.visible || !_resumed
          ? null
          : widget.runStatus?.liveRunningThreads(
              mac: mac,
              fingerprint: DesktopLinkTarget.keyFingerprint(pin) ?? '',
            );
      final running = live?.ids ?? const <String>{};
      _scheduleExpiry(live?.nextDeadline);
      final largeText = MediaQuery.textScalerOf(context).scale(22) > 33;
      final computerLabel =
          desktop.selectedDeviceName ?? context.l10n.chatUiNavRemote;
      final targetServer = desktop.targetServer;
      final deviceLabel = targetServer?.name ?? computerLabel;
      // With servers on the computer the header picks where new chats run;
      // without them it opens the computer, as it always has.
      Future<void> openDevice(BuildContext anchorContext) async {
        if (!current()) return;
        // Servers and machines added on the computer since the phone
        // connected show up too.
        await Future.wait([
          if (desktop.supportsServers)
            desktop.loadServers(timeout: const Duration(seconds: 3)),
          if (desktop.supportsMachinePairing)
            desktop.loadMachineOffers(timeout: const Duration(seconds: 3)),
        ]);
        if (!current() || !anchorContext.mounted) return;
        if (desktop.servers.isEmpty && desktop.machineOffers.isEmpty) {
          widget.onRemote();
          return;
        }
        final box = anchorContext.findRenderObject()! as RenderBox;
        final anchor = box.localToGlobal(Offset.zero) & box.size;
        final l10n = context.l10n;
        final choice = await showDjlGlassMenu<String>(
          context,
          anchor: anchor,
          start: true,
          label: l10n.desktopWorkOnMenu,
          sections: [
            [
              DjlMenuItem(
                _computerChoice,
                computerLabel,
                desktop.serverMachine ? DjlIcons.storage : DjlIcons.desktop,
                detail: l10n.desktopServerThisComputer,
                selected: desktop.targetServer == null,
              ),
            ],
            [
              for (final server in desktop.servers)
                DjlMenuItem(
                  server.id,
                  server.name,
                  DjlIcons.storage,
                  detail: [
                    if (server.host.isNotEmpty)
                      server.username.isEmpty
                          ? server.host
                          : '${server.username}@${server.host}',
                    if (server.permissionTier == 'read-only')
                      l10n.desktopServerReadOnly
                    else if (server.permissionTier == 'approve-each')
                      l10n.desktopServerApproveOnComputer,
                  ].join(' · '),
                  selected: desktop.targetServer?.id == server.id,
                ),
            ],
            // Machines the computer added that this phone can add in one tap.
            [
              for (final offer in desktop.machineOffers)
                DjlMenuItem(
                  '$_addMachinePrefix${offer.macDeviceId}',
                  l10n.desktopMachineAdd(offer.name),
                  DjlIcons.add,
                  detail: l10n.desktopMachineAddDetail,
                ),
            ],
          ],
        );
        if (choice == null || !current()) return;
        if (choice.startsWith(_addMachinePrefix)) {
          final offer = desktop.machineOffers
              .where(
                (offer) =>
                    offer.macDeviceId ==
                    choice.substring(_addMachinePrefix.length),
              )
              .firstOrNull;
          if (offer != null) await desktop.addMachineOffer(offer);
          return;
        }
        if (choice == _computerChoice) {
          desktop.selectTargetServer(null);
          widget.onRemote();
        } else {
          desktop.selectTargetServer(choice);
        }
      }

      final scheme = Theme.of(context).colorScheme;
      final neutralControlStyle = IconButton.styleFrom(
        backgroundColor: Colors.transparent,
        foregroundColor: scheme.onSurface,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
      );
      Widget section(String text) => Padding(
        padding: const EdgeInsets.fromLTRB(14, 22, 14, 6),
        child: Semantics(
          header: true,
          child: Text(
            text,
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
              fontSize: 13,
              fontWeight: FontWeight.w500,
              color: scheme.onSurfaceVariant,
            ),
          ),
        ),
      );
      Widget empty(String text) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        child: Text(
          text,
          style: Theme.of(
            context,
          ).textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
        ),
      );
      Widget row(RemoteJson thread, bool pinned) {
        final id = thread['id'] as String;
        final selected = widget.selectedThreadId == id;
        final fill = selected
            ? DjlColors.of(context).tint(.065)
            : Colors.transparent;
        // Native lifted rows retain their undimmed selection contrast.
        final previewTint =
            255 * .065 * (scheme.brightness == Brightness.dark ? 1 : -1);
        final content = ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 46),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14),
            child: Row(
              children: [
                if (threadProviders(thread) case final providers
                    when providers.isNotEmpty) ...[
                  AgentMarkStack(
                    key: ValueKey('navigation.thread-providers.$id'),
                    providers: providers,
                    size: 20,
                  ),
                  const SizedBox(width: 10),
                ],
                Expanded(
                  child: Text(
                    threadTitle(thread),
                    style: const TextStyle(
                      fontSize: 16,
                      height: kTextHeightNone,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                if (running.contains(id))
                  const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                // At very large text the title needs the whole row.
                else if (MediaQuery.textScalerOf(context).scale(1) <= 1.5)
                  if (desktopThreadTime(thread) case final time?)
                    Padding(
                      padding: const EdgeInsets.only(left: 8),
                      child: Text(
                        desktopThreadTimeLabel(context, time),
                        style: TextStyle(
                          fontSize: 12,
                          color: scheme.onSurfaceVariant,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ),
              ],
            ),
          ),
        );

        return Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Opacity(
            key: ValueKey('navigation.thread-paint.$id'),
            opacity: _previewThread == id ? 0 : 1,
            child: Builder(
              builder: (rowContext) => Listener(
                onPointerDown: (_) {
                  if (!current() ||
                      _previewThread != null ||
                      MediaQuery.disableAnimationsOf(context)) {
                    return;
                  }
                  setState(() => _pressedThread = id);
                  _press.forward(from: 0);
                },
                onPointerUp: (_) => _press.reverse(),
                onPointerCancel: (_) => _press.reverse(),
                child: AnimatedBuilder(
                  animation: _press,
                  builder: (_, child) => Transform.scale(
                    scale: _pressedThread == id ? _pressScale : 1,
                    transformHitTests: false,
                    child: child,
                  ),
                  child: Material(
                    color: fill,
                    borderRadius: BorderRadius.circular(14),
                    child: Semantics(
                      container: true,
                      button: true,
                      identifier: 'navigation.thread.$id',
                      child: InkWell(
                        key: ValueKey('navigation.thread.$id'),
                        borderRadius: BorderRadius.circular(14),
                        onTap: () {
                          if (current()) widget.onThread(thread);
                        },
                        onTapCancel: () => _press.reverse(),
                        onLongPress: () async {
                          if (!current()) return;
                          final row =
                              rowContext.findRenderObject()! as RenderBox;
                          final overlay =
                              Navigator.of(
                                    rowContext,
                                  ).overlay!.context.findRenderObject()!
                                  as RenderBox;
                          final anchor =
                              row.localToGlobal(
                                Offset.zero,
                                ancestor: overlay,
                              ) &
                              row.size;
                          final initialScale = _pressedThread == id
                              ? _pressScale
                              : 1.0;
                          _press.reset();
                          setState(() {
                            _pressedThread = null;
                            _previewThread = id;
                          });
                          bool? action;
                          try {
                            action = await showDesktopThreadPinMenu(
                              rowContext,
                              anchor,
                              pinned: pinned,
                              initialScale: initialScale,
                              preview: ClipRRect(
                                borderRadius: BorderRadius.circular(14),
                                child: BackdropFilter(
                                  enabled: selected,
                                  filter: ColorFilter.matrix([
                                    1,
                                    0,
                                    0,
                                    0,
                                    previewTint,
                                    0,
                                    1,
                                    0,
                                    0,
                                    previewTint,
                                    0,
                                    0,
                                    1,
                                    0,
                                    previewTint,
                                    0,
                                    0,
                                    0,
                                    1,
                                    0,
                                  ]),
                                  child: Material(
                                    color: Colors.transparent,
                                    child: content,
                                  ),
                                ),
                              ),
                            );
                          } finally {
                            if (mounted && _previewThread == id) {
                              setState(() => _previewThread = null);
                            }
                          }
                          if (action != null && current()) {
                            await desktop.threadList.pin(id, action);
                          }
                        },
                        child: content,
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      }

      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        final height = _header.currentContext?.size?.height;
        if (height != null && height != _headerHeight) {
          setState(() => _headerHeight = height);
        }
      });
      return DjlAmbientBackground(
        child: Material(
          type: MaterialType.transparency,
          child: SafeArea(
            right: false,
            maintainBottomViewPadding: true,
            child: Stack(
              children: [
                Positioned.fill(
                  child: ShaderMask(
                    blendMode: BlendMode.dstIn,
                    shaderCallback: (bounds) => LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: const [
                        Colors.transparent,
                        Colors.black,
                        Colors.black,
                      ],
                      stops: [0, (20 / bounds.height).clamp(0, 1), 1],
                    ).createShader(bounds),
                    child: FutureBuilder<List<int>>(
                      future: _matchingRows(rows),
                      builder: (context, snapshot) {
                        final matches = _search.text.isEmpty
                            ? rows
                            : snapshot.connectionState ==
                                      ConnectionState.done &&
                                  !snapshot.hasError
                            ? (snapshot.data ?? const <int>[])
                                  .map((index) => rows[index])
                                  .toList()
                            : const <RemoteJson>[];
                        final pinned = matches
                            .where((t) => data.isPinned(t['id'] as String))
                            .toList();
                        final recent = matches
                            .where((t) => !data.isPinned(t['id'] as String))
                            .toList();
                        return ListView(
                          key: const Key('navigation.list'),
                          controller: _listScroll,
                          padding: EdgeInsets.fromLTRB(
                            10,
                            _headerHeight,
                            10,
                            24,
                          ),
                          keyboardDismissBehavior:
                              ScrollViewKeyboardDismissBehavior.onDrag,
                          children: [
                            // The search field is the list's first row, so everything below
                            // eases down as it opens and back up as it closes.
                            _searchArea(
                              context,
                              AnimatedSwitcher(
                                duration: DjlMotion.of(
                                  context,
                                  const Duration(milliseconds: 220),
                                ),
                                switchInCurve: Curves.easeOutCubic,
                                switchOutCurve: Curves.easeInCubic,
                                transitionBuilder: (child, animation) =>
                                    FadeTransition(
                                      opacity: animation,
                                      child: SlideTransition(
                                        position: Tween(
                                          begin: const Offset(0, -.15),
                                          end: Offset.zero,
                                        ).animate(animation),
                                        child: child,
                                      ),
                                    ),
                                child: _showsSearch
                                    ? Padding(
                                        key: const ValueKey('search-open'),
                                        // Same insets as New chat below it.
                                        padding: const EdgeInsets.fromLTRB(
                                          4,
                                          0,
                                          4,
                                          10,
                                        ),
                                        child: _DrawerSearchField(
                                          controller: _search,
                                          onChanged: () => setState(() {}),
                                        ),
                                      )
                                    : const SizedBox(
                                        key: ValueKey('search-closed'),
                                        width: double.infinity,
                                      ),
                              ),
                            ),
                            if (widget.onCloud case final onCloud?)
                              _destination(
                                context.l10n.chatUiNavCloudChat,
                                DjlIcons.cloud,
                                () {
                                  if (current()) onCloud();
                                },
                              ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(4, 0, 4, 8),
                              child: OutlinedButton.icon(
                                key: const Key('navigation.newChat'),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size.fromHeight(46),
                                  // Outlined on the drawer itself, not a card.
                                  backgroundColor: Colors.transparent,
                                  foregroundColor: scheme.onSurface,
                                  side: BorderSide(
                                    color: DjlColors.of(context).hairline,
                                  ),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(
                                      DjlRadius.md,
                                    ),
                                  ),
                                  textStyle: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                                onPressed: desktop.runtimeReady && current()
                                    ? () {
                                        if (current() && desktop.runtimeReady) {
                                          DjlHaptics.tap();
                                          widget.onNewChat();
                                        }
                                      }
                                    : null,
                                icon: const Icon(DjlIcons.compose, size: 19),
                                label: Text(context.l10n.chatUiNewChat),
                              ),
                            ),
                            if (attention.isNotEmpty)
                              _destination(
                                context.l10n.chatUiAttentionTitle,
                                DjlIcons.attention,
                                () => unawaited(openAttention()),
                                count: attention.length,
                              ),
                            if (_search.text.isNotEmpty &&
                                snapshot.hasError) ...[
                              empty(context.l10n.chatUiNavSearchFailed),
                              TextButton(
                                onPressed: () =>
                                    setState(() => _matchQuery = null),
                                child: Text(context.l10n.chatUiNavRetrySearch),
                              ),
                            ] else if (_search.text.isNotEmpty &&
                                snapshot.connectionState !=
                                    ConnectionState.done)
                              empty(context.l10n.chatUiNavSearching)
                            else ...[
                              if (pinned.isNotEmpty) ...[
                                section(context.l10n.chatUiNavPinned),
                                for (final thread in pinned) row(thread, true),
                              ],
                              section(context.l10n.chatUiNavRecent),
                              if (recent.isEmpty)
                                empty(
                                  _search.text.isEmpty
                                      ? context.l10n.chatUiNavRecentEmpty
                                      : context.l10n.chatUiNoMatchingChats,
                                ),
                              for (final thread in recent) row(thread, false),
                            ],
                          ],
                        );
                      },
                    ),
                  ),
                ),
                Positioned(
                  left: 0,
                  right: 0,
                  top: 0,
                  child: Column(
                    key: _header,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Padding(
                        padding: EdgeInsets.fromLTRB(
                          largeText ? 8 : 22,
                          12,
                          largeText ? 8 : 22,
                          18,
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Semantics(
                                button: true,
                                selected: widget.remoteSelected,
                                label: deviceLabel,
                                excludeSemantics: true,
                                onTap: () => openDevice(context),
                                child: Builder(
                                  builder: (anchorContext) => InkWell(
                                    key: const Key('navigation.device'),
                                    borderRadius: BorderRadius.circular(12),
                                    onTap: () => openDevice(anchorContext),
                                    child: ConstrainedBox(
                                      constraints: const BoxConstraints(
                                        minHeight: 44,
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Stack(
                                            clipBehavior: Clip.none,
                                            children: [
                                              Icon(
                                                targetServer == null &&
                                                        !desktop.serverMachine
                                                    ? DjlIcons.desktop
                                                    : DjlIcons.storage,
                                                size: 22,
                                              ),
                                              Positioned(
                                                right: -2,
                                                top: -1,
                                                child: Container(
                                                  width: 7,
                                                  height: 7,
                                                  decoration: BoxDecoration(
                                                    shape: BoxShape.circle,
                                                    color: desktop.connected
                                                        ? scheme.onSurface
                                                        : scheme
                                                              .onSurfaceVariant
                                                              .withValues(
                                                                alpha: .45,
                                                              ),
                                                    border: Border.all(
                                                      color: scheme.surface,
                                                      width: 1.5,
                                                    ),
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ),
                                          const SizedBox(width: 10),
                                          Flexible(
                                            child: Text(
                                              deviceLabel,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: Theme.of(context)
                                                  .textTheme
                                                  .titleMedium
                                                  ?.copyWith(
                                                    fontSize: 18,
                                                    fontWeight: FontWeight.w600,
                                                  ),
                                            ),
                                          ),
                                          const SizedBox(width: 4),
                                          Icon(
                                            DjlIcons.chevronDown,
                                            size: 15,
                                            color: scheme.onSurfaceVariant,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                            DjlControlSurface(
                              shape: const CircleBorder(),
                              child: IconButton(
                                style: neutralControlStyle,
                                constraints: const BoxConstraints.tightFor(
                                  width: 44,
                                  height: 44,
                                ),
                                tooltip: _showsSearch
                                    ? context.l10n.chatUiCloseSearch
                                    : context.l10n.chatUiSearchChats,
                                onPressed: _toggleSearch,
                                // Search and close trade places with a soft
                                // scale and fade rather than a snap.
                                icon: AnimatedSwitcher(
                                  duration: DjlMotion.of(
                                    context,
                                    const Duration(milliseconds: 220),
                                  ),
                                  switchInCurve: Curves.easeOutCubic,
                                  switchOutCurve: Curves.easeInCubic,
                                  transitionBuilder: (child, animation) =>
                                      FadeTransition(
                                        opacity: animation,
                                        child: ScaleTransition(
                                          scale: Tween(
                                            begin: .5,
                                            end: 1.0,
                                          ).animate(animation),
                                          child: child,
                                        ),
                                      ),
                                  child: Icon(
                                    _showsSearch
                                        ? DjlIcons.close
                                        : DjlIcons.search,
                                    key: ValueKey(_showsSearch),
                                    size: 19,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );

  /// Grows the search area open and closed; with Reduce Motion the field
  /// simply appears (a zero-length AnimatedSize would relayout itself).
  Widget _searchArea(BuildContext context, Widget child) =>
      MediaQuery.disableAnimationsOf(context)
      ? child
      : AnimatedSize(
          duration: const Duration(milliseconds: 280),
          curve: Curves.easeInOutCubic,
          alignment: Alignment.topCenter,
          child: child,
        );

  Widget _destination(
    String label,
    IconData icon,
    VoidCallback? action, {
    bool selected = false,
    IconData? trailing,
    int count = 0,
  }) {
    final cloud = icon == DjlIcons.cloud;
    final scaler = MediaQuery.textScalerOf(context);
    final tracking =
        DjlAppearance.of(context).font == AppFontStyle.system &&
            scaler.scale(17) == 17
        ? switch (Theme.of(context).platform) {
            TargetPlatform.iOS => -.44,
            TargetPlatform.android => .28,
            _ => 0.0,
          }
        : 0.0;
    final glyph = Icon(icon, size: cloud ? scaler.scale(21) : 22);
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Semantics(
        button: true,
        enabled: action != null,
        selected: selected,
        child: Material(
          color: selected
              ? DjlColors.of(context).tint(.055)
              : Colors.transparent,
          borderRadius: BorderRadius.circular(16),
          child: InkWell(
            onTap: action,
            borderRadius: BorderRadius.circular(16),
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 52),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                child: Row(
                  children: [
                    SizedBox(
                      width: cloud ? scaler.scale(23) : 26,
                      child: glyph,
                    ),
                    SizedBox(width: cloud ? 8 : 14),
                    Expanded(
                      child: Text(
                        label,
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w500,
                          letterSpacing: tracking,
                        ),
                      ),
                    ),
                    if (count > 0)
                      Padding(
                        padding: const EdgeInsets.only(left: 8),
                        child: Badge.count(count: count),
                      ),
                    if (trailing != null)
                      Icon(
                        trailing,
                        size: 12,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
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
}

/// The drawer's search: a paper pill with the magnifier inside, a clear
/// button that appears once there is text, and an edge that darkens while
/// it has focus.
class _DrawerSearchField extends StatefulWidget {
  const _DrawerSearchField({required this.controller, required this.onChanged});
  final TextEditingController controller;
  final VoidCallback onChanged;

  @override
  State<_DrawerSearchField> createState() => _DrawerSearchFieldState();
}

class _DrawerSearchFieldState extends State<_DrawerSearchField> {
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    _focus.addListener(_changed);
    widget.controller.addListener(_changed);
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    widget.controller.removeListener(_changed);
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final focused = _focus.hasFocus;
    final hasText = widget.controller.text.isNotEmpty;
    final fast = DjlMotion.of(context, const Duration(milliseconds: 180));
    return AnimatedContainer(
      duration: fast,
      curve: Curves.easeOutCubic,
      // The same 46pt height and corner as the New chat button.
      height: MediaQuery.textScalerOf(context).scale(1) > 1.3 ? null : 46,
      constraints: const BoxConstraints(minHeight: 46),
      decoration: BoxDecoration(
        color: dark ? colors.surfaceRaised : colors.surface,
        borderRadius: BorderRadius.circular(DjlRadius.md),
        border: Border.all(
          color: focused ? colors.ink.withValues(alpha: .28) : colors.hairline,
          width: focused ? 1 : .8,
        ),
        boxShadow: dark
            ? null
            : [
                BoxShadow(
                  color: Colors.black.withValues(alpha: focused ? .06 : .035),
                  blurRadius: focused ? 18 : 12,
                  offset: const Offset(0, 4),
                ),
              ],
      ),
      child: Row(
        children: [
          const SizedBox(width: 14),
          Icon(
            DjlIcons.search,
            size: 18,
            color: focused ? colors.ink : colors.inkMuted,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: TextField(
              key: const Key('navigation.search'),
              controller: widget.controller,
              focusNode: _focus,
              autofocus: true,
              autocorrect: false,
              textCapitalization: TextCapitalization.none,
              textInputAction: TextInputAction.search,
              cursorColor: colors.ink,
              style: TextStyle(fontSize: 16, color: colors.ink),
              onChanged: (_) => widget.onChanged(),
              decoration: InputDecoration(
                hintText: context.l10n.chatUiSearchChats,
                hintStyle: TextStyle(fontSize: 16, color: colors.inkFaint),
                isDense: true,
                filled: false,
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
                contentPadding: const EdgeInsets.symmetric(vertical: 10),
              ),
            ),
          ),
          // The clear button only appears once there is something to clear.
          AnimatedOpacity(
            duration: fast,
            curve: Curves.easeOutCubic,
            opacity: hasText ? 1 : 0,
            child: AnimatedScale(
              duration: fast,
              curve: Curves.easeOutCubic,
              scale: hasText ? 1 : .6,
              child: IgnorePointer(
                ignoring: !hasText,
                child: IconButton(
                  tooltip: MaterialLocalizations.of(
                    context,
                  ).deleteButtonTooltip,
                  onPressed: () {
                    widget.controller.clear();
                    widget.onChanged();
                  },
                  constraints: const BoxConstraints.tightFor(
                    width: 40,
                    height: 40,
                  ),
                  padding: EdgeInsets.zero,
                  iconSize: 17,
                  color: colors.inkFaint,
                  icon: const Icon(DjlIcons.clear),
                ),
              ),
            ),
          ),
          const SizedBox(width: 4),
        ],
      ),
    );
  }
}

const _computerChoice = '\u0000computer';

/// Menu values for machines to add start with this; the rest is the id.
const _addMachinePrefix = '\u0000add:';
