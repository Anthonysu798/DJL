import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/settings/presentation/settings_group.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/settings/presentation/settings_controller.dart';
import 'package:djl_mobile/features/settings/presentation/settings_controls.dart';
import 'settings_controller_test.dart' show MemorySettingsStore;

Future<SettingsController> showControls(
  WidgetTester tester,
  MemorySettingsStore store,
) async {
  final settings = SettingsController(store);
  await settings.load();
  addTearDown(() async {
    await tester.pumpWidget(const SizedBox.shrink());
    settings.dispose();
  });
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      home: Scaffold(
        body: SingleChildScrollView(
          child: SettingsControls(controller: settings),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return settings;
}

final glassRow = find.widgetWithText(SettingsSwitchRow, 'Liquid Glass');

void main() {
  testWidgets(
    'Supported appearance defaults Liquid Glass on and saves only the source preference',
    (tester) async {
      final store = MemorySettingsStore();
      await showControls(tester, store);
      expect(glassRow, findsOneWidget);
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isTrue);
      await tester.tap(glassRow);
      await tester.pumpAndSettle();
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isFalse);
      expect(store.values, {'codex.useLiquidGlass': false});
      expect(tester.takeException(), isNull);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    'Stored glass choice survives a new controller and settings page',
    (tester) async {
      final store = MemorySettingsStore()
        ..values['codex.useLiquidGlass'] = false;
      await showControls(tester, store);
      expect(glassRow, findsOneWidget);
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isFalse);
      await tester.tap(glassRow);
      await tester.pumpAndSettle();
      expect(store.values['codex.useLiquidGlass'], isTrue);
      await tester.pumpWidget(const SizedBox.shrink());
      await showControls(tester, store);
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isTrue);
      expect(tester.takeException(), isNull);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    'Failed glass save preserves the current choice and supports a later retry',
    (tester) async {
      final store = MemorySettingsStore()..failWrite = true;
      await showControls(tester, store);
      expect(glassRow, findsOneWidget);
      await tester.tap(glassRow);
      await tester.pumpAndSettle();
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isTrue);
      expect(store.values, isEmpty);
      store.failWrite = false;
      await tester.tap(glassRow);
      await tester.pumpAndSettle();
      expect(store.values, {'codex.useLiquidGlass': false});
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isFalse);
      expect(tester.takeException(), isNull);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );

  testWidgets(
    'The Liquid Glass toggle is always offered on phones and round-trips its saved choice',
    (tester) async {
      final store = MemorySettingsStore()
        ..values['codex.useLiquidGlass'] = false;
      await showControls(tester, store);
      expect(glassRow, findsOneWidget);
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isFalse);
      await tester.tap(glassRow);
      await tester.pumpAndSettle();
      expect(store.values, {'codex.useLiquidGlass': true});
      await tester.tap(glassRow);
      await tester.pumpAndSettle();
      expect(store.values, {'codex.useLiquidGlass': false});
      await tester.pumpWidget(const SizedBox.shrink());
      await showControls(tester, store);
      expect(glassRow, findsOneWidget);
      expect(tester.widget<SettingsSwitchRow>(glassRow).value, isFalse);
      expect(tester.takeException(), isNull);
    },
    variant: TargetPlatformVariant({
      TargetPlatform.iOS,
      TargetPlatform.android,
    }),
  );
}
