import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'bots_page_test.dart' show mountList;
import 'fake_bots_link.dart';

/// Bots with long names, two-line taglines and status chips; the writer
/// wears a mascot.
FakeBotsLink crowded() => FakeBotsLink()
  ..bots.addAll([
    fakeBot(
      'r',
      'Research assistant',
      description: 'Finds and checks facts for you, always with sources.',
      status: 'waiting',
      pinned: true,
    ),
    fakeBot(
      'w',
      'Writer',
      description: 'Drafts and polishes posts, articles and documents.',
      status: 'failed',
      mascot: 'hedgehog',
    ),
    fakeBot('h', 'Helper', description: 'Everyday help', status: 'working'),
  ]);

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  for (final scale in [1.0, 1.5]) {
    group('320 pt wide, text ×$scale', () {
      testWidgets('the grid fits', (tester) async {
        await mountList(
          tester,
          crowded(),
          width: 320,
          height: 640,
          textScale: scale,
        );
        expect(tester.takeException(), isNull);
        expect(find.text('Writer'), findsOneWidget);
        expect(find.byKey(const Key('bots.mascot.hedgehog')), findsOneWidget);
        expect(find.byKey(const Key('bots.status.w')), findsOneWidget);
      });

      testWidgets('the sheet fits', (tester) async {
        await mountList(
          tester,
          crowded(),
          width: 320,
          height: 4000,
          textScale: scale,
        );
        await tester.tap(find.byKey(const Key('bots.more.w')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('bots.sheet')), findsOneWidget);
        expect(find.byKey(const Key('bots.sheet.speed')), findsOneWidget);
        expect(find.byKey(const Key('bots.sheet.mascots')), findsOneWidget);
        expect(
          find.byKey(const Key('bots.sheet.hero.mascot.hedgehog')),
          findsOneWidget,
        );
        expect(tester.takeException(), isNull);
      });

      testWidgets('the weekly New routine form fits in Spanish', (
        tester,
      ) async {
        final link = crowded();
        (link.detailsOf('w')['bot'] as Map)['permission'] = 'auto';
        await mountList(
          tester,
          link,
          width: 320,
          height: 4000,
          textScale: scale,
          locale: const Locale('es'),
        );
        await tester.tap(find.byKey(const Key('bots.more.w')));
        await tester.pumpAndSettle();
        await tester.scrollUntilVisible(
          find.byKey(const Key('bots.routines.new')),
          400,
          scrollable: find
              .descendant(
                of: find.byKey(const Key('bots.sheet')),
                matching: find.byType(Scrollable),
              )
              .first,
        );
        await tester.pumpAndSettle();
        await tester.tap(find.byKey(const Key('bots.routines.new')));
        await tester.pumpAndSettle();
        await tester.enterText(
          find.byKey(const Key('bots.routine.instruction')),
          'Resume las noticias',
        );
        await tester.tap(find.byKey(const Key('bots.routine.frequency')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Semanal').last);
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('bots.routine.day.0')), findsOneWidget);
        // The second-tap label is the longest the header holds.
        await tester.tap(find.byKey(const Key('bots.routine.create')));
        await tester.pumpAndSettle();
        expect(find.text('Crear de todos modos'), findsOneWidget);
        expect(tester.takeException(), isNull);
      });
    });
  }
}
