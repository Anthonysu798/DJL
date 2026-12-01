import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'cloud_client_test.dart' show TestCredentials;

/// The desktop in LAN mode: the real gateway listener and secure transport,
/// reached straight over ws:// with no relay. LAN_TEST_HOST (for example this
/// computer's Wi-Fi or Tailscale address) runs it across a real interface.
Future<(Process, Pairing)> lanGateway() async {
  final host = Platform.environment['LAN_TEST_HOST'];
  final process = await Process.start(
    'bun',
    ['tool/lan_test_server.cjs'],
    environment: {'LAN_TEST_HOST': ?host},
  );
  process.stderr.drain<void>();
  final first = await process.stdout
      .transform(utf8.decoder)
      .transform(const LineSplitter())
      .first
      .timeout(const Duration(seconds: 10));
  return (process, Pairing.parse(first, allowLocal: true));
}

void main() {
  test('pairs over LAN, then reconnects through the computer itself', () async {
    final gateway = await lanGateway();
    final repository = PairingRepository(TestCredentials(), allowLocal: true);
    final transport = RemoteTransport(repository);
    try {
      expect(gateway.$2.relay.scheme, 'ws');
      await transport.connect(gateway.$2, bootstrap: true);
      final first = await transport.request('thread/list', {'n': 1});
      expect(first['method'], 'thread/list');
      await transport.disconnect();

      // A saved phone asks the computer, not the relay, for the live session.
      final resolved = await repository.resolveTrusted(gateway.$2);
      expect(resolved.sessionId, gateway.$2.sessionId);
      expect(resolved.relay, gateway.$2.relay);
      await transport.connect(resolved, bootstrap: false);
      final second = await transport.request('thread/list', {'n': 2});
      expect(second['params'], {'n': 2});
    } finally {
      await transport.dispose();
      gateway.$1.kill();
    }
  });
}
