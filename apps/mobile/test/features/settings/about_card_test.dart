import 'dart:io';

import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/settings/presentation/about_djl_page.dart';
import 'package:djl_mobile/features/settings/presentation/legal_pages.dart';
import 'package:djl_mobile/features/settings/presentation/support_page.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final en = lookupAppLocalizations(const Locale('en'));
  testWidgets('About rows open the in-app pages', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        home: const Scaffold(
          body: SingleChildScrollView(child: LocalAboutCard()),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final rows = <String, Type>{
      en.settingsHowDjlWorks: AboutDjlPage,
      en.settingsChatSupport: SupportPage,
      en.settingsPrivacyPolicy: PrivacyPolicyPage,
      en.settingsTermsOfUse: TermsOfUsePage,
    };
    for (final MapEntry(key: title, value: page) in rows.entries) {
      await tester.tap(find.text(title));
      await tester.pumpAndSettle();
      expect(find.byType(page), findsOneWidget);
      await tester.pageBack();
      await tester.pumpAndSettle();
    }
  });

  test('About card no longer links to slcor.com', () {
    final source = File(
      'lib/features/settings/presentation/about_djl_page.dart',
    ).readAsStringSync();
    expect(source, isNot(contains('slcor.com')));
  });
}
