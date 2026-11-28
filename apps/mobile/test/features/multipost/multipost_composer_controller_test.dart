import 'dart:async';
import 'dart:typed_data';

import 'package:djl_mobile/features/multipost/data/multipost_media.dart';
import 'package:djl_mobile/features/multipost/data/multipost_repository.dart';
import 'package:djl_mobile/features/multipost/domain/multipost_logic.dart';
import 'package:djl_mobile/features/multipost/domain/multipost_models.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_composer_controller.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';

import 'fake_multipost_link.dart';

class FakePicker extends MultiPostMediaPicker {
  FakePicker(this.files);
  final List<XFile> files;
  @override
  Future<List<XFile>> pickPhotosAndVideos() async => files;
  @override
  Future<XFile?> pickVideo() async => files.firstOrNull;
}

class BigFile extends XFile {
  BigFile() : super('clip.mp4');
  @override
  Future<int> length() async => 100 * 1024 * 1024 + 1;
}

Map<String, dynamic> workspace(
  String id, {
  bool current = false,
  int ready = 1,
}) => {
  'workspaceId': id,
  'root': '/$id',
  'title': id,
  'threadId': 't-$id',
  'readyAccounts': ready,
  'current': current,
};

Map<String, dynamic> state({
  List<Map<String, dynamic>> accounts = const [],
  List<Map<String, dynamic>> jobs = const [],
  bool runtime = true,
}) => {
  'accounts': accounts,
  'capabilities': [
    {
      'platformKey': 'x',
      'kind': 'dynamic',
      'displayName': 'X',
      'identitySupported': true,
    },
  ],
  'drafts': <Object>[],
  'jobs': jobs,
  'runtimeAvailable': runtime,
};

Map<String, dynamic> account(String id, {String status = 'connected'}) => {
  'id': id,
  'platformKey': 'x',
  'label': id,
  'status': status,
};

Map<String, dynamic> job(String state, {String id = 'j1'}) => {
  'id': id,
  'draftId': 'd',
  'revision': 1,
  'accountId': 'a1',
  'state': state,
  'dueAt': '2000-01-01T00:00:00Z',
  'createdAt': '2026-11-27T00:00:00Z',
};

final now = DateTime.utc(2026, 11, 27, 12);

({MultiPostComposerController c, FakeMultiPostLink link}) setup({
  List<Map<String, dynamic>> workspaces = const [],
  List<Map<String, dynamic>> accounts = const [],
  List<XFile> picked = const [],
  bool runtime = true,
}) {
  final link = FakeMultiPostLink()
    ..respond('djl/multipost/workspaces', {
      'workspaces': workspaces.isEmpty
          ? [workspace('a', current: true)]
          : workspaces,
    });
  for (var i = 0; i < 20; i++) {
    link.respond(
      'djl/multipost/state',
      state(accounts: accounts, runtime: runtime),
    );
  }
  final c = MultiPostComposerController(
    repository: MultiPostRepository(link),
    link: link,
    chatThreadId: 't-a',
    chatWorkspaceRoot: '/a',
    picker: FakePicker(picked),
    now: () => now,
    poll: const Duration(milliseconds: 5),
  );
  addTearDown(c.dispose);
  return (c: c, link: link);
}

List<Map<String, dynamic>> calls(FakeMultiPostLink link, String method) => [
  for (final r in link.requests)
    if (r.method == 'djl/multipost/$method') r.params,
];

void main() {
  test(
    "defaults to the chat's workspace when it has accounts, else the first",
    () async {
      final s = setup(
        workspaces: [workspace('b'), workspace('a', current: true)],
        accounts: [account('a1')],
      );
      await s.c.load();
      expect(s.c.workspace!.workspaceId, 'a');
      final t = setup(
        workspaces: [workspace('b'), workspace('c')],
        accounts: [account('a1')],
      );
      await t.c.load();
      expect(t.c.workspace!.workspaceId, 'b');
    },
  );

  test('selects every ready account, and toggling leaves one out', () async {
    final s = setup(
      accounts: [
        account('a1'),
        account('a2'),
        account('a3', status: 'disconnected'),
      ],
    );
    await s.c.load();
    expect(s.c.selected, {'a1', 'a2'});
    s.c.toggleAccount('a2');
    s.c.setText('Hi');
    s.link.respond('djl/multipost/quickPost', {
      'posted': true,
      'jobs': [job('published')],
    });
    await s.c.post();
    expect(calls(s.link, 'quickPost').single['accountIds'], ['a1']);
  });

  test(
    'uploads each file in pieces with progress, then posts once with the stored files',
    () async {
      final bytes = Uint8List(500 * 1024);
      final s = setup(
        accounts: [account('a1')],
        picked: [
          XFile.fromData(
            bytes,
            name: 'p.jpg',
            path: 'p.jpg',
            length: bytes.length,
          ),
        ],
      );
      await s.c.load();
      await s.c.addPhotosAndVideos();
      s.c.setText('Hi');
      s.link.respond('djl/multipost/quickPost', {
        'posted': true,
        'jobs': [job('published')],
      });
      await s.c.post();
      expect(calls(s.link, 'upload'), hasLength(2));
      expect(s.c.progress, 1);
      final post = calls(s.link, 'quickPost').single;
      expect((post['media'] as List).single['url'], startsWith('Media/'));
    },
  );

  test(
    'refuses a file over 100 MB when it is added, before uploading anything',
    () async {
      final s = setup(accounts: [account('a1')], picked: [BigFile()]);
      await s.c.load();
      await s.c.addPhotosAndVideos();
      expect(s.c.error, appStrings.multipostTooLarge);
      expect(s.c.media, isEmpty);
      expect(calls(s.link, 'upload'), isEmpty);
    },
  );

  test(
    'cancelling an upload stops sending pieces and keeps the draft',
    () async {
      final bytes = Uint8List(900 * 1024);
      final s = setup(
        accounts: [account('a1')],
        picked: [
          XFile.fromData(
            bytes,
            name: 'p.jpg',
            path: 'p.jpg',
            length: bytes.length,
          ),
        ],
      );
      await s.c.load();
      await s.c.addPhotosAndVideos();
      s.c.setText('Hi');
      s.c.addListener(() {
        if (s.c.phase == MultiPostComposerPhase.uploading && s.c.progress > 0) {
          s.c.cancelUpload();
        }
      });
      await s.c.post();
      expect(calls(s.link, 'quickPost'), isEmpty);
      expect(calls(s.link, 'upload').last['cancel'], isTrue);
      expect(s.c.phase, MultiPostComposerPhase.idle);
      expect(s.c.text, 'Hi');
      expect(s.c.media, hasLength(1));
    },
  );

  test('closing the composer mid-upload cancels it on the computer', () async {
    final bytes = Uint8List(900 * 1024);
    final link = FakeMultiPostLink()
      ..respond('djl/multipost/workspaces', {
        'workspaces': [workspace('a', current: true)],
      })
      ..respond('djl/multipost/state', state(accounts: [account('a1')]));
    final c = MultiPostComposerController(
      repository: MultiPostRepository(link),
      link: link,
      chatThreadId: 't-a',
      picker: FakePicker([
        XFile.fromData(
          bytes,
          name: 'p.jpg',
          path: 'p.jpg',
          length: bytes.length,
        ),
      ]),
      now: () => now,
    );
    await c.load();
    await c.addPhotosAndVideos();
    c.setText('Hi');
    c.addListener(() {
      if (c.phase == MultiPostComposerPhase.uploading && c.progress > 0) {
        c.dispose();
      }
    });
    await c.post();
    expect(calls(link, 'upload').last['cancel'], isTrue);
  });

  test(
    'a scheduled post sends a UTC time and refuses a time in the past',
    () async {
      final s = setup(accounts: [account('a1')]);
      await s.c.load();
      s.c.setText('Hi');
      s.c.setSchedule(now.subtract(const Duration(minutes: 1)));
      expect(s.c.error, appStrings.multipostScheduleInPast);
      expect(s.c.scheduleAt, isNull);
      s.c.setSchedule(DateTime.utc(2026, 11, 28, 15));
      s.link.respond('djl/multipost/quickPost', {
        'posted': true,
        'jobs': [job('queued')],
      });
      await s.c.post();
      expect(
        calls(s.link, 'quickPost').single['scheduledAt'],
        '2026-11-28T15:00:00.000Z',
      );
    },
  );

  test("shows each account's result and follows it until it settles", () async {
    final link = FakeMultiPostLink()
      ..respond('djl/multipost/workspaces', {
        'workspaces': [workspace('a', current: true)],
      })
      ..respond('djl/multipost/state', state(accounts: [account('a1')]))
      ..respond('djl/multipost/quickPost', {
        'posted': true,
        'jobs': [job('queued')],
        'skipped': [
          {'accountId': 'a2', 'label': 'TikTok', 'reason': 'needs-video'},
        ],
      })
      ..respond(
        'djl/multipost/state',
        state(accounts: [account('a1')], jobs: [job('submitting')]),
      )
      ..respond(
        'djl/multipost/state',
        state(accounts: [account('a1')], jobs: [job('published')]),
      );
    final c = MultiPostComposerController(
      repository: MultiPostRepository(link),
      link: link,
      chatThreadId: 't-a',
      now: () => now,
      poll: const Duration(milliseconds: 5),
    );
    addTearDown(c.dispose);
    await c.load();
    c.setText('Hi');
    await c.post();
    expect(c.result!.skipped.single.reason, 'needs-video');
    await Future<void>.delayed(const Duration(milliseconds: 80));
    expect(c.results.single.state, 'published');
    final polls = calls(link, 'state').length;
    await Future<void>.delayed(const Duration(milliseconds: 40));
    expect(calls(link, 'state').length, polls);
    expect(c.phase, MultiPostComposerPhase.done);
  });

  test('never reports posted before the computer does', () {
    for (final s in ['queued', 'submitting', 'uncertain']) {
      expect(
        multiPostTone(MultiPostComposerController.jobFrom(job(s)), now),
        isNot(MultiPostTone.good),
      );
    }
  });

  test(
    'is blocked with the reason when the computer is offline, outdated, or DJL is closed',
    () async {
      final s = setup(accounts: [account('a1')]);
      s.link.online = false;
      expect(s.c.block, MultiPostBlock.offline);
      s.link
        ..online = true
        ..supported = false;
      expect(s.c.block, MultiPostBlock.outdated);
      final closed = setup(accounts: [account('a1')], runtime: false);
      await closed.c.load();
      expect(closed.c.block, MultiPostBlock.desktopClosed);
    },
  );

  test(
    'with no accounts it offers to connect on the computer, which opens the accounts screen there',
    () async {
      final s = setup(workspaces: [workspace('a', current: true, ready: 0)]);
      await s.c.load();
      expect(s.c.block, MultiPostBlock.noAccounts);
      await s.c.connectOnComputer();
      expect(s.link.openedAccounts, ['/a']);
    },
  );

  test(
    'switching Autopilot calls the computer and updates the account',
    () async {
      final s = setup(accounts: [account('a1')]);
      await s.c.load();
      s.link.respond('djl/multipost/setAutopilot', {
        ...account('a1'),
        'autopilot': {'dailyLimit': 5, 'expiresAt': '2099-01-01T00:00:00Z'},
      });
      await s.c.setAutopilot(s.c.accounts.single, true);
      expect(calls(s.link, 'setAutopilot').single, {
        'threadId': 't-a',
        'accountId': 'a1',
        'enabled': true,
      });
      expect(s.c.accounts.single.autopilot!.dailyLimit, 5);
    },
  );

  test(
    'a workspace that fails to load keeps the one shown and says why',
    () async {
      final link = FakeMultiPostLink()
        ..respond('djl/multipost/workspaces', {
          'workspaces': [workspace('a', current: true), workspace('b')],
        })
        ..respond('djl/multipost/state', state(accounts: [account('a1')]))
        ..respond('djl/multipost/state', StateError('Could not reach it'));
      final c = MultiPostComposerController(
        repository: MultiPostRepository(link),
        link: link,
        chatThreadId: 't-a',
        now: () => now,
      );
      addTearDown(c.dispose);
      await c.load();
      await c.chooseWorkspace(c.workspaces.last);
      expect(c.workspace!.workspaceId, 'a');
      expect(c.accounts.single.id, 'a1');
      expect(c.error, contains('Could not reach it'));
    },
  );

  test(
    'when two switches finish out of order, the last one chosen wins',
    () async {
      final link = _HeldStateLink()
        ..respond('djl/multipost/workspaces', {
          'workspaces': [
            workspace('a', current: true),
            workspace('b'),
            workspace('c'),
          ],
        });
      final c = MultiPostComposerController(
        repository: MultiPostRepository(link),
        link: link,
        chatThreadId: 't-a',
        now: () => now,
      );
      addTearDown(c.dispose);
      final loading = c.load();
      link.release('t-a', state(accounts: [account('a1')]));
      await loading;
      final toB = c.chooseWorkspace(c.workspaces[1]);
      final toC = c.chooseWorkspace(c.workspaces[2]);
      link.release('t-c', state(accounts: [account('c1')]));
      await toC;
      link.release('t-b', state(accounts: [account('b1')]));
      await toB;
      expect(c.workspace!.workspaceId, 'c');
      expect(c.accounts.single.id, 'c1');
    },
  );

  test('photos sent to one workspace are sent again after switching', () async {
    final s = setup(
      workspaces: [workspace('a', current: true), workspace('b')],
      accounts: [account('a1')],
    );
    await s.c.load();
    final slot = MultiPostMediaSlot(
      MultiPostMedia(
        file: XFile('p.jpg'),
        name: 'p.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 3,
      ),
    )..uploaded = const MultiPostFile(name: 'p.jpg', url: 'Media/a');
    s.c.media.add(slot);
    await s.c.chooseWorkspace(s.c.workspaces.last);
    expect(slot.uploaded, isNull);
  });
  test(
    'with no ready workspace and no chat it says to connect accounts, not a blank form',
    () async {
      final link = FakeMultiPostLink()
        ..respond('djl/multipost/workspaces', {'workspaces': <Object>[]});
      final c = MultiPostComposerController(
        repository: MultiPostRepository(link),
        link: link,
        now: () => now,
      );
      addTearDown(c.dispose);
      await c.load();
      expect(c.block, MultiPostBlock.noAccounts);
    },
  );

  test(
    "Open accounts goes to the chat's own project when its accounts come from another",
    () async {
      final s = setup(workspaces: [workspace('b')], accounts: [account('a1')]);
      await s.c.load();
      expect(s.c.workspace?.root, '/b');
      expect(await s.c.connectOnComputer(), isTrue);
      expect(s.link.openedAccounts, ['/a']);
    },
  );

  test("toggling Autopilot keeps the computer's clock", () async {
    final link = FakeMultiPostLink()
      ..respond('djl/multipost/workspaces', {
        'workspaces': [workspace('a', current: true)],
      })
      ..respond('djl/multipost/state', {
        ...state(accounts: [account('a1')]),
        'currentTime': DateTime.now()
            .add(const Duration(hours: 3))
            .toIso8601String(),
      })
      ..respond('djl/multipost/setAutopilot', account('a1'));
    final c = MultiPostComposerController(
      repository: MultiPostRepository(link),
      link: link,
      chatThreadId: 't-a',
    );
    addTearDown(c.dispose);
    await c.load();
    final offset = c.state!.clockOffset;
    expect(offset.inMinutes, closeTo(180, 1));
    await c.setAutopilot(c.state!.accounts.single, false);
    expect(c.state!.clockOffset, offset);
  });
}

/// Answers each chat's state only when the test says so.
class _HeldStateLink extends FakeMultiPostLink {
  final _held = <String, Completer<RemoteJson>>{};

  void release(String threadId, RemoteJson value) =>
      (_held[threadId] ??= Completer()).complete(value);

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) {
    if (method != 'djl/multipost/state') {
      return super.request(method, params, timeout: timeout);
    }
    requests.add((method: method, params: params));
    return (_held[params['threadId'] as String] ??= Completer()).future;
  }
}
