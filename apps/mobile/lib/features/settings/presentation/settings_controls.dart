import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../../core/presentation/djl_frosted.dart';
import '../../../core/design/djl_haptics.dart';
import '../../../core/presentation/djl_glass.dart';
import '../domain/appearance.dart';
import 'settings_controller.dart';
import 'settings_group.dart';
import '../../../l10n/l10n.dart';

class SettingsControls extends StatefulWidget {
  const SettingsControls({
    super.key,
    required this.controller,
    this.taskStatus,
    this.cloudPreferences = false,
  });
  final SettingsController controller;
  final Widget? taskStatus;
  final bool cloudPreferences;
  @override
  State<SettingsControls> createState() => _SettingsControlsState();
}

class _SettingsControlsState extends State<SettingsControls> {
  SettingsController get controller => widget.controller;
  bool _glassSupported = false;

  @override
  void initState() {
    super.initState();
    unawaited(_loadGlassSupport());
  }

  Future<void> _loadGlassSupport() async {
    final supported = await supportsLiquidGlass();
    if (mounted) setState(() => _glassSupported = supported);
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: controller,
    builder: (context, _) {
      final enabled = controller.ready && !controller.saving;
      final scheme = Theme.of(context).colorScheme;
      final l10n = context.l10n;
      String themeTitle(ThemeMode value) => switch (value) {
        ThemeMode.system => l10n.settingsThemeSystem,
        ThemeMode.light => l10n.settingsThemeLight,
        ThemeMode.dark => l10n.settingsThemeDark,
      };
      String languageTitle(AppLanguage value) =>
          value.nativeName ?? l10n.settingsLanguageSystem;
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SettingsGroup(
              title: l10n.settingsAppearance,
              children: [
                SettingsMenuRow<AppFontStyle>(
                  key: const Key('font-setting'),
                  label: l10n.settingsFont,
                  valueLabel: controller.font.label(l10n),
                  value: controller.font,
                  options: {
                    for (final value in AppFontStyle.values)
                      value: value.label(l10n),
                  },
                  onChanged: enabled ? controller.setFont : null,
                ),
                if (_glassSupported)
                  SettingsSwitchRow(
                    key: const Key('liquid-glass-setting'),
                    title: l10n.settingsLiquidGlass,
                    value: controller.liquidGlass,
                    onChanged: enabled ? controller.setLiquidGlass : null,
                  ),
                SettingsSwitchRow(
                  key: const Key('haptics-setting'),
                  title: l10n.settingsHaptics,
                  subtitle: l10n.settingsHapticsDetail,
                  value: controller.haptics,
                  onChanged: enabled
                      ? (value) {
                          // The one tap you feel is the one turning it on.
                          if (value) {
                            DjlHaptics.enabled = true;
                            DjlHaptics.selection();
                          }
                          controller.setHaptics(value);
                        }
                      : null,
                ),
                SettingsMenuRow<ThemeMode>(
                  key: const Key('theme-setting'),
                  label: l10n.settingsTheme,
                  valueLabel: themeTitle(controller.theme),
                  value: controller.theme,
                  options: {
                    for (final value in ThemeMode.values)
                      value: themeTitle(value),
                  },
                  onChanged: enabled ? controller.setTheme : null,
                ),
                SettingsMenuRow<AppLanguage>(
                  key: const Key('language-setting'),
                  label: l10n.settingsLanguage,
                  valueLabel: languageTitle(controller.language),
                  value: controller.language,
                  options: {
                    for (final value in AppLanguage.values)
                      // Like the desktop, release builds offer only reviewed
                      // translations (and whatever is already chosen).
                      if (!kReleaseMode ||
                          value.reviewed ||
                          value == controller.language)
                        value: languageTitle(value),
                  },
                  onChanged: enabled ? controller.setLanguage : null,
                ),
              ],
            ),
            ?widget.taskStatus,
            if (widget.cloudPreferences) ...[
              SettingsGroup(
                title: l10n.settingsNotifications,
                footer: l10n.settingsInAppAlertsFooter,
                children: [
                  SettingsSwitchRow(
                    title: l10n.settingsInAppAlerts,
                    value: controller.inAppAlerts,
                    onChanged: enabled ? controller.setInAppAlerts : null,
                  ),
                ],
              ),
              SettingsGroup(
                title: l10n.settingsVoice,
                footer: l10n.settingsVoiceFooter,
                children: [
                  SettingsSwitchRow(
                    title: l10n.settingsSpeakReplies,
                    value: controller.spokenReplies,
                    onChanged: enabled ? controller.setSpokenReplies : null,
                  ),
                ],
              ),
            ],
            if (controller.error != null)
              Padding(
                padding: const EdgeInsets.symmetric(
                  vertical: 8,
                  horizontal: 16,
                ),
                child: Semantics(
                  liveRegion: true,
                  child: Text(
                    controller.error!,
                    style: TextStyle(color: scheme.error),
                  ),
                ),
              ),
            if (!controller.ready && controller.error != null)
              Align(
                child: DjlGlassPillButton(
                  compact: true,
                  label: l10n.settingsRetryReading,
                  onPressed: controller.saving ? null : controller.load,
                ),
              ),
            if (controller.saving) const LinearProgressIndicator(),
          ],
        ),
      );
    },
  );
}
