import 'dart:math' as math;
import 'dart:ui' show SemanticsRole;
import 'package:flutter/material.dart';

import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_control_surface.dart';
import '../../../core/presentation/djl_glass_menu.dart';
import '../../../l10n/l10n.dart';

enum DesktopComposerMenuAlignment { leading, center, trailing }

Future<String?> showDesktopComposerMenu({
  required BuildContext context,
  required List<PopupMenuEntry<String>> items,
  VoidCallback? onOpened,
  bool allowBelow = false,
}) async {
  return showDesktopComposerPopover<String>(
    context: context,
    onOpened: onOpened,
    allowBelow: allowBelow,
    builder: (context) => _composerMenuBody(context, items),
  );
}

Future<T?> showDesktopComposerPopover<T>({
  required BuildContext context,
  required WidgetBuilder builder,
  VoidCallback? onOpened,
  bool allowBelow = false,
  double screenMargin = 8,
  DesktopComposerMenuAlignment alignment = DesktopComposerMenuAlignment.leading,
  bool coverAnchor = false,
}) async {
  if (!context.mounted) return null;
  final navigator = Navigator.of(context);
  final button = context.findRenderObject();
  final overlay = navigator.overlay?.context.findRenderObject();
  if (button is! RenderBox || overlay is! RenderBox || !button.hasSize) {
    return null;
  }
  DjlHaptics.tap();
  onOpened?.call();
  return navigator.push<T>(
    _ComposerOptionsRoute<T>(
      button: button,
      overlay: overlay,
      builder: builder,
      screenMargin: screenMargin,
      alignment: alignment,
      coverAnchor: coverAnchor,
      allowBelow: allowBelow,
      barrierLabel: MaterialLocalizations.of(context).menuDismissLabel,
    ),
  );
}

/// The composer's menu stays above its button and the current keyboard.
///
/// It takes the page's Material entries ([PopupMenuItem],
/// [CheckedPopupMenuItem], [PopupMenuDivider]) and draws them as glass menu
/// rows: a leading icon for every option and a check on the right for the
/// toggles that are on.
class DesktopComposerOptionsMenu extends StatelessWidget {
  const DesktopComposerOptionsMenu({
    super.key,
    required this.onOpened,
    required this.onSelected,
    required this.itemBuilder,
  });

  final VoidCallback onOpened;
  final ValueChanged<String> onSelected;
  final PopupMenuItemBuilder<String> itemBuilder;

  static const _icons = {
    'photo': DjlIcons.image,
    'camera': DjlIcons.camera,
    'context': DjlIcons.desktop,
    'post': DjlIcons.socialPost,
    'plan': DjlIcons.checklist,
    'fast': DjlIcons.quick,
  };

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: context.l10n.chatUiComposerOptions,
    padding: EdgeInsets.zero,
    icon: const Icon(DjlIcons.add, size: 20),
    style: IconButton.styleFrom(
      minimumSize: const Size(34, 34),
      maximumSize: const Size(34, 34),
      padding: EdgeInsets.zero,
      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
    ),
    onPressed: () async {
      final items = itemBuilder(context);
      final value = await showDesktopComposerPopover<String>(
        context: context,
        onOpened: onOpened,
        builder: (menuContext) => SizedBox(
          key: const Key('composer.options.popover'),
          width: DesktopMenuPanel.width,
          child: DesktopMenuPanel(
            label: MaterialLocalizations.of(menuContext).popupMenuLabel,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final item in items)
                  if (item is PopupMenuItem<String>)
                    DesktopMenuRow(
                      buttonKey: ValueKey('composer.option.${item.value}'),
                      leading: switch (_icons[item.value]) {
                        final icon? => Icon(icon, size: 20),
                        null => null,
                      },
                      title: item.child ?? const SizedBox.shrink(),
                      check: item is CheckedPopupMenuItem<String>
                          ? item.checked
                          : null,
                      toggle: item is CheckedPopupMenuItem<String>,
                      onPressed: item.enabled && item.value != null
                          ? () {
                              if (!menuContext.mounted ||
                                  ModalRoute.of(menuContext)?.isCurrent !=
                                      true) {
                                return;
                              }
                              item is CheckedPopupMenuItem<String>
                                  ? DjlHaptics.selection()
                                  : DjlHaptics.tap();
                              Navigator.pop(menuContext, item.value);
                            }
                          : null,
                    )
                  else if (item is PopupMenuDivider)
                    const DesktopMenuDivider(),
              ],
            ),
          ),
        ),
      );
      if (value != null) onSelected(value);
    },
  );
}

/// The floating glass panel every composer popover sits on: liquid glass
/// (solid when Liquid Glass is off), rows inset by [padding] so their
/// pressed fill is concentric with the panel's corners, and a scroll view
/// so a large text size or a raised keyboard never clips a row.
class DesktopMenuPanel extends StatelessWidget {
  const DesktopMenuPanel({super.key, required this.child, this.label});
  final Widget child;
  final String? label;

  static const double radius = 22, padding = 6, width = 264;

  @override
  Widget build(BuildContext context) => DjlGlassPanel(
    clear: true,
    radius: radius,
    child: Semantics(
      scopesRoute: true,
      namesRoute: label != null,
      explicitChildNodes: true,
      label: label,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(padding),
        child: child,
      ),
    ),
  );
}

/// A small muted heading over a group of rows, aligned with the icon column.
class DesktopMenuSectionLabel extends StatelessWidget {
  const DesktopMenuSectionLabel(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
    child: Semantics(
      header: true,
      child: Text(
        text,
        style: Theme.of(context).textTheme.bodySmall?.copyWith(
          fontSize: 13,
          height: 1.25,
          fontWeight: FontWeight.w500,
          color: DjlColors.of(context).inkMuted,
        ),
      ),
    ),
  );
}

/// A hairline between groups of rows.
class DesktopMenuDivider extends StatelessWidget {
  const DesktopMenuDivider({super.key});

  @override
  Widget build(BuildContext context) => Container(
    height: .8,
    margin: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
    color: DjlColors.of(context).ink.withValues(alpha: .1),
  );
}

/// One row of a composer popover, on one grid: a leading column of
/// [leadingWidth], the title (and optional [subtitle]) column, then the
/// trailing column for a muted [value], a [chevron] or a check.
///
/// [check] null leaves no check column; false reserves it, so every row of
/// a picker lines up; true shows the ink check.
class DesktopMenuRow extends StatelessWidget {
  const DesktopMenuRow({
    super.key,
    this.buttonKey,
    required this.title,
    required this.onPressed,
    this.leading,
    this.leadingWidth = 20,
    this.subtitle,
    this.value,
    this.check,
    this.toggle = false,
    this.chevron,
    this.trailing,
  });

  /// The key on the row's button, which tests and captured callbacks use.
  final Key? buttonKey;
  final Widget title;
  final VoidCallback? onPressed;
  final Widget? leading;
  final double leadingWidth;
  final String? subtitle;
  final String? value;
  final bool? check;

  /// Announces [check] as an on/off state rather than a selection.
  final bool toggle;
  final IconData? chevron;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final text = Theme.of(context).textTheme.bodyLarge;
    final enabled = onPressed != null;
    final muted = enabled ? colors.inkMuted : colors.inkFaint;
    // At large text sizes a trailing value would squeeze the title into a
    // sliver, so it moves under the title instead.
    final stacked = MediaQuery.textScalerOf(context).scale(16) > 24;
    final detail = [?subtitle, if (stacked) ?value];
    final valueStyle = TextStyle(
      fontSize: 15,
      fontWeight: FontWeight.w400,
      letterSpacing: 0,
      color: muted,
    );
    Widget labels(List<String> lines) => Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        title,
        if (lines.isNotEmpty) ...[
          const SizedBox(height: 2),
          for (final line in lines)
            Text(
              line,
              style: TextStyle(
                fontSize: 13,
                height: 1.3,
                fontWeight: FontWeight.w400,
                letterSpacing: 0,
                color: muted,
              ),
            ),
        ],
      ],
    );
    return MergeSemantics(
      child: Semantics(
        selected: toggle ? null : check == true,
        checked: toggle ? check == true : null,
        child: TextButton(
          key: buttonKey,
          onPressed: onPressed,
          style: ButtonStyle(
            foregroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? colors.inkFaint
                  : colors.ink,
            ),
            iconColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.disabled)
                  ? colors.inkFaint
                  : colors.ink,
            ),
            overlayColor: WidgetStateProperty.resolveWith(
              (states) =>
                  states.contains(WidgetState.pressed) ||
                      states.contains(WidgetState.focused)
                  ? colors.ink.withValues(alpha: .07)
                  : states.contains(WidgetState.hovered)
                  ? colors.ink.withValues(alpha: .04)
                  : null,
            ),
            splashFactory: NoSplash.splashFactory,
            minimumSize: const WidgetStatePropertyAll(Size(0, 48)),
            padding: const WidgetStatePropertyAll(
              EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            ),
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
            alignment: AlignmentDirectional.centerStart,
            shape: const WidgetStatePropertyAll(
              RoundedSuperellipseBorder(
                borderRadius: BorderRadius.all(
                  Radius.circular(
                    DesktopMenuPanel.radius - DesktopMenuPanel.padding,
                  ),
                ),
              ),
            ),
            textStyle: WidgetStatePropertyAll(
              (text ?? const TextStyle()).copyWith(
                fontSize: 16,
                height: 1.25,
                fontWeight: FontWeight.w500,
                letterSpacing: -.1,
              ),
            ),
          ),
          child: Row(
            children: [
              SizedBox(
                width: leadingWidth,
                child: Center(child: leading ?? const SizedBox.shrink()),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: value == null || stacked
                    ? labels(detail)
                    : LayoutBuilder(
                        // The value keeps its natural width up to 45% of the
                        // row and sits flush with the trailing column; the
                        // title takes the rest.
                        builder: (context, box) {
                          final painter = TextPainter(
                            text: TextSpan(
                              text: value,
                              style: DefaultTextStyle.of(
                                context,
                              ).style.merge(valueStyle),
                            ),
                            maxLines: 1,
                            textDirection: Directionality.of(context),
                            textScaler: MediaQuery.textScalerOf(context),
                          )..layout();
                          final width = math.min(
                            painter.width.ceilToDouble() + 1,
                            box.maxWidth * .45,
                          );
                          painter.dispose();
                          return Row(
                            children: [
                              Expanded(child: labels(detail)),
                              const SizedBox(width: 8),
                              SizedBox(
                                width: width,
                                child: Text(
                                  value!,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  textAlign: TextAlign.end,
                                  style: valueStyle,
                                ),
                              ),
                            ],
                          );
                        },
                      ),
              ),
              if (trailing != null) ...[const SizedBox(width: 8), trailing!],
              if (chevron != null) ...[
                const SizedBox(width: 6),
                Icon(chevron, size: 14, color: muted),
              ],
              if (check != null) ...[
                const SizedBox(width: 10),
                SizedBox(
                  width: 18,
                  child: check!
                      ? const Icon(DjlIcons.check, size: 18)
                      : const SizedBox.shrink(),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _ComposerOptionsRoute<T> extends PopupRoute<T> {
  _ComposerOptionsRoute({
    required this.button,
    required this.overlay,
    required this.builder,
    required this.screenMargin,
    required this.alignment,
    required this.coverAnchor,
    required this.barrierLabel,
    required this.allowBelow,
  }) : super(requestFocus: false);

  final RenderBox button, overlay;
  final WidgetBuilder builder;
  final double screenMargin;
  final DesktopComposerMenuAlignment alignment;
  final bool coverAnchor;
  final bool allowBelow;
  @override
  final String barrierLabel;
  @override
  Color? get barrierColor => null;
  @override
  bool get barrierDismissible => true;
  bool get _reduceMotion {
    final context = navigator?.context;
    return context != null &&
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false);
  }

  @override
  Duration get transitionDuration =>
      _reduceMotion ? Duration.zero : const Duration(milliseconds: 180);
  @override
  Duration get reverseTransitionDuration =>
      _reduceMotion ? Duration.zero : const Duration(milliseconds: 140);

  @override
  Widget buildPage(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
  ) {
    final grow = CurvedAnimation(
      parent: animation,
      curve: DjlMotion.curve,
      reverseCurve: Curves.easeInCubic,
    );
    return Stack(
      children: [
        Positioned.fill(child: DjlMenuBackdrop(animation: animation)),
        _ComposerOptionsViewport(
          button: button,
          overlay: overlay,
          allowBelow: allowBelow,
          screenMargin: screenMargin,
          alignment: alignment,
          coverAnchor: coverAnchor,
          child: FadeTransition(
            opacity: grow,
            // A small grow out of the anchor, the way an iOS menu opens.
            child: ScaleTransition(
              scale: Tween(begin: .94, end: 1.0).animate(grow),
              alignment: Alignment(
                switch (alignment) {
                      DesktopComposerMenuAlignment.leading => -1,
                      DesktopComposerMenuAlignment.center => 0,
                      DesktopComposerMenuAlignment.trailing => 1,
                    } *
                    (Directionality.of(context) == TextDirection.rtl ? -1 : 1),
                allowBelow ? 0 : 1,
              ),
              child: Builder(builder: builder),
            ),
          ),
        ),
      ],
    );
  }
}

Widget _composerMenuBody(
  BuildContext context,
  List<PopupMenuEntry<String>> items,
) => ConstrainedBox(
  constraints: const BoxConstraints(minWidth: 220, maxWidth: 320),
  child: IntrinsicWidth(
    stepWidth: 56,
    child: Semantics(
      role: SemanticsRole.menu,
      scopesRoute: true,
      namesRoute: true,
      explicitChildNodes: true,
      label: MaterialLocalizations.of(context).popupMenuLabel,
      child: DjlGlassMenuSurface(child: ListBody(children: items)),
    ),
  ),
);

class _ComposerOptionsViewport extends StatefulWidget {
  const _ComposerOptionsViewport({
    required this.button,
    required this.overlay,
    required this.child,
    required this.allowBelow,
    required this.screenMargin,
    required this.alignment,
    required this.coverAnchor,
  });
  final RenderBox button, overlay;
  final Widget child;
  final bool allowBelow;
  final double screenMargin;
  final DesktopComposerMenuAlignment alignment;
  final bool coverAnchor;

  @override
  State<_ComposerOptionsViewport> createState() =>
      _ComposerOptionsViewportState();
}

class _ComposerOptionsViewportState extends State<_ComposerOptionsViewport> {
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // The underlying Scaffold also lays out on an IME/viewport change. Measure
    // again after that frame so the anchor is its current rendered position.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) setState(() {});
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.button.attached ||
        !widget.overlay.attached ||
        !widget.button.hasSize) {
      final route = ModalRoute.of(context);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && route?.isCurrent == true) Navigator.pop(context);
      });
      return const SizedBox.shrink();
    }
    final media = MediaQuery.of(context);
    final direction = Directionality.of(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final anchor =
            widget.button.localToGlobal(Offset.zero, ancestor: widget.overlay) &
            widget.button.size;
        return CustomSingleChildLayout(
          delegate: _ComposerOptionsLayout(
            anchor: anchor,
            padding: media.padding,
            insets: media.viewInsets,
            direction: direction,
            allowBelow: widget.allowBelow,
            screenMargin: widget.screenMargin,
            alignment: widget.alignment,
            coverAnchor: widget.coverAnchor,
          ),
          child: widget.child,
        );
      },
    );
  }
}

class _ComposerOptionsLayout extends SingleChildLayoutDelegate {
  _ComposerOptionsLayout({
    required this.anchor,
    required this.padding,
    required this.insets,
    required this.direction,
    required this.allowBelow,
    required this.screenMargin,
    required this.alignment,
    required this.coverAnchor,
  });

  final Rect anchor;
  final EdgeInsets padding, insets;
  final TextDirection direction;
  final bool allowBelow;
  final double screenMargin;
  final DesktopComposerMenuAlignment alignment;
  final bool coverAnchor;

  bool below(Rect visible) =>
      allowBelow &&
      visible.bottom - anchor.bottom.clamp(visible.top, visible.bottom) >
          anchor.top.clamp(visible.top, visible.bottom) - visible.top;

  double bottom(Rect visible) => (coverAnchor ? anchor.bottom : anchor.top)
      .clamp(visible.top, visible.bottom)
      .toDouble();

  Rect viewport(Size size) => Rect.fromLTRB(
    math.max(padding.left, insets.left) + screenMargin,
    math.max(padding.top, insets.top) + screenMargin,
    size.width - math.max(padding.right, insets.right) - screenMargin,
    size.height - math.max(padding.bottom, insets.bottom) - screenMargin,
  );

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) {
    final visible = viewport(constraints.biggest);
    final available = allowBelow
        ? visible.height
        : bottom(visible) - visible.top;
    return BoxConstraints.loose(
      Size(math.max(0, visible.width), math.max(0, available)),
    );
  }

  @override
  Offset getPositionForChild(Size size, Size childSize) {
    final visible = viewport(size);
    final rect = anchor;
    final x = switch (alignment) {
      DesktopComposerMenuAlignment.center =>
        rect.center.dx - childSize.width / 2,
      DesktopComposerMenuAlignment.leading =>
        direction == TextDirection.rtl
            ? rect.right - childSize.width
            : rect.left,
      DesktopComposerMenuAlignment.trailing =>
        direction == TextDirection.rtl
            ? rect.left
            : rect.right - childSize.width,
    };
    return Offset(
      x.clamp(
        visible.left,
        math.max(visible.left, visible.right - childSize.width),
      ),
      allowBelow
          ? (below(visible) ? rect.bottom : rect.top - childSize.height).clamp(
              visible.top,
              math.max(visible.top, visible.bottom - childSize.height),
            )
          : bottom(visible) - childSize.height,
    );
  }

  @override
  bool shouldRelayout(_ComposerOptionsLayout oldDelegate) => true;
}
