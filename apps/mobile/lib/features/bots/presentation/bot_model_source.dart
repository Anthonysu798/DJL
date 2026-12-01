// FILE: bot_model_source.dart
// Purpose: A bot's AI as the chat's model panel reads it, so the bot sheet opens the same
//          picker as the composer: provider tabs, search, the model list and the effort
//          slider. Picking or sliding saves to the bot.

import 'package:flutter/foundation.dart';

import '../../settings/domain/runtime_defaults.dart';
import '../../desktop/presentation/desktop_model_panel_source.dart';
import '../../pairing/data/pairing_repository.dart';
import '../data/bots_repository.dart';
import 'bot_settings_controller.dart';

class BotModelSource implements DesktopModelPanelSource {
  const BotModelSource(this.settings);
  final BotSettingsController settings;

  BotsLink get _link => settings.bots.link;

  @override
  void addListener(VoidCallback listener) {
    settings.addListener(listener);
    _link.addListener(listener);
  }

  @override
  void removeListener(VoidCallback listener) {
    settings.removeListener(listener);
    _link.removeListener(listener);
  }

  @override
  bool get connected => _link.online;
  @override
  bool get isLoadingModels => _link.loadingModels;
  @override
  List<RemoteJson> get models => _link.models;

  @override
  RemoteJson? get selectedModel => settings.details?.model?.find(models);
  @override
  String? get model => selectedModel?['id'] as String?;
  @override
  List<String> get reasoningEfforts => modelReasoningEfforts(selectedModel);
  @override
  String? get effort => settings.details?.model?.effort;

  @override
  void setEffort(String value) {
    final current = settings.details?.model;
    if (current == null || value == current.effort) return;
    settings.setModel(
      BotModel(provider: current.provider, model: current.model, effort: value),
    );
  }

  // A bot keeps no speed of its own: the fast switch stays hidden.
  @override
  bool get supportsFastMode => false;
  @override
  String get serviceTier => 'default';
  @override
  void setServiceTier(String value) {}

  @override
  Future<void> refreshModels() => _link.refreshModels();
}
