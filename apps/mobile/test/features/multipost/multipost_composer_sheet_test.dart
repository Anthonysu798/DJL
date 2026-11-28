import 'dart:io';

import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/design/djl_icons.dart';
import 'package:djl_mobile/core/presentation/djl_switch.dart';
import 'package:djl_mobile/features/multipost/data/multipost_media.dart';
import 'package:djl_mobile/features/multipost/data/multipost_repository.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_composer_controller.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_composer_sheet.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_thread_card.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';

import 'fake_multipost_link.dart';

Map<String, dynamic> account(
  String id, {
  String status = 'connected',
  String platform = 'x',
  Map<String, dynamic>? autopilot,
}) => {
  'id': id,
  'platformKey': platform,
  'label': id,
  'status': status,
  'autopilot': ?autopilot,
};

class _Picker extends MultiPostMediaPicker {
  _Picker(this.files);
  final List<XFile> files;
  @override
  Future<List<XFile>> pickPhotosAndVideos() async => files;
}

Future<({MultiPostComposerController c, FakeMultiPostLink link})> show(
  WidgetTester tester, {
  List<Map<String, dynamic>> accounts = const [],
  bool online = true,
  bool supported = true,
  Brightness brightness = Brightness.light,
  double scale = 1,
  Size size = const Size(402, 874),
  String? currentTime,
  List<XFile> picked = const [],
  bool chatsOwn = true,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final link = FakeMultiPostLink(online: online, supported: supported)
    ..respond('djl/multipost/workspaces', {
      'workspaces': [
        {
          'workspaceId': 'w',
          'root': '/a',
          'title': 'A',
          'threadId': 't-a',
          'readyAccounts': 1,
          'current': chatsOwn,
        },
      ],
    })
    ..respond('djl/multipost/state', {
      'accounts': accounts,
      'capabilities': [
        {
          'platformKey': 'x',
          'kind': 'dynamic',
          'displayName': 'X',
          'identitySupported': true,
        },
      ],
      'runtimeAvailable': true,
      'currentTime': ?currentTime,
    });
  final c = MultiPostComposerController(
    repository: MultiPostRepository(link),
    link: link,
    chatThreadId: 't-a',
    chatWorkspaceRoot: chatsOwn ? '/a' : '/mine',
    picker: _Picker(picked),
  );
  addTearDown(c.dispose);
  await c.load();
  Widget app(Brightness b) => MaterialApp(
    theme: djlTheme(b),
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(
        context,
      ).copyWith(textScaler: TextScaler.linear(scale)),
      child: child!,
    ),
    home: Scaffold(body: MultiPostComposerSheet(controller: c)),
  );
  await tester.pumpWidget(app(brightness));
  await tester.pumpAndSettle();
  return (c: c, link: link);
}

void main() {
  testWidgets(
    'an outdated computer shows Update DJL on your computer to use this',
    (tester) async {
      await show(tester, supported: false);
      expect(find.text(appStrings.desktopFeatureNeedsUpdate), findsOneWidget);
    },
  );

  testWidgets(
    'turning Autopilot on asks first and shows the limits; turning it off does not',
    (tester) async {
      final s = await show(tester, accounts: [account('a1')]);
      final toggle = find.byKey(const Key('multipost.autopilot.a1'));
      await tester.ensureVisible(toggle);
      await tester.tap(toggle);
      await tester.pumpAndSettle();
      expect(find.text(appStrings.multipostAutopilotDaily(5)), findsOneWidget);
      expect(find.text(appStrings.multipostAutopilotExpiry), findsOneWidget);
      await tester.tap(find.text(appStrings.commonCancel));
      await tester.pumpAndSettle();
      expect(
        s.link.requests.where((r) => r.method == 'djl/multipost/setAutopilot'),
        isEmpty,
      );
      s.link.respond('djl/multipost/setAutopilot', {
        ...account('a1'),
        'autopilot': {'dailyLimit': 5, 'expiresAt': '2099-01-01T00:00:00Z'},
      });
      await tester.tap(toggle);
      await tester.pumpAndSettle();
      await tester.tap(find.text(appStrings.multipostAutopilotTurnOn).last);
      await tester.pumpAndSettle();
      expect(s.link.requests.last.params['enabled'], isTrue);
      s.link.respond('djl/multipost/setAutopilot', account('a1'));
      await tester.tap(toggle);
      await tester.pumpAndSettle();
      expect(find.text(appStrings.multipostAutopilotExpiry), findsNothing);
      expect(s.link.requests.last.params['enabled'], isFalse);
    },
  );

  testWidgets(
    'Autopilot is offered only on signed-in accounts, and a refusal snaps the switch back',
    (tester) async {
      final s = await show(
        tester,
        accounts: [
          account('a1'),
          account('hook', status: 'needs-login', platform: 'webhook'),
        ],
      );
      final hook = find.byKey(const Key('multipost.autopilot.hook'));
      await tester.ensureVisible(hook);
      expect(
        tester
            .widget<DjlSwitch>(
              find.descendant(
                of: hook,
                matching: find.byType(DjlSwitch),
                matchRoot: true,
              ),
            )
            .onChanged,
        isNull,
      );
      s.link.respond(
        'djl/multipost/setAutopilot',
        StateError('Sign in to this account before switching on Autopilot'),
      );
      final toggle = find.byKey(const Key('multipost.autopilot.a1'));
      await tester.tap(toggle);
      await tester.pumpAndSettle();
      await tester.tap(find.text(appStrings.multipostAutopilotTurnOn).last);
      await tester.pumpAndSettle();
      expect(find.textContaining('Sign in to this account'), findsOneWidget);
      expect(
        tester
            .widget<DjlSwitch>(
              find.descendant(
                of: toggle,
                matching: find.byType(DjlSwitch),
                matchRoot: true,
              ),
            )
            .value,
        isFalse,
      );
    },
  );

  testWidgets(
    'with no accounts it shows Connect accounts on your computer and opens it there',
    (tester) async {
      final s = await show(tester);
      expect(find.text(appStrings.multipostConnectOnComputer), findsOneWidget);
      await tester.tap(find.text(appStrings.multipostOpenAccounts));
      await tester.pumpAndSettle();
      expect(s.link.openedAccounts, ['/a']);
      expect(find.text(appStrings.multipostFinishOnComputer), findsOneWidget);
    },
  );

  testWidgets(
    "Autopilot shows off once the computer's clock is past its end, whatever the phone's clock says",
    (tester) async {
      final phone = DateTime.now().toUtc();
      await show(
        tester,
        accounts: [
          account(
            'a1',
            autopilot: {
              'dailyLimit': 5,
              'expiresAt': phone
                  .add(const Duration(hours: 1))
                  .toIso8601String(),
            },
          ),
        ],
        currentTime: phone.add(const Duration(hours: 2)).toIso8601String(),
      );
      final toggle = find.byKey(const Key('multipost.autopilot.a1'));
      expect(
        tester
            .widget<DjlSwitch>(
              find.descendant(
                of: toggle,
                matching: find.byType(DjlSwitch),
                matchRoot: true,
              ),
            )
            .value,
        isFalse,
      );
    },
  );

  testWidgets(
    'after posting, results have their own heading and scheduled lines show the time',
    (tester) async {
      final at = DateTime.utc(2099, 1, 1, 15, 30);
      final s = await show(tester, accounts: [account('a1')]);
      s.c.setSchedule(at);
      await tester.pumpAndSettle();
      final context = tester.element(find.byType(MultiPostComposerSheet));
      expect(
        find.text(appStrings.multipostScheduledFor(multiPostWhen(context, at))),
        findsOneWidget,
      );
      s.link.respond('djl/multipost/quickPost', {
        'posted': true,
        'jobs': [
          {
            'id': 'j1',
            'draftId': 'd',
            'revision': 1,
            'accountId': 'a1',
            'state': 'queued',
            'dueAt': at.toIso8601String(),
            'scheduledAt': at.toIso8601String(),
            'createdAt': '2026-11-27T00:00:00Z',
          },
        ],
        'skipped': <Object>[],
      });
      await tester.enterText(find.byKey(const Key('multipost.text')), 'Hi');
      await tester.pump();
      await tester.tap(find.byKey(const Key('multipost.post')));
      await tester.pump(const Duration(milliseconds: 50));
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text(appStrings.multipostResults), findsOneWidget);
      expect(
        find.text(
          appStrings.multipostScheduledLine('a1', multiPostWhen(context, at)),
        ),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'a post-now result says it is posting, not scheduled, and keeps checking',
    (tester) async {
      final s = await show(tester, accounts: [account('a1')]);
      final soon = DateTime.now().toUtc().add(const Duration(seconds: 4));
      s.link
        ..respond('djl/multipost/quickPost', {
          'posted': true,
          'jobs': [
            {
              'id': 'j1',
              'draftId': 'd',
              'revision': 1,
              'accountId': 'a1',
              'state': 'queued',
              'dueAt': soon.toIso8601String(),
              'createdAt': DateTime.now().toUtc().toIso8601String(),
            },
          ],
          'skipped': <Object>[],
        })
        ..respond('djl/multipost/state', {
          'accounts': [account('a1')],
          'runtimeAvailable': true,
          'jobs': [
            {
              'id': 'j1',
              'draftId': 'd',
              'revision': 1,
              'accountId': 'a1',
              'state': 'delivered',
              'dueAt': soon.toIso8601String(),
              'createdAt': DateTime.now().toUtc().toIso8601String(),
            },
          ],
        })
        ..respond('djl/multipost/state', {
          'accounts': [account('a1')],
          'runtimeAvailable': true,
          'jobs': [
            {
              'id': 'j1',
              'draftId': 'd',
              'revision': 1,
              'accountId': 'a1',
              'state': 'delivered',
              'dueAt': soon.toIso8601String(),
              'createdAt': DateTime.now().toUtc().toIso8601String(),
            },
          ],
        });
      await tester.enterText(find.byKey(const Key('multipost.text')), 'Hi');
      await tester.pump();
      await tester.tap(find.byKey(const Key('multipost.post')));
      await tester.pump(const Duration(milliseconds: 50));
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text(appStrings.multipostPosting('a1')), findsOneWidget);
      await tester.pump(const Duration(seconds: 4));
      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text(appStrings.multipostPosted('a1')), findsOneWidget);
    },
  );

  testWidgets('a picked photo shows as a thumbnail, not its file name', (
    tester,
  ) async {
    final dir = Directory.systemTemp.createTempSync('mp_thumb');
    addTearDown(() => dir.deleteSync(recursive: true));
    final file = File('${dir.path}/image_picker_ABC123.png')
      ..writeAsBytesSync(_png);
    final s = await show(
      tester,
      accounts: [account('a1')],
      picked: [XFile(file.path)],
    );
    await tester.runAsync(s.c.addPhotosAndVideos);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('multipost.thumb.0')), findsOneWidget);
    expect(find.textContaining('image_picker'), findsNothing);
    // Until the photo has decoded, the tile shows its icon, not a blank.
    expect(
      find.descendant(
        of: find.byKey(const Key('multipost.thumb.0')),
        matching: find.byIcon(DjlIcons.image),
      ),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('multipost.thumb.0.remove')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('multipost.thumb.0')), findsNothing);
  });

  testWidgets(
    "says where the accounts come from when they are another project's",
    (tester) async {
      await show(tester, accounts: [account('a1')], chatsOwn: false);
      expect(find.text(appStrings.multipostAccountsFrom), findsOneWidget);
      expect(find.text('A'), findsOneWidget);
    },
  );

  testWidgets('an offline computer disables posting and says why', (
    tester,
  ) async {
    await show(tester, accounts: [account('a1')], online: false);
    expect(find.text(appStrings.multipostOffline), findsOneWidget);
    expect(find.byKey(const Key('multipost.text')), findsNothing);
  });

  testWidgets('the text stays when the theme is toggled', (tester) async {
    final s = await show(tester, accounts: [account('a1')]);
    await tester.enterText(
      find.byKey(const Key('multipost.text')),
      'Hello world',
    );
    await tester.pump();
    final before = tester.state<EditableTextState>(find.byType(EditableText));
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.dark),
        home: Scaffold(body: MultiPostComposerSheet(controller: s.c)),
      ),
    );
    await tester.pumpAndSettle();
    expect(
      tester.state<EditableTextState>(find.byType(EditableText)),
      same(before),
    );
    expect(find.text('Hello world'), findsOneWidget);
  });

  for (final brightness in Brightness.values) {
    testWidgets('fits a small phone with large text in $brightness', (
      tester,
    ) async {
      await show(
        tester,
        accounts: [account('a1'), account('a2')],
        brightness: brightness,
        scale: 1.3,
        size: const Size(375, 667),
      );
      expect(tester.takeException(), isNull);
    });
  }
}

// A 1x1 transparent PNG.
const _png = <int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, //
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, //
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00, //
  0x0D, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00, //
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49, //
  0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82, //
];
