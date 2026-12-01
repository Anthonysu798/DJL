import 'dart:convert';

import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/pairing/presentation/pairing_page.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_activity_test.dart' show ActivityCacheStore;
import 'pairing_presentation_test.dart' show ObservedPairingTransport, more;

void main() {
  testWidgets(
    'the pairing code shown on the computer also works in the paste box',
    (tester) async {
      final asked = <Uri>[];
      final pairs = PairingRepository(
        TestCredentials(),
        client: MockClient((request) async {
          asked.add(request.url);
          return http.Response('{"error":"expired"}', 404);
        }),
      );
      final desktop = DesktopController(
        pairs,
        connection: ObservedPairingTransport(pairs),
        localStore: ActivityCacheStore(),
      );
      try {
        await tester.pumpWidget(
          MaterialApp(home: PairingPage(controller: desktop)),
        );
        await more(tester, 'Secure pairing details');
        await tester.enterText(
          find.byKey(const Key('pairing_payload')),
          'abcd-ef2345',
        );
        await tester.pump();
        await tester.tap(find.text(appStrings.pairingPairSecurely));
        await tester.pumpAndSettle();
        expect(asked, isNotEmpty);
        expect(
          find.textContaining(appStrings.pairingEnterTenCharCode),
          findsNothing,
        );
      } finally {
        await tester.pumpWidget(const SizedBox.shrink());
        desktop.dispose();
        await tester.pump();
      }
    },
  );

  String rmx1(String relay) =>
      'RMX1:${base64Url.encode(utf8.encode(jsonEncode({'v': 2, 'relay': relay, 'sessionId': 'session', 'macDeviceId': 'lan-mac', 'macIdentityPublicKey': base64Encode(List.filled(32, 1)), 'pairingSecret': base64Encode(List.filled(32, 5)), 'expiresAt': DateTime.now().add(const Duration(minutes: 2)).millisecondsSinceEpoch})))}';

  testWidgets(
    'the code box also takes the full pairing code with a LAN relay',
    (tester) async {
      final asked = <Uri>[];
      final pairs = PairingRepository(
        TestCredentials(),
        client: MockClient((request) async {
          asked.add(request.url);
          return http.Response('{"error":"unexpected"}', 500);
        }),
      );
      final transport = ObservedPairingTransport(pairs)..attempts = 2;
      final desktop = DesktopController(
        pairs,
        connection: transport,
        localStore: ActivityCacheStore(),
      );
      try {
        await tester.pumpWidget(
          MaterialApp(home: PairingPage(controller: desktop)),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text('Pair with Code'));
        await tester.pumpAndSettle();
        final field = find.byKey(const Key('pairing_code'));
        final pair = find.widgetWithText(FilledButton, appStrings.pairingPair);

        // A public host over plain ws:// is refused in the dialog itself.
        await tester.enterText(field, rmx1('ws://8.8.8.8/relay'));
        await tester.pump();
        expect(tester.widget<FilledButton>(pair).onPressed, isNotNull);
        await tester.tap(pair);
        await tester.pumpAndSettle();
        expect(
          find.text(appStrings.pairingSecureRelayRequired),
          findsOneWidget,
        );
        expect(transport.macDeviceId, isNull);

        await tester.enterText(field, rmx1('ws://192.168.2.29:3775/relay'));
        await tester.pump();
        expect(find.text(appStrings.pairingSecureRelayRequired), findsNothing);
        await tester.tap(pair);
        await tester.pumpAndSettle();
        expect(transport.macDeviceId, 'lan-mac');
        expect(desktop.connected, isTrue);
        // Paired from the payload itself, not through relay code lookup.
        expect(asked, isEmpty);
        expect(find.text(appStrings.pairingEnterOneTimeCode), findsNothing);
      } finally {
        await tester.pumpWidget(const SizedBox.shrink());
        desktop.dispose();
        await tester.pump();
      }
    },
  );
}
