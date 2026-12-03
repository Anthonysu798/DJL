// What the model picker panel reads and changes, so a chat and a bot can share it.
import 'package:flutter/foundation.dart';

import '../../pairing/data/pairing_repository.dart';
import 'desktop_controller.dart';

/// What [DesktopModelPanel] shows and changes: the computer's model catalog,
/// the chosen model and its effort and speed. A chat's [DesktopController]
/// is one; a bot's settings are another.
abstract interface class DesktopModelPanelSource implements Listenable {
  bool get connected;
  bool get isLoadingModels;
  List<RemoteJson> get models;

  /// The chosen model's catalog id (`model/list` `id`).
  String? get model;
  RemoteJson? get selectedModel;
  List<String> get reasoningEfforts;
  String? get effort;
  void setEffort(String value);
  bool get supportsFastMode;
  String get serviceTier;
  void setServiceTier(String value);
  Future<void> refreshModels();
}

/// A chat's model, effort and speed, as the chat's controller keeps them.
class DesktopChatModelSource implements DesktopModelPanelSource {
  const DesktopChatModelSource(this.desktop);
  final DesktopController desktop;

  @override
  void addListener(VoidCallback listener) => desktop.addListener(listener);
  @override
  void removeListener(VoidCallback listener) =>
      desktop.removeListener(listener);
  @override
  bool get connected => desktop.connected;
  @override
  bool get isLoadingModels => desktop.isLoadingModels;
  @override
  List<RemoteJson> get models => desktop.models;
  @override
  String? get model => desktop.model;
  @override
  RemoteJson? get selectedModel => desktop.selectedModel;
  @override
  List<String> get reasoningEfforts => desktop.reasoningEfforts;
  @override
  String? get effort => desktop.effort;
  @override
  void setEffort(String value) => desktop.setEffort(value);
  @override
  bool get supportsFastMode => desktop.supportsFastMode;
  @override
  String get serviceTier => desktop.serviceTier;
  @override
  void setServiceTier(String value) => desktop.setServiceTier(value);
  @override
  Future<void> refreshModels() => desktop.refreshModels();
}
