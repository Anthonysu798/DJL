import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_haptics.dart';

import '../../../core/design/djl_tokens.dart';
import '../../../l10n/l10n.dart';

/// A single input stays in the same element slot while its chrome morphs.
class DesktopComposerPanel extends StatefulWidget {
  const DesktopComposerPanel({
    super.key,
    required this.controller,
    required this.placeholder,
    required this.accessories,
    required this.hasAccessories,
    required this.options,
    required this.runtimeControl,
    required this.accessControl,
    required this.onVoice,
    required this.listening,
    required this.voiceInitializing,
    required this.starting,
    required this.onSend,
    required this.onStop,
    this.autofocus = false,
    this.queuePaused = false,
    this.onResumeQueued,
    this.stoppingTurn = false,
    this.focusRequest,
    this.topEffort = false,
    this.dock,
    this.folder,
  });
  final TextEditingController controller;
  final String placeholder;
  final Widget accessories, options, accessControl, runtimeControl;
  final bool hasAccessories, autofocus, listening, voiceInitializing, starting;
  final VoidCallback? onVoice, onSend, onStop;
  final bool queuePaused;
  final bool stoppingTurn;
  final VoidCallback? onResumeQueued;
  final Object? focusRequest;

  /// The strongest effort is chosen: the input wears the desktop's
  /// top-effort frame while it stays on.
  final bool topEffort;

  /// A new thread's agents, over a card that shows the whole composer at
  /// once; the dock stands in for the model chip.
  final Widget? dock;

  /// The new thread's folder, as a chip in the card.
  final Widget? folder;
  @override
  State<DesktopComposerPanel> createState() => _DesktopComposerPanelState();
}

class _DesktopComposerPanelState extends State<DesktopComposerPanel> {
  final _focus = FocusNode();
  Object? _handledFocusRequest;
  @override
  void initState() {
    super.initState();
    _focus.addListener(_changed);
    widget.controller.addListener(_changed);
    _requestFocus();
  }

  @override
  void didUpdateWidget(DesktopComposerPanel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.focusRequest, widget.focusRequest)) {
      _requestFocus();
    }
  }

  void _requestFocus() {
    final request = widget.focusRequest;
    if (request == null || identical(request, _handledFocusRequest)) return;
    _handledFocusRequest = request;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && identical(widget.focusRequest, request)) {
        _focus.requestFocus();
      }
    });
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

  /// The button's action with a haptic first. The action is captured when
  /// the button is built, the same as passing it directly.
  VoidCallback _withHaptic(
    VoidCallback action,
    Future<void> Function() haptic,
  ) => () {
    haptic();
    action();
  };

  Widget _voice() => IconButton(
    tooltip: widget.listening
        ? context.l10n.chatUiStopDictation
        : context.l10n.chatUiStartDictation,
    onPressed: widget.voiceInitializing || widget.onVoice == null
        ? null
        : _withHaptic(widget.onVoice!, DjlHaptics.tap),
    constraints: const BoxConstraints.tightFor(width: 34, height: 34),
    padding: EdgeInsets.zero,
    style: IconButton.styleFrom(
      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
    ),
    iconSize: 20,
    color: widget.listening ? null : DjlColors.of(context).inkMuted,
    icon: Icon(widget.listening ? DjlIcons.micActive : DjlIcons.mic),
  );

  Widget _resume() => IconButton(
    tooltip: context.l10n.chatUiResumeQueued,
    onPressed: widget.onResumeQueued,
    constraints: const BoxConstraints.tightFor(width: 34, height: 34),
    padding: EdgeInsets.zero,
    icon: Container(
      width: 28,
      height: 28,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: DjlColors.of(context).inkFaint,
      ),
      child: Icon(
        DjlIcons.refresh,
        size: 14,
        color: Theme.of(context).colorScheme.surface,
      ),
    ),
  );

  Widget _action({required bool expanded}) {
    if (widget.onStop != null &&
        widget.onSend == null &&
        widget.controller.text.trim().isEmpty) {
      // Stop wears the same ink circle as Send, so the action stays put.
      return IconButton.filled(
        tooltip: context.l10n.chatUiStopTurn,
        onPressed: widget.stoppingTurn || widget.onStop == null
            ? null
            : _withHaptic(widget.onStop!, DjlHaptics.impact),
        constraints: const BoxConstraints.tightFor(width: 38, height: 38),
        padding: EdgeInsets.zero,
        style: IconButton.styleFrom(
          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          backgroundColor: Theme.of(context).colorScheme.primary,
          foregroundColor: Theme.of(context).colorScheme.onPrimary,
        ),
        icon: const Icon(DjlIcons.stop, size: 14),
      );
    }
    if (!expanded && !widget.starting) return const SizedBox.shrink();
    return IconButton.filled(
      tooltip: context.l10n.chatUiSendToDesktop,
      onPressed: widget.onSend == null
          ? null
          : _withHaptic(widget.onSend!, DjlHaptics.impact),
      constraints: const BoxConstraints.tightFor(width: 38, height: 38),
      padding: EdgeInsets.zero,
      style: IconButton.styleFrom(
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        backgroundColor: Theme.of(context).colorScheme.primary,
        foregroundColor: Theme.of(context).colorScheme.onPrimary,
        // Empty: a pale circle (soft blue in light), so ink is kept for the
        // moment it can send.
        disabledBackgroundColor: DjlColors.of(context).surfaceSunken,
        disabledForegroundColor: DjlColors.of(context).inkFaint,
      ),
      icon: widget.starting
          ? SizedBox.square(
              dimension: 16,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: Theme.of(context).colorScheme.onPrimary,
                semanticsLabel: context.l10n.chatUiStartingRun,
              ),
            )
          : const Icon(DjlIcons.arrowUp, size: 20),
    );
  }

  /// The new thread: the agents, then one card with the words on top and
  /// attach, folder, access, voice and send under them.
  Widget _newThread(BuildContext context) {
    final colors = DjlColors.of(context);
    final line = MediaQuery.textScalerOf(context).scale(22);
    final empty = widget.controller.text.trim().isEmpty;
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 10),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          widget.dock!,
          _TopEffortFrame(
            active: widget.topEffort,
            radius: BorderRadius.circular(26),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: colors.surface,
                borderRadius: BorderRadius.circular(26),
                border: Border.all(color: colors.hairline),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: .07),
                    blurRadius: 30,
                    offset: const Offset(0, 10),
                  ),
                ],
              ),
              child: Padding(
                key: const Key('desktop_composer_surface'),
                padding: const EdgeInsets.fromLTRB(16, 12, 8, 8),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    widget.accessories,
                    Padding(
                      key: const ValueKey('persistent_composer_input'),
                      padding: EdgeInsets.only(
                        top: widget.hasAccessories ? 8 : 0,
                        right: 8,
                      ),
                      child: ConstrainedBox(
                        constraints: BoxConstraints(minHeight: line * 2),
                        child: TextField(
                          key: const Key('desktop_composer'),
                          controller: widget.controller,
                          focusNode: _focus,
                          autofocus: widget.autofocus,
                          autocorrect: false,
                          keyboardType: TextInputType.multiline,
                          textCapitalization: TextCapitalization.none,
                          minLines: 2,
                          maxLines: widget.hasAccessories ? 4 : 6,
                          style: Theme.of(context).textTheme.bodyMedium
                              ?.copyWith(fontSize: 16, height: 1.4),
                          decoration: InputDecoration(
                            hintText: widget.placeholder,
                            isDense: true,
                            filled: false,
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            contentPadding: const EdgeInsets.only(top: 2),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        Transform.translate(
                          offset: const Offset(-8, 0),
                          child: widget.options,
                        ),
                        if (widget.folder != null)
                          Flexible(
                            child: Align(
                              alignment: Alignment.centerLeft,
                              child: widget.folder!,
                            ),
                          )
                        else
                          const Spacer(),
                        const SizedBox(width: 4),
                        widget.accessControl,
                        if (widget.queuePaused) _resume(),
                        SizedBox(
                          width: 44,
                          height: 44,
                          child: Center(child: _voice()),
                        ),
                        _sendButton(empty),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// Send in a new thread: always there, grey until there is something
  /// to send; Stop while a turn runs.
  Widget _sendButton(bool empty) {
    final colors = DjlColors.of(context);
    // Starting shows the spinner and is not a Stop yet.
    final stop =
        !widget.starting &&
        widget.onStop != null &&
        widget.onSend == null &&
        empty;
    final onTap = stop
        ? (widget.stoppingTurn ? null : widget.onStop)
        : widget.onSend;
    return IconButton.filled(
      key: const Key('composer.send'),
      tooltip: stop
          ? context.l10n.chatUiStopTurn
          : context.l10n.chatUiSendToDesktop,
      onPressed: onTap == null ? null : _withHaptic(onTap, DjlHaptics.impact),
      constraints: const BoxConstraints.tightFor(width: 44, height: 44),
      padding: EdgeInsets.zero,
      style: IconButton.styleFrom(
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        backgroundColor: colors.ink,
        foregroundColor: colors.onInk,
        disabledBackgroundColor: colors.surfaceSunken,
        disabledForegroundColor: colors.inkFaint,
      ),
      icon: widget.starting
          ? SizedBox.square(
              dimension: 16,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                color: onTap == null ? colors.inkFaint : colors.onInk,
                semanticsLabel: context.l10n.chatUiStartingRun,
              ),
            )
          : Icon(stop ? DjlIcons.stop : DjlIcons.arrowUp, size: stop ? 14 : 20),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.dock != null) return _newThread(context);
    final expanded =
        _focus.hasFocus ||
        widget.controller.text.isNotEmpty ||
        widget.hasAccessories ||
        widget.listening ||
        widget.voiceInitializing;
    final line = MediaQuery.textScalerOf(context).scale(22);
    final radius = BorderRadius.circular(
      expanded ? 26 : (math.max(line, 34) + 12) / 2,
    );
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
      child: _TopEffortFrame(
        active: widget.topEffort,
        radius: radius,
        child: DjlControlSurface(
          shape: RoundedRectangleBorder(borderRadius: radius),
          child: AnimatedContainer(
            key: const Key('desktop_composer_surface'),
            duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : const Duration(milliseconds: 260),
            curve: Curves.easeOutCubic,
            padding: expanded
                ? const EdgeInsets.fromLTRB(14, 0, 16, 4)
                : const EdgeInsets.all(6),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                widget.accessories,
                Padding(
                  padding: EdgeInsets.only(
                    top: expanded ? (widget.hasAccessories ? 10 : 14) : 0,
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      if (!expanded) _voice() else const SizedBox.shrink(),
                      if (!expanded) const SizedBox(width: 6),
                      Expanded(
                        key: const ValueKey('persistent_composer_input'),
                        child: ConstrainedBox(
                          constraints: BoxConstraints(
                            minHeight: math.max(line, 34),
                          ),
                          child: TextField(
                            key: const Key('desktop_composer'),
                            controller: widget.controller,
                            focusNode: _focus,
                            autofocus: widget.autofocus,
                            autocorrect: false,
                            keyboardType: TextInputType.multiline,
                            textCapitalization: TextCapitalization.none,
                            minLines: 1,
                            maxLines: expanded
                                ? (widget.hasAccessories ? 4 : 6)
                                : 1,
                            style: Theme.of(
                              context,
                            ).textTheme.bodyMedium?.copyWith(fontSize: 15),
                            decoration: InputDecoration(
                              hintText: widget.placeholder,
                              isDense: true,
                              filled: false,
                              border: InputBorder.none,
                              enabledBorder: InputBorder.none,
                              focusedBorder: InputBorder.none,
                              contentPadding: const EdgeInsets.only(
                                top: 3,
                                bottom: 5,
                              ),
                            ),
                          ),
                        ),
                      ),
                      if (!expanded && widget.queuePaused) _resume(),
                      if (!expanded)
                        widget.options
                      else
                        const SizedBox.shrink(),
                      if (!expanded)
                        _action(expanded: false)
                      else
                        const SizedBox.shrink(),
                    ],
                  ),
                ),
                if (expanded)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Row(
                      children: [
                        _voice(),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Align(
                            alignment: Alignment.centerLeft,
                            child: widget.runtimeControl,
                          ),
                        ),
                        widget.accessControl,
                        const SizedBox(width: 6),
                        if (widget.queuePaused) _resume(),
                        widget.options,
                        const SizedBox(width: 8),
                        _action(expanded: true),
                      ],
                    ),
                  )
                else
                  const SizedBox.shrink(),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The desktop's `.top-effort-frame` (apps/web index.css): a 1.5pt rainbow
/// ring sweeps round the input and five coloured glows hue-rotate just
/// outside it, both on a 6s loop. Reduce motion keeps both still. The child
/// keeps its place in the tree whether or not the frame shows, so the
/// input never loses its state.
class _TopEffortFrame extends StatefulWidget {
  const _TopEffortFrame({
    required this.active,
    required this.radius,
    required this.child,
  });
  final bool active;
  final BorderRadius radius;
  final Widget child;

  @override
  State<_TopEffortFrame> createState() => _TopEffortFrameState();
}

class _TopEffortFrameState extends State<_TopEffortFrame>
    with SingleTickerProviderStateMixin {
  late final _loop = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 6),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(_TopEffortFrame oldWidget) {
    super.didUpdateWidget(oldWidget);
    _sync();
  }

  void _sync() {
    final run = widget.active && !MediaQuery.disableAnimationsOf(context);
    if (run && !_loop.isAnimating) {
      _loop.repeat();
    } else if (!run && _loop.isAnimating) {
      _loop
        ..stop()
        ..value = 0;
    }
  }

  @override
  void dispose() {
    _loop.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final active = widget.active;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return CustomPaint(
      key: const Key('desktop_composer_top_effort'),
      painter: active
          ? _TopEffortPainter(_loop, widget.radius, ring: false, dark: dark)
          : null,
      foregroundPainter: active
          ? _TopEffortPainter(_loop, widget.radius, ring: true, dark: dark)
          : null,
      // The glass repaints on its own, not with every frame of the loop.
      child: RepaintBoundary(child: widget.child),
    );
  }
}

class _TopEffortPainter extends CustomPainter {
  _TopEffortPainter(
    this.loop,
    this.radius, {
    required this.ring,
    required this.dark,
  }) : super(repaint: loop);
  final Animation<double> loop;
  final BorderRadius radius;
  final bool ring, dark;

  static const _spectrum = [
    Color(0xffff4d6d),
    Color(0xffff9f1c),
    Color(0xffffd60a),
    Color(0xff2ee59d),
    Color(0xff22d3ee),
    Color(0xff4f7cff),
    Color(0xffb14dff),
    Color(0xffff4d6d),
  ];
  static const _stops = [0.0, .16, .3, .46, .6, .74, .88, 1.0];

  /// The desktop's box-shadows: offset, blur, spread and colour.
  static const _glows = [
    (Offset(-6, 0), 14.0, -6.0, Color.fromRGBO(255, 77, 109, .6)),
    (Offset(0, -6), 14.0, -6.0, Color.fromRGBO(255, 214, 10, .55)),
    (Offset(6, 0), 14.0, -6.0, Color.fromRGBO(79, 124, 255, .6)),
    (Offset(0, 3), 10.0, -7.0, Color.fromRGBO(177, 77, 255, .5)),
    (Offset.zero, 10.0, -4.0, Color.fromRGBO(34, 211, 238, .45)),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final box = radius.toRRect(rect);
    if (ring) {
      _ring(canvas, size, box);
    } else {
      _glow(canvas, rect, box);
    }
  }

  /// `linear-gradient(120deg, …)` sized 220% and swept one full period
  /// every loop.
  void _ring(Canvas canvas, Size size, RRect box) {
    const angle = 120 * math.pi / 180;
    final direction = Offset(math.sin(angle), -math.cos(angle));
    final length =
        2.2 *
        (size.width * math.sin(angle).abs() +
            size.height * math.cos(angle).abs());
    final start =
        size.center(Offset.zero) -
        direction * (length / 2) -
        direction * (length * loop.value);
    canvas.drawDRRect(
      box,
      box.deflate(1.5),
      Paint()
        ..shader = ui.Gradient.linear(
          start,
          start + direction * length,
          _spectrum,
          _stops,
          TileMode.repeated,
        ),
    );
  }

  /// Box-shadows paint only outside the box, so the glass stays clear.
  void _glow(Canvas canvas, Rect rect, RRect box) {
    final degrees = 360 * loop.value;
    canvas
      ..save()
      ..clipPath(
        Path()
          ..fillType = PathFillType.evenOdd
          ..addRect(rect.inflate(48))
          ..addRRect(box),
      );
    for (final (offset, blur, spread, color) in _glows) {
      final tinted = _hueRotate(color, degrees);
      canvas.drawRRect(
        box.shift(offset).inflate(spread),
        BoxShadow(
          color: tinted.withValues(alpha: tinted.a * (dark ? .85 : 1)),
          blurRadius: blur,
        ).toPaint(),
      );
    }
    canvas.restore();
  }

  /// CSS `hue-rotate()`, the Filter Effects matrix.
  static Color _hueRotate(Color color, double degrees) {
    if (degrees == 0) return color;
    final radians = degrees * math.pi / 180;
    final c = math.cos(radians), s = math.sin(radians);
    final r = color.r, g = color.g, b = color.b;
    double channel(double kr, double kg, double kb) =>
        clampDouble(kr * r + kg * g + kb * b, 0, 1);
    return Color.from(
      alpha: color.a,
      red: channel(
        .213 + .787 * c - .213 * s,
        .715 - .715 * c - .715 * s,
        .072 - .072 * c + .928 * s,
      ),
      green: channel(
        .213 - .213 * c + .143 * s,
        .715 + .285 * c + .140 * s,
        .072 - .072 * c - .283 * s,
      ),
      blue: channel(
        .213 - .213 * c - .787 * s,
        .715 - .715 * c + .715 * s,
        .072 + .928 * c + .072 * s,
      ),
    );
  }

  @override
  bool shouldRepaint(_TopEffortPainter old) =>
      old.loop != loop ||
      old.radius != radius ||
      old.ring != ring ||
      old.dark != dark;
}
