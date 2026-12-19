import 'dart:math' as math;
import 'package:flutter/services.dart';
import '../../../core/presentation/djl_thinking.dart';
import '../../reports/data/content_reporter.dart';
import '../../reasoning/domain/desktop_reasoning.dart';
import '../../../app/desktop_deep_link.dart';
import 'desktop_focus_timeline.dart';
import 'desktop_conversation_view.dart';
import 'desktop_draft_toolbar.dart';
import 'desktop_thread_menu.dart';
import 'desktop_thread_location_sheet.dart';
import '../domain/desktop_markdown_media.dart';
import '../domain/desktop_worktree_routing.dart';
import 'desktop_markdown_image.dart';
import '../../host/presentation/host_controls.dart';
import '../../subagents/domain/subagent_action.dart';
import '../../guardian/domain/guardian_review.dart';
import '../../activity/domain/desktop_activity.dart';
import '../../guardian/presentation/guardian_review_card.dart';
import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/presentation/djl_dialog.dart';
import 'package:flutter_markdown/flutter_markdown.dart'
    show MarkdownImageBuilder;
import 'package:flutter/scheduler.dart';
import '../../voice/presentation/voice_controller.dart';
import '../../voice/data/native_voice_driver.dart';
import '../../voice/data/voice_driver.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../pairing/data/pairing_repository.dart';
import '../../chat/presentation/assistant_code_block.dart';
import '../domain/desktop_response_footer.dart';
import 'desktop_response_footer.dart';
import '../domain/desktop_timeline_projection.dart';
import 'desktop_timeline_group.dart';
import 'desktop_controller.dart';
import '../../plans/domain/desktop_plan.dart';
import '../../plans/domain/desktop_plan_questionnaire.dart';
import '../../plans/presentation/desktop_plan_card.dart';
import 'worktree_flow_controller.dart';
import 'desktop_phone_drawer.dart';
import 'desktop_navigation_menu.dart';
import '../../status/domain/run_status.dart';
import '../../settings/domain/appearance.dart';
import '../data/desktop_composer_repository.dart';
import '../domain/desktop_composer.dart';
import '../domain/desktop_effort_ladder.dart';
import '../domain/desktop_overview.dart';
import 'desktop_composer_controller.dart';
import 'desktop_composer_widgets.dart';
import 'desktop_composer_panel.dart';
import 'desktop_project_controls.dart';
import 'desktop_queued_drafts_sheet.dart';
import 'desktop_composer_options_menu.dart';
import 'desktop_composer_popup.dart';
import '../../multipost/presentation/multipost_composer_sheet.dart';
import '../../multipost/data/multipost_link.dart';
import '../../multipost/data/multipost_repository.dart';
import '../../multipost/presentation/multipost_thread_card.dart';
import '../../multipost/presentation/multipost_thread_watcher.dart';
import 'desktop_composer_popup_controller.dart';
import '../domain/composer_menu.dart';
import '../domain/composer_trigger.dart';
import 'desktop_thread_actions.dart';
import '../../goals/data/goal_repository.dart';
import '../../goals/domain/thread_goal.dart';
import '../../goals/presentation/goal_controller.dart';
import '../../goals/presentation/goal_page.dart';
import '../../workspace/presentation/project_picker_page.dart';
import 'structured_question_card.dart';
import 'desktop_runtime_menu.dart';
import 'desktop_agent_dock.dart';
import 'desktop_runtime_labels.dart' show desktopModelProvider;
import 'desktop_chats_inbox.dart' show desktopAgentName;
import 'desktop_access_control.dart';
import '../../git/data/git_repository.dart';
import '../../git/presentation/git_page.dart';
import '../../git/presentation/git_branch_picker.dart';
import '../../git/presentation/git_toolbar_menu.dart';
import '../../git/presentation/worktree_flow_dialog.dart';
import '../../git/domain/git_models.dart';
import '../../workspace/data/workspace_repository.dart';
import '../../workspace/presentation/workspace_file_page.dart';
import '../../workspace/presentation/workspace_linked_file_page.dart';
import '../../workspace/presentation/checkpoint_page.dart';
import '../../workspace/presentation/response_undo_sheet.dart';
import '../../workspace/domain/workspace_reference.dart';

import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';

import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_glass_menu.dart';
import '../../../l10n/l10n.dart';

String desktopItemText(RemoteJson item) {
  if (item['text'] is String) return item['text'] as String;
  final content = item['content'];
  if (content is List) {
    return content
        .map(
          (p) => p is Map
              ? desktopIsImage(p) || {'skill', 'mention'}.contains(p['type'])
                    ? ''
                    : activityText(p['text'] ?? p['path'] ?? p['name'])
              : activityText(p),
        )
        .join('\n');
  }
  final output = activityText(item['aggregatedOutput'] ?? item['output']);
  return output.isNotEmpty
      ? output
      : activityCommand(item) ??
            activityString(item['name']) ??
            activityString(item['type']) ??
            '';
}

class DesktopChatPage extends StatefulWidget {
  const DesktopChatPage({
    super.key,
    required this.controller,
    this.imagePicker,
    this.voiceDriver,
    this.focusTarget,
    this.draft,
    this.onCloud,
    this.runStatus,
    this.fromComposer = false,
  });
  final DesktopController controller;

  /// Opened by tapping the home composer: this page's composer is the same
  /// one grown into place, the page has no Back while the chat is still an
  /// empty draft, and a tap on the empty middle shrinks it back home.
  final bool fromComposer;
  final VoidCallback? onCloud;
  final RunStatusProjector? runStatus;
  final DesktopNewChatDraft? draft;
  final DesktopComposerImagePicker? imagePicker;
  final VoiceDriver? voiceDriver;
  final DesktopLinkTarget? focusTarget;
  @override
  State<DesktopChatPage> createState() => _DesktopChatPageState();
}

final _agentDetail = Expando<bool>('agentDetail');

Widget _plainComposer({required Widget child}) => child;

class _DesktopChatPageState extends State<DesktopChatPage>
    with WidgetsBindingObserver {
  final _text = TextEditingController();
  final _options = GlobalKey();
  final _requestFocus = GlobalKey();
  Object? _lastRequestFocus;
  ({Object owner, Object request})? _questionComposerFocus;
  bool Function()? _optionsOwner;
  late final VoiceController _voice;
  late final DesktopComposerController _composer;
  late final DesktopComposerPopupController _popup;
  final _popupLink = LayerLink();
  final _popupPortal = OverlayPortalController();
  Object? _popupFocusRequest, _popupScope;
  late final MultiPostRepository _postRepository;
  late final MultiPostThreadWatcher _postWatcher;
  String? _postTurn;
  int _postRows = 0;
  GoalController? _goal;
  String? _boundThread, _boundMac, _boundCwd, _boundDraft, _boundPin;
  bool _closing = false, _promoted = false, _sending = false;
  bool _navigationOpen = false, _menuNavigating = false;
  bool _gitMenuOpen = false, _gitBusy = false;
  WorktreeFlowController? _worktreeFlow;
  int _gitEpoch = 0;
  GitStatus? _gitStatus;
  Object? _gitStatusOwner;
  Object? _draftToolbarOwner;
  Key _draftToolbarKey = UniqueKey();
  final _drawer = GlobalKey<DesktopPhoneDrawerState>();
  // The chat menu button: the Git panel opens anchored to it.
  final _threadMenuAnchor = GlobalKey();
  // The page body, and the room the floating header and composer cover at
  // its top and bottom, measured from the gap left between them.
  final _bodyStack = GlobalKey();
  EdgeInsets _conversationInsets = EdgeInsets.zero;

  void _setConversationInsets(EdgeInsets insets) {
    final old = _conversationInsets;
    if (!mounted ||
        ((insets.top - old.top).abs() < .5 &&
            (insets.bottom - old.bottom).abs() < .5)) {
      return;
    }
    setState(() => _conversationInsets = insets);
  }

  ModalRoute<dynamic>? _route;
  ModalRoute<dynamic>? _queuedSheetRoute;
  bool get _ownsPage =>
      !_closing &&
      _route?.isActive != false &&
      (_promoted ||
          widget.draft == null ||
          widget.controller.isCurrentNewChatDraft(widget.draft!));
  int _bindingEpoch = 0, _timelineSendRevision = 0;
  DesktopComposerScope get _scope => (
    mac: widget.controller.active?.macDeviceId,
    thread: widget.controller.thread?['id'] as String?,
    cwd: widget.controller.thread == null
        ? widget.draft?.cwd
        : widget.controller.thread?['cwd'] as String?,
  );
  Object get _gitOwner => (
    _scope,
    _bindingEpoch,
    widget.controller.threadList.data,
    widget.controller.active?.data['macIdentityPublicKey'],
    widget.controller.transport.sessionId,
    widget.controller.transport.connectionRevision,
  );
  bool get _gitContextReady {
    final desktop = widget.controller, active = desktop.active;
    final pin = active?.data['macIdentityPublicKey'];
    return desktop.connected &&
        active != null &&
        pin is String &&
        pin.isNotEmpty &&
        desktop.transport.macDeviceId == active.macDeviceId &&
        desktop.threadList.macDeviceId == active.macDeviceId &&
        desktop.trusted.any(
          (pair) =>
              pair.macDeviceId == active.macDeviceId &&
              pair.data['macIdentityPublicKey'] == pin,
        );
  }

  List<String> get _gitWriterModels => widget.controller.models
      .where((m) => m['djlProvider'] == 'codex' || m['djlProvider'] == null)
      .map((m) => m['model'] as String? ?? m['id'] as String)
      .toList();
  String? get _gitInitialWriter =>
      widget.controller.gitWriterModel?['model'] as String? ??
      widget.controller.gitWriterModel?['id'] as String?;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _voice = VoiceController(
      widget.voiceDriver ?? NativeVoiceDriver(),
      onDraft: (value) {
        if (mounted) {
          _text.value = TextEditingValue(
            text: value,
            selection: TextSelection.collapsed(offset: value.length),
          );
        }
      },
    );
    _voice.setForeground(
      WidgetsBinding.instance.lifecycleState == AppLifecycleState.resumed,
    );
    _composer = DesktopComposerController(picker: widget.imagePicker);
    _composer.addListener(_composerChanged);
    _popup = DesktopComposerPopupController(
      loadCatalog: () {
        final desktop = widget.controller;
        final thread = desktop.thread?['id'] as String?;
        return DesktopComposerRepository(
          desktop.transport,
          cwd: _scope.cwd,
        ).catalog(
          threadId: thread,
          provider: thread == null
              ? (desktop.selectedModel?['djlProvider'] as String?)
              : null,
        );
      },
      searchFiles: (query, token) => DesktopComposerRepository(
        widget.controller.transport,
        cwd: _scope.cwd,
      ).files(query, cancellationToken: token, includeFolders: true),
    );
    _popup.addListener(_popupChanged);
    final postLink = DesktopMultiPostLink(widget.controller);
    _postRepository = MultiPostRepository(postLink);
    _postWatcher = MultiPostThreadWatcher(
      repository: _postRepository,
      link: postLink,
    );
    _text.addListener(_saveDraft);
    _text.addListener(_updatePopup);
    _text.addListener(_emptyChanged);
    widget.controller.addListener(_desktopChanged);
    _bindThread();
    // A chat opened with nothing left to load sends no change, so look now.
    _watchPosts();
    _scheduleQueuedFlush();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final route = ModalRoute.of(context);
    if (route == _route) {
      _scheduleQueuedFlush();
      return;
    }
    _route = route;
    _scheduleQueuedFlush();
    // removeRoute completes without invoking PopScope. Fence the route's
    // ownership as soon as it closes, while its animation may still be mounted.
    unawaited(
      route?.popped.then((_) {
        if (mounted) _closeDraft();
      }),
    );
  }

  void _saveDraft() {
    _composer.setText(_text.text);
    _persistComposer();
  }

  void _composerChanged() {
    if (_text.text != _composer.text) {
      _text.value = TextEditingValue(
        text: _composer.text,
        selection: TextSelection.collapsed(offset: _composer.text.length),
      );
    }
    _persistComposer();
    if (mounted) setState(() {});
  }

  void _persistComposer() {
    final desktop = widget.controller, id = _boundThread ?? _boundDraft;
    if (id != null &&
        _ownsPage &&
        desktop.active?.data['macIdentityPublicKey'] == _boundPin &&
        desktop.active?.macDeviceId == _boundMac &&
        desktop.threadList.macDeviceId == _boundMac) {
      desktop.threadList.data.setComposerDraft(id, _composer.draft);
      desktop.threadList.scheduleSave();
    }
  }

  void _bindThread({bool createdForSend = false}) {
    if (!_ownsPage) {
      _bindingEpoch++;
      _composer.bind((
        mac: null,
        thread: null,
        cwd: null,
      ), DesktopComposerDraft());
      return;
    }
    final oldDraft = _boundDraft;
    final desktop = widget.controller,
        id = widget.controller.thread?['id'] as String?,
        mac = widget.controller.active?.macDeviceId,
        cwd = _scope.cwd,
        pin = widget.controller.active?.data['macIdentityPublicKey'] as String?,
        draftId = widget.controller.thread == null
            ? widget.draft?.storageKey
            : null;
    if (id == _boundThread &&
        mac == _boundMac &&
        cwd == _boundCwd &&
        draftId == _boundDraft &&
        pin == _boundPin) {
      _goal?.connectionChanged();
      return;
    }
    _bindingEpoch++;
    if (_boundMac != null && pin != _boundPin) {
      // A pin replacement is a new picker/voice owner even for the same route.
      // Reset before rebinding so the composer's scope equality cannot adopt
      // work started under the previous identity. The cache remains authority.
      _composer.bind((
        mac: null,
        thread: null,
        cwd: null,
      ), DesktopComposerDraft());
    }
    unawaited(_voice.suspend());
    _goal?.dispose();
    _boundThread = id;
    _boundMac = mac;
    _boundCwd = cwd;
    _boundDraft = draftId;
    _boundPin = pin;
    if (createdForSend) {
      _composer.adoptCreatedThread(_scope);
      if (oldDraft != null) {
        desktop.threadList.data.drafts.remove(oldDraft);
        desktop.threadList.data.composerDrafts.remove(oldDraft);
        desktop.threadList.scheduleSave();
      }
    } else {
      _composer.bind(
        _scope,
        id == null && draftId == null
            ? DesktopComposerDraft()
            : desktop.threadList.data.composerDraft(id ?? draftId!),
        draftId: draftId,
      );
    }
    if (id == null) {
      _goal = null;
      return;
    }
    ThreadGoal? cached;
    try {
      final value = desktop.threadList.data.goals[id];
      if (value != null) cached = ThreadGoal.fromJson(value);
    } catch (_) {}
    _goal = GoalController(
      GoalRepository(desktop.transport, threadId: id, macDeviceId: mac),
      goal: cached,
      onChange: (goal) => desktop.threadList.setGoal(id, goal),
      onUnsupported: desktop.threadList.markGoalsUnsupported,
      isRunning: () => desktop.thread?['id'] == id && desktop.turnId != null,
      isReady: () => desktop.runtimeReady,
    );
    _goal!.connectionChanged();
  }

  void _desktopChanged() {
    _bindThread();
    _watchPosts();
    if (_popup.trigger != null) _updatePopup();
    if (widget.controller.pendingUserInputs.isNotEmpty ||
        _questionComposerFocus?.owner != _gitOwner) {
      _questionComposerFocus = null;
    }
    _scheduleQueuedFlush();
  }

  Future<void> _cancelQuestion(RemoteJson request) async {
    if (!_ownsPage || _route?.isCurrent != true || _navigationOpen) return;
    final desktop = widget.controller, owner = _gitOwner;
    final accepted = await desktop.cancelQuestion(request);
    if (!accepted ||
        !mounted ||
        !_ownsPage ||
        _gitOwner != owner ||
        _route?.isCurrent != true ||
        _navigationOpen ||
        desktop.pendingUserInputs.isNotEmpty) {
      return;
    }
    setState(() => _questionComposerFocus = (owner: owner, request: Object()));
  }

  void _scheduleQueuedFlush() {
    final desktop = widget.controller;
    if (!mounted ||
        !_ownsPage ||
        desktop.shouldQueueComposer ||
        desktop.busy ||
        desktop.queuedActionInProgress ||
        !desktop.runtimeReady ||
        desktop.queuedDrafts.isEmpty) {
      return;
    }
    final owner = _gitOwner;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted &&
          _ownsPage &&
          _gitOwner == owner &&
          (_route?.isCurrent == true || _queuedSheetRoute?.isCurrent == true)) {
        unawaited(desktop.flushQueuedDrafts());
      }
    });
  }

  Future<void> _openQueuedDrafts() async {
    if (!_ownsPage ||
        _route?.isCurrent != true ||
        widget.controller.queuedDrafts.isEmpty) {
      return;
    }
    final desktop = widget.controller, owner = _gitOwner;
    FocusScope.of(context).unfocus();
    ModalRoute<dynamic>? shown;
    try {
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        useSafeArea: true,
        backgroundColor: Colors.transparent,
        builder: (sheetContext) {
          shown = ModalRoute.of(sheetContext);
          _queuedSheetRoute = shown;
          return DesktopQueuedDraftsSheet(
            controller: desktop,
            composer: _composer,
            onVisible: _scheduleQueuedFlush,
            isCurrent: () => mounted && _ownsPage && _gitOwner == owner,
          );
        },
      );
    } finally {
      if (identical(_queuedSheetRoute, shown)) _queuedSheetRoute = null;
      if (mounted) _scheduleQueuedFlush();
    }
  }

  Future<void> _openGoal({String? draft, String? composerCommand}) async {
    final controller = _goal;
    if (controller == null) return;
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (_) => GoalPage(
          controller: controller,
          initialDraft: draft,
          isRunning: () => widget.controller.turnId != null,
          onObjectiveSubmitted: (_) {
            if (composerCommand != null && _text.text == composerCommand) {
              _text.clear();
            }
          },
        ),
      ),
    );
  }

  Future<void> _fork({bool chooseFolder = false}) async {
    if (_worktreeFlow != null || widget.controller.projectMoveBusy) return;
    final desktop = widget.controller,
        source = widget.controller.thread?['id'],
        mac = widget.controller.active?.macDeviceId;
    if (_voice.listening) await _voice.stop();
    if (!mounted) return;
    String? cwd;
    if (chooseFolder) {
      cwd = await Navigator.push<String>(
        context,
        MaterialPageRoute(
          builder: (_) => ProjectPickerPage(
            repository: ProjectRepository(desktop.transport),
            initialPath: desktop.thread?['cwd'] as String?,
          ),
        ),
      );
      if (cwd == null || !mounted) return;
    }
    if (desktop.thread?['id'] != source || desktop.active?.macDeviceId != mac) {
      return;
    }
    await desktop.forkThread(cwd: cwd);
  }

  void _worktreeFlowChanged() {
    if (!mounted) return;
    if (SchedulerBinding.instance.schedulerPhase ==
        SchedulerPhase.persistentCallbacks) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) setState(() {});
      });
    } else {
      setState(() {});
    }
  }

  Future<void> _openWorktreeFlow(WorktreeFlowMode mode) async {
    final desktop = widget.controller, owner = _gitOwner;
    bool canStart() =>
        mounted &&
        _ownsPage &&
        _route?.isCurrent == true &&
        _worktreeFlow == null &&
        _gitContextReady &&
        desktop.runtimeReady &&
        desktop.turnId == null &&
        !_sending &&
        desktop.thread != null &&
        desktopConversationPath(desktop.thread?['cwd']) != null &&
        _gitOwner == owner;
    if (!canStart()) return;
    if (_voice.listening) await _voice.stop();
    if (!canStart()) return;
    _persistComposer();
    late final WorktreeFlowController flow;
    flow = WorktreeFlowController(
      desktop,
      mode: mode,
      isCurrent: () =>
          mounted &&
          _ownsPage &&
          _route?.isActive == true &&
          identical(_worktreeFlow, flow),
    );
    setState(() => _worktreeFlow = flow);
    flow.addListener(_worktreeFlowChanged);
    var reportFailure = false;
    Future<void> review() async {
      if (!mounted || _route?.isCurrent != true || !flow.isCurrent) return;
      await showWorktreeFlowDialog(context: context, controller: flow);
      reportFailure = flow.submitting;
    }

    try {
      final path = desktop.thread?['cwd'];
      final associated = desktop
          .threadList
          .data
          .associatedWorktreePaths[desktop.thread?['id']];
      if (mode == WorktreeFlowMode.handoff && isManagedWorktreePath(path)) {
        reportFailure = !await flow.handoffToLocal();
      } else if (mode == WorktreeFlowMode.handoff && associated != null) {
        final moved = await flow.handoffAssociated(associated);
        if (flow.missingAssociatedWorktree && flow.isCurrent) {
          await review();
        } else {
          reportFailure = !moved;
        }
      } else {
        await review();
      }
      await flow.settled;
      if (mounted &&
          _route?.isCurrent == true &&
          reportFailure &&
          flow.isCurrent &&
          flow.error != null) {
        await showDialog<void>(
          context: context,
          builder: (dialog) => DjlAlertDialog(
            title: Text(
              flow.errorTitle ?? dialog.l10n.chatUiWorktreeHandoffFailed,
            ),
            content: Text(flow.error!),
            scrollable: true,
            actions: [
              TextButton(
                onPressed: () {
                  if (dialog.mounted &&
                      ModalRoute.of(dialog)?.isCurrent == true) {
                    Navigator.pop(dialog);
                  }
                },
                child: Text(dialog.l10n.chatUiOk),
              ),
            ],
          ),
        );
      }
    } finally {
      await flow.settled;
      flow.removeListener(_worktreeFlowChanged);
      flow.dispose();
      if (mounted && identical(_worktreeFlow, flow)) {
        setState(() => _worktreeFlow = null);
      }
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _voice.setForeground(state == AppLifecycleState.resumed);
    if (state != AppLifecycleState.resumed) {
      unawaited(_voice.suspend());
    }
  }

  @override
  void dispose() {
    final worktree = _worktreeFlow;
    _worktreeFlow = null;
    worktree?.removeListener(_worktreeFlowChanged);
    if (worktree != null) {
      unawaited(worktree.settled.whenComplete(worktree.dispose));
    }
    WidgetsBinding.instance.removeObserver(this);
    widget.controller.removeListener(_desktopChanged);
    _text.removeListener(_saveDraft);
    _text.removeListener(_updatePopup);
    _text.removeListener(_emptyChanged);
    _popup.removeListener(_popupChanged);
    _popup.dispose();
    _postWatcher.dispose();
    _goal?.dispose();
    _voice.dispose();
    _composer.removeListener(_composerChanged);
    _composer.dispose();
    _text.dispose();
    super.dispose();
  }

  void _closeDraft() {
    if (_closing) return;
    _persistComposer();
    _closing = true;
    _bindingEpoch++;
    if (widget.draft case final draft?) {
      widget.controller.cancelNewChatDraft(draft);
    }
  }

  bool get _canNavigateMenu =>
      _ownsPage &&
      !_menuNavigating &&
      _route?.isCurrent == true &&
      widget.controller.navigationTarget == null;

  void _collapseHomeDraft() {
    final empty =
        _text.text.trim().isEmpty &&
        _composer.slots.isEmpty &&
        _composer.contexts.isEmpty;
    FocusManager.instance.primaryFocus?.unfocus();
    if (!empty || _route?.isCurrent != true) return;
    DjlHaptics.selection();
    Navigator.of(context).maybePop();
  }

  void _replaceWithChat({DesktopNewChatDraft? draft}) {
    final navigator = Navigator.of(context), previous = _route!;
    final destination = DesktopPhoneRoute<void>(
      builder: (_) => DesktopChatPage(
        controller: widget.controller,
        draft: draft,
        imagePicker: widget.imagePicker,
        onCloud: widget.onCloud,
        runStatus: widget.runStatus,
      ),
    );
    if (previous.isCurrent) {
      navigator.pushReplacement(destination);
    } else {
      // Settings remains current; only the captured selection owner's route
      // is replaced, so Done reveals a usable destination instead of that owner.
      navigator.replace(oldRoute: previous, newRoute: destination);
    }
  }

  void _newMenuChat({String? cwd}) {
    final desktop = widget.controller;
    if (!_canNavigateMenu || !desktop.runtimeReady) return;
    _drawer.currentState?.close();
    _closeDraft(); // Persist and fence the old owner before creating its successor.
    final draft = desktop.beginNewChatDraft(cwd: cwd);
    if (draft != null) _replaceWithChat(draft: draft);
  }

  Future<void> _menuThread(
    RemoteJson thread, {
    bool readOnlyNavigation = false,
  }) async {
    if (!_canNavigateMenu) return;
    _drawer.currentState?.close();
    final desktop = widget.controller;
    if (desktop.thread?['id'] == thread['id']) return;
    _menuNavigating = true;
    _closeDraft();
    final ownerRoute = _route,
        mac = desktop.active?.macDeviceId,
        pin = desktop.active?.publicKey,
        revision = desktop.navigationRevision,
        selection = desktop.selectionRevision,
        data = desktop.threadList.data;
    bool current() =>
        mounted &&
        identical(_route, ownerRoute) &&
        ownerRoute?.isActive == true &&
        desktop.active?.macDeviceId == mac &&
        desktop.active?.publicKey == pin &&
        desktop.trusted.any(
          (pair) => pair.macDeviceId == mac && pair.publicKey == pin,
        ) &&
        desktop.navigationRevision == revision &&
        desktop.selectionRevision == selection &&
        identical(data, desktop.threadList.data);
    try {
      await desktop.openThread(
        thread,
        readOnlyNavigation: readOnlyNavigation,
        isCurrent: current,
      );
    } catch (_) {
      if (!readOnlyNavigation) rethrow;
      // The qualified cached destination presents the retained history error.
    }
    if (current() && desktop.thread?['id'] == thread['id']) _replaceWithChat();
  }

  void _menuRemote() {
    if (!_canNavigateMenu) return;
    _drawer.currentState?.close();
    _closeDraft();
    Navigator.of(context).popUntil((route) => route.isFirst);
  }

  Future<void> _chooseDraftProject() async {
    final desktop = widget.controller, draft = widget.draft;
    if (draft == null || !_ownsPage || desktop.busy) return;
    final epoch = _bindingEpoch, revision = desktop.navigationRevision;
    final path = await showProjectPicker(
      context,
      repository: ProjectRepository(desktop.transport),
      initialPath: draft.cwd,
    );
    if (path != null &&
        mounted &&
        _ownsPage &&
        epoch == _bindingEpoch &&
        revision == desktop.navigationRevision &&
        desktop.connected) {
      desktop.updateNewChatDraftCwd(draft, path);
    }
  }

  /// The new thread's folder, as a chip in the composer card.
  Widget _draftFolderChip({required bool pick}) {
    final colors = DjlColors.of(context);
    final label = desktopConversationPathLabel(widget.draft!.cwd!);
    final chip = Container(
      height: 32,
      padding: const EdgeInsets.fromLTRB(10, 0, 12, 0),
      decoration: BoxDecoration(
        color: colors.tint(.08),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(DjlIcons.folder, size: 16, color: colors.ink),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontFamily: 'GeistMono',
                fontSize: 12.5,
                height: 1.2,
                color: colors.ink,
              ),
            ),
          ),
        ],
      ),
    );
    return MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.3,
      child: pick
          ? _draftFolderPicker(child: chip)
          : Semantics(
              label: label,
              child: ExcludeSemantics(child: chip),
            ),
    );
  }

  Widget _draftFolderPicker({Widget? child}) {
    final desktop = widget.controller, draft = widget.draft!;
    final owner = _gitOwner, revision = desktop.navigationRevision;
    final choices = projectDesktopOverview(
      desktop.threadList.data.visible(),
      scope: DesktopOverviewScope.projects,
      projectlessRoots: desktop.threadList.data.projectlessChatRoots,
    ).where((group) => group.path != null).toList();
    bool current() =>
        mounted &&
        _ownsPage &&
        !_sending &&
        desktop.runtimeReady &&
        !desktop.busy &&
        _gitOwner == owner &&
        desktop.navigationRevision == revision;
    return Semantics(
      button: true,
      value: desktopConversationPathLabel(draft.cwd!),
      child: DjlGlassMenuButton<String>(
        tooltip: context.l10n.chatUiSelectFolder,
        requestFocus: false,
        enabled: current(),
        onSelected: (path) {
          if (!current()) return;
          if (path == 'browse') {
            _chooseDraftProject();
          } else if (choices.any((choice) => choice.path == path)) {
            desktop.updateNewChatDraftCwd(draft, path);
          }
        },
        itemBuilder: (menuContext) => [
          PopupMenuItem(
            value: 'browse',
            child: Text(menuContext.l10n.chatUiBrowseFolders),
          ),
          for (final choice in choices)
            CheckedPopupMenuItem(
              value: choice.path!,
              checked: draft.cwd == choice.path,
              child: Text(choice.label),
            ),
        ],
        child:
            child ??
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    DjlIcons.folder,
                    size: 22,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                  const SizedBox(width: 6),
                  Flexible(
                    child: Text(
                      desktopConversationPathLabel(draft.cwd!),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w400,
                        height: 1.2,
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  const Icon(DjlIcons.expandVertical, size: 18),
                ],
              ),
            ),
      ),
    );
  }

  Future<void> _openGit(BuildContext buttonContext, String cwd) async {
    final desktop = widget.controller;
    final draft = desktop.thread == null ? widget.draft : null;
    if (!_ownsPage ||
        _route?.isCurrent != true ||
        !_gitContextReady ||
        cwd.trim().isEmpty ||
        _gitMenuOpen ||
        _worktreeFlow != null ||
        desktop.projectMoveBusy ||
        draft != null && (!desktop.runtimeReady || desktop.busy || _sending)) {
      return;
    }
    final owner = _gitOwner, epoch = ++_gitEpoch;
    bool current() =>
        mounted &&
        _ownsPage &&
        _gitContextReady &&
        _gitOwner == owner &&
        _gitEpoch == epoch;
    void remember({GitStatus? status, bool? busy}) {
      if (!current()) return;
      setState(() {
        if (_gitStatusOwner != owner) {
          _gitStatus = null;
          _gitBusy = false;
          _gitStatusOwner = owner;
        }
        if (status != null) _gitStatus = status;
        if (busy != null) _gitBusy = busy;
      });
    }

    _gitMenuOpen = true;
    try {
      await showGitToolbarMenu(
        context: buttonContext,
        repository: GitRepository(
          desktop.transport,
          cwd: cwd,
          isCurrent: current,
        ),
        isCurrent: current,
        scopeChanges: desktop,
        initialWriter: _gitInitialWriter,
        writerModels: _gitWriterModels,
        onStatus: (status) => remember(status: status),
        onBusy: (busy) => remember(busy: busy),
      );
    } finally {
      if (mounted && _gitEpoch == epoch) {
        setState(() {
          _gitMenuOpen = false;
          _gitBusy = false;
        });
      }
    }
  }

  Future<void> _checkedOutBranch(
    BuildContext gitContext,
    String branch,
    String path,
    bool Function() isCurrent,
  ) async {
    if (!gitContext.mounted ||
        ModalRoute.of(gitContext)?.isCurrent != true ||
        !isCurrent()) {
      return;
    }
    final desktop = widget.controller, source = desktop.thread?['id'];
    if (source is! String) return;
    final targetPath = comparableWorktreePath(path);
    if (targetPath != null &&
        comparableWorktreePath(desktop.thread?['cwd']) == targetPath) {
      return;
    }
    final revision = desktop.navigationRevision,
        selection = desktop.selectionRevision;
    bool current() =>
        mounted &&
        gitContext.mounted &&
        isCurrent() &&
        desktop.navigationRevision == revision &&
        desktop.selectionRevision == selection &&
        desktop.thread?['id'] == source;
    final target = liveWorktreeChats(
      desktop.threadList.data,
      path,
    ).where((thread) => thread['id'] != source).firstOrNull;
    final id = target?['id'] as String?;
    final open =
        await showDialog<bool>(
          context: gitContext,
          builder: (dialog) => DjlAlertDialog(
            title: Text(dialog.l10n.chatUiBranchOpenElsewhere),
            content: Text(
              id != null
                  ? dialog.l10n.chatUiBranchOpenElsewhereChat(branch)
                  : dialog.l10n.chatUiBranchOpenElsewhereSidebar(branch),
            ),
            actions: [
              TextButton(
                onPressed: () {
                  if (dialog.mounted &&
                      ModalRoute.of(dialog)?.isCurrent == true) {
                    Navigator.pop(dialog, false);
                  }
                },
                child: Text(dialog.l10n.chatUiClose),
              ),
              if (id != null)
                TextButton(
                  onPressed: () {
                    if (dialog.mounted &&
                        ModalRoute.of(dialog)?.isCurrent == true) {
                      Navigator.pop(dialog, true);
                    }
                  },
                  child: Text(dialog.l10n.chatUiOpenChat),
                ),
            ],
          ),
        ) ??
        false;
    if (!gitContext.mounted ||
        !open ||
        id == null ||
        !current() ||
        ModalRoute.of(gitContext)?.isCurrent != true) {
      return;
    }
    final latest = liveWorktreeChats(
      desktop.threadList.data,
      path,
    ).where((thread) => thread['id'] == id).firstOrNull;
    if (latest == null) {
      ScaffoldMessenger.of(gitContext).showSnackBar(
        SnackBar(content: Text(gitContext.l10n.chatUiWorktreeChatGone)),
      );
      return;
    }
    Navigator.pop(gitContext);
    await _menuThread(latest, readOnlyNavigation: true);
  }

  bool get _projectRoutingAvailable =>
      _ownsPage &&
      _route?.isActive == true &&
      _gitContextReady &&
      widget.controller.runtimeReady &&
      widget.controller.turnId == null &&
      !_sending &&
      !_gitMenuOpen &&
      _worktreeFlow == null;

  bool get _projectRoutingReady =>
      _projectRoutingAvailable && _route?.isCurrent == true;

  Future<void> _readProjectStatus() async {
    final desktop = widget.controller, owner = _gitOwner;
    final cwd = desktopConversationPath(_scope.cwd);
    if (!_ownsPage ||
        _route?.isCurrent != true ||
        !_gitContextReady ||
        _gitMenuOpen ||
        _worktreeFlow != null ||
        cwd == null) {
      return;
    }
    final epoch = ++_gitEpoch;
    bool current() =>
        mounted &&
        _ownsPage &&
        _route?.isActive == true &&
        _gitContextReady &&
        _gitOwner == owner &&
        _gitEpoch == epoch;
    setState(() {
      if (_gitStatusOwner != owner) _gitStatus = null;
      _gitStatusOwner = owner;
      _gitBusy = true;
    });
    try {
      final status = await GitRepository(
        desktop.transport,
        cwd: cwd,
        isCurrent: current,
      ).status();
      if (current()) setState(() => _gitStatus = status);
    } catch (_) {
      if (current()) setState(() => _gitStatus = null);
    } finally {
      if (current()) setState(() => _gitBusy = false);
    }
  }

  Future<void> _openComposerGit(
    BuildContext anchor,
    GitComposerAction action,
  ) async {
    final desktop = widget.controller, owner = _gitOwner;
    final cwd = desktopConversationPath(_scope.cwd);
    bool canStart() =>
        mounted &&
        anchor.mounted &&
        _projectRoutingReady &&
        cwd != null &&
        _gitOwner == owner;
    if (!canStart()) return;
    if (_voice.listening) await _voice.stop();
    if (!mounted || !anchor.mounted || !canStart()) return;
    _persistComposer();
    final operation = desktop.reserveProjectMove();
    final epoch = ++_gitEpoch;
    final draft = desktop.thread == null ? widget.draft : null;
    _gitMenuOpen = true;
    Future<void> settled = Future.value();
    bool current() =>
        mounted &&
        _ownsPage &&
        _route?.isActive == true &&
        _gitContextReady &&
        _gitOwner == owner &&
        _gitEpoch == epoch &&
        desktop.ownsProjectMove(operation);
    bool canRoute() =>
        current() &&
        !desktop.busy &&
        desktop.state == 'connected' &&
        desktop.turnId == null &&
        !_sending &&
        _worktreeFlow == null;
    final child = Builder(
      builder: (gitContext) => GitPage(
        composerAction: action,
        repository: GitRepository(
          desktop.transport,
          cwd: cwd!,
          isCurrent: current,
        ),
        scopeChanges: desktop,
        canChangeBranch: canRoute,
        onRoutingOperation: (value) => settled = value,
        onStatus: (status) {
          if (current()) {
            setState(() {
              _gitStatus = status;
              _gitStatusOwner = owner;
            });
          }
        },
        onBusy: (busy) {
          if (current()) {
            setState(() {
              _gitBusy = busy;
              _gitStatusOwner = owner;
            });
          }
        },
        onCheckedOutBranch: draft != null
            ? null
            : (branch, path, branchCurrent) => _checkedOutBranch(
                gitContext,
                branch,
                path,
                () => current() && branchCurrent(),
              ),
        onOpenWorktree: (path) {
          if (canRoute() &&
              draft != null &&
              desktop.thread == null &&
              desktop.isCurrentNewChatDraft(draft) &&
              desktopConversationPath(path) != null) {
            desktop.updateNewChatDraftCwd(draft, path);
          }
        },
      ),
    );
    try {
      if (action == GitComposerAction.branch) {
        await showGitBranchSurface<void>(context: anchor, child: child);
      } else {
        await showDialog<void>(context: context, builder: (_) => child);
      }
    } finally {
      await settled;
      desktop.releaseProjectMove(operation);
      if (mounted && _gitEpoch == epoch) {
        setState(() {
          _gitMenuOpen = false;
          _gitBusy = false;
        });
      }
    }
  }

  void _openGitTools(String cwd) {
    final desktop = widget.controller;
    final draft = desktop.thread == null ? widget.draft : null;
    if (!_ownsPage ||
        _route?.isCurrent != true ||
        !_gitContextReady ||
        cwd.trim().isEmpty ||
        _gitMenuOpen ||
        _worktreeFlow != null ||
        desktop.projectMoveBusy) {
      return;
    }
    if (draft != null && (!desktop.runtimeReady || desktop.busy || _sending)) {
      return;
    }
    final epoch = _bindingEpoch,
        gitEpoch = ++_gitEpoch,
        owner = _gitOwner,
        mac = desktop.active?.macDeviceId,
        pin = desktop.active?.publicKey,
        thread = desktop.thread?['id'];
    bool current() =>
        mounted &&
        _ownsPage &&
        _bindingEpoch == epoch &&
        _gitEpoch == gitEpoch &&
        _gitOwner == owner &&
        _gitContextReady &&
        desktop.active?.macDeviceId == mac &&
        desktop.active?.publicKey == pin &&
        desktop.thread?['id'] == thread;
    Navigator.push(
      context,
      MaterialPageRoute<void>(
        builder: (gitContext) => GitPage(
          repository: GitRepository(
            desktop.transport,
            cwd: cwd,
            isCurrent: current,
          ),
          scopeChanges: desktop,
          canChangeBranch: () =>
              !desktop.busy &&
              !desktop.projectMoveBusy &&
              desktop.turnId == null &&
              !_sending,
          onCheckedOutBranch: draft != null
              ? null
              : (branch, path, branchCurrent) => _checkedOutBranch(
                  gitContext,
                  branch,
                  path,
                  () => current() && branchCurrent(),
                ),
          initialWriter: _gitInitialWriter,
          writerModels: _gitWriterModels,
          onStatus: (status) {
            if (!current()) return;
            setState(() {
              _gitStatus = status;
              _gitStatusOwner = owner;
            });
          },
          onOpenWorktree: (path) async {
            if (!gitContext.mounted ||
                ModalRoute.of(gitContext)?.isCurrent != true ||
                !current() ||
                desktop.busy ||
                desktop.turnId != null ||
                _sending) {
              return;
            }
            Navigator.pop(gitContext);
            if (draft != null) {
              desktop.updateNewChatDraftCwd(draft, path);
            } else {
              await desktop.forkThread(cwd: path);
            }
          },
        ),
      ),
    );
  }

  Future<void> _send() async {
    if (!_ownsPage ||
        _sending ||
        _worktreeFlow != null ||
        widget.controller.projectMoveBusy) {
      return;
    }
    if (_voice.listening) await _voice.stop();
    if (!mounted ||
        !_ownsPage ||
        _sending ||
        _worktreeFlow != null ||
        widget.controller.projectMoveBusy) {
      return;
    }
    final value = _text.text;
    final trimmed = value.trim();
    if (trimmed == '/goal' || trimmed.startsWith('/goal ')) {
      await _openGoal(
        draft: trimmed.length > 5 ? trimmed.substring(6).trim() : null,
        composerCommand: value,
      );
      return;
    }
    if (trimmed == '/fork') {
      await _fork();
      return;
    }
    if (!_composer.canSend) return;
    final snapshot = _composer.draft;
    var intendedScope = _scope, epoch = _bindingEpoch, latestDraft = snapshot;
    bool canContinue() =>
        mounted &&
        _ownsPage &&
        _scope == intendedScope &&
        _bindingEpoch == epoch;
    void captureLatest() {
      if (canContinue()) latestDraft = _composer.draft;
    }

    _composer.addListener(captureLatest);
    final queueing = widget.controller.shouldQueueComposer;
    setState(() {
      _sending = true;
      if (!queueing) _timelineSendRevision++;
    });
    try {
      if (await widget.controller.submitComposerDraft(
            snapshot,
            newThreadCwd: widget.draft?.cwd,
            latestDraft: () => latestDraft,
            canContinue: canContinue,
            onThreadCreated: (_) {
              _bindThread(createdForSend: true);
              intendedScope = _scope;
              epoch = _bindingEpoch;
            },
          ) &&
          canContinue()) {
        _composer.clearSent(snapshot);
      }
    } finally {
      _composer.removeListener(captureLatest);
      if (mounted) setState(() => _sending = false);
      final draft = widget.draft;
      if (mounted &&
          _ownsPage &&
          draft?.createdThreadId != null &&
          !_promoted) {
        // The first-send fences have finished; this route now owns an ordinary real chat.
        _promoted = true;
        widget.controller.completeNewChatDraft(draft!);
      }
    }
  }

  void _openThreadLocation(
    RemoteJson thread,
    String path,
    bool Function() isCurrent,
  ) {
    if (!mounted || !isCurrent() || _route?.isCurrent != true) return;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => DesktopThreadLocationSheet(
        controller: widget.controller,
        thread: thread,
        path: path,
        isCurrent: isCurrent,
      ),
    );
  }

  Widget _accessControl() {
    final desktop = widget.controller, scope = _scope, epoch = _bindingEpoch;
    final pin = desktop.active?.data['macIdentityPublicKey'];
    return DesktopAccessControl(
      controller: desktop,
      isCurrent: () =>
          mounted &&
          _ownsPage &&
          epoch == _bindingEpoch &&
          scope == _scope &&
          pin == desktop.active?.data['macIdentityPublicKey'],
    );
  }

  Widget _runtimeControl() {
    final desktop = widget.controller, owner = _gitOwner;
    return DesktopRuntimeControl(
      controller: desktop,
      isCurrent: () =>
          mounted &&
          _ownsPage &&
          identical(widget.controller, desktop) &&
          owner == _gitOwner,
    );
  }

  Widget _composerOptions() {
    final desktop = widget.controller, scope = _scope, epoch = _bindingEpoch;
    final pin = desktop.active?.data['macIdentityPublicKey'];
    return DesktopComposerOptionsMenu(
      key: _options,
      onOpened: () {
        _optionsOwner = () =>
            mounted &&
            _ownsPage &&
            epoch == _bindingEpoch &&
            scope == _scope &&
            pin == desktop.active?.data['macIdentityPublicKey'];
      },
      onSelected: (value) {
        if (_optionsOwner?.call() != true ||
            !mounted ||
            !_ownsPage ||
            epoch != _bindingEpoch ||
            scope != _scope ||
            pin != desktop.active?.data['macIdentityPublicKey']) {
          return;
        }
        switch (value) {
          case 'photo':
          case 'camera':
            if (desktop.connected && _composer.canPick) {
              _composer.pickImage(camera: value == 'camera');
            }
          case 'context':
            if (desktop.connected && !desktop.busy) _openContextPopup();
          case 'post':
            if (desktop.connected) {
              unawaited(
                showMultiPostComposer(
                  context,
                  desktop: desktop,
                  threadId: _scope.thread,
                  workspaceRoot: _scope.cwd,
                ),
              );
            }
          case 'plan':
            if (desktop.supportsPlan && desktop.turnId == null) {
              desktop.setPlan(!desktop.plan);
            }
          case 'fast':
            if (desktop.supportsFastMode && desktop.turnId == null) {
              desktop.setServiceTier(
                desktop.serviceTier == 'fast' ? 'default' : 'fast',
              );
            }
        }
      },
      itemBuilder: (menuContext) => [
        PopupMenuItem(
          value: 'photo',
          enabled: desktop.connected && _composer.canPick,
          child: Text(menuContext.l10n.chatUiPhotoLibrary),
        ),
        PopupMenuItem(
          value: 'camera',
          enabled: desktop.connected && _composer.canPick,
          child: Text(menuContext.l10n.chatUiTakePhoto),
        ),
        PopupMenuItem(
          value: 'context',
          enabled: desktop.connected && !desktop.busy,
          child: Text(menuContext.l10n.chatUiAddDesktopContext),
        ),
        PopupMenuItem(
          value: 'post',
          enabled: desktop.connected,
          child: Text(menuContext.l10n.multipostMenuItem),
        ),
        const PopupMenuDivider(),
        CheckedPopupMenuItem(
          value: 'plan',
          checked: desktop.plan,
          enabled: desktop.supportsPlan && desktop.turnId == null,
          child: Text(menuContext.l10n.chatUiPlanMode),
        ),
        if (desktop.supportsFastMode)
          CheckedPopupMenuItem(
            value: 'fast',
            checked: desktop.serviceTier == 'fast',
            enabled: desktop.turnId == null,
            child: Text(menuContext.l10n.chatUiFastMode),
          ),
      ],
    );
  }

  // The chat's MultiPost card: bound to the open chat, and told to look again
  // when an agent used a MultiPost tool or a turn ended.
  void _watchPosts() {
    final desktop = widget.controller;
    _postWatcher.bind(
      desktop.supportsMultiPost ? (desktop.thread?['id'] as String?) : null,
    );
    final rows = desktop.timeline;
    var nudge = _postTurn != null && desktop.turnId == null;
    for (var i = _postRows.clamp(0, rows.length); i < rows.length; i++) {
      final name = DesktopActivity.fromRow(rows[i])?.name ?? '';
      if (name.contains('djl_multipost_')) nudge = true;
    }
    _postTurn = desktop.turnId;
    _postRows = rows.length;
    if (nudge) _postWatcher.nudge();
  }

  // The `$`, `@` and `/` pop-up follows the composer text.
  // The new thread's "Try" pill shows only while the composer is empty.
  late bool _textEmpty = _text.text.trim().isEmpty;
  void _emptyChanged() {
    final empty = _text.text.trim().isEmpty;
    if (empty != _textEmpty && mounted) setState(() => _textEmpty = empty);
  }

  void _updatePopup() {
    final desktop = widget.controller, thread = desktop.thread;
    // A new chat's pop-up lists the chosen provider's skills and commands.
    final provider = thread == null
        ? (desktop.selectedModel?['djlProvider'] as String?)
        : null;
    final scope = (
      _bindingEpoch,
      desktop.connected,
      desktop.transport.connectionRevision,
      provider,
    );
    if (scope != _popupScope) {
      _popupScope = scope;
      _popup.reset();
    }
    _popup.update(
      _text.value,
      env: ComposerMenuEnvironment(
        provider:
            (desktop.selectedModel?['djlProvider'] as String?) ??
            (thread?['modelProvider'] as String?) ??
            '',
        lockedProvider: desktop.timeline.isNotEmpty
            ? (thread?['modelProvider'] as String?)
            : null,
        models: desktop.models,
        supportsPlan: desktop.supportsPlan,
        supportsFastMode: desktop.supportsFastMode,
        canFork: thread != null,
        idle: desktop.turnId == null,
      ),
      supported: desktop.supportsComposerCatalog,
    );
  }

  void _popupChanged() {
    if (_popup.visible) {
      if (!_popupPortal.isShowing) _popupPortal.show();
    } else {
      if (_popupPortal.isShowing) _popupPortal.hide();
      _popupFocusRequest = null;
    }
  }

  void _selectPopupItem(ComposerMenuItem item) {
    final desktop = widget.controller, trigger = _popup.trigger;
    if (trigger == null) return;
    final insertion = composerInsertion(
      item,
      provider: _popup.envProvider ?? '',
    );
    final result = applyComposerTriggerReplacement(
      _text.text,
      trigger,
      insertion.base,
      cursorOffset: insertion.cursorOffset,
    );
    _text.value = TextEditingValue(
      text: result.text,
      selection: TextSelection.collapsed(offset: result.cursor),
    );
    if (insertion.context case final context?) _composer.addContext(context);
    if (insertion.modelId case final id?) desktop.setModel(id);
    switch (insertion.command) {
      case PhoneSlashCommand.plan:
        desktop.setPlan(true);
      case PhoneSlashCommand.defaultMode:
        desktop.setPlan(false);
      case PhoneSlashCommand.fast:
        desktop.setServiceTier(
          desktop.serviceTier == 'fast' ? 'default' : 'fast',
        );
      case PhoneSlashCommand.fork:
        unawaited(_fork());
      case PhoneSlashCommand.clear:
        _newMenuChat(cwd: desktop.thread?['cwd'] as String?);
      case PhoneSlashCommand.model || null:
        break;
    }
  }

  // "Add context" in the + menu starts an `@` mention and opens the pop-up.
  void _openContextPopup() {
    final value = _text.value, selection = value.selection;
    final start = selection.isValid ? selection.start : value.text.length;
    final end = selection.isValid ? selection.end : start;
    final insert = start > 0 && !RegExp(r'\s').hasMatch(value.text[start - 1])
        ? ' @'
        : '@';
    _text.value = TextEditingValue(
      text: value.text.replaceRange(start, end, insert),
      selection: TextSelection.collapsed(offset: start + insert.length),
    );
    setState(() => _popupFocusRequest = Object());
  }

  Future<void> _openLink(String href) async {
    final desktop = widget.controller;
    final uri = Uri.tryParse(href);
    if (uri != null && {'https', 'http'}.contains(uri.scheme)) {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
      return;
    }
    final reference = workspaceReference(href), cwd = desktop.thread?['cwd'];
    if (reference == null || cwd is! String) return;
    if (!mounted) return;
    await Navigator.push(
      context,
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (_) => WorkspaceLinkedFilePage(
          repository: WorkspaceRepository(
            desktop.transport,
            cwd: cwd,
            threadId: desktop.thread!['id'] as String,
          ),
          path: reference.path,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([widget.controller, _voice, ?_goal]),
    builder: (context, _) {
      final desktop = widget.controller;
      final media = MediaQuery.of(context);
      final isDraft = desktop.thread == null && widget.draft != null;
      final queuedCount = desktop.queuedDrafts.length;
      final showQueued =
          queuedCount > 0 && MediaQuery.viewInsetsOf(context).bottom == 0;
      final draftPath = desktopConversationPath(widget.draft?.cwd);
      final folderDraft =
          desktop.thread == null &&
          widget.draft?.source == DesktopDraftSource.folderChat &&
          draftPath != null;
      final draftPathReady =
          desktop.thread == null &&
          widget.draft != null &&
          draftPath != null &&
          _ownsPage &&
          !_sending;
      final draftGitReady =
          draftPathReady && desktop.runtimeReady && _gitContextReady;
      final toolbarThread = desktop.thread;
      final toolbarDraft = widget.draft;
      final toolbarGitOwner = _gitOwner;
      if (_draftToolbarOwner != toolbarGitOwner) {
        _draftToolbarOwner = toolbarGitOwner;
        _draftToolbarKey = UniqueKey();
      }
      final toolbarEpoch = _bindingEpoch;
      final toolbarMac = desktop.active?.macDeviceId;
      final toolbarPin = desktop.active?.data['macIdentityPublicKey'];
      final toolbarSession = desktop.transport.sessionId;
      final toolbarCache = desktop.threadList.data;
      final toolbarId = toolbarThread?['id'];
      final toolbarCwd = toolbarThread?['cwd'];
      bool ownsToolbarContext() =>
          mounted &&
          _ownsPage &&
          _route?.isActive == true &&
          _bindingEpoch == toolbarEpoch &&
          desktop.active?.macDeviceId == toolbarMac &&
          desktop.active?.data['macIdentityPublicKey'] == toolbarPin &&
          desktop.transport.sessionId == toolbarSession &&
          identical(desktop.threadList.data, toolbarCache) &&
          desktop.thread?['id'] == toolbarId &&
          desktop.thread?['cwd'] == toolbarCwd;
      bool ownsToolbar() => _route?.isCurrent == true && ownsToolbarContext();
      final pinnedPlan = desktopPinnedPlan(
        desktop.timeline,
        activeTurn: desktop.turnId,
      );
      AssistantCodeScope planCodeScope(DesktopPlan plan) => AssistantCodeScope(
        mac: toolbarMac,
        pin: toolbarPin as String?,
        thread: toolbarId as String?,
        item: plan.row['id'],
      );
      Widget buildInferredQuestions(
        RemoteJson row,
        DesktopPlanQuestionnaire questionnaire, {
        DesktopPlan? plan,
        MarkdownImageBuilder? imageBuilder,
        required bool Function() canContinue,
      }) {
        final intro = questionnaire.intro ?? plan?.explanation;
        return DesktopConversationMessage(
          item: row,
          text: intro ?? '',
          user: false,
          imageBuilder: imageBuilder,
          codeScope: AssistantCodeScope(
            mac: toolbarMac,
            pin: toolbarPin as String?,
            thread: toolbarId as String?,
            item: row['id'],
          ),
          onTapLink: (_, href, _) {
            if (href != null && canContinue()) unawaited(_openLink(href));
          },
          accessories: [
            if (intro != null) const SizedBox(height: 8),
            InferredPlanQuestionCard(
              key: ValueKey((
                'inferred-plan',
                _bindingEpoch,
                row['id'],
                desktopPlanBody(row),
              )),
              questions: questionnaire.questions,
              enabled: desktop.runtimeReady && canContinue(),
              onAnswer: (answers) => desktop.answerInferredPlanQuestionnaire(
                row['id'] as String,
                answers,
                canContinue: canContinue,
              ),
            ),
            if (questionnaire.outro != null) ...[
              const SizedBox(height: 8),
              Text(
                questionnaire.outro!,
                style: TextStyle(
                  fontSize: 13,
                  color: DjlColors.of(context).inkMuted,
                ),
              ),
            ],
          ],
        );
      }

      void openPlanDetails(DesktopPlan plan) {
        Widget image(Uri uri, String? title, String? alt) {
          final cwd = toolbarCwd is String ? toolbarCwd : null;
          final path = desktopMarkdownImagePath(uri.toString(), cwd: cwd);
          if (path == null || cwd == null || toolbarId is! String) {
            return Text(alt ?? title ?? context.l10n.chatUiImage);
          }
          bool current() =>
              ownsToolbarContext() &&
              desktop.timeline.any((row) => row['id'] == plan.row['id']);
          bool canLoad() =>
              current() &&
              desktop.connected &&
              desktop.state == 'connected' &&
              desktop.transport.macDeviceId == toolbarMac;
          return DesktopMarkdownImage(
            path: path,
            alt: alt ?? '',
            scope: (planCodeScope(plan), toolbarCache),
            scopeChanges: desktop,
            isCurrent: current,
            canLoad: canLoad,
            load: () async {
              if (!canLoad()) throw StateError('Image owner changed.');
              final lease = (
                desktop.transport.sessionId,
                desktop.host.connectionRevision,
              );
              final value = await WorkspaceRepository(
                desktop.transport,
                cwd: cwd,
                threadId: toolbarId,
              ).readImage(path);
              if (!canLoad() ||
                  lease !=
                      (
                        desktop.transport.sessionId,
                        desktop.host.connectionRevision,
                      )) {
                throw StateError('Image owner changed.');
              }
              return value;
            },
          );
        }

        unawaited(
          showDesktopPlanDetails(
            context,
            changes: desktop,
            readPlan: () {
              if (!ownsToolbarContext()) return null;
              final row = desktop.timeline
                  .where((row) => row['id'] == plan.row['id'])
                  .firstOrNull;
              return row == null ? null : DesktopPlan.fromRow(row);
            },
            codeScope: planCodeScope(plan),
            bodyBuilder: (sheetContext, latest) {
              final questionnaire = desktop.inferredPlanQuestionnaire(
                latest.row,
              );
              return questionnaire == null
                  ? null
                  : buildInferredQuestions(
                      latest.row,
                      questionnaire,
                      plan: latest,
                      imageBuilder: image,
                      canContinue: () =>
                          ownsToolbarContext() &&
                          ModalRoute.of(sheetContext)?.isCurrent == true,
                    );
            },
            imageBuilder: image,
            onLink: (href) {
              if (ownsToolbarContext()) unawaited(_openLink(href));
            },
          ),
        );
      }

      final savedPath = desktopConversationPath(toolbarCwd);
      final projectPath = isDraft ? draftPath : savedPath;
      final projectStatus = _gitStatusOwner == toolbarGitOwner
          ? _gitStatus
          : null;
      final projectRoutingReady =
          _projectRoutingAvailable &&
          !_gitBusy &&
          projectStatus?.isRepo == true;
      // The phone shows what an agent says, not how it got there: reasoning,
      // commands, file edits, sub-agent steps and other tool rows stay on the
      // desktop. Reviews that need an answer are kept.
      // A row's kind does not change once it exists, so it is classified
      // once instead of on every rebuild while a reply streams. Plan rows are
      // the exception: whether one shows inline depends on its content.
      bool agentDetail(RemoteJson row) {
        final known = _agentDetail[row];
        if (known != null) return known;
        final detail =
            !isGuardianRow(row) &&
            (row.containsKey(reasoningMetadataKey) ||
                DesktopActivity.fromRow(row) != null ||
                SubagentAction.decode(
                      row,
                      mac: desktop.active?.macDeviceId ?? '',
                      thread: desktop.thread?['id'] as String? ?? '',
                      turn: subagentString(row['turnId']) ?? '',
                    ) !=
                    null ||
                !{
                      'agentMessage',
                      'userMessage',
                      'systemMessage',
                    }.contains(row['type']) &&
                    DesktopPlan.fromRow(row)?.inlineResult != true &&
                    desktop.inferredPlanQuestionnaire(row) == null);
        if (!desktopIsPlanItem(row)) _agentDetail[row] = detail;
        return detail;
      }

      Set<int> hiddenTimelineRows() => {
        for (var i = 0; i < desktop.timeline.length; i++)
          if (agentDetail(desktop.timeline[i]) ||
              desktopIsPlanItem(desktop.timeline[i]) &&
                  DesktopPlan.fromRow(desktop.timeline[i])?.inlineResult !=
                      true ||
              desktop.timeline[i].containsKey(reasoningMetadataKey) &&
                  (!desktop.reasoningRowMatchesHost(desktop.timeline[i]) ||
                      desktopTimelineEmptyReasoning(desktop.timeline[i])) ||
              desktop.timeline[i]['type'] == 'agentMessage' &&
                  desktop.usesNativePlanPresentation &&
                  desktop.timeline[i]['isStreaming'] != true &&
                  desktopProposedPlan(
                        desktopItemText(desktop.timeline[i]),
                      )?.prose.isEmpty ==
                      true)
            i,
      };
      DesktopTimelineProjection projectTimeline() {
        final facts = desktop.selectedResponseFooter;
        return projectDesktopTimeline(
          desktop.timeline,
          activities: desktop.activity.items,
          hiddenRows: hiddenTimelineRows(),
          completedTurns: {
            for (final entry in facts.outcomes.entries)
              if (entry.value == DesktopResponseOutcome.completed) entry.key,
          },
          activeTurn: desktop.turnId,
          isThreadRunning:
              _sending || desktop.turnId != null || facts.suppressesLatest,
        );
      }

      Map<int, String> projectResponseCopies([
        DesktopTimelineProjection? projection,
      ]) => desktopResponseCopies(
        desktop.timeline,
        facts: desktop.selectedResponseCopyFacts,
        sending: _sending || desktop.turnId != null,
        available: _ownsPage,
        hiddenRows: (projection ?? projectTimeline()).hiddenRows,
      );
      AssistantCodeScope responseScope(int index) => AssistantCodeScope(
        mac: desktop.active?.macDeviceId,
        pin: desktop.active?.data['macIdentityPublicKey'] as String?,
        thread: desktop.thread?['id'] as String?,
        item: (
          desktop.timeline[index]['id'],
          desktop.timeline[index]['turnId'],
          desktop.transport.sessionId,
          _bindingEpoch,
        ),
      );
      final timeline = projectTimeline();
      // Until the answer's first words arrive, a row under the last message
      // says the AI is on it.
      final lastRow = desktop.timeline.lastOrNull;
      final thinking =
          (_sending || desktop.turnId != null) &&
          !(lastRow != null &&
              lastRow['type'] == 'agentMessage' &&
              desktopItemText(lastRow).trim().isNotEmpty);
      final responseCopies = projectResponseCopies(timeline);
      final rawFocus = widget.focusTarget?.thread == desktop.thread?['id']
          ? widget.focusTarget?.focusIndex(desktop.timeline)
          : null;
      final focusedRaw = timeline.focusRawFor(rawFocus);
      final reviewTarget = widget.focusTarget;
      final requestId = reviewTarget?.thread == desktop.thread?['id']
          ? reviewTarget?.request
          : null;
      final focusedRequest = requestId == null
          ? null
          : [
              ...desktop.pendingUserInputs,
              ...desktop.pendingApprovals,
            ].where((request) => request['id'] == requestId).firstOrNull;
      Widget requestCard(RemoteJson request, Widget child) =>
          identical(request, focusedRequest)
          ? KeyedSubtree(key: _requestFocus, child: child)
          : child;
      if (focusedRequest != null) {
        final epoch = _bindingEpoch, session = desktop.transport.sessionId;
        final stamp = (epoch, session, reviewTarget, focusedRequest);
        if (_lastRequestFocus != stamp) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (!mounted ||
                !_ownsPage ||
                _route?.isCurrent != true ||
                epoch != _bindingEpoch ||
                session != desktop.transport.sessionId ||
                widget.focusTarget != reviewTarget ||
                _lastRequestFocus == stamp ||
                ![
                  ...desktop.pendingUserInputs,
                  ...desktop.pendingApprovals,
                ].any((request) => identical(request, focusedRequest))) {
              return;
            }
            final targetContext = _requestFocus.currentContext;
            if (targetContext == null) return;
            _lastRequestFocus = stamp;
            unawaited(Scrollable.ensureVisible(targetContext, alignment: .05));
          });
        }
      }

      final idleEmpty =
          desktop.timeline.isEmpty &&
          (desktop.thread != null || widget.draft != null) &&
          desktop.connected &&
          desktop.state == 'connected' &&
          !desktop.busy &&
          !_sending &&
          desktop.turnId == null &&
          desktop.pendingUserInputs.isEmpty &&
          desktop.pendingApprovals.isEmpty &&
          desktop.error == null &&
          desktop.navigationError == null &&
          _voice.error == null &&
          widget.focusTarget?.hasFocus != true;
      // Keep oversized accessibility content scrollable above the keyboard.
      final composerMaxHeight =
          (media.size.height -
                  media.viewInsets.bottom -
                  media.padding.vertical -
                  kToolbarHeight)
              .clamp(0.0, double.infinity) *
          .8;
      // Grown from the home composer, an untouched new chat is the home
      // itself: it closes by a tap on the middle, not by Back.
      final homeDraft = widget.fromComposer && desktop.thread == null;
      // A new thread before its first message: the agent dock, a card
      // composer and the greeting from the design.
      final newThread = isDraft && desktop.timeline.isEmpty;
      final canGoBack = !homeDraft && (ModalRoute.of(context)?.canPop ?? false);
      final page = Scaffold(
        extendBodyBehindAppBar: true,
        appBar: AppBar(
          // Floating buttons over the conversation, no bar behind them.
          backgroundColor: Colors.transparent,
          surfaceTintColor: Colors.transparent,
          forceMaterialTransparency: true,
          // A see-through bar cannot pick the status bar colour from its
          // background, so set it: dark icons in light, light in dark.
          systemOverlayStyle: Theme.of(context).brightness == Brightness.dark
              ? SystemUiOverlayStyle.light
              : SystemUiOverlayStyle.dark,
          // The page fades out under the header, so the plain title reads
          // over messages scrolling behind it.
          flexibleSpace: IgnorePointer(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Theme.of(context).scaffoldBackgroundColor,
                    Theme.of(
                      context,
                    ).scaffoldBackgroundColor.withValues(alpha: .88),
                    Theme.of(
                      context,
                    ).scaffoldBackgroundColor.withValues(alpha: 0),
                  ],
                  stops: const [0, .7, 1],
                ),
              ),
            ),
          ),
          centerTitle: false,
          titleSpacing: 4,
          clipBehavior: Clip.none,
          // Back returns to the home and its tab bar; the menu still opens
          // the chat list. Back shows only when there is a page to return to.
          leadingWidth: canGoBack ? 120 : 64,
          leading: Padding(
            padding: const EdgeInsetsDirectional.only(start: 16),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (canGoBack) ...[
                  DjlControlSurface(
                    shape: const CircleBorder(),
                    child: IconButton(
                      key: const Key('chat.back'),
                      tooltip: MaterialLocalizations.of(
                        context,
                      ).backButtonTooltip,
                      onPressed: () {
                        DjlHaptics.tap();
                        Navigator.of(context).maybePop();
                      },
                      constraints: const BoxConstraints.tightFor(
                        width: 44,
                        height: 44,
                      ),
                      // No padded tap target: it would widen the circle
                      // into an oval in the 44-point header.
                      style: IconButton.styleFrom(
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      icon: const Icon(DjlIcons.back, size: 20),
                    ),
                  ),
                  const SizedBox(width: 8),
                ],
                DjlControlSurface(
                  shape: const CircleBorder(),
                  child: IconButton(
                    tooltip: context.l10n.chatUiOpenNavigation,
                    onPressed: () => _drawer.currentState?.toggle(),
                    constraints: const BoxConstraints.tightFor(
                      width: 44,
                      height: 44,
                    ),
                    style: IconButton.styleFrom(
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    icon: SizedBox(
                      width: 20,
                      height: 14,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Container(
                            height: 2,
                            width: 20,
                            decoration: BoxDecoration(
                              color: Theme.of(context).colorScheme.onSurface,
                              borderRadius: BorderRadius.circular(1),
                            ),
                          ),
                          const SizedBox(height: 5),
                          Container(
                            height: 2,
                            width: 10,
                            decoration: BoxDecoration(
                              color: Theme.of(context).colorScheme.onSurface,
                              borderRadius: BorderRadius.circular(1),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          toolbarHeight: (media.textScaler.scale(30) + 1).clamp(
            44.0,
            double.infinity,
          ),
          title: DesktopConversationTitle(
            onTap: toolbarThread != null && savedPath != null && ownsToolbar()
                ? () => _openThreadLocation(
                    toolbarThread,
                    (toolbarCwd as String).trim(),
                    ownsToolbarContext,
                  )
                : folderDraft &&
                      _ownsPage &&
                      desktop.runtimeReady &&
                      !desktop.busy
                ? _chooseDraftProject
                : null,
            accessibilityHint: toolbarThread != null && savedPath != null
                ? context.l10n.chatUiOpensThreadLocation
                : null,
            // A chat that works on a server names it rather than a folder.
            subtitle: desktop.thread != null
                ? desktop
                          .serverForThread(desktop.thread!['id'] as String?)
                          ?.name ??
                      desktopConversationFolder(desktop.thread)
                : draftPath != null
                ? desktopConversationPathLabel(draftPath)
                : widget.draft == null
                ? null
                : desktop.targetServer?.name ?? desktop.selectedDeviceName,
            title: desktop.thread == null
                ? (widget.draft == null
                      ? context.l10n.chatUiDesktopChat
                      : context.l10n.chatUiNewThread)
                : desktop.titleOf(desktop.thread!),
          ),
          actions: [
            if (isDraft)
              DesktopDraftActions(
                key: _draftToolbarKey,
                showGit: draftPath != null,
                gitStatus: _gitContextReady && _gitStatusOwner == _gitOwner
                    ? _gitStatus
                    : null,
                gitBusy: _gitStatusOwner == _gitOwner && _gitBusy,
                onGit: draftGitReady
                    ? (buttonContext) {
                        final draft = toolbarDraft;
                        if (_gitOwner == toolbarGitOwner &&
                            identical(widget.draft, draft) &&
                            draft != null &&
                            desktop.thread == null &&
                            desktop.isCurrentNewChatDraft(draft) &&
                            desktopConversationPath(draft.cwd) != null) {
                          unawaited(_openGit(buttonContext, draft.cwd!));
                        }
                      }
                    : null,
                onGitTools: draftGitReady
                    ? () {
                        final draft = toolbarDraft;
                        if (_gitOwner == toolbarGitOwner &&
                            identical(widget.draft, draft) &&
                            draft != null &&
                            desktop.thread == null &&
                            desktop.isCurrentNewChatDraft(draft)) {
                          _openGitTools(draft.cwd!);
                        }
                      }
                    : null,
              )
            else
              DesktopToolbarActions(
                gitStatus: _gitContextReady && _gitStatusOwner == _gitOwner
                    ? _gitStatus
                    : null,
                gitBusy: _gitStatusOwner == _gitOwner && _gitBusy,
                threadActions: DesktopThreadMenu(
                  key: _threadMenuAnchor,
                  enabled: toolbarThread != null,
                  isCurrent: ownsToolbar,
                  onSelected: (action) async {
                    if (!ownsToolbar()) return;
                    final selected = toolbarThread;
                    if (selected == null) return;
                    if (action == 'git') {
                      // Opens from the ⋯ button, where the item was.
                      if (_gitContextReady && savedPath != null) {
                        unawaited(
                          _openGit(
                            _threadMenuAnchor.currentContext ?? context,
                            toolbarCwd as String,
                          ),
                        );
                      }
                      return;
                    }
                    if (action == 'worktree-handoff' ||
                        action == 'worktree-fork') {
                      await _openWorktreeFlow(
                        action == 'worktree-handoff'
                            ? WorktreeFlowMode.handoff
                            : WorktreeFlowMode.fork,
                      );
                      return;
                    }
                    if (action == 'handoff') {
                      await confirmHostContinue(
                        context,
                        desktop.host,
                        selected['id'] as String,
                        isCurrent: ownsToolbar,
                      );
                      return;
                    }
                    if (action == 'refresh') {
                      try {
                        await desktop.openThread(
                          selected,
                          readOnlyNavigation: true,
                          isCurrent: ownsToolbar,
                        );
                      } catch (_) {
                        // The controller presents the history read failure.
                      }
                      return;
                    }
                    if (action == 'new-chat') {
                      _newMenuChat(
                        cwd: savedPath == null ? null : toolbarCwd as String,
                      );
                      return;
                    }
                    if (localThreadActions.contains(action)) {
                      await performDesktopThreadAction(
                        context,
                        desktop,
                        selected,
                        action,
                        isCurrent: ownsToolbar,
                        closeChat: () {
                          if (mounted) Navigator.pop(context);
                        },
                      );
                      return;
                    }
                    if (action == 'goal') {
                      await _openGoal();
                      return;
                    }
                    if (action == 'fork-current' || action == 'fork-folder') {
                      await _fork(chooseFolder: action == 'fork-folder');
                      return;
                    }
                    final cwd = selected['cwd'];
                    if (!desktop.connected || cwd is! String) return;
                    if (action == 'git-tools') {
                      _openGitTools(cwd);
                      return;
                    }
                    if (action == 'files' || action == 'checkpoints') {
                      final repository = WorkspaceRepository(
                        desktop.transport,
                        cwd: cwd,
                        threadId: desktop.thread!['id'] as String,
                      );
                      final turns = (desktop.thread!['turns'] as List? ?? [])
                          .map((t) => (t as Map)['id'])
                          .whereType<String>()
                          .toList();
                      Navigator.push(
                        context,
                        MaterialPageRoute<void>(
                          builder: (_) => action == 'files'
                              ? WorkspaceFilePage(repository: repository)
                              : CheckpointPage(
                                  repository: repository,
                                  desktop: desktop,
                                  turns: turns,
                                ),
                        ),
                      );
                    }
                  },
                  primaryBuilder: (menuContext) => [
                    PopupMenuItem(
                      value: 'new-chat',
                      enabled: ownsToolbar() && desktop.runtimeReady,
                      child: DesktopThreadMenuLabel(
                        title: menuContext.l10n.chatUiNewChat,
                        icon: DjlIcons.compose,
                      ),
                    ),
                    if (savedPath != null)
                      PopupMenuItem(
                        value: 'git',
                        enabled:
                            ownsToolbar() &&
                            _gitContextReady &&
                            !(_gitStatusOwner == _gitOwner && _gitBusy),
                        child: DesktopGitMenuLabel(
                          status:
                              _gitContextReady && _gitStatusOwner == _gitOwner
                              ? _gitStatus
                              : null,
                          busy: _gitStatusOwner == _gitOwner && _gitBusy,
                        ),
                      ),
                    PopupMenuItem(
                      value: 'handoff',
                      enabled: ownsToolbar() && desktop.host.canHandoff,
                      child: DesktopThreadMenuLabel(
                        title: menuContext.l10n.chatUiHandOffToDesktop,
                        icon: DjlIcons.swap,
                      ),
                    ),
                    PopupMenuItem(
                      value: 'worktree-handoff',
                      enabled:
                          ownsToolbar() &&
                          _gitContextReady &&
                          savedPath != null &&
                          desktop.runtimeReady &&
                          desktop.turnId == null &&
                          !_sending &&
                          _worktreeFlow == null,
                      child: WorktreeMenuLabel(
                        title: isManagedWorktreePath(toolbarCwd)
                            ? menuContext.l10n.chatUiHandOffToLocal
                            : menuContext.l10n.chatUiHandOffToWorktree,
                      ),
                    ),
                  ],
                  secondaryBuilder: (menuContext) => [
                    PopupMenuItem(
                      value: 'goal',
                      child: Text(menuContext.l10n.chatUiGoal),
                    ),
                    PopupMenuItem(
                      value: 'fork-current',
                      enabled: desktop.runtimeReady && desktop.supportsFork,
                      child: Text(menuContext.l10n.chatUiForkChat),
                    ),
                    PopupMenuItem(
                      value: 'fork-folder',
                      enabled: desktop.runtimeReady && desktop.supportsFork,
                      child: Text(menuContext.l10n.chatUiForkIntoFolder),
                    ),
                    PopupMenuItem(
                      value: 'worktree-fork',
                      enabled:
                          ownsToolbar() &&
                          _gitContextReady &&
                          savedPath != null &&
                          desktop.runtimeReady &&
                          desktop.supportsFork &&
                          desktop.turnId == null &&
                          !_sending &&
                          _worktreeFlow == null,
                      child: WorktreeMenuLabel(
                        title: menuContext.l10n.chatUiForkIntoWorktree,
                        fork: true,
                      ),
                    ),
                    const PopupMenuDivider(),
                    PopupMenuItem(
                      value: 'git-tools',
                      enabled:
                          ownsToolbar() &&
                          _gitContextReady &&
                          savedPath != null,
                      child: Text(menuContext.l10n.chatUiBranchesAndWorktrees),
                    ),
                    PopupMenuItem(
                      value: 'files',
                      enabled:
                          desktop.connected && desktop.thread?['cwd'] is String,
                      child: Text(menuContext.l10n.chatUiWorkspaceFiles),
                    ),
                    PopupMenuItem(
                      value: 'checkpoints',
                      enabled:
                          desktop.connected && desktop.thread?['cwd'] is String,
                      child: Text(menuContext.l10n.chatUiTurnChanges),
                    ),
                    PopupMenuItem(
                      value: 'refresh',
                      enabled: ownsToolbar() && desktop.connected,
                      child: Text(menuContext.l10n.chatUiRefreshFromDesktop),
                    ),
                    const PopupMenuDivider(),
                    if (toolbarThread != null)
                      ...desktopThreadActions(
                        menuContext,
                        desktop,
                        toolbarThread,
                      ),
                  ],
                ),
              ),
          ],
        ),
        // The conversation fills the whole page and runs behind the header
        // and the composer, which float over it with no band behind them.
        body: LayoutBuilder(
          builder: (context, bodyConstraints) {
            final emptyThreadId = desktop.thread?['id'] as String?;
            final conversation = idleEmpty
                ? Padding(
                    padding: _conversationInsets,
                    child: Column(
                      children: [
                        Expanded(
                          child: GestureDetector(
                            // A tap on the middle of a home draft shrinks
                            // the composer back home; with words in it, the
                            // keyboard only steps down so nothing is lost.
                            behavior: HitTestBehavior.opaque,
                            excludeFromSemantics: true,
                            onTap: homeDraft ? _collapseHomeDraft : null,
                            child: DesktopConversationHero(
                              newThread: newThread,
                              // Fills an empty composer only; words
                              // already typed are never replaced.
                              onTry: newThread && _textEmpty
                                  ? (prompt) {
                                      _text.text = prompt;
                                      _text.selection = TextSelection.collapsed(
                                        offset: prompt.length,
                                      );
                                    }
                                  : null,
                              draft: desktop.thread == null,
                              generalDraft:
                                  desktop.thread == null &&
                                  widget.draft?.source ==
                                      DesktopDraftSource.generalChat,
                              folderPicker:
                                  !newThread &&
                                      isDraft &&
                                      widget.draft?.source ==
                                          DesktopDraftSource.generalChat &&
                                      draftPath != null
                                  ? _draftFolderPicker()
                                  : null,
                              folder: desktop.thread != null
                                  ? desktopConversationFolder(desktop.thread)
                                  : draftPath == null
                                  ? null
                                  : desktopConversationPathLabel(draftPath),
                            ),
                          ),
                        ),
                        // Posts made from the composer show even before the
                        // chat has any messages.
                        if (emptyThreadId != null)
                          MultiPostThreadCard(
                            watcher: _postWatcher,
                            repository: _postRepository,
                            threadId: emptyThreadId,
                          ),
                      ],
                    ),
                  )
                : DesktopFocusTimeline(
                    insets: _conversationInsets,
                    key: ValueKey((
                      _boundMac,
                      _boundPin,
                      _boundThread,
                      _boundDraft,
                      widget.focusTarget,
                    )),
                    followRevision: _timelineSendRevision,
                    tailAnchor: timeline.renderIndexFor(
                      desktop.timeline.lastIndexWhere(
                        (row) => row['type'] == 'userMessage',
                      ),
                    ),
                    target: timeline.renderIndexFor(rawFocus),
                    count: timeline.items.length + (thinking ? 1 : 0),
                    itemBuilder: (context, renderIndex) {
                      if (renderIndex >= timeline.items.length) {
                        return DjlThinking(label: context.l10n.chatUiThinking);
                      }
                      Widget rowAt() {
                        final entry = timeline.items[renderIndex];
                        final index = entry.accessoryHost;
                        final copy = entry.kind == DesktopTimelineKind.previous
                            ? null
                            : responseCopies[index];
                        final scope = copy == null
                            ? null
                            : responseScope(index);
                        Widget buildRow(int index) {
                          final item = desktop.timeline[index];
                          final type = item['type'];
                          final user = type == 'userMessage';
                          final review = isGuardianRow(item)
                              ? GuardianReview.fromRow(item)
                              : null;
                          if (review != null) {
                            return GuardianReviewCard(
                              key: ValueKey(item['id']),
                              review: review,
                              onRetry: () => desktop.approveGuardianRetry(
                                item['threadId'] as String? ??
                                    desktop.thread!['id'] as String,
                                review.reviewId,
                              ),
                            );
                          }
                          final text = desktopItemText(item);
                          final inferred = desktop.inferredPlanQuestionnaire(
                            item,
                          );
                          if (type == 'systemMessage') {
                            return Padding(
                              padding: const EdgeInsets.symmetric(vertical: 2),
                              child: SelectableText(
                                text,
                                style: TextStyle(
                                  fontSize: 13,
                                  color: DjlColors.of(context).inkMuted,
                                ),
                              ),
                            );
                          }
                          final nativePlan = DesktopPlan.fromRow(item);
                          final envelope = !user && item['isStreaming'] != true
                              ? desktopProposedPlan(text)
                              : null;
                          final assistantPlan = envelope == null
                              ? null
                              : desktop.responsePlanProposal(item);
                          final displayText = envelope?.prose ?? text;
                          final imageEpoch = _bindingEpoch,
                              imageScope = _scope,
                              imagePin =
                                  desktop.active?.data['macIdentityPublicKey']
                                      as String?,
                              imageData = desktop.threadList.data;
                          bool currentImage() =>
                              mounted &&
                              _ownsPage &&
                              identical(widget.controller, desktop) &&
                              imageScope.mac != null &&
                              imageScope.thread != null &&
                              imagePin != null &&
                              desktop.trusted.any(
                                (pair) =>
                                    pair.macDeviceId == imageScope.mac &&
                                    pair.data['macIdentityPublicKey'] ==
                                        imagePin,
                              ) &&
                              imageEpoch == _bindingEpoch &&
                              imageScope == _scope &&
                              imagePin ==
                                  desktop
                                      .active
                                      ?.data['macIdentityPublicKey'] &&
                              identical(imageData, desktop.threadList.data) &&
                              item['id'] != null &&
                              desktop.timeline.any(
                                (row) => row['id'] == item['id'],
                              );
                          bool canReadImage() =>
                              currentImage() &&
                              desktop.connected &&
                              desktop.state == 'connected' &&
                              imageScope.cwd?.startsWith('/') == true &&
                              desktop.transport.macDeviceId == imageScope.mac &&
                              desktop.threadList.macDeviceId == imageScope.mac;
                          Widget buildImage(
                            Uri uri,
                            String? title,
                            String? alt,
                          ) {
                            final path = desktopMarkdownImagePath(
                              uri.toString(),
                              cwd: imageScope.cwd,
                            );
                            if (path == null) {
                              return Text(
                                alt ?? title ?? context.l10n.chatUiImage,
                              );
                            }
                            return DesktopMarkdownImage(
                              path: path,
                              alt: alt ?? '',
                              scope: (
                                AssistantCodeScope(
                                  mac: imageScope.mac,
                                  pin: imagePin,
                                  thread: imageScope.thread,
                                  item: (
                                    item['id'],
                                    item['turnId'],
                                    imageEpoch,
                                  ),
                                ),
                                imageData,
                              ),
                              scopeChanges: desktop,
                              isCurrent: currentImage,
                              canLoad: canReadImage,
                              load: () async {
                                if (!canReadImage()) {
                                  throw StateError('Image owner changed.');
                                }
                                final lease = (
                                  desktop.transport.sessionId,
                                  desktop.host.connectionRevision,
                                );
                                final result = await WorkspaceRepository(
                                  desktop.transport,
                                  cwd: imageScope.cwd!,
                                  threadId: imageScope.thread!,
                                ).readImage(path);
                                if (!canReadImage() ||
                                    lease !=
                                        (
                                          desktop.transport.sessionId,
                                          desktop.host.connectionRevision,
                                        )) {
                                  throw StateError('Image owner changed.');
                                }
                                return result;
                              },
                            );
                          }

                          if (inferred != null) {
                            final content = buildInferredQuestions(
                              item,
                              inferred,
                              plan: nativePlan,
                              imageBuilder: buildImage,
                              canContinue: ownsToolbar,
                            );
                            return nativePlan == null
                                ? content
                                : DesktopPlanDetailsCard(
                                    plan: nativePlan,
                                    body: content,
                                  );
                          }
                          final media = user
                              ? (
                                  markdown: text,
                                  images:
                                      const <DesktopMarkdownImageReference>[],
                                )
                              : desktopMarkdownMedia(
                                  displayText,
                                  cwd: imageScope.cwd,
                                );
                          if (nativePlan case final plan?
                              when plan.inlineResult) {
                            return DesktopPlanResultCard(
                              key: ValueKey(item['id']),
                              plan: plan,
                              codeScope: planCodeScope(plan),
                              proposed: plan.presentation == 'resultReady',
                              imageBuilder: buildImage,
                              onLink: (href) {
                                if (ownsToolbarContext()) {
                                  unawaited(_openLink(href));
                                }
                              },
                              onImplement:
                                  desktop.canImplementPlan(
                                    item['id'] as String,
                                    plan.body,
                                  )
                                  ? () => desktop.implementPlan(
                                      item['id'] as String,
                                      body: plan.body,
                                      canContinue: ownsToolbar,
                                    )
                                  : null,
                            );
                          }
                          return DesktopConversationMessage(
                            key: ValueKey(item['id']),
                            item: item,
                            text: media.markdown,
                            user: user,
                            imageBuilder: buildImage,
                            trailingImages: [
                              for (final image in media.images)
                                buildImage(
                                  Uri.file(image.path),
                                  null,
                                  image.alt,
                                ),
                            ],
                            codeScope: AssistantCodeScope(
                              mac: desktop.active?.macDeviceId,
                              pin:
                                  desktop.active?.data['macIdentityPublicKey']
                                      as String?,
                              thread: desktop.thread?['id'] as String?,
                              item: item['id'],
                            ),
                            onTapLink: (_, href, _) {
                              if (href != null) unawaited(_openLink(href));
                            },
                            accessories: [
                              if (assistantPlan != null)
                                DesktopPlanResultCard(
                                  key: ValueKey(('assistant-plan', item['id'])),
                                  plan: assistantPlan,
                                  codeScope: planCodeScope(assistantPlan),
                                  imageBuilder: buildImage,
                                  onLink: (href) {
                                    if (ownsToolbarContext()) {
                                      unawaited(_openLink(href));
                                    }
                                  },
                                  onImplement:
                                      desktop.canImplementPlan(
                                        item['id'] as String,
                                        assistantPlan.body,
                                      )
                                      ? () => desktop.implementPlan(
                                          item['id'] as String,
                                          body: assistantPlan.body,
                                          canContinue: ownsToolbar,
                                        )
                                      : null,
                                ),
                              if (!user &&
                                  item['id'] is String &&
                                  desktop.responseChangesFor(
                                        item['id'] as String,
                                      ) !=
                                      null)
                                Builder(
                                  builder: (context) {
                                    final changes = desktop.responseChangesFor(
                                      item['id'] as String,
                                    )!;
                                    if (changes.evidence.isEmpty &&
                                        changes.aggregate == null &&
                                        changes.batches.isEmpty &&
                                        changes.incompleteOperations.isEmpty) {
                                      return const SizedBox.shrink();
                                    }
                                    final reason = desktop.responseUndoBlocked(
                                      changes,
                                    );
                                    return Tooltip(
                                      message:
                                          reason ??
                                          context
                                              .l10n
                                              .chatUiReviewResponseChanges,
                                      child: TextButton.icon(
                                        icon: const Icon(
                                          DjlIcons.undo,
                                          size: 18,
                                        ),
                                        label: Text(
                                          changes.reverted
                                              ? context
                                                    .l10n
                                                    .chatUiResponseUndone
                                              : context.l10n.chatUiUndoResponse,
                                        ),
                                        onPressed: reason != null
                                            ? null
                                            : () async {
                                                final controller = await desktop
                                                    .responseUndo(
                                                      item['id'] as String,
                                                    );
                                                final overlap = desktop
                                                    .responseUndoOverlap(
                                                      changes,
                                                    );
                                                if (!context.mounted ||
                                                    controller == null) {
                                                  controller?.dispose();
                                                  return;
                                                }
                                                try {
                                                  await showModalBottomSheet<
                                                    void
                                                  >(
                                                    context: context,
                                                    isScrollControlled: true,
                                                    builder: (_) =>
                                                        ResponseUndoSheet(
                                                          controller:
                                                              controller,
                                                          overlap: overlap,
                                                          scope: desktop,
                                                        ),
                                                  );
                                                } finally {
                                                  controller.dispose();
                                                }
                                              },
                                      ),
                                    );
                                  },
                                ),
                            ],
                          );
                        }

                        final reporter = ContentReportScope.maybeOf(context);
                        final footer = copy == null
                            ? null
                            : DesktopResponseFooter(
                                scope: scope!,
                                text: copy,
                                report: reporter == null
                                    ? null
                                    : (reason, note) => reporter.reportDesktop(
                                        text: copy,
                                        reason: reason,
                                        note: note,
                                      ),
                                readText: () {
                                  if (!mounted ||
                                      !_ownsPage ||
                                      index >= desktop.timeline.length ||
                                      responseScope(index) != scope) {
                                    return null;
                                  }
                                  return projectResponseCopies()[index];
                                },
                              );
                        // A streaming answer redraws on its own as
                        // words arrive (see DesktopController.liveText).
                        Widget liveRow(int index) =>
                            desktop.timeline[index]['isStreaming'] == true
                            ? ListenableBuilder(
                                listenable: desktop.liveText,
                                builder: (_, _) =>
                                    index < desktop.timeline.length
                                    ? buildRow(index)
                                    : const SizedBox.shrink(),
                              )
                            : buildRow(index);
                        if (entry.kind != DesktopTimelineKind.message) {
                          final first =
                              entry.kind == DesktopTimelineKind.previous
                              ? entry.finalIndex!
                              : entry.indices.first;
                          return DesktopTimelineGroup(
                            key: ValueKey((
                              'timeline-group',
                              _bindingEpoch,
                              entry.kind,
                              desktop.timeline[first]['id'] ?? first,
                            )),
                            item: entry,
                            itemBuilder: (_, rawIndex) => liveRow(rawIndex),
                            focusedRawIndex:
                                timeline.renderIndexFor(rawFocus) == renderIndex
                                ? entry.indices
                                      .where((index) => index <= focusedRaw!)
                                      .lastOrNull
                                : null,
                            footer: footer,
                          );
                        }
                        return Column(
                          key: ValueKey((
                            'response-row',
                            desktop.timeline[index]['id'] ?? index,
                          )),
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [liveRow(index), ?footer],
                        );
                      }

                      final row = rowAt();
                      final threadId = desktop.thread?['id'] as String?;
                      // Every row has the same wrapper, so a row keeps its
                      // state when it stops being the last one.
                      return Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          row,
                          if (renderIndex == timeline.items.length - 1 &&
                              threadId != null)
                            MultiPostThreadCard(
                              watcher: _postWatcher,
                              repository: _postRepository,
                              threadId: threadId,
                            ),
                        ],
                      );
                    },
                  );
            final safeHeight =
                (bodyConstraints.maxHeight -
                        MediaQuery.paddingOf(context).vertical)
                    .clamp(0.0, double.infinity);
            return Stack(
              key: _bodyStack,
              children: [
                Positioned.fill(child: conversation),
                // Solid behind the status bar only, fading out just below
                // it, so the time and battery stay readable over text; the
                // header buttons float free.
                Builder(
                  builder: (context) {
                    final bar = MediaQueryData.fromView(
                      View.of(context),
                    ).padding.top;
                    final page = DjlColors.of(context).canvas;
                    return Positioned(
                      top: 0,
                      left: 0,
                      right: 0,
                      height: bar + 14,
                      child: IgnorePointer(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [page, page, page.withValues(alpha: 0)],
                              stops: [0, bar / (bar + 14), 1],
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
                SafeArea(
                  child: Column(
                    children: [
                      // A quiet notice, not a headline: icon, one muted line.
                      if (_voice.error != null)
                        Padding(
                          padding: const EdgeInsets.fromLTRB(20, 6, 20, 6),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Padding(
                                padding: const EdgeInsets.only(top: 1),
                                child: Icon(
                                  DjlIcons.mic,
                                  size: 16,
                                  color: DjlColors.of(context).inkMuted,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  _voice.error!,
                                  style: Theme.of(context).textTheme.bodySmall!
                                      .copyWith(
                                        fontSize: 13,
                                        height: 1.35,
                                        color: DjlColors.of(context).inkMuted,
                                      ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      if (widget.focusTarget?.thread == desktop.thread?['id'] &&
                          desktop.navigationError != null)
                        Padding(
                          padding: const EdgeInsets.all(8),
                          child: Text(desktop.navigationError!),
                        ),
                      if (!desktop.connected)
                        MaterialBanner(
                          content: Text(
                            desktop.error ??
                                context.l10n.chatUiDesktopDisconnected,
                          ),
                          actions: [
                            TextButton(
                              onPressed: desktop.reconnect,
                              child: Text(context.l10n.chatUiReconnect),
                            ),
                          ],
                        ),
                      if (widget.focusTarget?.hasFocus == true &&
                          widget.focusTarget?.thread == desktop.thread?['id'] &&
                          timeline.renderIndexFor(rawFocus) == null &&
                          focusedRequest == null)
                        Padding(
                          padding: const EdgeInsets.all(8),
                          child: Text(
                            context.l10n.chatUiLinkedPositionUnavailable,
                          ),
                        ),
                      Expanded(
                        child: _ConversationSlot(
                          ancestor: _bodyStack,
                          onInsets: _setConversationInsets,
                        ),
                      ),
                      if (desktop.pendingUserInputs.isNotEmpty ||
                          desktop.pendingApprovals.isNotEmpty)
                        Flexible(
                          child: SingleChildScrollView(
                            child: Column(
                              children: [
                                for (final request in desktop.pendingUserInputs)
                                  requestCard(
                                    request,
                                    StructuredQuestionCard(
                                      key: ValueKey((
                                        desktop.active?.macDeviceId,
                                        desktop.active?.sessionId,
                                        (request['params'] as Map?)?['turnId'],
                                        request['id'],
                                      )),
                                      request: request,
                                      enabled:
                                          desktop.runtimeReady &&
                                          desktop.requestMatchesConnection(
                                            request,
                                          ),
                                      submitted:
                                          request['_submitted'] == true ||
                                          request['_submitting'] == true,
                                      responseUnknown:
                                          request['_responseUnknown'] == true,
                                      cancelling: desktop.isClosingQuestion(
                                        request,
                                      ),
                                      onAnswer: (answers) =>
                                          desktop.answer(request, answers),
                                      onCancel: () => _cancelQuestion(request),
                                    ),
                                  ),
                                for (final request in desktop.pendingApprovals)
                                  requestCard(
                                    request,
                                    // A calm decision card: what is asked, then two
                                    // equal choices, with the approval in ink.
                                    Padding(
                                      padding: const EdgeInsets.fromLTRB(
                                        12,
                                        8,
                                        12,
                                        8,
                                      ),
                                      child: DjlControlSurface.card(
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            20,
                                          ),
                                        ),
                                        child: Padding(
                                          padding: const EdgeInsets.all(16),
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.stretch,
                                            children: [
                                              Row(
                                                children: [
                                                  Container(
                                                    width: 34,
                                                    height: 34,
                                                    decoration: BoxDecoration(
                                                      color: djlTileColor(
                                                        context,
                                                      ),
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            11,
                                                          ),
                                                    ),
                                                    child: const Icon(
                                                      DjlIcons.shieldCheck,
                                                      size: 18,
                                                    ),
                                                  ),
                                                  const SizedBox(width: 12),
                                                  Expanded(
                                                    child: Text(
                                                      context
                                                          .l10n
                                                          .chatUiApprovalRequired,
                                                      style: Theme.of(context)
                                                          .textTheme
                                                          .titleMedium!
                                                          .copyWith(
                                                            fontSize: 16,
                                                            fontWeight:
                                                                FontWeight.w600,
                                                          ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                              const SizedBox(height: 12),
                                              switch (request['params']) {
                                                {
                                                  'command':
                                                      final String command,
                                                }
                                                    when command.isNotEmpty =>
                                                  Container(
                                                    padding:
                                                        const EdgeInsets.symmetric(
                                                          horizontal: 12,
                                                          vertical: 10,
                                                        ),
                                                    decoration: BoxDecoration(
                                                      color: djlTileColor(
                                                        context,
                                                      ),
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                            12,
                                                          ),
                                                    ),
                                                    child: SelectableText(
                                                      command,
                                                      style: TextStyle(
                                                        fontFamily:
                                                            DjlAppearance.of(
                                                              context,
                                                            ).font.codeFamily,
                                                        fontSize: 13,
                                                        height: 1.45,
                                                      ),
                                                    ),
                                                  ),
                                                {'reason': final String reason}
                                                    when reason.isNotEmpty =>
                                                  SelectableText(
                                                    reason,
                                                    style: Theme.of(
                                                      context,
                                                    ).textTheme.bodyMedium,
                                                  ),
                                                _ => SelectableText(
                                                  request['method'] as String,
                                                  style: Theme.of(
                                                    context,
                                                  ).textTheme.bodyMedium,
                                                ),
                                              },
                                              if (request['_submitted'] == true)
                                                Padding(
                                                  padding:
                                                      const EdgeInsets.only(
                                                        top: 10,
                                                      ),
                                                  child: Text(
                                                    context
                                                        .l10n
                                                        .chatUiApprovalSent,
                                                    style: Theme.of(
                                                      context,
                                                    ).textTheme.bodySmall,
                                                  ),
                                                ),
                                              const SizedBox(height: 14),
                                              Row(
                                                children: [
                                                  Expanded(
                                                    child: OutlinedButton(
                                                      style:
                                                          OutlinedButton.styleFrom(
                                                            minimumSize:
                                                                const Size(
                                                                  0,
                                                                  46,
                                                                ),
                                                          ),
                                                      onPressed:
                                                          !desktop.canRespond(
                                                            request,
                                                          )
                                                          ? null
                                                          : () {
                                                              DjlHaptics.tap();
                                                              desktop.approve(
                                                                request,
                                                                'decline',
                                                              );
                                                            },
                                                      child: Text(
                                                        context
                                                            .l10n
                                                            .chatUiDecline,
                                                      ),
                                                    ),
                                                  ),
                                                  const SizedBox(width: 10),
                                                  Expanded(
                                                    child: FilledButton(
                                                      style:
                                                          FilledButton.styleFrom(
                                                            minimumSize:
                                                                const Size(
                                                                  0,
                                                                  46,
                                                                ),
                                                          ),
                                                      onPressed:
                                                          !desktop.canRespond(
                                                            request,
                                                          )
                                                          ? null
                                                          : () {
                                                              DjlHaptics.success();
                                                              desktop.approve(
                                                                request,
                                                                'accept',
                                                              );
                                                            },
                                                      child: Text(
                                                        context
                                                            .l10n
                                                            .chatUiApproveOnce,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ],
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      if (desktop.error != null && desktop.connected)
                        Padding(
                          padding: const EdgeInsets.all(12),
                          child: Text(
                            desktop.error!,
                            style: TextStyle(
                              color: Theme.of(context).colorScheme.error,
                            ),
                          ),
                        ),
                      // Keep the existing bottom controls together when accessibility
                      // text and the keyboard leave less room than their natural height.
                      if (desktop.pendingUserInputs.isEmpty)
                        ConstrainedBox(
                          key: const Key('desktop_bottom_controls'),
                          constraints: BoxConstraints(
                            maxHeight: safeHeight * .8,
                          ),
                          child: SingleChildScrollView(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                if (projectPath != null ||
                                    pinnedPlan != null ||
                                    _goal?.goal != null ||
                                    showQueued)
                                  Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 12,
                                      vertical: 4,
                                    ),
                                    child: Row(
                                      children: [
                                        if (projectPath != null)
                                          DesktopProjectControls(
                                            key: ValueKey((
                                              toolbarGitOwner,
                                              _navigationOpen,
                                            )),
                                            branchLabel:
                                                projectStatus?.isRepo == true
                                                ? projectStatus?.branch ??
                                                      context.l10n.chatUiBranch
                                                : null,
                                            worktree:
                                                !isDraft &&
                                                isManagedWorktreePath(
                                                  projectPath,
                                                ),
                                            branchEnabled: projectRoutingReady,
                                            handoffEnabled: projectRoutingReady,
                                            handoffLabel: _worktreeFlow != null
                                                ? context
                                                      .l10n
                                                      .chatUiPreparingWorktree
                                                : !isDraft &&
                                                      isManagedWorktreePath(
                                                        projectPath,
                                                      )
                                                ? context
                                                      .l10n
                                                      .chatUiHandOffToLocal
                                                : isDraft
                                                ? context.l10n.chatUiNewWorktree
                                                : context
                                                      .l10n
                                                      .chatUiHandOffToWorktree,
                                            onExpand: () {
                                              if (_gitOwner ==
                                                      toolbarGitOwner &&
                                                  ownsToolbar()) {
                                                _readProjectStatus();
                                              }
                                            },
                                            onBranch: (anchor) {
                                              if (_gitOwner ==
                                                      toolbarGitOwner &&
                                                  ownsToolbar()) {
                                                _openComposerGit(
                                                  anchor,
                                                  GitComposerAction.branch,
                                                );
                                              }
                                            },
                                            onHandoff: () {
                                              if (_gitOwner !=
                                                      toolbarGitOwner ||
                                                  !ownsToolbar()) {
                                                return;
                                              }
                                              if (isDraft) {
                                                _openComposerGit(
                                                  context,
                                                  GitComposerAction.worktree,
                                                );
                                              } else {
                                                _openWorktreeFlow(
                                                  WorktreeFlowMode.handoff,
                                                );
                                              }
                                            },
                                          ),
                                        if (pinnedPlan != null) ...[
                                          if (projectPath != null)
                                            const SizedBox(width: 6),
                                          Flexible(
                                            child: DesktopPlanAccessory(
                                              plan: pinnedPlan,
                                              onTap: () =>
                                                  openPlanDetails(pinnedPlan),
                                            ),
                                          ),
                                        ],
                                        if (showQueued) ...[
                                          if (projectPath != null)
                                            const SizedBox(width: 6),
                                          Flexible(
                                            child: DesktopQueuedStatus(
                                              count: queuedCount,
                                              onTap: _openQueuedDrafts,
                                            ),
                                          ),
                                        ],
                                        if (_goal?.goal != null)
                                          Expanded(
                                            child: Align(
                                              alignment: Alignment.centerRight,
                                              child: ActionChip(
                                                avatar: const Icon(
                                                  DjlIcons.goal,
                                                  size: 18,
                                                ),
                                                label: Text(
                                                  context.l10n.chatUiGoalChip(
                                                    _goal!.goal!.status.label
                                                        .toLowerCase(),
                                                    _goal!.elapsed(
                                                      running:
                                                          desktop.turnId !=
                                                          null,
                                                    ),
                                                  ),
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                ),
                                                onPressed: () => _openGoal(),
                                              ),
                                            ),
                                          )
                                        else
                                          const Spacer(),
                                      ],
                                    ),
                                  ),
                                if (desktop.subagentParent case final parent?)
                                  Tooltip(
                                    message: context.l10n.chatUiReturnToParent,
                                    child: TextButton.icon(
                                      onPressed: desktop.returnToSubagentParent,
                                      icon: const Icon(DjlIcons.arrowBendLeft),
                                      label: Text(
                                        context.l10n.chatUiReturnTo(
                                          desktop.titleOf(parent),
                                        ),
                                        maxLines: 2,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ),
                                OverlayPortal(
                                  controller: _popupPortal,
                                  overlayChildBuilder: (_) => Positioned(
                                    left: 0,
                                    right: 0,
                                    child: CompositedTransformFollower(
                                      link: _popupLink,
                                      showWhenUnlinked: false,
                                      targetAnchor: Alignment.topCenter,
                                      followerAnchor: Alignment.bottomCenter,
                                      offset: const Offset(0, -8),
                                      child: DesktopComposerPopup(
                                        controller: _popup,
                                        onSelected: _selectPopupItem,
                                      ),
                                    ),
                                  ),
                                  child: CompositedTransformTarget(
                                    link: _popupLink,
                                    child: CallbackShortcuts(
                                      bindings: {
                                        const SingleActivator(
                                          LogicalKeyboardKey.escape,
                                        ): _popup.dismiss,
                                      },
                                      child: ConstrainedBox(
                                        key: const Key(
                                          'desktop_composer_viewport',
                                        ),
                                        constraints: BoxConstraints(
                                          maxHeight: composerMaxHeight,
                                        ),
                                        child: SingleChildScrollView(
                                          child:
                                              (widget.fromComposer
                                              ? DesktopComposerHero.new
                                              : _plainComposer)(
                                                child: DesktopComposerPanel(
                                                  dock: newThread
                                                      ? DesktopAgentDock(
                                                          controller: desktop,
                                                          isCurrent: () =>
                                                              mounted &&
                                                              _ownsPage &&
                                                              !_sending &&
                                                              desktop.thread ==
                                                                  null,
                                                        )
                                                      : null,
                                                  folder:
                                                      newThread &&
                                                          draftPath != null
                                                      ? _draftFolderChip(
                                                          pick:
                                                              widget
                                                                  .draft
                                                                  ?.source ==
                                                              DesktopDraftSource
                                                                  .generalChat,
                                                        )
                                                      : null,
                                                  controller: _text,
                                                  topEffort:
                                                      desktop.model != null &&
                                                      desktopIsTopEffort(
                                                        desktop
                                                            .reasoningEfforts,
                                                        desktop.effort,
                                                      ),
                                                  focusRequest:
                                                      _popupFocusRequest ??
                                                      (_questionComposerFocus
                                                                      ?.owner ==
                                                                  _gitOwner &&
                                                              _route?.isCurrent ==
                                                                  true &&
                                                              !_navigationOpen
                                                          ? _questionComposerFocus
                                                                ?.request
                                                          : null),
                                                  autofocus:
                                                      widget.draft != null,
                                                  placeholder:
                                                      newThread &&
                                                          desktop.selectedModel?['djlProvider']
                                                              is String
                                                      ? context.l10n.chatsAskAgent(
                                                          desktopModelProvider(
                                                                desktop
                                                                    .selectedModel!,
                                                              ) ??
                                                              desktopAgentName(
                                                                desktop.selectedModel!['djlProvider']
                                                                    as String,
                                                              ),
                                                        )
                                                      : desktop.timeline.isEmpty
                                                      ? context
                                                            .l10n
                                                            .chatUiAskDjl
                                                      : context
                                                            .l10n
                                                            .chatUiFollowUp,
                                                  hasAccessories:
                                                      _composer
                                                          .slots
                                                          .isNotEmpty ||
                                                      _composer
                                                          .contexts
                                                          .isNotEmpty ||
                                                      _composer
                                                              .contextScopeError !=
                                                          null ||
                                                      desktop.plan ||
                                                      (desktop.supportsFastMode &&
                                                          desktop.serviceTier ==
                                                              'fast'),
                                                  accessories: Column(
                                                    crossAxisAlignment:
                                                        CrossAxisAlignment
                                                            .start,
                                                    children: [
                                                      DesktopComposerAttachments(
                                                        controller: _composer,
                                                      ),
                                                      if (desktop.plan ||
                                                          (desktop.supportsFastMode &&
                                                              desktop.serviceTier ==
                                                                  'fast'))
                                                        Wrap(
                                                          spacing: 6,
                                                          children: [
                                                            if (desktop.plan)
                                                              Chip(
                                                                label: Text(
                                                                  context
                                                                      .l10n
                                                                      .chatUiPlanMode,
                                                                ),
                                                              ),
                                                            if (desktop
                                                                    .supportsFastMode &&
                                                                desktop.serviceTier ==
                                                                    'fast')
                                                              Chip(
                                                                label: Text(
                                                                  context
                                                                      .l10n
                                                                      .chatUiFastMode,
                                                                ),
                                                              ),
                                                          ],
                                                        ),
                                                    ],
                                                  ),
                                                  options: _composerOptions(),
                                                  runtimeControl:
                                                      _runtimeControl(),
                                                  accessControl:
                                                      _accessControl(),
                                                  onVoice: () {
                                                    if (_voice.listening) {
                                                      _voice.stop();
                                                    } else {
                                                      _voice.start(_text.text);
                                                    }
                                                  },
                                                  listening: _voice.listening,
                                                  voiceInitializing:
                                                      _voice.initializing,
                                                  starting:
                                                      _sending &&
                                                      desktop.turnId == null,
                                                  stoppingTurn:
                                                      desktop.stoppingTurn,
                                                  queuePaused:
                                                      desktop.queuePauseMessage !=
                                                          null &&
                                                      queuedCount > 0,
                                                  onResumeQueued:
                                                      desktop
                                                          .queuedActionInProgress
                                                      ? null
                                                      : () {
                                                          if (_ownsPage) {
                                                            unawaited(
                                                              desktop
                                                                  .resumeQueuedDrafts(),
                                                            );
                                                          }
                                                        },
                                                  onSend:
                                                      !desktop.connected ||
                                                          desktop.busy ||
                                                          desktop
                                                              .projectMoveBusy ||
                                                          _worktreeFlow !=
                                                              null ||
                                                          _sending ||
                                                          !_composer.canSend
                                                      ? null
                                                      : _send,
                                                  onStop:
                                                      desktop.canStopTurn ||
                                                          desktop.stoppingTurn
                                                      ? () {
                                                          if (_ownsPage &&
                                                              _gitOwner ==
                                                                  toolbarGitOwner) {
                                                            unawaited(
                                                              desktop.stop(),
                                                            );
                                                          }
                                                        }
                                                      : null,
                                                ),
                                              ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            );
          },
        ),
      );
      return PopScope(
        canPop: !_navigationOpen && desktop.subagentParent == null,
        onPopInvokedWithResult: (didPop, result) {
          if (didPop) {
            _closeDraft();
          } else if (_navigationOpen) {
            _drawer.currentState?.close();
          } else if (desktop.subagentParent != null) {
            desktop.returnToSubagentParent();
          }
        },
        child: DesktopPhoneDrawer(
          key: _drawer,
          handlesBack: false,
          onChanged: (open) => setState(() => _navigationOpen = open),
          menu: DesktopNavigationMenu(
            controller: desktop,
            visible: _navigationOpen,
            runStatus: widget.runStatus,
            selectedThreadId: desktop.thread?['id'] as String?,
            isCurrent: () => _canNavigateMenu,
            onThread: _menuThread,
            onReview: () => _drawer.currentState?.close(),
            onNewChat: _newMenuChat,
            onRemote: _menuRemote,
            onCloud: widget.onCloud == null
                ? null
                : () {
                    if (!_canNavigateMenu) return;
                    _drawer.currentState?.close();
                    _closeDraft();
                    widget.onCloud!();
                  },
          ),
          child: page,
        ),
      );
    },
  );
}

/// The gap between the floating header and composer. It draws nothing and
/// lets touches through to the conversation behind; it only reports how
/// much of the page sits above and below it.
class _ConversationSlot extends SingleChildRenderObjectWidget {
  const _ConversationSlot({required this.ancestor, required this.onInsets});
  final GlobalKey ancestor;
  final ValueChanged<EdgeInsets> onInsets;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      _RenderConversationSlot(ancestor, onInsets);

  @override
  void updateRenderObject(
    BuildContext context,
    _RenderConversationSlot renderObject,
  ) {
    renderObject
      ..ancestor = ancestor
      ..onInsets = onInsets;
  }
}

class _RenderConversationSlot extends RenderBox {
  _RenderConversationSlot(this.ancestor, this.onInsets);
  GlobalKey ancestor;
  ValueChanged<EdgeInsets> onInsets;
  bool _queued = false;

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  bool hitTestSelf(Offset position) => false;

  @override
  void paint(PaintingContext context, Offset offset) => _report();

  @override
  void performResize() {
    super.performResize();
    _report();
  }

  void _report() {
    if (_queued) return;
    _queued = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _queued = false;
      if (!attached || !hasSize) return;
      final body = ancestor.currentContext?.findRenderObject();
      if (body is! RenderBox || !body.hasSize) return;
      final top = localToGlobal(Offset.zero, ancestor: body).dy;
      onInsets(
        EdgeInsets.only(
          top: top,
          bottom: math.max(0, body.size.height - top - size.height),
        ),
      );
    });
  }
}
