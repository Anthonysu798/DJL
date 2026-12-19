import 'package:flutter/material.dart';
import '../design/djl_haptics.dart';
import '../design/djl_tokens.dart';

/// The app's on/off switch, the same on iOS and Android: an iOS green track
/// with a white thumb when on, a faint track when off. The thumb stretches while
/// pressed, the way the iOS switch does, and has only a soft drop shadow:
/// no glow.
class DjlSwitch extends StatefulWidget {
  const DjlSwitch({super.key, required this.value, required this.onChanged});
  final bool value;

  /// Null disables the switch.
  final ValueChanged<bool>? onChanged;

  @override
  State<DjlSwitch> createState() => _DjlSwitchState();
}

class _DjlSwitchState extends State<DjlSwitch> {
  static const _width = 52.0, _height = 32.0, _inset = 2.0;
  bool _pressed = false;

  void _set(bool pressed) {
    if (_pressed != pressed) setState(() => _pressed = pressed);
  }

  void _toggle() {
    DjlHaptics.selection();
    widget.onChanged?.call(!widget.value);
  }

  @override
  Widget build(BuildContext context) {
    final colors = DjlColors.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final enabled = widget.onChanged != null;
    final on = widget.value;
    final duration = DjlMotion.of(context, const Duration(milliseconds: 220));
    const thumb = _height - _inset * 2;
    final thumbWidth = _pressed ? thumb + 7 : thumb;
    return Semantics(
      toggled: on,
      enabled: enabled,
      onTap: enabled ? _toggle : null,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: enabled ? (_) => _set(true) : null,
        onTapUp: enabled ? (_) => _set(false) : null,
        onTapCancel: () => _set(false),
        onTap: enabled ? _toggle : null,
        child: AnimatedOpacity(
          duration: duration,
          opacity: enabled ? 1 : .4,
          child: AnimatedContainer(
            duration: duration,
            curve: Curves.easeOutCubic,
            width: _width,
            height: _height,
            padding: const EdgeInsets.all(_inset),
            decoration: BoxDecoration(
              color: on
                  ? colors.go
                  : colors.ink.withValues(alpha: dark ? .18 : .11),
              borderRadius: BorderRadius.circular(_height / 2),
            ),
            child: AnimatedAlign(
              duration: duration,
              curve: Curves.easeOutCubic,
              alignment: on ? Alignment.centerRight : Alignment.centerLeft,
              child: AnimatedContainer(
                duration: duration,
                curve: Curves.easeOutCubic,
                width: thumbWidth,
                height: thumb,
                decoration: BoxDecoration(
                  // On, the track is ink, so in dark the thumb turns black.
                  color: on ? colors.onInk : Colors.white,
                  borderRadius: BorderRadius.circular(thumb / 2),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: .18),
                      blurRadius: 4,
                      offset: const Offset(0, 1.5),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
