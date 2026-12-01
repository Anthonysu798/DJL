import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';

void main() {
  Map<String, dynamic> payload() => {
    'v': 2,
    'relay': 'wss://relay.example/proxy/relay',
    'sessionId': 'session',
    'macDeviceId': 'mac',
    'macIdentityPublicKey': base64Encode(List.filled(32, 1)),
    'pairingSecret': base64Encode(List.filled(32, 5)),
    'expiresAt': DateTime.now()
        .add(const Duration(minutes: 2))
        .millisecondsSinceEpoch,
  };
  test(
    'pairing validates expiry, protocol and identity without accepting secrets',
    () {
      expect(Pairing.parse(jsonEncode(payload())).sessionId, 'session');
      for (final patch in [
        {'v': 1},
        {'expiresAt': 1},
        {'macIdentityPublicKey': 'bad'},
        {'relay': 'ws://public.example/relay'},
        {'relay': 'wss://user:pass@relay.example/relay'},
        {'sessionId': '../other'},
      ]) {
        expect(
          () => Pairing.parse(jsonEncode({...payload(), ...patch})),
          throwsFormatException,
        );
      }
    },
  );
  test('QR without a valid pairing secret asks for a desktop update', () {
    final pair = Pairing.parse(jsonEncode(payload()));
    expect(pair.pairingSecret, List.filled(32, 5));
    expect(pair.data.containsKey('pairingSecret'), isFalse);
    for (final qr in [
      payload()..remove('pairingSecret'),
      {...payload(), 'pairingSecret': 7},
      {...payload(), 'pairingSecret': 'bad'},
      {...payload(), 'pairingSecret': base64Encode(List.filled(31, 5))},
    ]) {
      expect(
        () => Pairing.parse(jsonEncode(qr)),
        throwsA(
          isA<FormatException>().having(
            (e) => e.message,
            'message',
            'Update DJL on your desktop: this pairing uses a different protocol.',
          ),
        ),
      );
    }
  });
  test('relay resolution preserves proxy prefix and falls back to root', () {
    expect(
      resolveCandidates(
        Uri.parse('wss://host/prefix/relay'),
        'pairing/code/resolve',
        preservePath: true,
      ).map((u) => u.toString()),
      [
        'https://host/prefix/relay/v1/pairing/code/resolve',
        'https://host/prefix/v1/pairing/code/resolve',
        'https://host/v1/pairing/code/resolve',
      ],
    );
    expect(normalizePairingCode(' abcd-ef2345 '), 'ABCDEF2345');
  });
  test('plain ws:// relays are allowed only on LAN and Tailscale hosts', () {
    for (final relay in [
      'ws://192.168.2.29:3775/relay',
      'ws://100.101.4.7:3775/relay',
      'ws://my-mac.tail1234.ts.net:3775/relay',
      'ws://10.0.0.5:3775/relay',
      'ws://studio.local:3775/relay',
      'ws://[fd7a:115c:a1e0::1]:3775/relay',
      'wss://relay.example/relay',
      'wss://8.8.8.8/relay',
    ]) {
      expect(validateRelay(relay).toString(), relay);
    }
    for (final relay in [
      'ws://8.8.8.8/relay',
      'ws://example.com/relay',
      'ws://100.63.0.1/relay',
      'ws://localhost/relay',
      'http://192.168.2.29/relay',
      'ws://user:pass@my-mac.local/relay',
      'ws://192.168.2.29/relay?x=1',
    ]) {
      expect(() => validateRelay(relay), throwsFormatException, reason: relay);
    }
    // Loopback stays a debug-build allowance.
    expect(
      validateRelay('ws://localhost:8788/relay', allowLocal: true).host,
      'localhost',
    );
  });
  test(
    'host classifier covers private, link-local and tailnet ranges only',
    () {
      for (final host in [
        '10.0.0.1',
        '10.255.255.255',
        '172.16.0.1',
        '172.31.255.255',
        '192.168.0.1',
        '100.64.0.0',
        '100.127.255.255',
        '169.254.10.1',
        'studio.local',
        'Studio.Local.',
        'my-mac.tail1234.ts.net',
        'fd7a:115c:a1e0::1',
        'fc00::1',
        'fe80::1',
        'febf::1',
      ]) {
        expect(isPrivateOrTailnetHost(host), isTrue, reason: host);
      }
      for (final host in [
        '100.63.255.255',
        '100.128.0.1',
        '172.15.0.1',
        '172.32.0.1',
        '192.169.0.1',
        '169.253.0.1',
        '8.8.8.8',
        '11.0.0.1',
        '010.0.0.1',
        '10.0.0.256',
        '10.0.0',
        '10.0.0.1.example.com',
        'example.com',
        'local',
        'ts.net',
        'mac.ts.net.example.com',
        '2001:4860:4860::8888',
        'fec0::1',
        '::1',
        '',
      ]) {
        expect(isPrivateOrTailnetHost(host), isFalse, reason: host);
      }
    },
  );
  test('an RMX1 payload with a LAN relay parses without allowLocal', () {
    for (final relay in [
      'ws://192.168.2.29:3775/relay',
      'ws://100.101.4.7:3775/relay',
    ]) {
      final text =
          'RMX1:${base64Url.encode(utf8.encode(jsonEncode({...payload(), 'relay': relay})))}';
      final pair = Pairing.parse(text);
      expect(pair.relay.toString(), relay);
      expect(pair.pairingSecret, List.filled(32, 5));
    }
    expect(
      () => Pairing.parse(
        'RMX1:${base64Url.encode(utf8.encode(jsonEncode({...payload(), 'relay': 'ws://8.8.8.8/relay'})))}',
      ),
      throwsFormatException,
    );
  });
}
