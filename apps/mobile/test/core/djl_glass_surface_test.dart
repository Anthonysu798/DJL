import 'dart:async';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/presentation/djl_glass.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_thread_pin_menu.dart';

Finder glassOf(Finder surface) => find.descendant(
  of: surface,
  matching: find.byType(GlassContainer),
  skipOffstage: false,
);

final mobile = TargetPlatformVariant({
  TargetPlatform.iOS,
  TargetPlatform.android,
});

void main() {
  testWidgets('context dismissal returns to the same glass-backed draft', (
    tester,
  ) async {
    final input = TextEditingController(text: 'Retained context draft');
    addTearDown(input.dispose);
    final base = find.byKey(const Key('base-surface'));
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        home: Scaffold(
          body: Column(
            children: [
              SizedBox(
                width: 260,
                height: 60,
                child: DjlGlassSurface(
                  key: const Key('base-surface'),
                  child: TextField(controller: input),
                ),
              ),
              Builder(
                builder: (context) => TextButton(
                  onPressed: () => unawaited(
                    showDesktopThreadPinMenu(
                      context,
                      const Rect.fromLTWH(10, 200, 260, 50),
                      pinned: false,
                      preview: const ColoredBox(color: Colors.white),
                    ),
                  ),
                  child: const Text('Open context'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final editor = tester.state(find.byType(EditableText));
    expect(glassOf(base), findsOneWidget);
    await tester.tap(find.text('Open context'));
    await tester.pumpAndSettle();
    final menu = find.ancestor(
      of: find.byKey(const Key('navigation.pin-menu')),
      matching: find.byType(DjlGlassSurface),
    );
    expect(glassOf(menu), findsOneWidget);
    expect(
      glassOf(base),
      findsOneWidget,
      reason: 'The covered surface keeps its glass behind the menu.',
    );
    await tester.binding.handlePopRoute();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    expect(find.byKey(const Key('navigation.context-preview')), findsOneWidget);
    expect(tester.state(find.byType(EditableText)), same(editor));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('navigation.pin-menu')), findsNothing);
    expect(glassOf(base), findsOneWidget);
    expect(tester.state(find.byType(EditableText)), same(editor));
    expect(input.text, 'Retained context draft');
    expect(tester.takeException(), isNull);
  }, variant: mobile);

  testWidgets(
    'a covering sheet leaves the route under it painted and its child intact',
    (tester) async {
      final navigator = GlobalKey<NavigatorState>();
      final input = TextEditingController(text: 'Retained draft');
      addTearDown(input.dispose);
      final base = find.byKey(const Key('base-surface'));
      await tester.pumpWidget(
        MaterialApp(
          navigatorKey: navigator,
          theme: djlTheme(Brightness.light),
          home: Scaffold(
            body: DjlGlassSurface(
              key: const Key('base-surface'),
              child: TextField(controller: input),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final editable = tester.state(find.byType(EditableText));
      expect(glassOf(base), findsOneWidget);
      unawaited(
        showModalBottomSheet<void>(
          context: tester.element(base),
          builder: (_) => const SizedBox(
            height: 200,
            child: DjlGlassSurface(
              key: Key('sheet-surface'),
              child: Text('Visible sheet'),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Visible sheet'), findsOneWidget);
      expect(glassOf(find.byKey(const Key('sheet-surface'))), findsOneWidget);
      expect(
        glassOf(base),
        findsOneWidget,
        reason: 'The covered route still draws its glass under the sheet.',
      );
      expect(tester.state(find.byType(EditableText)), same(editable));
      navigator.currentState!.pop();
      await tester.pumpAndSettle();
      expect(find.text('Visible sheet'), findsNothing);
      expect(glassOf(base), findsOneWidget);
      expect(tester.state(find.byType(EditableText)), same(editable));
      expect(input.text, 'Retained draft');
      expect(tester.takeException(), isNull);
    },
    variant: mobile,
  );

  testWidgets(
    'a focused field keeps its editor, selection and keyboard across glass, '
    'theme, size and inset changes',
    (tester) async {
      addTearDown(tester.view.reset);
      addTearDown(
        tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
      );
      final input = TextEditingController(text: 'Retained local draft');
      addTearDown(input.dispose);
      var glass = true;
      var brightness = Brightness.light;
      var height = 72.0;
      late StateSetter update;
      final surface = find.byType(DjlGlassSurface);
      await tester.pumpWidget(
        StatefulBuilder(
          builder: (context, setState) {
            update = setState;
            return MaterialApp(
              theme: djlTheme(brightness, liquidGlass: glass),
              home: Scaffold(
                body: Center(
                  child: SizedBox(
                    width: 260,
                    height: height,
                    child: DjlGlassSurface(
                      child: TextField(controller: input, maxLines: null),
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      );
      await tester.pumpAndSettle();
      expect(glassOf(surface), findsOneWidget);
      await tester.tap(find.byType(TextField));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byType(TextField),
        'Still owned after glass change',
      );
      input.selection = const TextSelection(baseOffset: 6, extentOffset: 11);
      await tester.pump();
      final editor = tester.state<EditableTextState>(find.byType(EditableText));
      final focus = tester
          .widget<EditableText>(find.byType(EditableText))
          .focusNode;
      expect(focus.hasFocus, isTrue);
      tester.testTextInput.log.clear();

      Future<void> expectRetained(String change) async {
        await tester.pumpAndSettle();
        expect(
          tester.state(find.byType(EditableText)),
          same(editor),
          reason: '$change must not rebuild the field.',
        );
        expect(focus.hasFocus, isTrue, reason: change);
        expect(tester.testTextInput.hasAnyClients, isTrue, reason: change);
        expect(input.text, 'Still owned after glass change', reason: change);
        expect(
          input.selection,
          const TextSelection(baseOffset: 6, extentOffset: 11),
          reason: change,
        );
        expect(
          tester.testTextInput.log.map((call) => call.method),
          isNot(contains('TextInput.clearClient')),
          reason: '$change must not drop the IME connection.',
        );
      }

      update(() => glass = false);
      await expectRetained('Turning Liquid Glass off');
      expect(glassOf(surface), findsNothing);
      update(() => glass = true);
      await expectRetained('Turning Liquid Glass on');
      expect(glassOf(surface), findsOneWidget);
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(highContrast: true);
      await expectRetained('High contrast');
      expect(glassOf(surface), findsNothing);
      tester.platformDispatcher.clearAccessibilityFeaturesTestValue();
      await expectRetained('Leaving high contrast');
      expect(glassOf(surface), findsOneWidget);
      update(() => brightness = Brightness.dark);
      await expectRetained('Switching to dark');
      expect(glassOf(surface), findsOneWidget);
      update(() => height = 140);
      await expectRetained('Growing the surface');
      tester.view.physicalSize = const Size(1170, 2532);
      tester.view.devicePixelRatio = 3;
      await expectRetained('Resizing the viewport');
      tester.view.viewInsets = const FakeViewPadding(bottom: 900);
      await expectRetained('Showing the keyboard inset');
      tester.view.resetViewInsets();
      await expectRetained('Hiding the keyboard inset');
      expect(glassOf(surface), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
    variant: mobile,
  );

  for (final brightness in Brightness.values) {
    for (final highContrast in [false, true]) {
      testWidgets(
        'Solid material without glass (${highContrast ? 'high contrast' : 'setting off'}) '
        'stays visible against the $brightness page',
        (tester) async {
          addTearDown(
            tester.platformDispatcher.clearAccessibilityFeaturesTestValue,
          );
          if (highContrast) {
            tester.platformDispatcher.accessibilityFeaturesTestValue =
                const FakeAccessibilityFeatures(highContrast: true);
          }
          final key = GlobalKey();
          final light = brightness == Brightness.light;
          await tester.pumpWidget(
            MaterialApp(
              theme: djlTheme(brightness, liquidGlass: highContrast),
              home: Center(
                child: RepaintBoundary(
                  key: key,
                  child: ColoredBox(
                    color: light ? Colors.white : Colors.black,
                    child: const SizedBox(
                      width: 200,
                      height: 100,
                      child: Center(
                        child: DjlGlassSurface(
                          child: SizedBox(width: 160, height: 60),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();
          expect(glassOf(find.byType(DjlGlassSurface)), findsNothing);
          final boundary =
              key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
          final pixels = await tester.runAsync(() async {
            final image = await boundary.toImage(pixelRatio: 1);
            try {
              return await image.toByteData(format: ui.ImageByteFormat.rawRgba);
            } finally {
              image.dispose();
            }
          });
          int red(int x, int y) => pixels!.getUint8((y * 200 + x) * 4);
          final page = red(4, 4);
          final center = red(100, 50);
          // The hairline on the surface's left edge, at x = 20.
          final rim = [for (var x = 18; x <= 22; x++) red(x, 50)];
          if (light) {
            expect(page, 255);
            expect(center, 255, reason: 'Light paper is opaque white.');
            expect(rim.reduce((a, b) => a < b ? a : b), lessThan(245));
          } else {
            expect(page, 0);
            expect(center, greaterThan(8), reason: 'Dark paper is raised.');
            expect(rim.reduce((a, b) => a > b ? a : b), greaterThan(center));
          }
          expect(tester.takeException(), isNull);
        },
        variant: mobile,
      );
    }
  }
}
