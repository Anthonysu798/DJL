import 'package:flutter/material.dart';

import '../design/djl_tokens.dart';

/// The row shown under a sent message while the AI works and has not written
/// anything yet: the label with a soft light sweeping across it. Reduce Motion
/// keeps the label still.
class DjlThinking extends StatefulWidget {
  const DjlThinking({super.key, required this.label});
  final String label;

  /// Whether the light keeps sweeping. Widget tests turn it off
  /// (test/flutter_test_config.dart) so `pumpAndSettle` can finish.
  static bool loop = true;

  @override
  State<DjlThinking> createState() => _DjlThinkingState();
}

class _DjlThinkingState extends State<DjlThinking>
    with SingleTickerProviderStateMixin {
  late final _sweep = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!DjlThinking.loop || MediaQuery.disableAnimationsOf(context)) {
      _sweep.stop();
    } else if (!_sweep.isAnimating) {
      _sweep.repeat();
    }
  }

  @override
  void dispose() {
    _sweep.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final text = Text(
      widget.label,
      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
        fontSize: 15,
        fontWeight: FontWeight.w500,
        color: colors.inkMuted,
      ),
    );
    return Semantics(
      liveRegion: true,
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: !DjlThinking.loop || MediaQuery.disableAnimationsOf(context)
              ? text
              : AnimatedBuilder(
                  animation: _sweep,
                  child: text,
                  builder: (context, child) {
                    // A band of full ink passes left to right over the muted
                    // label, starting and ending off the text.
                    final x = -1 + _sweep.value * 3;
                    return ShaderMask(
                      blendMode: BlendMode.srcATop,
                      shaderCallback: (bounds) => LinearGradient(
                        colors: [colors.inkMuted, colors.ink, colors.inkMuted],
                        stops: [
                          (x - .35).clamp(0, 1),
                          x.clamp(0, 1),
                          (x + .35).clamp(0, 1),
                        ],
                      ).createShader(bounds),
                      child: child,
                    );
                  },
                ),
        ),
      ),
    );
  }
}
