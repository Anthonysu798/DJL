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
}
