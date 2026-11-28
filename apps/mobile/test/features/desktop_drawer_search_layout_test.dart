import '../support/native_text_search.dart'
    show useAsciiNativeSearch, clearNativeSearchFixture;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/pairing/presentation/pairing_page.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart'
    show DraftTransport, draftDesktop, finishDraft;

void main() {
  setUp(useAsciiNativeSearch);
  tearDown(clearNativeSearchFixture);
  setUp(() => SharedPreferences.setMockInitialValues({}));

  for (final reduceMotion in [false, true]) {
    testWidgets('drawer search pushes the list down and gives the space back '
        '(reduce motion: $reduceMotion)', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(402, 874);
      addTearDown(tester.view.reset);
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote);
      await tester.pumpWidget(
        MaterialApp(
          theme: djlTheme(Brightness.light),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(
              context,
            ).copyWith(disableAnimations: reduceMotion),
            child: child!,
          ),
          home: PairingPage(controller: desktop),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Open navigation'));
      await tester.pumpAndSettle();

      final newChat = find.byKey(const Key('navigation.newChat'));
      final resting = tester.getRect(newChat);

      await tester.tap(find.byTooltip('Search chats'));
      // Every frame of the opening: the field never covers New chat.
      for (var i = 0; i < 20; i++) {
        await tester.pump(const Duration(milliseconds: 16));
        final field = find.byKey(const Key('navigation.search'));
        if (field.evaluate().isEmpty) continue;
        // What is visible: the growing search area clips the pill, so
        // measure the area while it animates and the pill otherwise.
        final area = find.ancestor(
          of: field,
          matching: find.byType(AnimatedSize),
        );
        final visible = tester.getRect(
          area.evaluate().isNotEmpty
              ? area.first
              : find
                    .ancestor(
                      of: field,
                      matching: find.byType(AnimatedContainer),
                    )
                    .first,
        );
        if (area.evaluate().isNotEmpty) {
          expect(
            tester.widget<AnimatedSize>(area.first).clipBehavior,
            isNot(Clip.none),
          );
        }
        expect(
          visible.bottom,
          lessThanOrEqualTo(tester.getRect(newChat).top + .5),
          reason: 'Search overlaps New chat at frame $i',
        );
      }
      await tester.pumpAndSettle();
      final open = tester.getRect(newChat);
      expect(open.top, greaterThan(resting.top + 30));
      expect(tester.takeException(), isNull);

      await tester.tap(find.byTooltip('Close search'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('navigation.search')), findsNothing);
      // No empty gap is left where the field was.
      expect(tester.getRect(newChat).top, closeTo(resting.top, .5));
      expect(tester.takeException(), isNull);
      await finishDraft(tester, desktop);
    });
  }
}
