import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_overview.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_thread_time.dart';

void main() {
  test('thread time reads seconds, milliseconds and ISO strings', () {
    final expected = DateTime.utc(2026, 11, 26, 9, 41).toLocal();
    final seconds = expected.millisecondsSinceEpoch ~/ 1000;
    expect(desktopThreadTime({'id': 'a', 'updatedAt': seconds}), expected);
    expect(
      desktopThreadTime({
        'id': 'b',
        'updatedAt': expected.millisecondsSinceEpoch,
      }),
      expected,
    );
    expect(
      desktopThreadTime({
        'id': 'c',
        'createdAt': expected.toUtc().toIso8601String(),
      }),
      expected,
    );
    expect(desktopThreadTime({'id': 'd'}), isNull);
  });

  testWidgets('labels read as time today, weekday this week, date before', (
    tester,
  ) async {
    late BuildContext context;
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('en'),
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        supportedLocales: const [Locale('en')],
        home: Builder(
          builder: (c) {
            context = c;
            return const SizedBox();
          },
        ),
      ),
    );
    final now = DateTime(2026, 11, 26, 18);
    String label(DateTime time) =>
        desktopThreadTimeLabel(context, time, now: now);
    // intl versions differ on the space before AM.
    expect(
      label(DateTime(2026, 11, 26, 9, 41)),
      matches(RegExp('^9:41[ \\u202f]AM\$')),
    );
    expect(label(DateTime(2026, 11, 24, 12)), 'Tue');
    expect(label(DateTime(2026, 11, 2, 12)), 'Nov 2');
    expect(label(DateTime(2025, 3, 4, 12)), 'Mar 4, 2025');
  });
}
