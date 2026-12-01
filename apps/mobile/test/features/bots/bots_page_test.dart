import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/bots/presentation/bots_controller.dart';
import 'package:djl_mobile/features/bots/presentation/bots_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../core/cloud_client_test.dart' show TestCredentials;
import '../desktop_new_chat_draft_test.dart'
    show draftDesktop, finishDraft, requests;
import '../desktop_overview_test.dart'
    show OverviewTransport, chooseOverviewScope, showOverview;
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
    return super.request(method, params, timeout: timeout);
  }
}

Future<List<String>> mountList(WidgetTester tester, FakeBotsLink link) async {
  final opened = <String>[];
  final controller = BotsController(link);
  addTearDown(controller.dispose);
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(Brightness.light),
      home: Scaffold(
        body: BotsList(
          controller: controller,
          onOpen: (threadId) async => opened.add(threadId),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return opened;
}

Finder botsTab() => find.byKey(const Key('home.tab.bots'));

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('renders rows from djl/bots/list', (tester) async {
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
    // Hidden bots stay folded away until asked for.
    expect(find.text('Hidden bots'), findsOneWidget);
    expect(find.text('Old bot'), findsNothing);
    await tester.tap(find.text('Hidden bots'));
    await tester.pumpAndSettle();
    expect(find.text('Old bot'), findsOneWidget);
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
    expect(find.text('Drafts posts'), findsNothing);
  });

  testWidgets('tap opens chat', (tester) async {
    final link = FakeBotsLink()
      ..bots.add(fakeBot('writer', 'Writer', latestThreadId: 't-w'));
    final opened = await mountList(tester, link);
    await tester.tap(find.text('Writer'));
    await tester.pumpAndSettle();
    expect(opened, ['t-w']);
    expect(link.calls('djl/bots/newChat'), isEmpty);
  });

  testWidgets('no latest thread → newChat then open', (tester) async {
    final link = FakeBotsLink()..bots.add(fakeBot('writer', 'Writer'));
    final opened = await mountList(tester, link);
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
    final opened = await mountList(tester, link);
    await tester.tap(find.byKey(const Key('bots.newChat.writer')));
    await tester.pumpAndSettle();
    expect(link.calls('djl/bots/newChat'), [
      {'botId': 'writer'},
    ]);
    expect(opened, ['new-thread-1']);
  });

  testWidgets('no bots: says to create them on the computer', (tester) async {
    await mountList(tester, FakeBotsLink());
    expect(find.text('Create bots on your computer.'), findsOneWidget);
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
    expect(find.text('Studio chat'), findsOneWidget);
    expect(find.text('Bot chat'), findsNothing);
    await chooseOverviewScope(tester, 'Code');
    expect(find.text('Plain chat'), findsOneWidget);
    expect(find.text('Bot chat'), findsNothing);
    expect(find.text('Bot chat read'), findsNothing);
    await finishDraft(tester, desktop);
  });
}
