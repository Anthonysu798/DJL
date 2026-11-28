import 'package:djl_mobile/l10n/app_language.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('usage strings match the desktop in en and Chinese', () {
    final zh = lookupAppLocalizations(const Locale('zh'));
    expect(zh.usageMainAccount, '主账户');
    expect(zh.usageSource('x'), '用量来源：x');
    expect(zh.usageResetsInDaysHours(2, 3), '2 天 3 小时后重置');
    final hant = lookupAppLocalizations(AppLanguage.zhHant.locale!);
    expect(hant.usageInUse, '使用中');
    for (final language in AppLanguage.values.where((l) => l.locale != null)) {
      expect(
        lookupAppLocalizations(language.locale!).usageSignInOnComputer,
        isNotEmpty,
        reason: '$language',
      );
    }
    final en = lookupAppLocalizations(const Locale('en'));
    expect(
      en.desktopFeatureNeedsUpdate,
      'Update DJL on your computer to use this',
    );
  });
}
