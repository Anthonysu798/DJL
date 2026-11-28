import 'package:djl_mobile/core/design/djl_icons.dart';
import 'package:djl_mobile/features/settings/domain/legal_fill.dart';
import 'package:djl_mobile/features/settings/presentation/settings_document_page.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:flutter_test/flutter_test.dart';

import 'about_source_layout_test.dart' show showGuide;

Finder markdown(String data) =>
    find.byWidgetPredicate((w) => w is MarkdownBody && w.data == data);

void main() {
  final en = lookupAppLocalizations(const Locale('en'));
  for (final brightness in Brightness.values) {
    for (final scale in [1.0, 2.2]) {
      testWidgets(
        'About shows the current route, not the Codex-only one in $brightness/$scale',
        (tester) async {
          final semantics = tester.ensureSemantics();
          try {
            await showGuide(tester, brightness, scale);
            final hops = [
              (
                en.aboutRoutePhone,
                en.aboutRouteRelay,
                en.aboutRouteViaEncrypted,
              ),
              (
                en.aboutRouteRelay,
                en.aboutRouteBridge,
                en.aboutRouteViaEncrypted,
              ),
              (en.aboutRouteBridge, en.aboutRouteServer, en.aboutRouteViaLocal),
              (en.aboutRouteServer, en.aboutRouteAgents, en.aboutRouteViaLocal),
            ];
            for (final (from, to, via) in hops) {
              final hop = find.bySemanticsLabel(
                en.aboutRouteHopLabel(from, to, via),
              );
              await tester.scrollUntilVisible(hop, 200, maxScrolls: 40);
              expect(hop, findsOneWidget);
            }
            for (final stale in [
              'codex app-server',
              '~/.codex',
              'git/status',
            ]) {
              expect(
                find.textContaining(stale, findRichText: true),
                findsNothing,
              );
            }
            expect(tester.takeException(), isNull);
          } finally {
            semantics.dispose();
          }
        },
      );

      testWidgets(
        'About lists everything the relay can see in $brightness/$scale',
        (tester) async {
          await showGuide(tester, brightness, scale);
          for (final item in [
            en.aboutRelaySeesDevices,
            en.aboutRelaySeesName,
            en.aboutRelaySeesIp,
            en.aboutRelaySeesTraffic,
            en.aboutRelaySeesPresence,
            en.aboutRelaySeesPushTokens,
            en.aboutRelaySeesPushRouting,
            en.aboutRelaySeesRateLimits,
          ]) {
            await tester.scrollUntilVisible(
              markdown(item),
              200,
              maxScrolls: 80,
            );
            expect(markdown(item), findsOneWidget);
          }
          final hosting = find.textContaining(
            LegalFill.relayHosting,
            findRichText: true,
          );
          await tester.scrollUntilVisible(hosting, 200, maxScrolls: 20);
          expect(hosting, findsOneWidget);
          expect(tester.takeException(), isNull);
        },
      );

      testWidgets('About phone section uses icon rows in $brightness/$scale', (
        tester,
      ) async {
        final semantics = tester.ensureSemantics();
        try {
          await showGuide(tester, brightness, scale);
          final rows = <String, IconData>{
            en.aboutPhoneKeys: DjlIcons.lock,
            en.aboutPhoneCache: DjlIcons.hiddenFill,
            en.aboutPhoneVoice: DjlIcons.mic,
            en.aboutPhoneNoAnalytics: DjlIcons.hand,
          };
          for (final entry in rows.entries) {
            final text = markdown(entry.key);
            await tester.scrollUntilVisible(text, 200, maxScrolls: 200);
            await tester.pumpAndSettle();
            final row = find
                .ancestor(of: text, matching: find.byType(Row))
                .first;
            final icon = find.descendant(
              of: row,
              matching: find.byIcon(entry.value),
            );
            expect(icon, findsOneWidget);
            final tile = find
                .ancestor(of: icon, matching: find.byType(Container))
                .first;
            expect(tester.getSize(tile), const Size(22, 22));
            expect(tester.getRect(text).left, 54);
            expect(tester.getRect(text).left - tester.getRect(tile).right, 12);
            expect(tester.getRect(text).right, lessThanOrEqualTo(300));
            expect(tester.getSemantics(text).flagsCollection.isButton, isFalse);
          }
          expect(tester.takeException(), isNull);
        } finally {
          semantics.dispose();
        }
      });

      testWidgets(
        'About footer shows licence and copyright from LICENSE in $brightness/$scale',
        (tester) async {
          await showGuide(tester, brightness, scale);
          await tester.scrollUntilVisible(
            find.text('MIT License'),
            200,
            maxScrolls: 120,
          );
          await tester.pumpAndSettle();
          expect(
            find.text('© 2026 Emanuele Di Pietro · © 2026 Anthony Su'),
            findsOneWidget,
          );
          expect(tester.takeException(), isNull);
        },
      );
    }
  }

  testWidgets('About lists points with the same dots as Privacy, not arrows', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: SettingsDocBullets(['One point', 'Another'])),
      ),
    );
    expect(find.text('•'), findsNWidgets(2));
    expect(find.text('->'), findsNothing);
  });
}
