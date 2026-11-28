import 'package:djl_mobile/features/settings/presentation/usage_line_text.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final zh = lookupAppLocalizations(const Locale('zh'));
  final en = lookupAppLocalizations(const Locale('en'));

  test('the computer\'s English usage lines read in the phone\'s language', () {
    expect(usageLineText(zh, 'Credits'), '额度');
    expect(usageLineText(zh, 'On-demand'), '按需用量');
    expect(usageLineText(zh, 'Extra usage'), '额外用量');
    expect(usageLineText(zh, '24h'), '24 小时');
    expect(usageLineText(zh, '7d'), '7 天');
    expect(usageLineText(zh, r'$9,190.43 remaining'), r'剩余 $9,190.43');
    expect(
      usageLineText(zh, r'$12.00 of $20.00 remaining'),
      r'剩余 $12.00（共 $20.00）',
    );
    expect(usageLineText(zh, '575M tokens'), '575M 个 token');
    expect(usageLineText(zh, '184 recent sessions'), '最近 184 个会话');
    expect(usageLineText(zh, '1 recent session'), '最近 1 个会话');
  });

  test(
    'English stays as the computer wrote it, and unknown text passes through',
    () {
      for (final text in [
        'Credits',
        '24h',
        r'$9,190.43 remaining',
        '2M tokens',
        '2 recent sessions',
        '1 recent session',
      ]) {
        expect(usageLineText(en, text), text);
      }
      expect(usageLineText(zh, 'Something new'), 'Something new');
    },
  );
}
