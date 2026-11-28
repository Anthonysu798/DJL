import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:liquid_glass_widgets/liquid_glass_widgets.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/presentation/djl_glass.dart';
import 'package:djl_mobile/features/chat/presentation/chat_controller.dart';
import 'package:djl_mobile/features/chat/presentation/chat_page.dart';
import 'cloud_composer_draft_page_test.dart' show DraftPageFixture;
import 'cloud_composer_draft_store_test.dart' show DraftCredentials;
import 'voice_controller_test.dart' show TestVoice;

void main() {
  testWidgets(
    'The source glass preference reaches the composer without losing its draft or controls',
    (tester) async {
      final fixture = DraftPageFixture(DraftCredentials());
      final chat = ChatController(fixture.repository, accountScope: 'u:o');
      final page = ChatPage(controller: chat, voiceDriver: TestVoice());
      addTearDown(() async {
        await tester.pumpWidget(const SizedBox.shrink());
        fixture.client.close();
      });
      final surface = find.ancestor(
        of: find.byKey(const Key('composer')),
        matching: find.byType(DjlGlassSurface),
      );
      final glass = find.descendant(
        of: surface,
        matching: find.byType(GlassContainer),
      );
      Future<void> show(bool liquidGlass) async {
        await tester.pumpWidget(
          MaterialApp(
            theme: djlTheme(Brightness.light, liquidGlass: liquidGlass),
            home: page,
          ),
        );
        await tester.pumpAndSettle();
      }

      await show(true);
      expect(surface, findsOneWidget);
      expect(tester.widget<DjlGlassSurface>(surface).radius, 26);
      expect(glass, findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('composer')),
        'Owned unsent draft',
      );
      await tester.pumpAndSettle();
      final editor = tester.state(
        find.descendant(
          of: find.byKey(const Key('composer')),
          matching: find.byType(EditableText),
        ),
      );
      await show(false);
      expect(glass, findsNothing);
      expect(find.text('Owned unsent draft'), findsOneWidget);
      expect(
        tester.state(
          find.descendant(
            of: find.byKey(const Key('composer')),
            matching: find.byType(EditableText),
          ),
        ),
        same(editor),
      );
      await tester.tap(find.byTooltip('Task mode'));
      await tester.pumpAndSettle();
      expect(chat.mode, 'task');
      expect(find.text('Owned unsent draft'), findsOneWidget);
      await show(true);
      expect(glass, findsOneWidget);
      expect(find.text('Owned unsent draft'), findsOneWidget);
      expect(fixture.posts, 0);
      expect(tester.takeException(), isNull);
    },
    variant: TargetPlatformVariant.only(TargetPlatform.iOS),
  );
}
