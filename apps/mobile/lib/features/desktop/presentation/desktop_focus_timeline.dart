import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';

import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/design/djl_icons.dart';
import '../../../l10n/l10n.dart';

/// A stable center keeps old rows lazy and stationary while the tail grows.
class DesktopFocusTimeline extends StatefulWidget {
  const DesktopFocusTimeline({
    super.key,
    required this.count,
    required this.itemBuilder,
    this.target,
    this.tailAnchor,
    this.followRevision = 0,
    this.insets = EdgeInsets.zero,
  });
  final int count;

  /// Room kept clear at the top and bottom for the chrome that floats over
  /// the conversation (the header and the composer), so the first and last
  /// rows can scroll clear of it while the rest runs behind.
  final EdgeInsets insets;
  final int? target;

  /// A durable row before transient response rows that may collapse on completion.
  final int? tailAnchor;
  final int followRevision;
  final IndexedWidgetBuilder itemBuilder;

  static void revealTarget(BuildContext target) {
    final timeline = target
        .findAncestorStateOfType<_DesktopFocusTimelineState>();
    if (timeline == null) {
      Scrollable.ensureVisible(target, alignment: .5);
    } else if (!timeline._focusCancelled) {
      timeline._childFocus = target;
      timeline._refresh();
      WidgetsBinding.instance.ensureVisualUpdate();
    }
  }

  @override
  State<DesktopFocusTimeline> createState() => _DesktopFocusTimelineState();
}

class _DesktopFocusTimelineState extends State<DesktopFocusTimeline> {
  final _scroll = ScrollController(keepScrollOffset: false);
  final _before = GlobalKey(), _center = GlobalKey(), _focusRow = GlobalKey();
  final _tailRow = GlobalKey();
  late int _pivot;
  int _epoch = 0;
  late bool _following, _focused;
  bool _dragging = false, _refreshQueued = false;

  /// After a send, the reply is followed only until the prompt reaches the
  /// top: from there it grows below without moving the text being read.
  bool _stopAtPrompt = false;

  /// The scroll-to-latest button, on its own notifier: showing or hiding it
  /// rebuilds the button, never the conversation (which made every visible
  /// message rebuild at the start and end of a scroll).
  final _showLatest = ValueNotifier(false);
  bool _internalScroll = false;
  bool _focusReady = false;
  bool _focusCancelled = false;
  BuildContext? _childFocus;
  bool _short = false;
  double _anchor = 1;
  double? _anchorPixels;

  int? _target(DesktopFocusTimeline value) {
    final target = value.target;
    return target != null && target >= 0 && target < value.count
        ? target
        : null;
  }

  int get _tail {
    final anchor = widget.tailAnchor;
    return anchor != null && anchor >= 0 && anchor < widget.count
        ? anchor
        : widget.count > 0
        ? widget.count - 1
        : 0;
  }

  @override
  void initState() {
    super.initState();
    final target = _target(widget);
    _focused = target != null;
    _following = !_focused;
    // A timeline built after a send (a new chat's draft becoming the chat)
    // still holds its reply below the prompt.
    _stopAtPrompt = !_focused && widget.followRevision > 0;
    _pivot = target ?? _tail;
    _refresh();
  }

  @override
  void didUpdateWidget(DesktopFocusTimeline oldWidget) {
    super.didUpdateWidget(oldWidget);
    final target = _target(widget);
    if (widget.followRevision != oldWidget.followRevision) {
      _following = true;
      _stopAtPrompt = true;
      _focused = false;
      _focusReady = false;
      _focusCancelled = true;
      _childFocus = null;
      _dragging = false;
      _showLatest.value = false;
      _pivot = _tail;
      _epoch++;
    } else if (target != _target(oldWidget)) {
      _focused = target != null;
      _focusReady = false;
      _focusCancelled = false;
      _childFocus = null;
      _following = !_focused;
      _pivot = target ?? _tail;
      _epoch++;
    } else if (oldWidget.count == 0 || _pivot >= widget.count) {
      _pivot = target ?? _tail;
      _epoch++;
    }
    _refresh();
  }

  void _scrollFromTimeline(VoidCallback action) {
    _internalScroll = true;
    try {
      action();
    } finally {
      _internalScroll = false;
    }
  }

  void _refresh() {
    if (_refreshQueued) return;
    _refreshQueued = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _refreshQueued = false;
      if (!mounted || !_scroll.hasClients) return;
      final position = _scroll.position;
      if (!position.hasContentDimensions) return;
      final before =
          _before.currentContext?.findRenderObject() as RenderSliver?;
      final after = _center.currentContext?.findRenderObject() as RenderSliver?;
      if (before?.geometry != null && after?.geometry != null) {
        final content =
            before!.geometry!.scrollExtent + after!.geometry!.scrollExtent;
        final short = content <= position.viewportDimension + .5;
        // Match the center to the available prefix so the first row stays reachable.
        final anchor = position.viewportDimension > 0
            ? (before.geometry!.scrollExtent / position.viewportDimension)
                  .clamp(0.0, 1.0)
                  .toDouble()
            : 0.0;
        // The rows above the center are only estimated until they are built,
        // so this measure changes as history scrolls in and out. Moving the
        // anchor mid-scroll shifted every row (a visible jump, and a rebuild
        // of every message): it waits for the scroll to settle.
        if (!_dragging &&
            (_short != short || (_anchor - anchor).abs() > .00001)) {
          // The viewport keeps rows still when its own height changes (see
          // _TimelineRenderViewport), so only the anchor's change is left.
          final previous =
              (_focused || _short ? 0 : _anchor) * position.viewportDimension;
          final next =
              (_focused || short ? 0 : anchor) * position.viewportDimension;
          // Preserve row and disclosure state while the viewport anchor changes.
          setState(() {
            _short = short;
            _anchor = anchor;
          });
          // Move the offset in the same frame as the anchor, so no row moves.
          // The whole scroll range moves with the anchor, so the offset is
          // set as is: clamping it to the old range moved the rows.
          // Also while following: the newest row stays where it is instead
          // of waiting a frame for the follow jump.
          if (!_focused &&
              !short &&
              _anchorPixels != null &&
              (next - previous).abs() > .5) {
            position.correctPixels(position.pixels + next - previous);
          }
          _anchorPixels = next;
          _refresh();
          return;
        }
      }
      // A new viewport height (the keyboard) was already made up for during
      // layout, in the same frame.
      _anchorPixels =
          (_focused || _short ? 0 : _anchor) * position.viewportDimension;
      if (_focused && !_dragging) {
        if (!_focusReady) {
          // Grouped rows may reveal their own child after the first layout.
          setState(() => _focusReady = true);
          _refresh();
          return;
        }
        final row =
            (_childFocus?.mounted == true ? _childFocus : null)
                ?.findRenderObject() ??
            _focusRow.currentContext?.findRenderObject();
        if (row is RenderBox &&
            row.hasSize &&
            before?.geometry != null &&
            after?.geometry != null) {
          final anchorPixels =
              (_short ? 0 : _anchor) * position.viewportDimension;
          final minimum = (-before!.geometry!.scrollExtent + anchorPixels)
              .clamp(double.negativeInfinity, 0.0);
          final maximum =
              (after!.geometry!.scrollExtent -
                      position.viewportDimension +
                      anchorPixels)
                  .clamp(0.0, double.infinity);
          final revealed = RenderAbstractViewport.of(
            row,
          ).getOffsetToReveal(row, .5).offset;
          final offset = (revealed + anchorPixels - _anchorPixels!).clamp(
            minimum,
            maximum,
          );
          // Measure lazily at the pivot, then change anchor and offset together.
          setState(() {
            _focused = false;
            _anchorPixels = anchorPixels;
            _childFocus = null;
          });
          if ((offset - position.pixels).abs() > .5) {
            _scrollFromTimeline(() => _scroll.jumpTo(offset));
          }
        }
      } else if (!_focusCancelled && !_dragging && _childFocus != null) {
        final target = _childFocus!;
        _childFocus = null;
        if (target.mounted) {
          _scrollFromTimeline(
            () => Scrollable.ensureVisible(target, alignment: .5),
          );
        }
      }
      var destination = _short
          ? position.minScrollExtent
          : position.maxScrollExtent;
      final follow = _following || _short;
      if (_stopAtPrompt && _following && !_short && !_focused && !_dragging) {
        final prompt = _promptAtTop();
        // Never back: until the tail's prompt has arrived, it is the old one, above.
        if (prompt != null &&
            prompt > position.pixels - .5 &&
            prompt < destination - .5) {
          destination = prompt;
          _following = false;
          _stopAtPrompt = false;
        }
      }
      if (follow && !_dragging && (destination - position.pixels).abs() > .5) {
        _scrollFromTimeline(() => _scroll.jumpTo(destination));
      }
      // It shows once well clear of the end and hides only at it, so the
      // bounce at the bottom cannot flip it on and off.
      final away = position.extentAfter;
      _showLatest.value =
          !_following && (_showLatest.value ? away > 12 : away > 96);
    });
  }

  bool _scrollChanged(ScrollNotification notification) {
    if (notification.depth != 0) return false;
    if (notification is ScrollStartNotification && !_internalScroll) {
      _dragging = true;
      _following = false;
      _stopAtPrompt = false;
      _focused = false;
      _focusCancelled = true;
      _childFocus = null;
    } else if (notification is ScrollEndNotification && _dragging) {
      _dragging = false;
      _following = notification.metrics.extentAfter <= 12;
    }
    _refresh();
    return false;
  }

  void _latest() {
    _showLatest.value = false;
    setState(() {
      _following = true;
      _stopAtPrompt = false;
      _focused = false;
      _focusCancelled = true;
      _childFocus = null;
      _dragging = false;
      _pivot = _tail;
      _epoch++;
    });
    _refresh();
  }

  /// The offset that puts the newest prompt (the tail row) just below the
  /// header, or null while that row is not laid out.
  double? _promptAtTop() {
    final row = (_tail == _pivot ? _focusRow : _tailRow).currentContext
        ?.findRenderObject();
    if (row is! RenderBox || !row.attached || !row.hasSize) return null;
    final revealed = RenderAbstractViewport.of(row).getOffsetToReveal(row, 0);
    return revealed.offset - widget.insets.top - 12;
  }

  @override
  void dispose() {
    _showLatest.dispose();
    _scroll.dispose();
    super.dispose();
  }

  // The rows, kept between the timeline's own rebuilds (anchor, focus):
  // the same widgets let Flutter skip every message instead of rebuilding
  // (and re-laying out) all of them. New ones only for a new parent widget
  // or a new pivot.
  List<Widget>? _slivers;
  DesktopFocusTimeline? _sliversFor;
  int? _sliversPivot;

  List<Widget> _rows() {
    final pivot = _pivot, tail = _tail;
    if (_slivers != null &&
        identical(_sliversFor, widget) &&
        _sliversPivot == pivot) {
      return _slivers!;
    }
    Widget row(BuildContext context, int index) => Padding(
      padding: EdgeInsets.only(bottom: index == widget.count - 1 ? 0 : 14),
      child: index == pivot || index == tail
          ? KeyedSubtree(
              key: index == pivot ? _focusRow : _tailRow,
              child: widget.itemBuilder(context, index),
            )
          : widget.itemBuilder(context, index),
    );
    _sliversFor = widget;
    _sliversPivot = pivot;
    return _slivers = [
      SliverPadding(
        key: _before,
        padding: EdgeInsets.fromLTRB(
          16,
          pivot == 0 ? 0 : 12 + widget.insets.top,
          16,
          0,
        ),
        sliver: SliverList(
          delegate: SliverChildBuilderDelegate(
            (context, offset) => row(context, pivot - offset - 1),
            childCount: pivot,
            semanticIndexCallback: (_, offset) => pivot - offset - 1,
          ),
        ),
      ),
      SliverPadding(
        key: _center,
        padding: EdgeInsets.fromLTRB(
          16,
          pivot == 0 ? 12 + widget.insets.top : 0,
          16,
          12 + widget.insets.bottom,
        ),
        sliver: SliverList(
          delegate: SliverChildBuilderDelegate(
            (context, offset) => row(context, pivot + offset),
            childCount: widget.count - pivot,
            semanticIndexOffset: pivot,
          ),
        ),
      ),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final pivot = _pivot;
    return Stack(
      children: [
        NotificationListener<ScrollMetricsNotification>(
          onNotification: (notification) {
            if (notification.depth == 0) _refresh();
            return false;
          },
          child: NotificationListener<ScrollNotification>(
            onNotification: _scrollChanged,
            child: _TimelineScrollView(
              key: ValueKey((_epoch, pivot)),
              controller: _scroll,
              center: _center,
              semanticChildCount: widget.count,
              anchor: _focused || _short ? 0 : _anchor,
              following: () => _following,
              physics: _short ? const NeverScrollableScrollPhysics() : null,
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              slivers: _rows(),
            ),
          ),
        ),
        Positioned(
          bottom: 8 + widget.insets.bottom,
          left: 0,
          right: 0,
          child: Center(
            child: ValueListenableBuilder<bool>(
              valueListenable: _showLatest,
              // Fades and scales in, and is gone once it has faded out.
              builder: (context, show, button) => AnimatedSwitcher(
                duration: MediaQuery.disableAnimationsOf(context)
                    ? Duration.zero
                    : const Duration(milliseconds: 180),
                switchInCurve: Curves.easeOutBack,
                switchOutCurve: Curves.easeIn,
                transitionBuilder: (child, animation) => FadeTransition(
                  opacity: animation,
                  child: ScaleTransition(
                    scale: Tween(begin: .85, end: 1.0).animate(animation),
                    child: child,
                  ),
                ),
                child: show ? button : const SizedBox.shrink(),
              ),
              child: SizedBox.square(
                key: const ValueKey('latest'),
                dimension: 47,
                child: DjlControlSurface(
                  shape: const CircleBorder(),
                  child: IconButton(
                    tooltip: context.l10n.chatUiScrollToLatest,
                    onPressed: _latest,
                    icon: const Icon(DjlIcons.arrowDown, size: 17),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _TimelineScrollView extends CustomScrollView {
  const _TimelineScrollView({
    super.key,
    super.controller,
    super.center,
    super.semanticChildCount,
    super.anchor,
    super.physics,
    super.keyboardDismissBehavior,
    super.slivers,
    required this.following,
  });

  /// Whether the newest message is being kept in view (read during layout).
  final bool Function() following;

  @override
  Widget buildViewport(
    BuildContext context,
    ViewportOffset offset,
    AxisDirection axisDirection,
    List<Widget> slivers,
  ) => _TimelineViewport(
    axisDirection: axisDirection,
    offset: offset,
    center: center,
    anchor: anchor,
    slivers: slivers,
    following: following,
  );
}

class _TimelineViewport extends Viewport {
  _TimelineViewport({
    required super.axisDirection,
    required super.offset,
    required super.center,
    required super.anchor,
    required super.slivers,
    required this.following,
  });

  final bool Function() following;

  @override
  void updateRenderObject(BuildContext context, RenderViewport renderObject) {
    super.updateRenderObject(context, renderObject);
    (renderObject as _TimelineRenderViewport).following = following;
  }

  @override
  RenderViewport createRenderObject(BuildContext context) =>
      _TimelineRenderViewport(
        axisDirection: axisDirection,
        crossAxisDirection: Viewport.getDefaultCrossAxisDirection(
          context,
          axisDirection,
        ),
        anchor: anchor,
        offset: offset,
        following: following,
      );
}

class _TimelineRenderViewport extends RenderViewport {
  _TimelineRenderViewport({
    required super.axisDirection,
    required super.crossAxisDirection,
    required super.anchor,
    required super.offset,
    required this.following,
  });

  bool Function() following;
  double? _laidOutHeight;

  /// When the viewport's height changes (the keyboard showing or going
  /// away), the offset moves in the same layout: by `anchor` times the change,
  /// so no row moves, or, while the newest message is kept in view, so that
  /// the bottom stays put and the newest line stays above the composer. Done
  /// here, it also holds mid-drag, where a jump would cancel the drag.
  @override
  void performLayout() {
    final previous = _laidOutHeight;
    _laidOutHeight = size.height;
    if (previous != null && previous != size.height) {
      final change = size.height - previous;
      final correction = following() ? (anchor - 1) * change : anchor * change;
      if (correction != 0) offset.correctBy(correction);
    }
    super.performLayout();
  }

  @override
  RevealedOffset getOffsetToReveal(
    RenderObject target,
    double alignment, {
    Rect? rect,
    Axis? axis,
  }) {
    final revealed = super.getOffsetToReveal(
      target,
      alignment,
      rect: rect,
      axis: axis,
    );
    // Centered slivers paint with this displacement; reveal coordinates must too.
    final displacement = anchor * size.height;
    return RevealedOffset(
      offset: revealed.offset + displacement,
      rect: revealed.rect.translate(0, -displacement),
    );
  }
}
