import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/pairing/presentation/pairing_page.dart';
import 'desktop_activity_test.dart' show ActivityCacheStore;
import 'pairing_presentation_test.dart'
    show PairingWrites, ObservedPairingTransport, finish;

void main() {
  for (final platform in [TargetPlatform.iOS, TargetPlatform.android]) {
    testWidgets(
      'cold overview has no terminal and stays offline on $platform',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(402, 874);
        addTearDown(tester.view.resetDevicePixelRatio);
        addTearDown(tester.view.resetPhysicalSize);
        final credentials = PairingWrites();
        final pairs = PairingRepository(credentials);
        final transport = ObservedPairingTransport(pairs);
        final desktop = DesktopController(
          pairs,
          connection: transport,
          localStore: ActivityCacheStore(),
        );
        await tester.pumpWidget(
          MaterialApp(
            theme: djlTheme(Brightness.light).copyWith(platform: platform),
            home: PairingPage(controller: desktop),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.byTooltip('SSH terminals'), findsNothing);
        expect(find.text('Terminal'), findsNothing);
        expect(find.text('Workspaces'), findsNothing);
        expect(credentials.writes, 0);
        expect(transport.attempts, 0);
        expect(transport.rpc, isEmpty);
        expect(tester.takeException(), isNull);
        await finish(tester, desktop);
      },
    );

    testWidgets('cold overview exposes status under the title on $platform', (
      tester,
    ) async {
      final pairs = PairingRepository(PairingWrites());
      final transport = ObservedPairingTransport(pairs);
      final desktop = DesktopController(
        pairs,
        connection: transport,
        localStore: ActivityCacheStore(),
      );
      final semantics = tester.ensureSemantics();
      await tester.pumpWidget(
        MaterialApp(
          theme: djlTheme(Brightness.light).copyWith(platform: platform),
          home: PairingPage(controller: desktop),
        ),
      );
      await tester.pumpAndSettle();
      final status = find.bySemanticsLabel('Connection status: Offline');
      expect(status, findsOneWidget);
      // The header has no search field; the status is a pill level with
      // the menu button, between it and the action pill.
      expect(find.byType(TextField), findsNothing);
      final statusRect = tester.getRect(status);
      final line = tester.getRect(find.text('Offline'));
      expect(
        (line.center.dy -
                tester.getRect(find.byTooltip('Open navigation')).center.dy)
            .abs(),
        lessThan(2),
      );
      expect(statusRect.contains(line.center), isTrue);
      expect(
        statusRect.left,
        greaterThan(tester.getRect(find.byTooltip('Open navigation')).right),
      );
      expect(
        statusRect.right,
        lessThan(tester.getRect(find.byTooltip('More actions')).left),
      );
      expect(transport.attempts, 0);
      expect(transport.rpc, isEmpty);
      expect(tester.takeException(), isNull);
      semantics.dispose();
      await finish(tester, desktop);
    });
  }
}
