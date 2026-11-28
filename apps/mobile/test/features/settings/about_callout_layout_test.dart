import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/settings/presentation/about_djl_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';

String plain(String md) => md.replaceAll('**', '').replaceAll('`', '');

double glyphHeight(WidgetTester tester, String text) => tester
    .renderObject<RenderParagraph>(find.text(text))
    .getBoxesForSelection(const TextSelection(baseOffset: 0, extentOffset: 1))
    .single
    .toRect()
    .height;

void main() {
  final en = lookupAppLocalizations(const Locale('en'));
  for (final brightness in Brightness.values) {
    testWidgets('About callouts render smaller than prose in $brightness', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(theme: djlTheme(brightness), home: const AboutDjlPage()),
      );
      await tester.pumpAndSettle();
      final prose = glyphHeight(tester, plain(en.aboutIntro));
      final callout = glyphHeight(tester, en.aboutIntroNote);
      // The Swift guide uses caption text for callouts and subheadline for prose.
      expect(callout, lessThan(prose * .9));
      expect(tester.takeException(), isNull);
    });
    testWidgets(
      'About headings do not restyle following prose in $brightness',
      (tester) async {
        await tester.pumpWidget(
          MaterialApp(theme: djlTheme(brightness), home: const AboutDjlPage()),
        );
        await tester.pumpAndSettle();
        expect(
          glyphHeight(tester, plain(en.aboutIntro)),
          closeTo(glyphHeight(tester, plain(en.aboutRouteNote)), .1),
        );
        expect(tester.takeException(), isNull);
      },
    );
  }
}
