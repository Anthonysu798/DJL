import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_recovery_test.dart' show RecoveryMemoryStore;
import 'desktop_new_chat_draft_test.dart' show DraftTransport;

/// A fresh pairing code from a computer's DJL desktop.
String payload(String id) => jsonEncode({
  'v': 2,
  'macDeviceId': id,
  'sessionId': 's-$id',
  'macIdentityPublicKey': base64Encode(List.filled(32, 3)),
  'relay': 'wss://relay.example.test/relay',
  'expiresAt': DateTime.now().millisecondsSinceEpoch + 600000,
  'pairingSecret': base64Encode(List.filled(32, 7)),
});

Pairing saved(String id) =>
    Pairing.parse(payload(id), requireSecret: false, checkExpiry: false);

void main() {
  late DraftTransport remote;
  late DesktopController desktop;
  setUp(() {
    remote = DraftTransport(PairingRepository(TestCredentials()));
    desktop = DesktopController(
      remote.pairings,
      connection: remote,
      localStore: RecoveryMemoryStore(),
    );
  });
  tearDown(() => desktop.dispose());

  test('a sixth computer is refused with a clear message', () async {
    desktop.trusted = [
      for (final os in ['mac', 'windows', 'linux', 'mac-2', 'windows-2'])
        saved(os),
    ];
    await desktop.pair(payload('linux-2'));
    expect(DesktopController.maxPairedComputers, 5);
    expect(desktop.error, contains('up to 5 computers'));
    expect(desktop.trusted, hasLength(5));
    expect(desktop.active, isNull, reason: 'No handshake starts');
    expect(desktop.busy, isFalse);
  });

  test('re-pairing a saved computer is allowed at the limit', () async {
    desktop.trusted = [
      for (final os in ['mac', 'windows', 'linux', 'mac-2', 'windows-2'])
        saved(os),
    ];
    await desktop.pair(payload('windows'));
    expect(desktop.error ?? '', isNot(contains('up to 5 computers')));
  });

  test('fewer than five computers can still add another', () async {
    desktop.trusted = [saved('mac'), saved('windows')];
    await desktop.pair(payload('linux'));
    expect(desktop.error ?? '', isNot(contains('up to 5 computers')));
  });
}
