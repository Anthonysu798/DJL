import 'dart:async';
import 'dart:convert';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/domain/thread_local_state.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_phone_drawer.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/features/pairing/presentation/pairing_page.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart'
    show DraftTransport, draftDesktop, finishDraft, requests, tapDrawerChat;
import 'desktop_root_routing_test.dart' show savedPair;
import '../support/native_text_search.dart';

class OverviewTransport extends DraftTransport {
  OverviewTransport(super.pairings);
  final roots = <String, List<String>>{
    'mac-a': ['/custom/chats'],
  };
  final heldRoots = <String, Completer<RemoteJson>>{};

  /// Set to stand in for a reconnect to a new relay session.
  String? session;
  @override
  String? get sessionId => session ?? super.sessionId;
  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'project/projectlessRoots') {
      calls.add({'method': method, 'params': params, 'host': host});
      return heldRoots[host]?.future ?? {'roots': roots[host] ?? []};
    }
    return super.request(method, params, timeout: timeout);
  }
}

void seedOverview(DesktopController desktop) {
  for (final row in <RemoteJson>[
    {'id': 'studio', 'name': 'Studio thread', 'cwd': '/h/.codex/threads/one'},
    {'id': 'custom', 'name': 'Custom Studio', 'cwd': '/custom/chats/one'},
    {
      'id': 'alpha',
      'name': 'Alpha parent',
      'cwd': '/work/Alpha',
      'updatedAt': 30,
      'djlScope': 'project',
    },
    {
      'id': 'child',
      'name': 'Alpha child',
      'cwd': '/work/Alpha',
      'parentThreadId': 'alpha',
      'updatedAt': 20,
    },
    {'id': 'beta', 'name': 'Beta thread', 'cwd': '/work/Beta', 'updatedAt': 10},
    {
      'id': 'explicit',
      'name': 'Explicit project',
      'cwd': '/custom/chats/project',
      'djlScope': 'project',
    },
  ]) {
    desktop.threadList.data.upsert(row);
  }
}

Future<void> showOverview(
  WidgetTester tester,
  DesktopController desktop, {
  bool settle = true,
  bool Function()? newChatsInCode,
}) async {
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      home: PairingPage(controller: desktop, newChatsInCode: newChatsInCode),
    ),
  );
  if (settle) await tester.pumpAndSettle();
}

/// Opens a chat from the drawer and picks one of its thread actions, where
/// renaming and removing a chat live now that the home has no rows.
Future<void> chatAction(WidgetTester tester, String id, String label) async {
  await tapDrawerChat(tester, id);
  await tester.pumpAndSettle();
  await tester.tap(find.byTooltip('Thread actions'));
  await tester.pumpAndSettle();
  await tester.tap(find.text('More actions'));
  await tester.pumpAndSettle();
  await tester.ensureVisible(find.text(label));
  await tester.pumpAndSettle();
  await tester.tap(find.text(label));
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  for (final change in ['current', 'session', 'identity', 'cache']) {
    testWidgets(
      'overview rename confirmation retains its captured owner after $change',
      (tester) async {
        final remote = OverviewTransport(PairingRepository(TestCredentials()));
        final desktop = await draftDesktop(remote);
        seedOverview(desktop);
        desktop.host.bind(
          device: 'mac-a',
          session: 'overview-original',
          connected: true,
          trusted: true,
        );
        await showOverview(tester, desktop);
        await chatAction(tester, 'studio', 'Rename chat');
        await tester.enterText(
          find.byKey(const Key('desktop_chat_name')),
          'Reviewed Studio name',
        );
        if (change == 'session') {
          remote.session = 'overview-reconnected';
          desktop.host.bind(
            device: 'mac-a',
            session: 'overview-reconnected',
            connected: true,
            trusted: true,
          );
        } else if (change == 'identity') {
          final next = Pairing({
            ...desktop.active!.data,
            'macIdentityPublicKey': base64Encode(List.filled(32, 9)),
          });
          desktop.active = next;
          desktop.trusted = [next];
        } else if (change == 'cache') {
          desktop.threadList.data = ThreadLocalState.fromJson(
            desktop.threadList.data.toJson(),
          );
        }
        desktop.notifyListeners();
        await tester.pumpAndSettle();
        await tester.tap(find.text('Save name'));
        await tester.pumpAndSettle();
        expect(
          desktop.threadList.data.renames['studio'],
          change == 'current' ? 'Reviewed Studio name' : isNull,
        );
        final renames = requests(remote, 'thread/name/set');
        if (change != 'current') {
          expect(renames, isEmpty);
          expect(find.text('Workspaces'), findsNothing);
          expect(find.byTooltip('SSH terminals'), findsNothing);
          expect(requests(remote, 'djl/workspaces/terminals'), isEmpty);
          expect(find.text('Studio thread'), findsOneWidget);
        } else {
          expect(renames, hasLength(1));
          expect(renames.single['params'], {
            'thread_id': 'studio',
            'name': 'Reviewed Studio name',
          });
          expect(find.text('Reviewed Studio name'), findsOneWidget);
        }
        expect(requests(remote, 'thread/start'), isEmpty);
        await finishDraft(tester, desktop);
      },
    );
  }

  for (final change in ['current', 'session', 'cache']) {
    testWidgets(
      'overview removal confirmation retains its captured owner after $change',
      (tester) async {
        final remote = OverviewTransport(PairingRepository(TestCredentials()));
        final desktop = await draftDesktop(remote);
        seedOverview(desktop);
        desktop.host.bind(
          device: 'mac-a',
          session: 'overview-original',
          connected: true,
          trusted: true,
        );
        await showOverview(tester, desktop);
        await chatAction(tester, 'studio', 'Remove from this device');
        expect(find.text('Remove this chat from this device?'), findsOneWidget);
        if (change == 'session') {
          remote.session = 'overview-reconnected';
          desktop.host.bind(
            device: 'mac-a',
            session: 'overview-reconnected',
            connected: true,
            trusted: true,
          );
        } else if (change == 'cache') {
          desktop.threadList.data = ThreadLocalState.fromJson(
            desktop.threadList.data.toJson(),
          );
        }
        desktop.notifyListeners();
        await tester.pumpAndSettle();
        await tester.tap(find.text('Remove chat'));
        await tester.pumpAndSettle();
        expect(
          desktop.threadList.data.deleted.contains('studio'),
          change == 'current',
        );
        expect(
          requests(remote, 'thread/archive'),
          hasLength(change == 'current' ? 1 : 0),
        );
        expect(requests(remote, 'thread/start'), isEmpty);
        await finishDraft(tester, desktop);
      },
    );
  }

  testWidgets('Ask DJL with Code turned off opens a local rootless draft', (
    tester,
  ) async {
    final remote = OverviewTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    seedOverview(desktop);
    await showOverview(tester, desktop, newChatsInCode: () => false);
    await tester.tap(find.bySemanticsLabel('New chat'));
    await tester.pumpAndSettle();
    expect(find.byType(DesktopChatPage), findsOneWidget);
    expect(desktop.newChatDraft?.cwd, isNull);
    expect(desktop.newChatDraft?.source, DesktopDraftSource.generalChat);
    expect(requests(remote, 'thread/start'), isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('Ask DJL uses recent project while retaining general draft', (
    tester,
  ) async {
    final remote = OverviewTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    seedOverview(desktop);
    await showOverview(tester, desktop);
    await tester.tap(find.bySemanticsLabel('New chat'));
    await tester.pumpAndSettle();
    expect(desktop.newChatDraft?.cwd, '/work/Alpha');
    expect(desktop.newChatDraft?.source, DesktopDraftSource.generalChat);
    expect(
      find.descendant(
        of: find.byType(DesktopChatPage),
        matching: find.text('What should we work on?'),
      ),
      findsOneWidget,
    );
    expect(requests(remote, 'thread/start'), isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('Ask DJL project remains recent across pins', (tester) async {
    final remote = OverviewTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    seedOverview(desktop);
    desktop.threadList.data.pin('beta', true);
    await showOverview(tester, desktop);
    await tester.tap(find.bySemanticsLabel('New chat'));
    await tester.pumpAndSettle();
    expect(desktop.newChatDraft?.cwd, '/work/Alpha');
    expect(desktop.newChatDraft?.source, DesktopDraftSource.generalChat);
    expect(requests(remote, 'thread/start'), isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('Ask DJL grows into a draft with no Back while it is empty', (
    tester,
  ) async {
    final remote = OverviewTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    seedOverview(desktop);
    await showOverview(tester, desktop);
    await tester.tap(find.byKey(const Key('home.ask')));
    await tester.pumpAndSettle();
    final page = find.byType(DesktopChatPage);
    expect(tester.widget<DesktopChatPage>(page).fromComposer, isTrue);
    final route = ModalRoute.of(tester.element(page));
    expect(route, isA<DesktopPhoneRoute<void>>());
    expect((route! as DesktopPhoneRoute<void>).fade, isTrue);
    expect(find.byType(DesktopComposerHero), findsOneWidget);
    expect(desktop.newChatDraft, isNotNull);
    expect(find.byKey(const Key('chat.back')), findsNothing);
    expect(requests(remote, 'thread/start'), isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('a tap on the empty draft goes home; with words it stays', (
    tester,
  ) async {
    final remote = OverviewTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    seedOverview(desktop);
    await showOverview(tester, desktop, newChatsInCode: () => false);
    await tester.tap(find.byKey(const Key('home.ask')));
    await tester.pumpAndSettle();
    final page = find.byType(DesktopChatPage);
    final middle = find.descendant(
      of: page,
      matching: find.text('What should we work on?'),
    );
    final composer = find.byKey(const Key('desktop_composer'));
    EditableText input() => tester.widget<EditableText>(
      find.descendant(of: composer, matching: find.byType(EditableText)),
    );
    await tester.enterText(composer, 'Keep');
    await tester.pump();
    expect(input().focusNode.hasFocus, isTrue);
    final owner = desktop.newChatDraft;
    await tester.tap(middle);
    await tester.pumpAndSettle();
    // Words in the draft: the tap only steps the keyboard down.
    expect(page, findsOneWidget);
    expect(input().focusNode.hasFocus, isFalse);
    expect(input().controller.text, 'Keep');
    expect(desktop.newChatDraft, same(owner));
    await tester.enterText(composer, '');
    await tester.pump();
    await tester.tap(middle);
    await tester.pumpAndSettle();
    expect(page, findsNothing);
    expect(find.byKey(const Key('home.ask')), findsOneWidget);
    expect(desktop.newChatDraft, isNull);
    expect(desktop.thread, isNull);
    expect(requests(remote, 'thread/start'), isEmpty);
    await finishDraft(tester, desktop);
  });

  for (final sameMac in [false, true]) {
    testWidgets(
      'old Ask DJL action is fenced after identity change sameMac=$sameMac',
      (tester) async {
        final remote = OverviewTransport(PairingRepository(TestCredentials()));
        final desktop = await draftDesktop(remote);
        seedOverview(desktop);
        await showOverview(tester, desktop);
        final oldCompose = tester
            .widget<InkWell>(
              find.descendant(
                of: find.byKey(const Key('home.ask')),
                matching: find.byType(InkWell),
              ),
            )
            .onTap!;
        final next = Pairing({
          ...savedPair(sameMac ? 'mac-a' : 'mac-b').data,
          'macIdentityPublicKey': base64Encode(List.filled(32, 9)),
        });
        remote.host = next.macDeviceId;
        desktop.active = next;
        desktop.trusted = [next];
        await desktop.threadList.attach(next.macDeviceId);
        desktop.notifyListeners();
        oldCompose();
        await tester.pumpAndSettle();
        expect(desktop.newChatDraft, isNull);
        expect(find.byType(DesktopChatPage), findsNothing);
        expect(requests(remote, 'thread/start'), isEmpty);
        await finishDraft(tester, desktop);
      },
    );
  }

  testWidgets(
    'late projectless roots from the old Mac cannot reclassify new chats',
    (tester) async {
      final remote = OverviewTransport(PairingRepository(TestCredentials()));
      final old = remote.heldRoots['mac-a'] = Completer<RemoteJson>();
      remote.roots['mac-b'] = ['/root-b'];
      final desktop = await draftDesktop(remote);
      await showOverview(tester, desktop, settle: false);
      await tester.pump();
      expect(requests(remote, 'project/projectlessRoots'), hasLength(1));
      remote.host = 'mac-b';
      desktop.active = savedPair('mac-b');
      desktop.trusted = [desktop.active!];
      await desktop.threadList.attach('mac-b');
      desktop.threadList.data.upsert({
        'id': 'b-project',
        'name': 'B project',
        'cwd': '/root-a/project',
      });
      desktop.notifyListeners();
      await tester.pumpAndSettle();
      old.complete({
        'roots': ['/root-a'],
      });
      await tester.pumpAndSettle();
      // Still a project on the new Mac: Ask DJL starts in its folder.
      await tester.tap(find.byKey(const Key('home.ask')));
      await tester.pumpAndSettle();
      expect(desktop.newChatDraft?.cwd, '/root-a/project');
      expect(tester.takeException(), isNull);
      await finishDraft(tester, desktop);
    },
  );

  for (final layout in [
    (const Size(360, 780), 300.0, 2.2),
    (const Size(780, 360), 180.0, 1.0),
  ]) {
    testWidgets('overview remains usable with keyboard at $layout', (
      tester,
    ) async {
      await tester.binding.setSurfaceSize(layout.$1);
      addTearDown(() => tester.binding.setSurfaceSize(null));
      useAsciiNativeSearch();
      addTearDown(clearNativeSearchFixture);
      final remote = OverviewTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote);
      seedOverview(desktop);
      await tester.pumpWidget(
        MaterialApp(
          theme: djlTheme(Brightness.light),
          home: Builder(
            builder: (context) => MediaQuery(
              data: MediaQuery.of(context).copyWith(
                textScaler: TextScaler.linear(layout.$3),
                viewInsets: EdgeInsets.only(bottom: layout.$2),
              ),
              child: PairingPage(controller: desktop),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      // The tab bar steps aside for the keyboard.
      expect(find.byKey(const Key('home.tab.chats')), findsNothing);
      // The chats are in the drawer; its search takes text with the
      // keyboard up.
      await tester.tap(find.byTooltip('Open navigation'));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Search chats'));
      await tester.pumpAndSettle();
      final search = find.byKey(const Key('navigation.search'));
      await tester.enterText(search, 'Custom');
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      final row = find.descendant(
        of: find.byKey(const Key('navigation.list')),
        matching: find.text('Custom Studio'),
      );
      expect(row, findsOneWidget);
      await tester.ensureVisible(row);
      await tester.pumpAndSettle();
      expect(row.hitTestable(), findsOneWidget);
      await finishDraft(tester, desktop);
    });
  }
}
