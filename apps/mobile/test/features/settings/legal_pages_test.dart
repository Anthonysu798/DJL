import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/settings/domain/legal_fill.dart';
import 'package:djl_mobile/features/settings/presentation/legal_pages.dart';
import 'package:djl_mobile/l10n/app_language.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> showPage(
  WidgetTester tester,
  Widget page, {
  Brightness brightness = Brightness.light,
  double scale = 1,
  Locale? locale,
}) async {
  tester.view.physicalSize = const Size(320, 700);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(brightness),
      locale: locale,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(
          context,
        ).copyWith(textScaler: TextScaler.linear(scale)),
        child: child!,
      ),
      home: page,
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> expectReachable(WidgetTester tester, Finder finder) async {
  await tester.scrollUntilVisible(finder, 200, maxScrolls: 300);
  expect(finder, findsWidgets);
}

void main() {
  final en = lookupAppLocalizations(const Locale('en'));
  final privacyTitles = [
    en.legalPrivacyScopeTitle,
    en.legalPrivacyComputerTitle,
    en.legalPrivacyRelayTitle,
    en.legalPrivacyNotificationsTitle,
    en.legalPrivacyCloudTitle,
    en.legalPrivacyReviewTitle,
    en.legalPrivacySharingTitle,
    en.legalPrivacyReportsTitle,
    en.legalPrivacyRetentionTitle,
    en.legalPrivacyChoicesTitle,
    en.legalPrivacyChildrenTitle,
    en.legalPrivacyChangesTitle,
  ];
  final termsTitles = [
    en.legalTermsScopeTitle,
    en.legalTermsAgentsTitle,
    en.legalTermsRelayTitle,
    en.legalTermsAccountTitle,
    en.legalTermsContentTitle,
    en.legalTermsBillingTitle,
    en.legalTermsClosureTitle,
    en.legalTermsDisputesTitle,
    en.legalTermsChangesTitle,
  ];
  final pages = <String, (Widget, List<String>, List<String>)>{
    'Privacy Policy': (
      const PrivacyPolicyPage(),
      privacyTitles,
      [
        LegalFill.effectiveDate,
        LegalFill.operatorName,
        LegalFill.operatorAddress,
        LegalFill.relayHosting,
        LegalFill.humanReviewAndTraining,
        LegalFill.subprocessors,
        LegalFill.processingCountries,
        LegalFill.retention,
        LegalFill.privacyRequests,
      ],
    ),
    'Terms of Use': (
      const TermsOfUsePage(),
      termsTitles,
      [
        LegalFill.effectiveDate,
        LegalFill.operatorName,
        LegalFill.operatorAddress,
        LegalFill.billingTerms,
        LegalFill.governingLaw,
      ],
    ),
  };

  for (final MapEntry(key: name, value: (page, titles, fills))
      in pages.entries) {
    for (final brightness in Brightness.values) {
      for (final scale in [1.0, 2.2]) {
        testWidgets('$name shows every section in $brightness/$scale', (
          tester,
        ) async {
          await showPage(tester, page, brightness: brightness, scale: scale);
          for (final title in titles) {
            await expectReachable(tester, find.text(title));
          }
          expect(tester.takeException(), isNull);
        });
      }
    }

    testWidgets('$name shows each fill-in value verbatim', (tester) async {
      await showPage(tester, page);
      for (final value in fills) {
        final finder = find.textContaining(value, findRichText: true);
        await tester.scrollUntilVisible(finder, 200, maxScrolls: 300);
        expect(finder, findsWidgets);
      }
      await tester.dragUntilVisible(
        find.text(titles.last),
        find.byType(Scrollable).first,
        const Offset(0, -300),
      );
      expect(find.textContaining('{', findRichText: true), findsNothing);
    });

    testWidgets('$name renders in zh-Hans and zh-Hant', (tester) async {
      final texts = <String>[];
      for (final language in [AppLanguage.zhHans, AppLanguage.zhHant]) {
        await showPage(tester, page, locale: language.locale);
        final l10n = lookupAppLocalizations(language.locale!);
        final title = name == 'Privacy Policy'
            ? l10n.legalPrivacyScopeTitle
            : l10n.legalTermsScopeTitle;
        await expectReachable(tester, find.text(title));
        texts.add(title);
      }
      expect(texts.first, isNot(texts.last));
      expect(texts.first, isNot(en.legalPrivacyScopeTitle));
    });
  }
}
