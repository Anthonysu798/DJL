import 'dart:convert';
import 'dart:io';

import 'package:djl_mobile/features/settings/domain/legal_fill.dart';
import 'package:djl_mobile/l10n/app_language.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

List<String> pageTexts(AppLocalizations l) => [
  l.aboutIntro,
  l.aboutRelayIntro,
  l.aboutCloudBody,
  l.legalPrivacyScopeBody,
  l.legalTermsBillingBody(LegalFill.billingTerms),
  l.supportIntro,
  l.settingsAboutFooter,
  l.hostConnectedFooter,
  l.chatUiEncryptedCaption,
];

Map<String, dynamic> arb(String name) =>
    jsonDecode(File('lib/l10n/app_$name.arb').readAsStringSync())
        as Map<String, dynamic>;

bool isPageKey(String key) =>
    key.startsWith('about') ||
    key.startsWith('legal') ||
    key.startsWith('support');

void main() {
  final en = lookupAppLocalizations(const Locale('en'));
  AppLocalizations of(AppLanguage language) =>
      lookupAppLocalizations(language.locale!);

  test('the encryption wording is precise', () {
    expect(
      en.settingsAboutFooter,
      'Chats with your paired computer are end-to-end encrypted. '
      'DJL Cloud chats are encrypted in transit and stored on DJL servers.',
    );
    expect(
      en.hostConnectedFooter,
      'Your chats reach DJL on your computer through the DJL relay, '
      'end-to-end encrypted. The relay cannot read them.',
    );
    expect(
      en.chatUiEncryptedCaption,
      'Chats with your computer are end-to-end encrypted',
    );
  });

  test(
    'ja, ko, es-419 and fr show the English About, legal and support text',
    () {
      for (final language in [
        AppLanguage.ja,
        AppLanguage.ko,
        AppLanguage.es419,
        AppLanguage.fr,
      ]) {
        expect(pageTexts(of(language)), pageTexts(en), reason: '$language');
      }
    },
  );

  test('zh-Hans and zh-Hant have their own text', () {
    final zh = pageTexts(of(AppLanguage.zhHans));
    final hant = pageTexts(of(AppLanguage.zhHant));
    final english = pageTexts(en);
    for (var i = 0; i < english.length; i++) {
      expect(zh[i], isNot(english[i]));
      expect(hant[i], isNot(zh[i]));
    }
  });

  test('no stale or partial About keys in the arb files', () {
    const stale = [
      'settingsAboutIntro',
      'settingsAboutStep1',
      'settingsAboutAppServerIntro',
      'settingsAboutGitIntro',
      'settingsAboutResilience',
      'settingsAboutDesktopRollout',
      'settingsAboutRouteLabel',
    ];
    const encryption = [
      'settingsAboutFooter',
      'hostConnectedFooter',
      'chatUiEncryptedCaption',
    ];
    for (final name in ['en', 'zh', 'zh_Hant', 'ja', 'ko', 'es', 'fr']) {
      final keys = arb(name).keys;
      for (final key in stale) {
        expect(keys, isNot(contains(key)), reason: '$name: $key');
      }
      if (['ja', 'ko', 'es', 'fr'].contains(name)) {
        expect(keys.where(isPageKey), isEmpty, reason: name);
        for (final key in encryption) {
          expect(keys, isNot(contains(key)), reason: '$name: $key');
        }
      }
    }
    final zh = arb('zh').keys.where(isPageKey).toSet();
    final hant = arb('zh_Hant').keys.where(isPageKey).toSet();
    final english = arb('en').keys.where(isPageKey).toSet();
    expect(hant, zh);
    expect(english, zh);
  });
}
