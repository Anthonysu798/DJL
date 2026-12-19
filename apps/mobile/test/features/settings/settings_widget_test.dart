import 'dart:async';
import 'dart:ui' show Tristate;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:djl_mobile/features/settings/presentation/local_settings_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import '../desktop_subagents_test.dart' show SubagentTransport;
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/settings/domain/appearance.dart';
import 'package:djl_mobile/features/settings/presentation/settings_controller.dart';
import 'package:djl_mobile/features/settings/presentation/settings_controls.dart';
import 'package:djl_mobile/features/settings/presentation/privacy_shield.dart';
import 'package:djl_mobile/features/settings/presentation/app_lock_controller.dart';
import 'settings_controller_test.dart' show MemorySettingsStore;
import 'app_lock_controller_test.dart' show FakeOwnerAuth;

class PendingSettingsStore extends MemorySettingsStore {
  final gate = Completer<void>();
  final writes = <(String, Object?)>[];
  @override
  Future<void> write(String key, Object? value) async {
    writes.add((key, value));
    await gate.future;
    return super.write(key, value);
  }
}

void main() {
  test('DJL dark is grayscale; light surfaces are pure white, never gray', () {
    final dark = djlTheme(Brightness.dark).colorScheme;
    for (final color in [
      dark.primary,
      dark.secondaryContainer,
      dark.tertiaryContainer,
      dark.surfaceContainerLow,
      dark.surfaceContainerHigh,
      dark.onSurfaceVariant,
      dark.inverseSurface,
    ]) {
      expect(color.r, color.g);
      expect(color.g, color.b);
    }
    final light = djlTheme(Brightness.light).colorScheme;
    const white = Color(0xffffffff);
    expect(light.surface, white);
    expect(light.surfaceContainerLowest, white);
    expect(light.surfaceContainerLow, white);
    expect(light.surfaceContainer, white);
    // Selected and pressed fills are a soft neutral grey: black and white.
    for (final color in [
      light.secondaryContainer,
      light.tertiaryContainer,
      light.surfaceContainerHigh,
    ]) {
      expect(color, const Color(0xfff2f2f2));
    }
  });

  for (final (platform, brightness) in [
    (TargetPlatform.android, Brightness.dark),
    (TargetPlatform.android, Brightness.light),
    (TargetPlatform.iOS, Brightness.dark),
  ]) {
    testWidgets(
      'app authentication controls are absent on ${platform.name} ${brightness.name}',
      (tester) async {
        final store = MemorySettingsStore()
          ..values[SettingsController.lockKey] = true;
        final settings = SettingsController(store);
        await settings.load();
        await tester.pumpWidget(
          MaterialApp(
            theme: djlTheme(brightness).copyWith(platform: platform),
            home: Scaffold(
              body: SingleChildScrollView(
                child: SettingsControls(controller: settings),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text('App lock'), findsNothing);
        expect(find.text('Security'), findsNothing);
        expect(find.textContaining('Require Face ID'), findsNothing);
        expect(store.values[SettingsController.lockKey], isTrue);
        await tester.pumpWidget(const SizedBox());
        settings.dispose();
      },
    );
  }
  testWidgets(
    'loading and saving settings never expose an authentication toggle',
    (tester) async {
      final store = PendingSettingsStore();
      final settings = SettingsController(store);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: SettingsControls(controller: settings),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('App lock'), findsNothing);
      expect(store.writes, isEmpty);
      await settings.load();
      final saving = settings.setTheme(ThemeMode.dark);
      await tester.pump();
      expect(settings.saving, isTrue);
      expect(find.text('App lock'), findsNothing);
      store.gate.complete();
      await saving;
      await tester.pumpAndSettle();
      expect(store.writes, [('djl.appearance.mode', 'dark')]);
      await tester.pumpWidget(const SizedBox());
      settings.dispose();
    },
  );
  testWidgets(
    'persisted appearance controls rebuild themes and retain large ambient text scaling',
    (tester) async {
      final store = MemorySettingsStore()
        ..values.addAll({
          'djl.appearance.mode': 'dark',
          'codex.appFontStyle': 'geistMono',
        });
      final settings = SettingsController(store);
      await settings.load();
      await tester.pumpWidget(
        ListenableBuilder(
          listenable: settings,
          builder: (_, _) => MaterialApp(
            theme: djlTheme(Brightness.light, font: settings.font),
            darkTheme: djlTheme(Brightness.dark, font: settings.font),
            themeMode: settings.theme,
            builder: (context, child) => MediaQuery(
              data: MediaQuery.of(context).copyWith(
                textScaler: TextScaler.linear(2),
                disableAnimations: true,
              ),
              child: child!,
            ),
            home: Scaffold(
              body: SingleChildScrollView(
                child: SettingsControls(controller: settings),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final context = tester.element(find.text('Appearance'));
      expect(Theme.of(context).brightness, Brightness.dark);
      expect(Theme.of(context).textTheme.bodyMedium?.fontFamily, 'GeistMono');
      expect(MediaQuery.textScalerOf(context).scale(10), 20);
      expect(MediaQuery.disableAnimationsOf(context), true);
      expect(find.byKey(const Key('bubble-setting')), findsNothing);
      final font = find.byKey(const Key('font-setting'));
      await tester.ensureVisible(font);
      await tester.tap(font);
      await tester.pumpAndSettle();
      await tester.tap(find.text('JetBrains Mono').last);
      await tester.pumpAndSettle();
      expect(
        Theme.of(context).textTheme.bodyMedium?.fontFamily,
        'JetBrainsMono',
      );
      final theme = find.byKey(const Key('theme-setting'));
      await tester.ensureVisible(theme);
      await tester.tap(theme);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Light').last);
      await tester.pumpAndSettle();
      expect(Theme.of(context).brightness, Brightness.light);
      expect(tester.takeException(), isNull);
    },
  );
  testWidgets(
    'anchored menus cancel without writes and failed appearance saves retain selection',
    (tester) async {
      final store = MemorySettingsStore();
      final settings = SettingsController(store);
      await settings.load();
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: SettingsControls(controller: settings),
            ),
          ),
        ),
      );
      await tester.tap(find.byKey(const Key('font-setting')));
      await tester.pumpAndSettle();
      expect(find.text('JetBrains Mono'), findsOneWidget);
      await tester.binding.handlePopRoute();
      await tester.pumpAndSettle();
      expect(store.values, isEmpty);
      expect(find.text('JetBrains Mono'), findsNothing);
      store.failWrite = true;
      await tester.tap(find.byKey(const Key('font-setting')));
      await tester.pumpAndSettle();
      // Geist is the default face, so the failed save picks Geist Mono.
      await tester.tap(find.text('Geist Mono'));
      await tester.pumpAndSettle();
      expect(settings.font, AppFontStyle.geist);
      expect(settings.error, isNotNull);
      store.failWrite = false;
      await tester.tap(find.byKey(const Key('font-setting')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Geist Mono'));
      await tester.pumpAndSettle();
      expect(store.values['codex.appFontStyle'], 'geistMono');
      expect(settings.error, isNull);
      settings.dispose();
    },
  );
  testWidgets('keyboard opens and cancels a focused font menu without saving', (
    tester,
  ) async {
    final settings = SettingsController(MemorySettingsStore());
    await settings.load();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: SettingsControls(controller: settings),
          ),
        ),
      ),
    );
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(find.text('JetBrains Mono'), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('JetBrains Mono'), findsNothing);
    expect((settings.store as MemorySettingsStore).values, isEmpty);
    settings.dispose();
  });
  testWidgets('pending saves disable appearance menus and announce progress', (
    tester,
  ) async {
    final store = PendingSettingsStore(), semantics = tester.ensureSemantics();
    final settings = SettingsController(store);
    await settings.load();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: SettingsControls(controller: settings),
          ),
        ),
      ),
    );
    final saving = settings.setFont(AppFontStyle.geist);
    await tester.pump();
    final font = find.byKey(const Key('font-setting'));
    expect(
      tester.getSemantics(font).getSemanticsData().flagsCollection.isEnabled,
      Tristate.isFalse,
    );
    expect(find.byType(LinearProgressIndicator), findsOneWidget);
    await tester.tap(font);
    await tester.pump();
    expect(find.text('JetBrains Mono'), findsNothing);
    store.gate.complete();
    await saving;
    await tester.pumpAndSettle();
    expect(settings.font, AppFontStyle.geist);
    expect(find.byType(LinearProgressIndicator), findsNothing);
    semantics.dispose();
    settings.dispose();
  });
  for (final font in [AppFontStyle.system, AppFontStyle.geist]) {
    testWidgets(
      'local cover large text reaches last device action with unclipped separate header using ${font.name}',
      (tester) async {
        tester.view.physicalSize = const Size(360, 320);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final settings = SettingsController(MemorySettingsStore());
        await settings.load();
        final transport = SubagentTransport();
        final desktop = DesktopController(
          transport.pairings,
          connection: transport,
        );
        if (font == AppFontStyle.geist) {
          await (FontLoader('Geist')
                ..addFont(rootBundle.load('assets/fonts/Geist-Regular.ttf'))
                ..addFont(rootBundle.load('assets/fonts/Geist-Bold.ttf')))
              .load();
        }
        var macs = 0;
        await tester.pumpWidget(
          MaterialApp(
            theme: djlTheme(Brightness.light, font: font),
            builder: (context, child) => MediaQuery(
              data: MediaQuery.of(context).copyWith(
                textScaler: TextScaler.linear(2.2),
                disableAnimations: true,
              ),
              child: child!,
            ),
            home: LocalSettingsPage(
              controller: settings,
              desktop: desktop,
              signedIn: false,
              onCloud: () {},
              taskStatus: const Text('Task status unavailable on this device'),
              onMyMacs: () => macs++,
            ),
          ),
        );
        await tester.pumpAndSettle();
        await tester.ensureVisible(find.text('My computers'));
        await tester.pumpAndSettle();
        await tester.tap(find.text('My computers'));
        expect(macs, 1);
        expect(find.text('SSH terminals'), findsNothing);
        await tester.drag(find.byType(CustomScrollView), const Offset(0, 4000));
        await tester.pumpAndSettle();
        expect(tester.widget<Text>(find.text('Settings')).style?.fontSize, 28);
        final back = find.byKey(const Key('settings.back'));
        expect(back.hitTestable(), findsOneWidget);
        expect(
          tester.getRect(find.text('Settings')).overlaps(tester.getRect(back)),
          isFalse,
          reason: 'The scaled title must sit below the back button.',
        );
        expect(
          MediaQuery.textScalerOf(
            tester.element(find.text('Settings')),
          ).scale(10),
          22,
        );
        if (font == AppFontStyle.geist) {
          expect(
            tester.widget<Text>(find.text('Settings')).style?.fontFamily,
            'Geist',
          );
        }
        expect(tester.takeException(), isNull);
        await tester.pumpWidget(const SizedBox.shrink());
        desktop.dispose();
        settings.dispose();
      },
    );
  }
  testWidgets('the New chats row saves Work or Code for Ask DJL', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(402, 874);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final store = MemorySettingsStore();
    final settings = SettingsController(store);
    await settings.load();
    expect(settings.newChatsInCode, isTrue);
    final transport = SubagentTransport();
    final desktop = DesktopController(
      transport.pairings,
      connection: transport,
    );
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        home: LocalSettingsPage(
          controller: settings,
          desktop: desktop,
          signedIn: false,
          onCloud: () {},
          taskStatus: const SizedBox.shrink(),
          onMyMacs: () {},
        ),
      ),
    );
    await tester.pumpAndSettle();
    final row = find.byKey(const Key('new-chat-mode-setting'));
    await tester.ensureVisible(row);
    await tester.pumpAndSettle();
    expect(
      find.descendant(of: row, matching: find.text('Code')),
      findsOneWidget,
    );
    await tester.tap(row);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Work').last);
    await tester.pumpAndSettle();
    expect(settings.newChatsInCode, isFalse);
    expect(store.values[SettingsController.newChatsInCodeKey], isFalse);
    expect(
      find.descendant(of: row, matching: find.text('Work')),
      findsOneWidget,
    );
    // The choice outlives the app.
    final reloaded = SettingsController(store);
    await reloaded.load();
    expect(reloaded.newChatsInCode, isFalse);
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(const SizedBox.shrink());
    desktop.dispose();
    settings.dispose();
    reloaded.dispose();
  });
  testWidgets(
    'the app stays visible when inactive; a required unlock covers routes, modals, hit tests and semantics',
    (tester) async {
      final lock = AppLockController(FakeOwnerAuth());
      lock.initialize(enabled: true, hasProtectedContent: false);
      final navigator = GlobalKey<NavigatorState>();
      var taps = 0;
      await tester.pumpWidget(
        MaterialApp(
          navigatorKey: navigator,
          builder: (_, child) => PrivacyShield(controller: lock, child: child!),
          home: const Scaffold(body: Text('Private home')),
        ),
      );
      navigator.currentState!.push(
        MaterialPageRoute<void>(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () => showDialog<void>(
                context: context,
                builder: (_) => AlertDialog(
                  content: TextButton(
                    onPressed: () {
                      taps++;
                    },
                    child: const Text('Private modal action'),
                  ),
                ),
              ),
              child: const Text('Private route'),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Private route'));
      await tester.pumpAndSettle();
      final target = tester.getCenter(find.text('Private modal action'));
      final semantics = tester.ensureSemantics();
      expect(
        tester.getSemantics(find.byType(PrivacyShield)).toStringDeep(),
        contains('Private modal action'),
      );
      lock.lifecycle(AppLifecycleState.inactive);
      await tester.pumpAndSettle();
      expect(find.text('Private modal action'), findsOneWidget);
      expect(
        tester.getSemantics(find.byType(PrivacyShield)).toStringDeep(),
        contains('Private modal action'),
      );
      lock.lifecycle(AppLifecycleState.resumed);
      lock.setProtectedContent(true);
      lock.lock();
      await tester.pumpAndSettle();
      expect(find.text('DJL is locked'), findsOneWidget);
      expect(
        tester.getSemantics(find.byType(PrivacyShield)).toStringDeep(),
        isNot(contains('Private modal action')),
      );
      expect(
        tester.getSemantics(find.byType(PrivacyShield)).toStringDeep(),
        isNot(contains('Private route')),
      );
      await tester.tapAt(target);
      expect(taps, 0);
      await lock.authenticate();
      await tester.pumpAndSettle();
      await tester.tap(find.text('Private modal action'));
      expect(taps, 1);
      expect(tester.takeException(), isNull);
      semantics.dispose();
    },
  );
}
