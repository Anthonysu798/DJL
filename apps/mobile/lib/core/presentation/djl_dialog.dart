import 'package:flutter/material.dart';
import '../design/djl_tokens.dart';
import 'djl_control_surface.dart';

/// The app's alert: the same parts as Material's [AlertDialog] (a title,
/// content and a row of actions) on clear liquid glass, like the tab bar,
/// so the page stays visible behind it. Without Liquid Glass it is a solid
/// raised card.
class DjlAlertDialog extends StatelessWidget {
  const DjlAlertDialog({
    super.key,
    this.title,
    this.content,
    this.actions,
    this.scrollable = false,
    this.actionsAlignment,
    this.semanticLabel,
  });
  final Widget? title, content;
  final List<Widget>? actions;

  /// Accepted for parity with [AlertDialog]; the title and content always
  /// scroll when they run out of room.
  final bool scrollable;
  final MainAxisAlignment? actionsAlignment;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    final body = content == null
        ? null
        : DefaultTextStyle.merge(
            style: theme.textTheme.bodyMedium?.copyWith(
              fontSize: 15,
              height: 1.45,
              color: colors.ink.withValues(alpha: .82),
            ),
            child: content!,
          );
    final heading = title == null
        ? null
        : Padding(
            padding: const EdgeInsets.only(right: 6, bottom: 10),
            child: DefaultTextStyle.merge(
              style: theme.textTheme.titleMedium?.copyWith(
                fontSize: 19,
                fontWeight: FontWeight.w600,
                height: 1.3,
                color: colors.ink,
              ),
              child: Semantics(header: true, child: title!),
            ),
          );
    return Dialog(
      backgroundColor: Colors.transparent,
      surfaceTintColor: Colors.transparent,
      shadowColor: Colors.transparent,
      elevation: 0,
      insetPadding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 400),
        child: DjlGlassPanel(
          radius: 28,
          clear: true,
          child: Semantics(
            scopesRoute: true,
            namesRoute: true,
            explicitChildNodes: true,
            label: semanticLabel,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 22, 18, 14),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // The title and content scroll together when they run out
                  // of room (a keyboard, large text, landscape); the actions
                  // stay put, like Material's scrollable alert.
                  Flexible(
                    child: SingleChildScrollView(child: _text(heading, body)),
                  ),
                  if (actions case final actions? when actions.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 18),
                      child: OverflowBar(
                        alignment: actionsAlignment ?? MainAxisAlignment.end,
                        overflowAlignment: OverflowBarAlignment.end,
                        spacing: 8,
                        overflowSpacing: 6,
                        children: actions,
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

  Widget _text(Widget? heading, Widget? body) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      ?heading,
      if (body != null)
        Padding(padding: const EdgeInsets.only(right: 6), child: body),
    ],
  );
}

/// [showModalBottomSheet] on clear liquid glass: the sheet's content sits
/// on a glass panel with rounded top corners, like the menus, with a small
/// handle when [showDragHandle] is set. Pass a [backgroundColor] to keep a
/// sheet that draws its own surface.
Future<T?> showDjlSheet<T>({
  required BuildContext context,
  required WidgetBuilder builder,
  bool isScrollControlled = false,
  bool useSafeArea = false,
  bool useRootNavigator = false,
  bool? showDragHandle,
  Color? backgroundColor,
  Color? barrierColor,
  BoxConstraints? constraints,
}) {
  if (backgroundColor != null) {
    return showModalBottomSheet<T>(
      context: context,
      builder: builder,
      isScrollControlled: isScrollControlled,
      useSafeArea: useSafeArea,
      useRootNavigator: useRootNavigator,
      showDragHandle: showDragHandle,
      backgroundColor: backgroundColor,
      barrierColor: barrierColor,
      constraints: constraints,
    );
  }
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: isScrollControlled,
    useSafeArea: useSafeArea,
    useRootNavigator: useRootNavigator,
    showDragHandle: false,
    backgroundColor: Colors.transparent,
    elevation: 0,
    barrierColor: barrierColor,
    constraints: constraints,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (context) => DjlGlassPanel(
      radius: 24,
      topOnly: true,
      clear: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (showDragHandle ?? false)
            Center(
              child: Container(
                margin: const EdgeInsets.only(top: 8, bottom: 6),
                width: 36,
                height: 5,
                decoration: BoxDecoration(
                  color: DjlColors.of(context).ink.withValues(alpha: .22),
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
            ),
          Flexible(child: builder(context)),
        ],
      ),
    ),
  );
}
