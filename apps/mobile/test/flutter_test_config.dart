import 'dart:async';

import 'package:djl_mobile/core/presentation/djl_thinking.dart';
import 'package:djl_mobile/features/bots/presentation/buddy_figure.dart';

/// Runs before every widget test file. The thinking row's endless sweep and
/// the buddies' idle life would keep `pumpAndSettle` from ever settling, so
/// tests see them standing still.
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  DjlThinking.loop = false;
  BuddyFigure.loop = false;
  await testMain();
}
