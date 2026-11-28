import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_composer.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'desktop_composer_send_test.dart' show MixedTransport, mixed, setup;
import 'desktop_reasoning_controller_test.dart' show reasoningDesktop;
import 'settings/usage_accounts_wiring_test.dart' show UsageTransport;
import '../core/cloud_client_test.dart' show TestCredentials;

class StagingTransport extends MixedTransport {
  StagingTransport(super.pairings);
  Object? uploadFailure;
  var _staged = 0;

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method != 'djl/attachments/upload') {
      return super.request(method, params, timeout: timeout);
    }
    calls.add({'method': method, 'params': params});
    if (params['cancel'] == true) return {'cancelled': true};
    if (uploadFailure != null) throw uploadFailure!;
    if (params['final'] == true) return {'attachmentId': 'staged-${++_staged}'};
    return {'received': 0};
  }

  List<RemoteJson> get uploads => calls
      .where((c) => c['method'] == 'djl/attachments/upload')
      .map((c) => c['params'] as RemoteJson)
      .toList();
  List<String> get methods => calls.map((c) => c['method'] as String).toList();
  RemoteJson turn(String method) =>
      calls.lastWhere((c) => c['method'] == method)['params'] as RemoteJson;
}

Uint8List _bytes(int length, int seed) => Uint8List.fromList([
  for (var i = 0; i < length; i++) (i * 31 + seed) % 256,
]);

DesktopComposerImage _photo(String id, Uint8List bytes) => DesktopComposerImage(
  id: id,
  name: '$id.jpg',
  dataUrl: 'data:image/jpeg;base64,${base64Encode(bytes)}',
);

void main() {
  final big = _bytes(500000, 1);
  final small = _bytes(1000, 2);
  DesktopComposerDraft large() => DesktopComposerDraft(
    text: 'two photos',
    images: [_photo('big', big), _photo('small', small)],
  );

  test(
    'large photos are staged in chunks before turn/start and sent as references',
    () async {
      final transport = StagingTransport(PairingRepository(TestCredentials()));
      final desktop = setup(transport)..supportsAttachments = true;
      addTearDown(desktop.dispose);
      expect(await desktop.sendDraft(large()), isTrue, reason: desktop.error);
      expect(transport.methods, [
        'djl/attachments/upload',
        'djl/attachments/upload',
        'djl/attachments/upload',
        'turn/start',
      ]);
      final uploads = transport.uploads;
      expect(uploads[0]['mimeType'], 'image/jpeg');
      expect(uploads[0]['sizeBytes'], big.length);
      expect(uploads[0]['offset'], 0);
      expect(uploads[0]['final'], isNot(true));
      expect(uploads[1]['offset'], 384 * 1024);
      expect(uploads[1]['final'], isTrue);
      expect(uploads[1]['uploadId'], uploads[0]['uploadId']);
      expect(uploads[2]['uploadId'], isNot(uploads[0]['uploadId']));
      expect(uploads[2]['sizeBytes'], small.length);
      expect(uploads[2]['final'], isTrue);
      for (final upload in uploads) {
        expect(upload['uploadId'], matches(RegExp(r'^[A-Za-z0-9_-]{1,64}$')));
      }
      expect([
        ...base64Decode(uploads[0]['data'] as String),
        ...base64Decode(uploads[1]['data'] as String),
      ], big);
      expect(base64Decode(uploads[2]['data'] as String), small);
      final input = transport.turn('turn/start')['input'] as List;
      expect(input, [
        {'type': 'image', 'url': 'djl-attachment:staged-1'},
        {'type': 'image', 'url': 'djl-attachment:staged-2'},
        {'type': 'text', 'text': 'two photos'},
      ]);
      expect(
        jsonEncode(transport.turn('turn/start')),
        isNot(contains('data:')),
      );
      // The phone's own row keeps the photos it shows.
      expect(
        jsonEncode(desktop.timeline.single['content']),
        contains('data:image/jpeg;base64,'),
      );
    },
  );

  test('a steer with large photos stages them the same way', () async {
    final transport = StagingTransport(PairingRepository(TestCredentials()));
    final desktop = setup(transport)
      ..supportsAttachments = true
      ..turnId = 'expected-live';
    addTearDown(desktop.dispose);
    expect(await desktop.sendDraft(large()), isTrue, reason: desktop.error);
    expect(transport.methods.last, 'turn/steer');
    expect(transport.uploads, hasLength(3));
    expect(
      jsonEncode(transport.turn('turn/steer')['input']),
      allOf(contains('djl-attachment:staged-1'), isNot(contains('data:'))),
    );
  });

  test('a message with small photos stays inline', () async {
    final transport = StagingTransport(PairingRepository(TestCredentials()));
    final desktop = setup(transport)..supportsAttachments = true;
    addTearDown(desktop.dispose);
    expect(await desktop.sendDraft(mixed()), isTrue, reason: desktop.error);
    expect(transport.uploads, isEmpty);
    expect((transport.turn('turn/start')['input'] as List).first, {
      'type': 'image',
      'url': 'data:image/jpeg;base64,YQ==',
    });
  });

  test('an older computer gets large photos inline as before', () async {
    final transport = StagingTransport(PairingRepository(TestCredentials()));
    final desktop = setup(transport);
    addTearDown(desktop.dispose);
    expect(desktop.supportsAttachments, isFalse);
    expect(await desktop.sendDraft(large()), isTrue, reason: desktop.error);
    expect(transport.uploads, isEmpty);
    expect((transport.turn('turn/start')['input'] as List).first, {
      'type': 'image',
      'url': large().images.first.dataUrl,
    });
  });

  test('a failed upload sends nothing and keeps the draft', () async {
    final transport = StagingTransport(PairingRepository(TestCredentials()))
      ..uploadFailure = const RemoteRpcException(
        -32000,
        'Too many photos at once. Try again in a moment.',
        null,
      );
    final desktop = setup(transport)..supportsAttachments = true;
    addTearDown(desktop.dispose);
    desktop.threadList.data.setComposerDraft('t1', large());
    expect(await desktop.sendDraft(large()), isFalse);
    expect(transport.methods, isNot(contains('turn/start')));
    expect(desktop.error, contains('Too many photos at once'));
    expect(desktop.threadList.data.composerDraft('t1').images, hasLength(2));
    expect(desktop.timeline, isEmpty);
  });

  test("the flag comes from the computer's initialize answer", () async {
    final on = await reasoningDesktop(
      UsageTransport(capabilities: {'djlAttachments': true}),
    );
    expect(on.supportsAttachments, isTrue);
    on.dispose();
    final off = await reasoningDesktop(UsageTransport());
    expect(off.supportsAttachments, isFalse);
    off.dispose();
  });
}
