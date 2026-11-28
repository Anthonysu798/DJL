import 'package:djl_mobile/features/settings/presentation/support_page.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'legal_pages_test.dart' show showPage;

void main() {
  final en = lookupAppLocalizations(const Locale('en'));
  for (final brightness in Brightness.values) {
    for (final scale in [1.0, 2.2]) {
      testWidgets(
        'Support rows open email, GitHub issues and private security reporting in $brightness/$scale',
        (tester) async {
          final opened = <Uri>[];
          await showPage(
            tester,
            SupportPage(
              launch: (uri) async {
                opened.add(uri);
                return true;
              },
            ),
            brightness: brightness,
            scale: scale,
          );
          for (final title in [
            en.supportEmailTitle,
            en.supportIssuesTitle,
            en.supportSecurityTitle,
          ]) {
            await tester.ensureVisible(find.text(title));
            await tester.pumpAndSettle();
            await tester.tap(find.text(title));
            await tester.pumpAndSettle();
          }
          expect(opened, [
            supportMailUri,
            supportIssuesUri,
            supportSecurityUri,
          ]);
          expect(opened.map((u) => '$u'), [
            'mailto:support@slcor.com',
            'https://github.com/Anthonysu798/DJL/issues',
            'https://github.com/Anthonysu798/DJL/security/advisories/new',
          ]);
          expect(tester.takeException(), isNull);
        },
      );
    }
  }

  testWidgets('a phone with no mail app copies the address', (tester) async {
    final copied = <Object?>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') copied.add(call.arguments);
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );
    await showPage(
      tester,
      SupportPage(launch: (uri) async => uri.scheme != 'mailto'),
    );
    await tester.tap(find.text(en.supportEmailTitle));
    await tester.pumpAndSettle();
    expect(copied, [
      {'text': 'support@slcor.com'},
    ]);
    expect(find.text(en.supportEmailCopied), findsOneWidget);
  });

  testWidgets('a failed web link shows the link error', (tester) async {
    await showPage(
      tester,
      SupportPage(launch: (uri) async => uri.scheme != 'https'),
    );
    await tester.tap(find.text(en.supportIssuesTitle));
    await tester.pumpAndSettle();
    expect(find.text(en.settingsLinkFailed), findsOneWidget);
  });
}
