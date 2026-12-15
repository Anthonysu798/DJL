import 'dart:async';
import 'dart:ui' as ui;
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/presentation/djl_glass.dart';
import 'package:djl_mobile/features/chat/domain/cloud_models.dart';
import 'package:djl_mobile/features/conversations/presentation/cloud_chat_actions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';
import 'package:flutter_test/flutter_test.dart';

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
  testWidgets(
    'the Cloud popup draws its own glass and returns to an intact background',
    (tester) async {
      await tester.pumpWidget(
        MaterialApp(
          theme: djlTheme(Brightness.light),
          home: Scaffold(
            body: Column(
              children: [
                const SizedBox(
                  width: 260,
                  height: 60,
                  child: DjlGlassSurface(
                    key: Key('background-surface'),
                    child: Text('Retained background'),
                  ),
                ),
                Builder(
                  builder: (context) => TextButton(
                    onPressed: () => unawaited(
                      showCloudChatActions(
                        context,
                        const Conversation(id: 'owned'),
                        const Rect.fromLTWH(10, 200, 260, 50),
                        preview: const SizedBox(width: 260, height: 50),
                      ),
                    ),
                    child: const Text('Open'),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final background = find.byKey(const Key('background-surface'));
      expect(glassOf(background), findsOneWidget);
      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();
      final surface = find.byKey(const Key('cloud-chat-actions'));
      final popup = find.ancestor(
        of: surface,
        matching: find.byType(DjlGlassSurface),
      );
      expect(glassOf(popup), findsOneWidget);
      expect(tester.widget<DjlGlassSurface>(popup).radius, 34);
      expect(
        find.descendant(of: surface, matching: find.byType(TextButton)),
        findsNWidgets(4),
      );
      expect(tester.widget<Material>(surface).color, Colors.transparent);
      expect(
        glassOf(background),
        findsOneWidget,
        reason: 'The covered background keeps its glass under the popup.',
      );
      await tester.binding.handlePopRoute();
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 60));
      expect(glassOf(popup), findsOneWidget);
      await tester.pumpAndSettle();
      expect(surface, findsNothing);
      expect(find.text('Retained background'), findsOneWidget);
      expect(glassOf(background), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
    variant: mobile,
  );

  for (final brightness in Brightness.values) {
    testWidgets(
      'Cloud glass shows its backdrop in dark and stays white in light ($brightness)',
      (tester) async {
        tester.view.physicalSize = const Size(402, 874);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final boundary = GlobalKey();
        final dark = brightness == Brightness.dark;
        await tester.pumpWidget(
          RepaintBoundary(
            key: boundary,
            child: MaterialApp(
              theme: djlTheme(brightness),
              home: Builder(
                builder: (context) => Scaffold(
                  body: Stack(
                    fit: StackFit.expand,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Expanded(
                            child: ColoredBox(
                              color: dark
                                  ? const Color(0xff404040)
                                  : Colors.white,
                            ),
                          ),
                          Expanded(
                            child: ColoredBox(
                              color: dark
                                  ? Colors.black
                                  : const Color(0xff808080),
                            ),
                          ),
                        ],
                      ),
                      Align(
                        alignment: Alignment.topLeft,
                        child: TextButton(
                          onPressed: () => unawaited(
                            showCloudChatActions(
                              context,
                              const Conversation(id: 'owned'),
                              const Rect.fromLTWH(10, 200, 260, 50),
                              preview: const SizedBox(width: 260, height: 50),
                            ),
                          ),
                          child: const Text('Open'),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.tap(find.text('Open'));
        await tester.pumpAndSettle();
        final popup = find.ancestor(
          of: find.byKey(const Key('cloud-chat-actions')),
          matching: find.byType(DjlGlassSurface),
        );
        expect(glassOf(popup), findsOneWidget);
        final rect = tester.getRect(
          find.byKey(const Key('cloud-chat-actions')),
        );
        final samples = await tester.runAsync(() async {
          final image =
              await (boundary.currentContext!.findRenderObject()
                      as RenderRepaintBoundary)
                  .toImage(pixelRatio: 1);
          try {
            final bytes = (await image.toByteData(
              format: ui.ImageByteFormat.rawRgba,
            ))!;
            int red(double x) => bytes.getUint8(
              ((rect.top + 22).floor() * image.width + x.floor()) * 4,
            );
            return [red(rect.left + 130), red(rect.left + 220)];
          } finally {
            image.dispose();
          }
        });
        final contrast = samples![0] - samples[1];
        expect(
          contrast,
          brightness == Brightness.light ? 0 : inInclusiveRange(3, 64),
          reason: brightness == Brightness.light
              ? 'Light menus are solid white: nothing behind them greys the panel.'
              : 'The menu glass is clear: the backdrop shows through, softened but not washed out.',
        );
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      },
      variant: mobile,
    );
  }
}
