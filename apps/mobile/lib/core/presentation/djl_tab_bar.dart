import 'package:flutter/material.dart';
import '../design/djl_haptics.dart';
import '../design/djl_tokens.dart';

class DjlTab {
  const DjlTab({
    required this.icon,
    required this.selectedIcon,
    required this.label,
    this.badge = 0,
    this.key,
    this.iconBuilder,
  });
  final IconData icon, selectedIcon;
  final String label;

  /// Draws a live 24 point icon in place of [icon] and [selectedIcon].
  final Widget Function(Color color, bool selected)? iconBuilder;

  /// A count drawn on the icon; zero hides it.
  final int badge;
  final Key? key;
}

/// The floating tab bar: a black capsule above the home indicator. The
/// selected tab is a white pill with its icon and name; the others show
/// their icon only.
class DjlTabBar extends StatelessWidget {
  const DjlTabBar({
    super.key,
    required this.tabs,
    required this.index,
    required this.onSelected,
  });
  final List<DjlTab> tabs;
  final int index;
  final ValueChanged<int> onSelected;

  /// The capsule: near-black in light, one step off the page in dark.
  static Color barColor(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark
      ? const Color(0xff1c1c1b)
      : const Color(0xff0a0a0a);

  @override
  Widget build(BuildContext context) {
    // The name grows with the reader's text size, up to what the bar holds.
    final media = MediaQuery.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    return MediaQuery(
      data: media.copyWith(
        textScaler: media.textScaler.clamp(maxScaleFactor: 1.25),
      ),
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 8),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(14, 2, 14, 0),
          child: Container(
            height: 64,
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: barColor(context),
              borderRadius: BorderRadius.circular(32),
              border: dark
                  ? Border.all(color: Colors.white.withValues(alpha: .08))
                  : null,
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: dark ? .4 : .18),
                  blurRadius: 18,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                // One widget type per tab, so a tab keeps its state (and
                // its live icon) when it opens or closes; only the open
                // tab may shrink its name to fit.
                for (var i = 0; i < tabs.length; i++)
                  Flexible(
                    key: tabs[i].key,
                    flex: i == index ? 1 : 0,
                    child: _TabButton(
                      tab: tabs[i],
                      selected: i == index,
                      onTap: i == index
                          ? () {}
                          : () {
                              DjlHaptics.selection();
                              onSelected(i);
                            },
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _TabButton extends StatelessWidget {
  const _TabButton({
    required this.tab,
    required this.selected,
    required this.onTap,
  });
  final DjlTab tab;
  final bool selected;
  final VoidCallback onTap;

  static const _ink = Color(0xff0a0a0a), _idle = Color(0xffa3a39d);

  @override
  Widget build(BuildContext context) {
    final color = selected ? _ink : _idle;
    final motion = DjlMotion.of(context, const Duration(milliseconds: 280));
    final icon = Stack(
      clipBehavior: Clip.none,
      children: [
        SizedBox.square(
          dimension: 24,
          child:
              tab.iconBuilder?.call(color, selected) ??
              Icon(
                selected ? tab.selectedIcon : tab.icon,
                size: 22,
                color: color,
              ),
        ),
        if (tab.badge > 0)
          Positioned(top: -5, left: 14, child: _Badge(count: tab.badge)),
      ],
    );
    return Semantics(
      button: true,
      selected: selected,
      label: tab.badge > 0 ? '${tab.label}, ${tab.badge}' : tab.label,
      onTap: onTap,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: motion,
          curve: Curves.easeOutCubic,
          // Sized to what it holds: 48 square for an icon, wider for the
          // open tab's icon and name.
          padding: selected
              ? const EdgeInsets.fromLTRB(13, 12, 18, 12)
              : const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: selected ? Colors.white : Colors.transparent,
            borderRadius: BorderRadius.circular(24),
          ),
          child: selected
              ? Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    icon,
                    const SizedBox(width: 8),
                    // A long name (or a narrow phone) scales down rather
                    // than being cut.
                    Flexible(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Text(
                          tab.label,
                          maxLines: 1,
                          style: const TextStyle(
                            fontSize: 14,
                            height: 1.15,
                            letterSpacing: -0.1,
                            fontWeight: FontWeight.w700,
                            color: _ink,
                          ),
                        ),
                      ),
                    ),
                  ],
                )
              : icon,
        ),
      ),
    );
  }
}

class _Badge extends StatelessWidget {
  const _Badge({required this.count});
  final int count;

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minWidth: 17),
      height: 17,
      padding: const EdgeInsets.symmetric(horizontal: 5),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(9),
        border: Border.all(color: DjlTabBar.barColor(context), width: 1.5),
      ),
      child: Text(
        count > 99 ? '99+' : '$count',
        style: TextStyle(
          fontSize: 10,
          height: 1,
          fontWeight: FontWeight.w700,
          color: const Color(0xff0a0a0a),
        ),
      ),
    );
  }
}
