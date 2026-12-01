import 'package:flutter/material.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/design/djl_icons.dart';
import '../../../core/design/djl_tokens.dart';
import '../../../core/presentation/djl_switch.dart';

/// Bot screens are all white in the light theme: cards and controls sit on the
/// white sheet as white shapes drawn with a hairline. In the dark theme they keep
/// the app's raised fill.
bool botIsLight(BuildContext context) =>
    DjlColors.of(context).surface.computeLuminance() > .5;

/// The fill of a card, input or quiet control on a bot screen.
Color botFill(BuildContext context) {
  final colors = DjlColors.of(context);
  return botIsLight(context) ? colors.surface : colors.surfaceRaised;
}

/// The outline that tells a white card from the white sheet; none in dark.
BorderSide botOutline(BuildContext context) => botIsLight(context)
    ? BorderSide(color: DjlColors.of(context).hairline)
    : BorderSide.none;

/// The small heading above a group of rows.
class BotSectionTitle extends StatelessWidget {
  const BotSectionTitle(this.label, {super.key, this.trailing});
  final String label;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(
      DjlSpace.xs,
      DjlSpace.xxl,
      0,
      DjlSpace.sm,
    ),
    child: Row(
      children: [
        Expanded(
          child: Semantics(
            header: true,
            child: Text(
              label,
              style: Theme.of(context).textTheme.bodySmall!.copyWith(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: DjlColors.of(context).inkMuted,
              ),
            ),
          ),
        ),
        ?trailing,
      ],
    ),
  );
}

/// Rows on one raised, rounded card, with hairlines between them.
class BotGroup extends StatelessWidget {
  const BotGroup({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return DecoratedBox(
      decoration: ShapeDecoration(
        color: botFill(context),
        shape: RoundedSuperellipseBorder(
          borderRadius: BorderRadius.circular(DjlRadius.md),
          side: botOutline(context),
        ),
      ),
      child: Material(
        type: MaterialType.transparency,
        shape: RoundedSuperellipseBorder(
          borderRadius: BorderRadius.circular(DjlRadius.md),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (var i = 0; i < children.length; i++) ...[
              if (i > 0)
                Divider(
                  height: 1,
                  thickness: .5,
                  indent: DjlSpace.lg,
                  color: colors.hairline,
                ),
              children[i],
            ],
          ],
        ),
      ),
    );
  }
}

/// A title with an optional hint under it.
class _Label extends StatelessWidget {
  const _Label({required this.title, this.hint, this.value});
  final String title;
  final String? hint, value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = DjlColors.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: theme.textTheme.bodyLarge?.copyWith(
            fontSize: 16,
            fontWeight: FontWeight.w500,
          ),
        ),
        if (value != null && value!.isNotEmpty) ...[
          const SizedBox(height: 2),
          Text(
            value!,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.bodyMedium?.copyWith(
              color: colors.inkMuted,
              height: 1.35,
            ),
          ),
        ],
        if (hint != null) ...[
          const SizedBox(height: 3),
          Text(
            hint!,
            style: theme.textTheme.bodySmall?.copyWith(
              color: colors.inkMuted,
              height: 1.35,
            ),
          ),
        ],
      ],
    );
  }
}

/// A row with an icon, a title, an optional hint and a switch. Tapping
/// anywhere on the row flips it.
class BotSwitchRow extends StatelessWidget {
  const BotSwitchRow({
    super.key,
    required this.icon,
    required this.title,
    required this.value,
    required this.onChanged,
    this.hint,
  });
  final IconData icon;
  final String title;
  final String? hint;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    final enabled = onChanged != null;
    return Semantics(
      toggled: value,
      enabled: enabled,
      label: title,
      hint: hint,
      excludeSemantics: true,
      onTap: enabled ? () => onChanged!(!value) : null,
      child: InkWell(
        onTap: enabled
            ? () {
                DjlHaptics.selection();
                onChanged!(!value);
              }
            : null,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            DjlSpace.lg,
            DjlSpace.md,
            DjlSpace.md,
            DjlSpace.md,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _RowIcon(icon),
              const SizedBox(width: DjlSpace.md),
              Expanded(
                child: _Label(title: title, hint: hint),
              ),
              const SizedBox(width: DjlSpace.md),
              DjlSwitch(value: value, onChanged: onChanged),
            ],
          ),
        ),
      ),
    );
  }
}

/// A row that opens something: an icon, a title, what it holds, a chevron.
class BotLinkRow extends StatelessWidget {
  const BotLinkRow({
    super.key,
    required this.icon,
    required this.title,
    required this.onTap,
    this.value,
    this.trailing,
  });
  final IconData icon;
  final String title;
  final String? value, trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return Semantics(
      button: true,
      enabled: onTap != null,
      label: [title, ?trailing, ?value].join(', '),
      excludeSemantics: true,
      child: InkWell(
        onTap: onTap == null
            ? null
            : () {
                DjlHaptics.tap();
                onTap!();
              },
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            DjlSpace.lg,
            DjlSpace.md,
            DjlSpace.md,
            DjlSpace.md,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _RowIcon(icon),
              const SizedBox(width: DjlSpace.md),
              if (trailing == null)
                Expanded(
                  child: _Label(title: title, value: value),
                )
              else
                Flexible(
                  child: _Label(title: title, value: value),
                ),
              if (trailing != null) ...[
                const SizedBox(width: DjlSpace.sm),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      trailing!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.end,
                      style: Theme.of(
                        context,
                      ).textTheme.bodyMedium?.copyWith(color: colors.inkMuted),
                    ),
                  ),
                ),
              ],
              if (onTap != null)
                Padding(
                  padding: const EdgeInsets.only(left: DjlSpace.xs, top: 4),
                  child: Icon(
                    DjlIcons.chevronRight,
                    size: 16,
                    color: colors.inkFaint,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RowIcon extends StatelessWidget {
  const _RowIcon(this.icon);
  final IconData icon;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 1),
    child: SizedBox.square(
      dimension: 22,
      child: Icon(icon, size: 20, color: DjlColors.of(context).ink),
    ),
  );
}

/// A row of pills for a small choice, the chosen one filled with ink. It
/// scrolls sideways when the choices do not fit.
class BotSegmented<T> extends StatelessWidget {
  const BotSegmented({
    super.key,
    required this.options,
    required this.selected,
    required this.label,
    required this.onSelected,
    this.keyPrefix,
  });
  final List<T> options;
  final T? selected;
  final String Function(T) label;
  final ValueChanged<T>? onSelected;
  final String? keyPrefix;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final duration = DjlMotion.of(context, DjlMotion.fast);
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: DecoratedBox(
        decoration: ShapeDecoration(
          color: botIsLight(context)
              ? colors.surface
              : colors.surfaceSunken.withValues(alpha: .7),
          shape: StadiumBorder(side: botOutline(context)),
        ),
        child: Padding(
          padding: const EdgeInsets.all(3),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final option in options)
                Semantics(
                  button: true,
                  selected: option == selected,
                  child: GestureDetector(
                    key: keyPrefix == null
                        ? null
                        : Key('$keyPrefix.${label(option)}'),
                    behavior: HitTestBehavior.opaque,
                    onTap: onSelected == null || option == selected
                        ? null
                        : () {
                            DjlHaptics.selection();
                            onSelected!(option);
                          },
                    child: AnimatedContainer(
                      duration: duration,
                      curve: DjlMotion.curve,
                      constraints: const BoxConstraints(minHeight: 36),
                      alignment: Alignment.center,
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      decoration: ShapeDecoration(
                        color: option == selected
                            ? colors.ink
                            : colors.ink.withValues(alpha: 0),
                        shape: const StadiumBorder(),
                      ),
                      child: Text(
                        label(option),
                        style: Theme.of(context).textTheme.labelLarge?.copyWith(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: option == selected
                              ? colors.onInk
                              : onSelected == null
                              ? colors.inkFaint
                              : colors.inkMuted,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A tappable chip that shows a value (a time, a date), like iOS's.
class BotValueChip extends StatelessWidget {
  const BotValueChip({
    super.key,
    required this.label,
    required this.onTap,
    this.selected = false,
  });
  final String label;
  final VoidCallback? onTap;
  final bool selected;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return Semantics(
      button: true,
      selected: selected,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap == null
            ? null
            : () {
                DjlHaptics.selection();
                onTap!();
              },
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 44),
          child: Center(
            widthFactor: 1,
            child: AnimatedContainer(
              duration: DjlMotion.of(context, DjlMotion.fast),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
              decoration: ShapeDecoration(
                color: selected
                    ? colors.ink
                    : botIsLight(context)
                    ? colors.surface
                    : colors.surfaceSunken,
                shape: RoundedSuperellipseBorder(
                  borderRadius: BorderRadius.circular(DjlRadius.sm),
                  side: selected ? BorderSide.none : botOutline(context),
                ),
              ),
              child: Text(
                label,
                style: Theme.of(context).textTheme.labelLarge?.copyWith(
                  fontSize: 15,
                  fontWeight: FontWeight.w500,
                  color: selected ? colors.onInk : colors.ink,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The handle at the top of a bot sheet, like iOS's.
class BotGrabber extends StatelessWidget {
  const BotGrabber({super.key});

  @override
  Widget build(BuildContext context) => Center(
    child: Container(
      margin: const EdgeInsets.only(top: 8, bottom: 6),
      width: 36,
      height: 5,
      decoration: BoxDecoration(
        color: DjlColors.of(context).ink.withValues(alpha: .22),
        borderRadius: BorderRadius.circular(3),
      ),
    ),
  );
}
