import 'package:flutter/material.dart';
import '../design/djl_haptics.dart';
import '../design/djl_tokens.dart';
import 'djl_control_surface.dart';

class DjlTab {
  const DjlTab({
    required this.icon,
    required this.selectedIcon,
    required this.label,
    this.badge = 0,
    this.key,
  });
  final IconData icon, selectedIcon;
  final String label;

  /// A count drawn on the icon; zero hides it.
  final int badge;
  final Key? key;
}

/// A floating liquid glass tab bar in the iOS 26 manner: a glass capsule
/// above the home indicator, equal-width tabs with an icon over a short
/// label, and a soft lens that slides to the selected tab. Black and white
/// only; solid when Liquid Glass is off.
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

  @override
  Widget build(BuildContext context) {
    // Labels grow with the reader's text size, up to what the bar can hold.
    final media = MediaQuery.of(context);
    final motion = DjlMotion.of(context, const Duration(milliseconds: 320));
    return MediaQuery(
      data: media.copyWith(
        textScaler: media.textScaler.clamp(maxScaleFactor: 1.25),
      ),
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 8),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 2, 16, 0),
          child: DjlControlSurface(
            clear: true,
            child: SizedBox(
              height: 60,
              child: Padding(
                padding: const EdgeInsets.all(4),
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final width = constraints.maxWidth / tabs.length;
                    return Stack(
                      children: [
                        // The lens under the selected tab.
                        AnimatedPositioned(
                          duration: motion,
                          curve: Curves.easeOutCubic,
                          left: width * index,
                          top: 0,
                          bottom: 0,
                          width: width,
                          child: const DjlLens(),
                        ),
                        Row(
                          children: [
                            for (var i = 0; i < tabs.length; i++)
                              Expanded(
                                child: _TabButton(
                                  key: tabs[i].key,
                                  tab: tabs[i],
                                  selected: i == index,
                                  onTap: () {
                                    if (i == index) return;
                                    DjlHaptics.selection();
                                    onSelected(i);
                                  },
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
        ),
      ),
    );
  }
}

class _TabButton extends StatelessWidget {
  const _TabButton({
    super.key,
    required this.tab,
    required this.selected,
    required this.onTap,
  });
  final DjlTab tab;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final color = selected ? colors.ink : colors.inkMuted;
    return Semantics(
      button: true,
      selected: selected,
      label: tab.badge > 0 ? '${tab.label}, ${tab.badge}' : tab.label,
      onTap: onTap,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                Icon(
                  selected ? tab.selectedIcon : tab.icon,
                  size: 24,
                  color: color,
                ),
                if (tab.badge > 0)
                  Positioned(
                    top: -4,
                    left: 15,
                    child: _Badge(count: tab.badge),
                  ),
              ],
            ),
            const SizedBox(height: 3),
            Text(
              tab.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 11,
                height: 1.15,
                letterSpacing: 0,
                fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                color: color,
              ),
            ),
          ],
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
    final colors = DjlColors.of(context);
    return Container(
      constraints: const BoxConstraints(minWidth: 17),
      height: 17,
      padding: const EdgeInsets.symmetric(horizontal: 5),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: colors.ink,
        borderRadius: BorderRadius.circular(9),
        border: Border.all(color: colors.surface, width: 1.5),
      ),
      child: Text(
        count > 99 ? '99+' : '$count',
        style: TextStyle(
          fontSize: 10,
          height: 1,
          fontWeight: FontWeight.w700,
          color: colors.onInk,
        ),
      ),
    );
  }
}
