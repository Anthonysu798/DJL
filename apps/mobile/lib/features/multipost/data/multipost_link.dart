import 'package:flutter/foundation.dart';

import '../../desktop/presentation/desktop_controller.dart';
import '../../pairing/data/pairing_repository.dart';

/// The phone's way to the computer's MultiPost.
abstract interface class MultiPostLink implements Listenable {
  /// The computer is connected.
  bool get online;

  /// The computer's DJL serves MultiPost to the phone.
  bool get supported;

  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout,
  });

  /// Shows the MultiPost accounts screen on the computer.
  Future<bool> openAccountsOnComputer(String? workspaceRoot);
}

class DesktopMultiPostLink implements MultiPostLink {
  const DesktopMultiPostLink(this.desktop);
  final DesktopController desktop;

  @override
  bool get online => desktop.connected;
  @override
  bool get supported => desktop.supportsMultiPost;
  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) => desktop.transport.request(method, params, timeout: timeout);
  @override
  Future<bool> openAccountsOnComputer(String? workspaceRoot) => desktop
      .openScreenOnComputer('multipostAccounts', workspaceRoot: workspaceRoot);
  @override
  void addListener(VoidCallback listener) => desktop.addListener(listener);
  @override
  void removeListener(VoidCallback listener) =>
      desktop.removeListener(listener);
}
