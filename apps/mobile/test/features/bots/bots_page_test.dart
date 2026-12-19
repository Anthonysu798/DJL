import 'dart:async';

import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/bots/presentation/bot_card.dart';
import 'package:djl_mobile/features/bots/presentation/bots_controller.dart';
import 'package:djl_mobile/features/bots/presentation/bots_page.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/desktop/domain/thread_local_state.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_navigation_menu.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../core/cloud_client_test.dart' show TestCredentials;
import '../desktop_new_chat_draft_test.dart'
    show draftDesktop, finishDraft, requests;
import '../desktop_overview_test.dart' show OverviewTransport, showOverview;
import '../desktop_reasoning_controller_test.dart' show reasoningDesktop;
import '../settings/usage_accounts_wiring_test.dart' show UsageTransport;
import 'fake_bots_link.dart';

/// The overview's transport plus a computer that serves bots.
class BotsTransport extends OverviewTransport {
  BotsTransport(super.pairings);
  final bots = <RemoteJson>[];

  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'djl/bots/list') {
      calls.add({'method': method, 'params': params});
      return {'bots': bots};
    }
    if (method == 'djl/bots/newChat') {
      calls.add({'method': method, 'params': params});
      return {'threadId': 'bot-new-thread'};
    }
    // Like the gateway, reading a bot chat calls it a project chat and
    // leaves out the bot id.
    if ((method == 'thread/read' || method == 'thread/resume') &&
        params['threadId'] == 'bot-new-thread') {
      calls.add({'method': method, 'params': params});
      return {
        'thread': {
          'id': 'bot-new-thread',
          'name': 'Fresh chat',
          'cwd': '/bots/fresh',
          'djlScope': 'project',
          'turns': [],
        },
      };
    }
    return super.request(method, params, timeout: timeout);
  }
}

/// Mounts the Bots tab on a phone-sized screen. Working bots move, so
/// [reduceMotion] is on unless a test is about motion.
Future<({List<String> opened, BotsController controller})> mountList(
  WidgetTester tester,
  FakeBotsLink link, {
  bool reduceMotion = true,
  bool settle = true,
  double height = 1600,
  double width = 390,
  double textScale = 1,
  Locale? locale,
}) async {
  tester.view
    ..physicalSize = Size(width * 3, height * 3)
    ..devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  final opened = <String>[];
  final controller = BotsController(link);
  addTearDown(controller.dispose);
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      locale: locale,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          disableAnimations: reduceMotion,
          textScaler: TextScaler.linear(textScale),
        ),
        child: child!,
      ),
      home: Scaffold(
        body: BotsList(
          controller: controller,
          onOpen: (threadId) async => opened.add(threadId),
        ),
      ),
    ),
  );
  if (settle) {
    await tester.pumpAndSettle();
  } else {
    await tester.pump();
    await tester.pump();
  }
  return (opened: opened, controller: controller);
}

Finder botsTab() => find.byKey(const Key('home.tab.bots'));

/// Opens the ☰ drawer, where the phone lists its chats.
Future<void> openChats(WidgetTester tester) async {
  await tester.tap(find.byTooltip('Open navigation'));
  await tester.pumpAndSettle();
}

Finder chatRow(String name) => find.descendant(
  of: find.byKey(const Key('navigation.list')),
  matching: find.text(name),
);

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('renders cards from djl/bots/list', (tester) async {
    final link = FakeBotsLink()
      ..bots.addAll([
        fakeBot(
          'researcher',
          'Researcher',
          emoji: '🔎',
          status: 'working',
          pinned: true,
          latestThreadId: 't-r',
        ),
        fakeBot('writer', 'Writer', description: 'Drafts posts'),
        fakeBot('helper', 'Helper', status: 'waiting'),
        fakeBot('fixer', 'Fixer', status: 'failed', color: 'not a colour'),
        fakeBot('old', 'Old bot', hidden: true),
      ]);
    await mountList(tester, link);

    expect(link.calls('djl/bots/list'), hasLength(1));
    expect(find.text('Researcher'), findsOneWidget);
    expect(find.text('🔎'), findsOneWidget);
    expect(find.text('Working…'), findsOneWidget);
    expect(find.text('Drafts posts'), findsOneWidget);
    expect(find.text('Needs your answer'), findsOneWidget);
    expect(find.text('Something went wrong'), findsOneWidget);
    // Pinned first, under its own heading, then the rest of the team.
    expect(find.text('Pinned'), findsOneWidget);
    expect(find.text('Your team'), findsOneWidget);
    expect(
      tester.getTopLeft(find.text('Researcher')).dy,
      lessThan(tester.getTopLeft(find.text('Writer')).dy),
    );
    // Each busy bot says so in a chip on its card.
    expect(find.byKey(const Key('bots.status.researcher')), findsOneWidget);
    expect(find.byKey(const Key('bots.status.writer')), findsNothing);
    // Two columns on a phone: the team sits side by side.
    Offset card(String name) => tester.getTopLeft(
      find.ancestor(of: find.text(name), matching: find.byType(BotCard)),
    );
    expect(card('Writer').dy, card('Helper').dy);
    expect(card('Writer').dx, lessThan(card('Helper').dx));
    // Hidden bots stay folded away until asked for, with their count.
    expect(find.text('Hidden buddies · 1'), findsOneWidget);
    expect(find.text('Old bot'), findsNothing);
    await tester.tap(find.text('Hidden buddies · 1'));
    await tester.pumpAndSettle();
    expect(find.text('Old bot'), findsOneWidget);
    // Shown dimmed.
    final dim = tester.widget<AnimatedOpacity>(
      find
          .ancestor(
            of: find.text('Old bot'),
            matching: find.byType(AnimatedOpacity),
          )
          .first,
    );
    expect(dim.opacity, lessThan(1));
    expect(tester.takeException(), isNull);
  });

  testWidgets('an unread finished chat shows Done', (tester) async {
    final link = FakeBotsLink()
      ..bots.add(
        fakeBot('writer', 'Writer', description: 'Drafts posts')
          ..['latestThreadId'] = 't-w',
      )
      ..unreadThreads.add('t-w');
    await mountList(tester, link);
    expect(find.text('Done'), findsOneWidget);
    expect(find.byKey(const Key('bots.status.writer')), findsOneWidget);
    // The card still says what the bot does.
    expect(find.text('Drafts posts'), findsOneWidget);
  });

  testWidgets('tap opens chat', (tester) async {
    final link = FakeBotsLink()
      ..bots.add(fakeBot('writer', 'Writer', latestThreadId: 't-w'));
    final (:opened, controller: _) = await mountList(tester, link);
    await tester.tap(find.text('Writer'));
    await tester.pumpAndSettle();
    expect(opened, ['t-w']);
    expect(link.calls('djl/bots/newChat'), isEmpty);
  });

  testWidgets('no latest thread → newChat then open', (tester) async {
    final link = FakeBotsLink()..bots.add(fakeBot('writer', 'Writer'));
    final (:opened, controller: _) = await mountList(tester, link);
    await tester.tap(find.text('Writer'));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/newChat'), [
      {'botId': 'writer'},
    ]);
    expect(opened, ['new-thread-1']);
  });

  testWidgets('+ starts a new chat even when there is one', (tester) async {
    final link = FakeBotsLink()
      ..bots.add(fakeBot('writer', 'Writer', latestThreadId: 't-w'));
    final (:opened, controller: _) = await mountList(tester, link);
    await tester.tap(find.byKey(const Key('bots.newChat.writer')));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/newChat'), [
      {'botId': 'writer'},
    ]);
    expect(opened, ['new-thread-1']);
  });

  testWidgets('no bots: says to create them on the computer', (tester) async {
    await mountList(tester, FakeBotsLink());
    expect(find.text('Create buddies on your computer.'), findsOneWidget);
  });

  test("the flag comes from the computer's initialize answer", () async {
    final on = await reasoningDesktop(
      UsageTransport(capabilities: {'djlBots': true}),
    );
    expect(on.supportsBots, isTrue);
    on.dispose();
    final off = await reasoningDesktop(UsageTransport());
    expect(off.supportsBots, isFalse);
    off.dispose();
  });

  testWidgets('tab hidden without djlBots capability', (tester) async {
    final remote = BotsTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    await showOverview(tester, desktop);
    expect(find.byKey(const Key('home.tab.chats')), findsOneWidget);
    expect(botsTab(), findsNothing);
    expect(requests(remote, 'djl/bots/list'), isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('the Bots tab opens a bot chat on the phone', (tester) async {
    final remote = BotsTransport(PairingRepository(TestCredentials()))
      ..bots.addAll([
        fakeBot('writer', 'Writer', latestThreadId: 'bot-thread'),
        fakeBot('fresh', 'Fresh'),
      ]);
    final DesktopController desktop = await draftDesktop(remote)
      ..supportsBots = true;
    await showOverview(tester, desktop);
    await tester.tap(botsTab());
    await tester.pumpAndSettle();
    expect(find.text('Writer'), findsOneWidget);

    await tester.tap(find.text('Writer'));
    await tester.pumpAndSettle();
    expect(find.byType(DesktopChatPage), findsOneWidget);
    expect(desktop.thread?['id'], 'bot-thread');
    expect(requests(remote, 'djl/bots/newChat'), isEmpty);

    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Fresh'));
    await tester.pumpAndSettle();
    expect(requests(remote, 'djl/bots/newChat').single['params'], {
      'botId': 'fresh',
    });
    expect(find.byType(DesktopChatPage), findsOneWidget);
    expect(desktop.thread?['id'], 'bot-new-thread');
    await finishDraft(tester, desktop);
  });

  testWidgets('bot threads not duplicated in chats', (tester) async {
    final remote = BotsTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote)
      ..supportsBots = true;
    for (final row in <RemoteJson>[
      {
        'id': 'plain',
        'name': 'Plain chat',
        'cwd': '/work/Alpha',
        'djlScope': 'project',
      },
      {
        'id': 'bot-chat',
        'name': 'Bot chat',
        'cwd': '/bots/writer',
        'djlScope': 'bot',
        'botId': 'writer',
      },
      // A later thread/read says "project" again; the bot id remains.
      {
        'id': 'bot-read',
        'name': 'Bot chat read',
        'cwd': '/bots/writer',
        'djlScope': 'project',
        'botId': 'writer',
      },
      {'id': 'studio', 'name': 'Studio chat', 'cwd': '/h/.codex/threads/1'},
    ]) {
      desktop.threadList.data.upsert(row);
    }
    await showOverview(tester, desktop);
    await openChats(tester);
    expect(chatRow('Studio chat'), findsOneWidget);
    expect(chatRow('Plain chat'), findsOneWidget);
    expect(chatRow('Bot chat'), findsNothing);
    expect(chatRow('Bot chat read'), findsNothing);
    await finishDraft(tester, desktop);
  });

  testWidgets('a new chat is tagged as the bot\'s before it opens', (
    tester,
  ) async {
    final link = FakeBotsLink()
      ..bots.add(fakeBot('writer', 'Writer'))
      ..bots.add(fakeBot('reader', 'Reader', latestThreadId: 't-r'));
    final (:opened, controller: _) = await mountList(tester, link);
    // The list's latest chats are tagged, without making up missing ones.
    expect(link.marks, [('t-r', 'reader', false)]);
    link.marks.clear();
    await tester.tap(find.text('Writer'));
    await tester.pumpAndSettle();
    expect(link.marks.first, ('new-thread-1', 'writer', true));
    expect(opened, ['new-thread-1']);
  });

  testWidgets('a failed refresh after the first load is shown', (tester) async {
    final link = FakeBotsLink()..bots.add(fakeBot('writer', 'Writer'));
    final (opened: _, :controller) = await mountList(tester, link);
    link.failures['djl/bots/list'] = const RemoteRpcException(
      -32000,
      'The computer is busy.',
      null,
    );
    await controller.refresh();
    await tester.pumpAndSettle();
    expect(find.text('Writer'), findsOneWidget);
    expect(find.byKey(const Key('bots.refreshError')), findsOneWidget);
    expect(find.text('The computer is busy.'), findsOneWidget);
    await controller.refresh();
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('bots.refreshError')), findsNothing);
  });

  testWidgets('a bot chat started on the phone stays out of Chats', (
    tester,
  ) async {
    final remote = BotsTransport(PairingRepository(TestCredentials()))
      ..bots.add(fakeBot('fresh', 'Fresh'));
    final desktop = await draftDesktop(remote)
      ..supportsBots = true;
    await showOverview(tester, desktop);
    await tester.tap(botsTab());
    await tester.pumpAndSettle();
    await tester.tap(find.text('Fresh'));
    await tester.pumpAndSettle();
    expect(find.byType(DesktopChatPage), findsOneWidget);
    expect(desktop.thread?['id'], 'bot-new-thread');
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('home.tab.chats')));
    await tester.pumpAndSettle();
    await openChats(tester);
    expect(find.byKey(const Key('navigation.list')), findsOneWidget);
    expect(chatRow('Fresh chat'), findsNothing);
    expect(desktopPhoneThreads(desktop.threadList.data), isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets("a bot's latest chat stays out of Chats before thread/list", (
    tester,
  ) async {
    final remote = BotsTransport(PairingRepository(TestCredentials()))
      ..bots.add(fakeBot('writer', 'Writer', latestThreadId: 'known'));
    final desktop = await draftDesktop(remote)
      ..supportsBots = true;
    desktop.threadList.data.upsert({
      'id': 'known',
      'name': 'Known bot chat',
      'cwd': '/bots/writer',
      'djlScope': 'project',
    });
    await showOverview(tester, desktop);
    await openChats(tester);
    expect(find.byKey(const Key('navigation.list')), findsOneWidget);
    expect(chatRow('Known bot chat'), findsNothing);
    await finishDraft(tester, desktop);
  });

  test('the drawer leaves bot chats to the Bots tab', () {
    final data = ThreadLocalState()
      ..upsert({'id': 'plain', 'name': 'Plain'})
      ..upsert({'id': 'tagged', 'djlScope': 'bot', 'botId': 'b'})
      ..upsert({'id': 'read', 'djlScope': 'project', 'botId': 'b'});
    expect(desktopPhoneThreads(data).map((t) => t['id']), ['plain']);
  });

  testWidgets('losing djlBots on the Bots tab returns to Chats', (
    tester,
  ) async {
    final remote = BotsTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote)
      ..supportsBots = true;
    await showOverview(tester, desktop);
    await tester.tap(botsTab());
    await tester.pumpAndSettle();
    // Ask DJL shows on Chats only.
    expect(find.byKey(const Key('home.ask')), findsNothing);
    desktop.supportsBots = false;
    // ignore: invalid_use_of_protected_member, invalid_use_of_visible_for_testing_member
    desktop.notifyListeners();
    await tester.pumpAndSettle();
    expect(botsTab(), findsNothing);
    expect(find.byKey(const Key('home.ask')), findsOneWidget);
    // Bots coming back does not reopen the tab on its own.
    desktop.supportsBots = true;
    // ignore: invalid_use_of_protected_member, invalid_use_of_visible_for_testing_member
    desktop.notifyListeners();
    await tester.pumpAndSettle();
    expect(botsTab(), findsOneWidget);
    expect(find.byKey(const Key('home.ask')), findsOneWidget);
    await finishDraft(tester, desktop);
  });

  test("switching to another computer drops the first one's bots", () async {
    final link = FakeBotsLink()..bots.add(fakeBot('a', 'Scout'));
    final controller = BotsController(link);
    addTearDown(controller.dispose);
    await pumpEventQueue();
    expect(controller.bots.map((bot) => bot.name), ['Scout']);

    link.bots
      ..clear()
      ..add(fakeBot('b', 'Echo'));
    link.computerId = 'mac-2';
    link.notifyListeners();
    // While the second computer's list loads, the first one's bots are gone.
    expect(controller.bots, isEmpty);
    expect(controller.loaded, isFalse);
    await pumpEventQueue();
    expect(controller.bots.map((bot) => bot.name), ['Echo']);
  });

  test("a list still loading for the old computer never lands", () async {
    final link = FakeBotsLink()..bots.add(fakeBot('a', 'Scout'));
    final firstList = Completer<void>();
    link.listGate = firstList;
    final controller = BotsController(link);
    addTearDown(controller.dispose);
    await pumpEventQueue();

    // The first computer's list is still in flight when the phone switches.
    link.listGate = null;
    link.bots
      ..clear()
      ..add(fakeBot('b', 'Echo'));
    link.computerId = 'mac-2';
    link.notifyListeners();
    await pumpEventQueue();
    expect(controller.bots.map((bot) => bot.name), ['Echo']);

    firstList.complete();
    await pumpEventQueue();
    expect(controller.bots.map((bot) => bot.name), ['Echo']);
    expect(controller.loading, isFalse);
  });
}
