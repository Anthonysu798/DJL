import 'package:flutter/services.dart';

/// The app's one door to haptic feedback, so Settings can turn it all off.
///
/// Screens name the moment, not the motor: [selection] for picking a value,
/// [tap] for pressing a control, [impact] for something that commits
/// (send, approve), [success] and [warning] for outcomes.
abstract final class DjlHaptics {
  /// Mirrors the Haptic feedback setting; true until settings load.
  static bool enabled = true;

  static Future<void> selection() =>
      enabled ? HapticFeedback.selectionClick() : Future.value();
  static Future<void> tap() =>
      enabled ? HapticFeedback.lightImpact() : Future.value();
  static Future<void> impact() =>
      enabled ? HapticFeedback.mediumImpact() : Future.value();
  static Future<void> success() =>
      enabled ? HapticFeedback.mediumImpact() : Future.value();
  static Future<void> warning() =>
      enabled ? HapticFeedback.heavyImpact() : Future.value();
}
