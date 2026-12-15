import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_navigation_menu.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart'
    show DraftTransport, draftDesktop, requests;

/// Resolves pairing codes without the relay: each code names a machine.
class OfferPairings extends PairingRepository {
  OfferPairings() : super(TestCredentials());
  final machines = <String, String>{};
  final resolved = <(String, String)>[];

  @override
  Future<Pairing> resolveCode(String rawCode, String relayText) async {
    resolved.add((rawCode, relayText));
    final mac = machines[rawCode];
    if (mac == null) throw StateError('The pairing code expired.');
    return Pairing({...savedPairData, 'macDeviceId': mac});
  }

  late RemoteJson savedPairData;
}

class OfferTransport extends DraftTransport {
  OfferTransport(super.pairings);
  List<RemoteJson> machines = [];
  bool slow = false;

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/machines/phonePairings') {
      calls.add({'method': method, 'params': params});
      if (slow) throw TimeoutException('The computer did not answer in time.');
      return {'data': machines};
    }
    return super.request(method, params, timeout: timeout);
  }
}

Future<(DesktopController, OfferTransport, OfferPairings)> _setUp() async {
  final pairings = OfferPairings();
  final remote = OfferTransport(pairings)
    ..machines = [
      {'machineName': 'DJL VPS', 'pairingCode': 'NEW1-2345'},
      {'machineName': 'Old box', 'pairingCode': 'OLD1-2345'},
      {'machineName': 'Gone box', 'pairingCode': 'GONE-2345'},
    ];
  final desktop = await draftDesktop(remote)
    ..supportsMachinePairing = true;
  pairings
    ..savedPairData = desktop.active!.data
    ..machines['NEW1-2345'] = 'vps-mac'
    // Already paired with this phone: not offered again.
    ..machines['OLD1-2345'] = desktop.active!.macDeviceId;
  return (desktop, remote, pairings);
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test(
    'offers only the computer\'s machines this phone does not have',
    () async {
      final (desktop, _, pairings) = await _setUp();
      await desktop.loadMachineOffers();
      expect(desktop.machineOffers.map((offer) => offer.name), ['DJL VPS']);
      expect(desktop.machineOffers.single.macDeviceId, 'vps-mac');
      // Codes are checked on the same relay a typed code would use.
      expect(pairings.resolved.first.$2, defaultRelayUrl());
      desktop.dispose();
    },
  );

  test('a refresh that times out keeps the machines already offered', () async {
    final (desktop, remote, _) = await _setUp();
    await desktop.loadMachineOffers();
    remote.slow = true;
    await desktop.loadMachineOffers(timeout: const Duration(seconds: 3));
    expect(desktop.machineOffers.map((offer) => offer.name), ['DJL VPS']);
    desktop.dispose();
  });

  test('a computer without machine pairing is never asked', () async {
    final (desktop, remote, _) = await _setUp();
    desktop.supportsMachinePairing = false;
    await desktop.loadMachineOffers();
    expect(desktop.machineOffers, isEmpty);
    expect(requests(remote, 'djl/machines/phonePairings'), isEmpty);
    desktop.dispose();
  });

  testWidgets('the Device menu adds a machine in one tap, no code typed', (
    tester,
  ) async {
    final (desktop, _, pairings) = await _setUp();
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        home: Scaffold(
          body: SizedBox(
            width: 320,
            child: DesktopNavigationMenu(
              controller: desktop,
              onThread: (_) {},
              onNewChat: () {},
              onRemote: () {},
              isCurrent: () => true,
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('navigation.device')));
    await tester.pumpAndSettle();
    expect(find.text('Add DJL VPS'), findsOneWidget);
    expect(find.text('Add Old box'), findsNothing);
    pairings.resolved.clear();
    await tester.tap(find.text('Add DJL VPS'));
    await tester.pumpAndSettle();
    // Pairing starts with the machine's own code, as if it had been typed.
    expect(pairings.resolved.first, ('NEW1-2345', defaultRelayUrl()));
    await tester.pumpWidget(const SizedBox.shrink());
    desktop.dispose();
  });
}
