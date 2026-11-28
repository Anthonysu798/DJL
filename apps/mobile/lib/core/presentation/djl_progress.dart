import 'package:flutter/material.dart';
import '../design/djl_tokens.dart';

/// Work in progress with no known end: a rounded track with a soft bar that
/// glides across it, brightest in the middle and fading at both ends.
class DjlProgressBar extends StatefulWidget {
  const DjlProgressBar({super.key, this.height = 6});
  final double height;

  @override
  State<DjlProgressBar> createState() => _DjlProgressBarState();
}

class _DjlProgressBarState extends State<DjlProgressBar>
    with SingleTickerProviderStateMixin {
  late final _glide = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1500),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _glide
        ..stop()
        ..value = .5;
    } else if (!_glide.isAnimating) {
      _glide.repeat();
    }
  }

  @override
  void dispose() {
    _glide.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final radius = BorderRadius.circular(widget.height / 2);
    final travel = CurvedAnimation(
      parent: _glide,
      curve: Curves.easeInOutCubic,
    );
    return Semantics(
      label: MaterialLocalizations.of(context).refreshIndicatorSemanticLabel,
      child: ClipRRect(
        borderRadius: radius,
        child: SizedBox(
          height: widget.height,
          child: DecoratedBox(
            decoration: BoxDecoration(
              color: colors.ink.withValues(alpha: dark ? .10 : .07),
              borderRadius: radius,
            ),
            child: LayoutBuilder(
              builder: (context, box) {
                final width = box.maxWidth * .42;
                return AnimatedBuilder(
                  animation: travel,
                  builder: (context, child) => Transform.translate(
                    offset: Offset(
                      -width + (box.maxWidth + width) * travel.value,
                      0,
                    ),
                    child: child,
                  ),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Container(
                      width: width,
                      decoration: BoxDecoration(
                        borderRadius: radius,
                        gradient: LinearGradient(
                          colors: [
                            colors.ink.withValues(alpha: 0),
                            colors.ink,
                            colors.ink.withValues(alpha: 0),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}

/// A progress bar inside a settings card, with a line saying what is
/// happening above it.
class DjlProgressRow extends StatelessWidget {
  const DjlProgressRow({super.key, required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
              fontSize: 12.5,
              color: colors.inkMuted,
            ),
          ),
          const SizedBox(height: 10),
          const DjlProgressBar(),
        ],
      ),
    );
  }
}
