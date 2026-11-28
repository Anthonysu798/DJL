import 'dart:typed_data';

import 'package:djl_mobile/features/multipost/data/multipost_media.dart';
import 'package:djl_mobile/features/multipost/data/multipost_repository.dart';
import 'package:djl_mobile/features/multipost/domain/multipost_models.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';

import '../settings/usage_accounts_wiring_test.dart' show UsageTransport;
import '../desktop_reasoning_controller_test.dart' show reasoningDesktop;
import 'fake_multipost_link.dart';

class _BigFile extends XFile {
  _BigFile() : super('clip.mp4');
  @override
  Future<int> length() async => 100 * 1024 * 1024 + 1;
}

void main() {
  test(
    'uploads in 384 KiB pieces in order and returns the stored file',
    () async {
      final link = FakeMultiPostLink();
      final bytes = Uint8List(900 * 1024)..fillRange(0, 900 * 1024, 7);
      final media = await multiPostMediaFromPick(
        XFile.fromData(
          bytes,
          name: 'photo.jpg',
          path: 'photo.jpg',
          length: bytes.length,
        ),
      );
      var progress = 0;
      final file = await MultiPostRepository(link).upload(
        't-1',
        media,
        onProgress: (sent) => progress = sent,
        cancel: MultiPostUploadCancel(),
      );
      final pieces = link.requests
          .where((r) => r.method == 'djl/multipost/upload')
          .toList();
      expect(pieces.map((r) => r.params['offset']), [0, 393216, 786432]);
      expect(pieces.map((r) => r.params['final']), [false, false, true]);
      expect(progress, 921600);
      expect(file.url, startsWith('Media/'));
      expect(link.uploads.values.single.length, bytes.length);
    },
  );

  test('refuses a file over 100 MB before sending anything', () async {
    final big = _BigFile();
    await expectLater(
      multiPostMediaFromPick(big),
      throwsA(
        isA<MultiPostMediaException>().having(
          (e) => e.issue,
          'issue',
          MultiPostMediaIssue.tooLarge,
        ),
      ),
    );
  });

  test(
    'a cancelled upload sends no more pieces and tells the computer',
    () async {
      final link = FakeMultiPostLink();
      final bytes = Uint8List(900 * 1024);
      final media = await multiPostMediaFromPick(
        XFile.fromData(
          bytes,
          name: 'a.jpg',
          path: 'a.jpg',
          length: bytes.length,
        ),
      );
      final cancel = MultiPostUploadCancel();
      await expectLater(
        MultiPostRepository(link).upload(
          't-1',
          media,
          onProgress: (_) => cancel.cancel(),
          cancel: cancel,
        ),
        throwsA(isA<MultiPostUploadCancelled>()),
      );
      final pieces = link.requests
          .where((r) => r.method == 'djl/multipost/upload')
          .toList();
      expect(pieces, hasLength(2));
      expect(pieces.last.params['cancel'], isTrue);
    },
  );

  test('Post approves then submits the revision it was given', () async {
    final link = FakeMultiPostLink()
      ..respond('djl/multipost/submitDraft', {'value': []});
    await MultiPostRepository(
      link,
    ).post('t-1', const MultiPostDraft(id: 'd', revision: 3));
    expect(link.requests.map((r) => (r.method, r.params['revision'])), [
      ('djl/multipost/approveDraft', 3),
      ('djl/multipost/submitDraft', 3),
    ]);
  });

  test('a schedule goes out in UTC with a Z', () async {
    final link = FakeMultiPostLink();
    await MultiPostRepository(
      link,
    ).quickPost('t-1', text: 'Hi', scheduledAt: DateTime.utc(2026, 11, 28, 15));
    expect(
      link.requests.single.params['scheduledAt'],
      '2026-11-28T15:00:00.000Z',
    );
  });

  test(
    'only photos and videos are taken; HEIC that reached Dart is refused with its own reason',
    () async {
      final photo = await multiPostMediaFromPick(
        XFile.fromData(Uint8List(3), name: 'A.JPG', path: 'A.JPG', length: 3),
      );
      expect(photo.mimeType, 'image/jpeg');
      final video = await multiPostMediaFromPick(
        XFile.fromData(Uint8List(3), name: 'b.mov', path: 'b.mov', length: 3),
      );
      expect(video.video, isTrue);
      await expectLater(
        multiPostMediaFromPick(
          XFile.fromData(
            Uint8List(3),
            name: 'c.heic',
            path: 'c.heic',
            length: 3,
          ),
        ),
        throwsA(
          isA<MultiPostMediaException>().having(
            (e) => e.issue,
            'issue',
            MultiPostMediaIssue.heic,
          ),
        ),
      );
      await expectLater(
        multiPostMediaFromPick(
          XFile.fromData(Uint8List(3), name: 'd.pdf', path: 'd.pdf', length: 3),
        ),
        throwsA(
          isA<MultiPostMediaException>().having(
            (e) => e.issue,
            'issue',
            MultiPostMediaIssue.unsupported,
          ),
        ),
      );
    },
  );

  test("the flag comes from the computer's initialize answer", () async {
    final on = await reasoningDesktop(
      UsageTransport(capabilities: {'djlMultiPost': true}),
    );
    expect(on.supportsMultiPost, isTrue);
    on.dispose();
    final off = await reasoningDesktop(UsageTransport());
    expect(off.supportsMultiPost, isFalse);
    off.dispose();
  });
}
