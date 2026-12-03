import 'dart:io';

import 'package:djl_mobile/features/bots/data/bots_repository.dart';
import 'package:djl_mobile/features/bots/presentation/bot_avatar.dart';
import 'package:djl_mobile/features/bots/presentation/bot_motion.dart';
import 'package:djl_mobile/core/design/djl_tokens.dart';
import 'package:djl_mobile/features/bots/presentation/bot_pickers.dart';
import 'package:djl_mobile/features/bots/presentation/bot_sheet_parts.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../core/cloud_client_test.dart' show TestCredentials;
import '../desktop_new_chat_draft_test.dart'
    show draftDesktop, finishDraft, requests;
import '../desktop_overview_test.dart' show showOverview;
import 'bots_page_test.dart' show BotsTransport, botsTab, mountList;
import 'fake_bots_link.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_model_panel.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_effort_slider.dart';

/// Opens [botId]'s sheet from its card's ⋯ button.
Future<void> openSheet(WidgetTester tester, String botId) async {
  await tester.tap(find.byKey(Key('bots.more.$botId')));
  await tester.pumpAndSettle();
  expect(find.byKey(const Key('bots.sheet')), findsOneWidget);
}

/// The `djl/bots/update` calls without the bot id.
List<RemoteJson> updates(FakeBotsLink link) => [
  for (final call in link.calls('djl/bots/update')) {...call}..remove('botId'),
];

Future<FakeBotsLink> mountSheet(
  WidgetTester tester, {
  bool settingsSupported = true,
  String permission = 'ask',
}) async {
  final link = FakeBotsLink(settingsSupported: settingsSupported)
    ..bots.add(fakeBot('w', 'Writer', description: 'Drafts posts'));
  (link.detailsOf('w')['bot'] as RemoteJson)['permission'] = permission;
  await mountList(tester, link, height: 3200);
  await openSheet(tester, 'w');
  return link;
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  group('grid', () {
    testWidgets('no bots: three fanned tiles and the copy', (tester) async {
      await mountList(tester, FakeBotsLink());
      expect(find.text('No bots yet'), findsOneWidget);
      expect(find.text('🦊'), findsOneWidget);
      expect(find.text('🔭'), findsOneWidget);
    });

    testWidgets('a mascot is the card\'s art, floating while it works', (
      tester,
    ) async {
      final link = FakeBotsLink()
        ..bots.addAll([
          fakeBot('r', 'Researcher', mascot: 'fox', status: 'working'),
          fakeBot('g', 'Ghost', emoji: '👻', mascot: 'griffin'),
        ]);
      await mountList(tester, link, reduceMotion: false, settle: false);
      await tester.pump(const Duration(seconds: 1));
      final art = find.byKey(const Key('bots.mascot.fox'));
      expect(art, findsOneWidget);
      expect(
        find.ancestor(of: art, matching: find.byType(BotLoop)),
        findsOneWidget,
      );
      expect(
        tester
            .widget<BotLoop>(
              find.ancestor(of: art, matching: find.byType(BotLoop)),
            )
            .active,
        isTrue,
      );
      // Bigger than the 64 pt emoji was, and square.
      final size = tester.getSize(art);
      expect(size.width, greaterThan(64));
      expect(size.width, size.height);
      expect(find.byKey(const Key('bots.status.r')), findsOneWidget);
      // A mascot this phone lacks shows the emoji.
      expect(find.text('👻'), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
    });

    group('animated mascots', () {
      String asset(WidgetTester tester, String id) {
        final image = tester.widget<Image>(
          find.descendant(
            of: find.byKey(Key('bots.mascot.$id')),
            matching: find.byType(Image),
          ),
        );
        return ((image.image as ResizeImage).imageProvider as AssetImage)
            .assetName;
      }

      FakeBotsLink team() => FakeBotsLink()
        ..bots.addAll([
          fakeBot('p', 'Planner', mascot: 'panda'),
          fakeBot('h', 'Helper', mascot: 'hedgehog'),
        ]);

      testWidgets('an animated mascot plays its loop and hops on press', (
        tester,
      ) async {
        await mountList(tester, team(), reduceMotion: false, settle: false);
        await tester.pump(const Duration(seconds: 1));
        expect(asset(tester, 'panda'), 'assets/mascots/animated/panda.webp');
        final art = find.byKey(const Key('bots.mascot.panda'));
        expect(
          find.ancestor(of: art, matching: find.byType(BotHop)),
          findsOneWidget,
        );
        // The picture decodes no bigger than the 320 px animation.
        final image = tester.widget<Image>(
          find.descendant(of: art, matching: find.byType(Image)),
        );
        expect((image.image as ResizeImage).width, 320);

        // Held: the character squashes; let go: it rises off the ground.
        final rest = tester.getRect(art);
        final press = await tester.startGesture(tester.getCenter(art));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        expect(tester.getRect(art).height, lessThan(rest.height));
        await press.up();
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 170));
        expect(tester.getRect(art).bottom, lessThan(rest.bottom));
        await tester.pump(const Duration(seconds: 1));
        expect(tester.getRect(art), rest);
        await tester.pumpWidget(const SizedBox());
      });

      testWidgets('reduced motion shows the still picture', (tester) async {
        await mountList(tester, team(), settle: false);
        expect(asset(tester, 'panda'), 'assets/mascots/panda.webp');
        final art = find.byKey(const Key('bots.mascot.panda'));
        final rest = tester.getRect(art);
        final press = await tester.startGesture(tester.getCenter(art));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        await press.up();
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 170));
        // No hop either; only the card's own press scale moved it.
        expect(tester.getRect(art).bottom, closeTo(rest.bottom, 2));
        await tester.pumpWidget(const SizedBox());
      });

      test('every mascot ships an animation', () {
        for (final id in botMascots) {
          expect(botAnimatedMascots, contains(id));
          expect(
            File('assets/mascots/animated/$id.webp').existsSync(),
            isTrue,
            reason: id,
          );
        }
      });

      testWidgets('every mascot plays, stands on a shadow and hops', (
        tester,
      ) async {
        await mountList(tester, team(), reduceMotion: false, settle: false);
        await tester.pump(const Duration(seconds: 1));
        expect(
          asset(tester, 'hedgehog'),
          'assets/mascots/animated/hedgehog.webp',
        );
        final art = find.byKey(const Key('bots.mascot.hedgehog'));
        expect(
          find.ancestor(of: art, matching: find.byType(BotHop)),
          findsOneWidget,
        );
        await tester.pumpWidget(const SizedBox());
      });

      testWidgets('tapping the character cheers instead of opening the chat', (
        tester,
      ) async {
        final link = FakeBotsLink()
          ..bots.add(
            fakeBot('p', 'Planner', mascot: 'panda', latestThreadId: 't-p'),
          );
        final (:opened, controller: _) = await mountList(
          tester,
          link,
          reduceMotion: false,
          settle: false,
        );
        await tester.pump(const Duration(seconds: 1));
        final art = find.byKey(const Key('bots.mascot.panda'));
        final rest = tester.getRect(art);
        await tester.tap(art);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 240));
        // Higher than the card's own press hop (10 pt) can lift it.
        expect(rest.bottom - tester.getRect(art).bottom, greaterThan(18));
        await tester.pump(const Duration(seconds: 1));
        expect(tester.getRect(art), rest);
        expect(opened, isEmpty);
        // The rest of the card still opens the chat.
        await tester.tap(find.text('Planner'));
        await tester.pump(const Duration(seconds: 1));
        expect(opened, ['t-p']);
        await tester.pumpWidget(const SizedBox());
      });
    });

    testWidgets('a working bot floats unless motion is reduced', (
      tester,
    ) async {
      final link = FakeBotsLink()
        ..bots.add(fakeBot('r', 'Researcher', status: 'working'));
      await mountList(tester, link, reduceMotion: false, settle: false);
      await tester.pump(const Duration(seconds: 2));
      // The float and the status dot keep going.
      expect(tester.binding.hasScheduledFrame, isTrue);
      final moving = tester.widgetList<BotLoop>(find.byType(BotLoop));
      expect(moving.where((loop) => loop.active), hasLength(2));
      await tester.pumpWidget(const SizedBox());
    });

    testWidgets('reduced motion: cards appear at once and stay still', (
      tester,
    ) async {
      final link = FakeBotsLink()
        ..bots.add(fakeBot('r', 'Researcher', status: 'working'));
      await mountList(tester, link, settle: false);
      // No entrance: fully shown on the first frame.
      final entrance = tester.widget<Opacity>(
        find
            .descendant(
              of: find.byType(BotEntrance),
              matching: find.byType(Opacity),
            )
            .first,
      );
      expect(entrance.opacity, 1);
      // And nothing keeps animating, so the page settles.
      await tester.pumpAndSettle();
      expect(tester.binding.hasScheduledFrame, isFalse);
    });

    testWidgets('long-press opens the sheet; Chat opens the chat', (
      tester,
    ) async {
      final link = FakeBotsLink()
        ..bots.add(fakeBot('w', 'Writer', latestThreadId: 't-w'));
      final (:opened, controller: _) = await mountList(tester, link);
      await tester.longPress(find.text('Writer'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.sheet')), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.sheet.chat')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.sheet')), findsNothing);
      expect(opened, ['t-w']);
      expect(link.calls('djl/bots/newChat'), isEmpty);
    });

    testWidgets('the sheet\'s New chat starts a fresh chat', (tester) async {
      final link = FakeBotsLink()
        ..bots.add(fakeBot('w', 'Writer', latestThreadId: 't-w'));
      final (:opened, controller: _) = await mountList(tester, link);
      await openSheet(tester, 'w');
      await tester.tap(find.byKey(const Key('bots.sheet.newChat')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/newChat'), [
        {'botId': 'w'},
      ]);
      expect(opened, ['new-thread-1']);
    });
  });

  group('sheet', () {
    testWidgets('shows every section from djl/bots/get', (tester) async {
      final link = await mountSheet(tester);
      expect(link.calls('djl/bots/get'), [
        {'botId': 'w'},
      ]);
      for (final label in [
        'Profile',
        'Personality',
        'Memory',
        'AI',
        'Behavior',
        'Voice',
        'Routines',
      ]) {
        expect(find.text(label), findsWidgets, reason: label);
      }
      expect(find.text('You are calm.\nYou answer briefly.'), findsOneWidget);
      expect(find.text('Likes tea.'), findsOneWidget);
      // The AI row names the model and its thinking level.
      expect(find.text('Opus · Low'), findsOneWidget);
      expect(find.text('1.0×'), findsOneWidget);
      expect(
        find.text(
          'Writer has no routines yet. Add one to have it work on a schedule.',
        ),
        findsOneWidget,
      );
      expect(tester.takeException(), isNull);
    });

    testWidgets('profile edits reach the computer and the card', (
      tester,
    ) async {
      final link = await mountSheet(tester);
      await tester.enterText(
        find.byKey(const Key('bots.sheet.name')),
        'Scribe',
      );
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('bots.sheet.description')),
        'Writes posts',
      );
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('bots.sheet.mascot.fox')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('bots.sheet.color.#059669')));
      await tester.pumpAndSettle();
      expect(updates(link), [
        {'name': 'Scribe'},
        {'description': 'Writes posts'},
        {'mascot': 'fox'},
        {'color': '#059669'},
      ]);
      // The hero shows the new face at once.
      expect(
        find.byKey(const Key('bots.sheet.hero.mascot.fox')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('bots.sheet.close')));
      await tester.pumpAndSettle();
      expect(find.text('Scribe'), findsOneWidget);
      expect(find.text('Writes posts'), findsOneWidget);
    });

    testWidgets('mascots replace emoji; a pick reaches the computer and hero', (
      tester,
    ) async {
      final link = await mountSheet(tester);
      final row = tester.widget<ListView>(
        find.byKey(const Key('bots.sheet.mascots')),
      );
      final tiles = (row.childrenDelegate as SliverChildListDelegate).children;
      expect(tiles.map((tile) => tile.key), [
        for (final id in botMascots) Key('bots.sheet.mascot.$id'),
      ]);
      expect(tiles, hasLength(16));
      // With mascots there is no emoji row to pick from.
      expect(find.byKey(const Key('bots.sheet.emoji.🔭')), findsNothing);
      expect(find.bySemanticsLabel('Fox mascot'), findsOneWidget);
      // The emoji is the face until a mascot is picked.
      expect(find.text('🤖'), findsWidgets);

      await tester.tap(find.byKey(const Key('bots.sheet.mascot.panda')));
      await tester.pumpAndSettle();
      expect(updates(link), [
        {'mascot': 'panda'},
      ]);
      final hero = find.byKey(const Key('bots.sheet.hero.mascot.panda'));
      expect(hero, findsOneWidget);
      final image = tester.widget<Image>(
        find.descendant(of: hero, matching: find.byType(Image)),
      );
      expect((image.image as ResizeImage).imageProvider, isA<AssetImage>());
      expect(
        ((image.image as ResizeImage).imageProvider as AssetImage).assetName,
        'assets/mascots/panda.webp',
      );
      expect(image.fit, BoxFit.contain);
      expect(
        tester.getSemantics(find.byKey(const Key('bots.sheet.mascot.panda'))),
        matchesSemantics(
          label: 'Panda mascot',
          isButton: true,
          isSelected: true,
          hasSelectedState: true,
        ),
      );

      expect((link.detailsOf('w')['bot'] as RemoteJson)['mascot'], 'panda');
      await tester.tap(find.byKey(const Key('bots.sheet.close')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.mascot.panda')), findsOneWidget);
    });

    testWidgets('a colour keeps the mascot', (tester) async {
      final link = await mountSheet(tester);
      await tester.tap(find.byKey(const Key('bots.sheet.mascot.owl')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('bots.sheet.color.#059669')));
      await tester.pumpAndSettle();
      expect(updates(link), [
        {'mascot': 'owl'},
        {'color': '#059669'},
      ]);
      expect(
        find.byKey(const Key('bots.sheet.hero.mascot.owl')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('bots.sheet.close')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.mascot.owl')), findsOneWidget);
    });

    testWidgets('an older computer gets no mascot row', (tester) async {
      final link = FakeBotsLink()
        ..bots.add({...fakeBot('w', 'Writer')}..remove('mascot'));
      await mountList(tester, link, height: 3200);
      await openSheet(tester, 'w');
      expect(find.byKey(const Key('bots.sheet.mascots')), findsNothing);
      expect(find.byKey(const Key('bots.sheet.emoji.🔭')), findsOneWidget);
    });

    testWidgets('closing the sheet keeps a name still being typed', (
      tester,
    ) async {
      final link = await mountSheet(tester);
      await tester.enterText(find.byKey(const Key('bots.sheet.name')), 'Poet');
      await tester.tap(find.byKey(const Key('bots.sheet.close')));
      await tester.pumpAndSettle();
      expect(updates(link), [
        {'name': 'Poet'},
      ]);
      expect(find.text('Poet'), findsOneWidget);
    });

    testWidgets('quick actions pin and hide', (tester) async {
      final link = await mountSheet(tester);
      await tester.tap(find.byKey(const Key('bots.sheet.pin')));
      await tester.pumpAndSettle();
      expect(find.text('Unpin'), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.sheet.hide')));
      await tester.pumpAndSettle();
      expect(find.text('Show in list'), findsOneWidget);
      expect(updates(link), [
        {'pinned': true},
        {'hidden': true},
      ]);
      // "Saved" confirms each change.
      expect(find.byKey(const Key('bots.sheet.saved')), findsNothing);
      await tester.tap(find.byKey(const Key('bots.sheet.pin')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 400));
      expect(find.byKey(const Key('bots.sheet.saved')), findsOneWidget);
      await tester.pumpAndSettle();
    });

    testWidgets('switches and the speed slider', (tester) async {
      final link = await mountSheet(tester);
      for (final key in ['asks', 'computerUse', 'autoRead']) {
        await tester.tap(find.byKey(Key('bots.sheet.$key')));
        await tester.pumpAndSettle();
      }
      await tester.drag(
        find.byKey(const Key('bots.sheet.speed')),
        const Offset(120, 0),
      );
      await tester.pumpAndSettle();
      final sent = updates(link);
      expect(sent.take(3), [
        {'permission': 'auto'},
        {'computerUse': true},
        {'autoRead': true},
      ]);
      final rate = sent.last['rate'] as double;
      expect(rate, greaterThan(1));
      expect(rate, lessThanOrEqualTo(2));
      expect(find.text('${rate.toStringAsFixed(1)}×'), findsOneWidget);
    });

    testWidgets('the AI row opens the composer model panel', (tester) async {
      final link = await mountSheet(tester);
      await tester.tap(find.byKey(const Key('bots.sheet.model')));
      await tester.pumpAndSettle();
      // The same panel as the chat: provider tabs, list and effort slider.
      expect(find.byType(DesktopModelPanel), findsOneWidget);
      expect(find.byKey(const Key('runtime.effort.slider')), findsOneWidget);
      // Sliding saves the bot's thinking level in place.
      tester
          .widget<DesktopEffortSlider>(
            find.byKey(const Key('runtime.effort.slider')),
          )
          .onCommit('high');
      await tester.pumpAndSettle();
      expect(updates(link), [
        {
          'model': {
            'provider': 'claude',
            'model': 'claude-opus',
            'effort': 'high',
          },
        },
      ]);
      // Picking a model closes the panel and saves it, keeping a level the
      // new model has, else its default.
      await tester.tap(find.byKey(const ValueKey('runtime.provider.Codex')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const ValueKey('runtime.model.codex::gpt-5.5')),
      );
      await tester.pumpAndSettle();
      expect(find.byType(DesktopModelPanel), findsNothing);
      expect(updates(link).last, {
        'model': {'provider': 'codex', 'model': 'gpt-5.5', 'effort': 'medium'},
      });
      expect(find.text('GPT-5.5 · Medium'), findsOneWidget);
      // A model without thinking levels shows only its name.
      await tester.tap(find.byKey(const Key('bots.sheet.model')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('runtime.provider.Claude')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const ValueKey('runtime.model.claude::claude-haiku')),
      );
      await tester.pumpAndSettle();
      expect(updates(link).last, {
        'model': {'provider': 'claude', 'model': 'claude-haiku'},
      });
      expect(find.text('Haiku'), findsOneWidget);
    });

    testWidgets('personality and memory open the editor', (tester) async {
      final link = await mountSheet(tester);
      await tester.tap(find.byKey(const Key('bots.sheet.personality')));
      await tester.pumpAndSettle();
      expect(find.byType(BotTextEditor), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('bots.editor.field')),
        'Be brief.',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('bots.editor.save')));
      await tester.pumpAndSettle();
      expect(updates(link), [
        {'soul': 'Be brief.'},
      ]);
      expect(find.text('Be brief.'), findsOneWidget);

      await tester.tap(find.byKey(const Key('bots.sheet.memory')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('bots.editor.field')),
        'Likes coffee.',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('bots.editor.save')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/memory/write'), [
        {'botId': 'w', 'memory': 'Likes coffee.'},
      ]);
      expect(find.text('Likes coffee.'), findsOneWidget);
    });

    testWidgets('the memory editor opens on the computer\'s latest copy', (
      tester,
    ) async {
      final link = await mountSheet(tester);
      link.detailsOf('w')['memory'] = 'Likes tea.\nMoved to Lyon.';
      await tester.tap(find.byKey(const Key('bots.sheet.memory')));
      await tester.pumpAndSettle();
      expect(
        tester
            .widget<TextField>(find.byKey(const Key('bots.editor.field')))
            .controller!
            .text,
        'Likes tea.\nMoved to Lyon.',
      );
    });

    for (final overwrite in [true, false]) {
      testWidgets(
        'memory the bot wrote while editing is not lost (overwrite: $overwrite)',
        (tester) async {
          final link = await mountSheet(tester);
          await tester.tap(find.byKey(const Key('bots.sheet.memory')));
          await tester.pumpAndSettle();
          await tester.enterText(
            find.byKey(const Key('bots.editor.field')),
            'Likes coffee.',
          );
          await tester.pump();
          // The bot writes its memory while the person types.
          link.detailsOf('w')['memory'] = 'Likes tea.\nHas a cat.';
          await tester.tap(find.byKey(const Key('bots.editor.save')));
          await tester.pumpAndSettle();
          expect(
            find.text('Memory changed since you opened it.'),
            findsOneWidget,
          );
          expect(link.calls('djl/bots/memory/write'), isEmpty);
          await tester.tap(
            find.byKey(
              Key(overwrite ? 'bots.memory.overwrite' : 'bots.memory.keep'),
            ),
          );
          await tester.pumpAndSettle();
          expect(find.byType(BotTextEditor), findsNothing);
          if (overwrite) {
            expect(link.calls('djl/bots/memory/write'), [
              {'botId': 'w', 'memory': 'Likes coffee.'},
            ]);
            expect(find.text('Likes coffee.'), findsOneWidget);
          } else {
            expect(link.calls('djl/bots/memory/write'), isEmpty);
            expect(find.text('Likes tea.\nHas a cat.'), findsOneWidget);
          }
        },
      );
    }

    testWidgets('tidy on a bot that acts alone asks first', (tester) async {
      final link = await mountSheet(tester, permission: 'auto');
      await tester.tap(find.byKey(const Key('bots.sheet.tidy')));
      await tester.pumpAndSettle();
      expect(find.text('Full access'), findsOneWidget);
      expect(link.calls('djl/bots/tidy'), isEmpty);
      await tester.tap(find.byKey(const Key('bots.sheet.fullAccessConfirm')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/tidy'), [
        {'botId': 'w', 'enabled': true, 'confirmFullAccess': true},
      ]);
    });

    testWidgets('a refused change is taken back with a message', (
      tester,
    ) async {
      final link = await mountSheet(tester);
      link.failures['djl/bots/update'] = const RemoteRpcException(
        -32000,
        'The computer said no.',
        null,
      );
      await tester.tap(find.byKey(const Key('bots.sheet.pin')));
      await tester.pumpAndSettle();
      expect(find.text('The computer said no.'), findsOneWidget);
      expect(find.text('Pin'), findsOneWidget);
    });

    testWidgets('read-only without djlBotSettings', (tester) async {
      final link = await mountSheet(tester, settingsSupported: false);
      expect(link.calls('djl/bots/get'), isEmpty);
      expect(find.byKey(const Key('bots.sheet.readOnly')), findsOneWidget);
      expect(
        find.text('Update DJL on your computer to use this'),
        findsOneWidget,
      );
      expect(find.text('Personality'), findsNothing);
      await tester.tap(find.byKey(const Key('bots.sheet.pin')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/update'), isEmpty);
      // Chat still works.
      expect(find.byKey(const Key('bots.sheet.chat')), findsOneWidget);
    });
  });

  group('routines', () {
    Future<void> openForm(WidgetTester tester) async {
      await tester.tap(find.byKey(const Key('bots.routines.new')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.routineForm')), findsOneWidget);
    }

    Future<void> chooseKind(WidgetTester tester, String label) async {
      await tester.tap(find.byKey(const Key('bots.routine.frequency')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(label).last);
      await tester.pumpAndSettle();
    }

    testWidgets('an idea fills in what to do and when', (tester) async {
      final link = await mountSheet(tester);
      await openForm(tester);
      await tester.tap(find.byKey(const Key('bots.routine.idea.seoCheck')));
      await tester.pumpAndSettle();
      final instruction = tester.widget<TextField>(
        find.byKey(const Key('bots.routine.instruction')),
      );
      expect(instruction.controller!.text, contains('SEO'));
      // Weekly on Monday: the day row shows with Monday picked.
      expect(find.byKey(const Key('bots.routine.day.1')), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      final call = link.calls('djl/bots/routines/create').single;
      expect(call['when'], {'kind': 'weekly', 'day': 1, 'time': '09:00'});
      // The idea's short name, not the start of its long instruction.
      expect(call['name'], 'Weekly SEO check');
    });

    testWidgets('a screen reader can use an idea', (tester) async {
      final semantics = tester.ensureSemantics();
      await mountSheet(tester);
      await openForm(tester);
      final idea = tester.getSemantics(
        find.byKey(const Key('bots.routine.idea.seoCheck')),
      );
      expect(idea.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
      // Weekly, so the day chips show.
      await tester.tap(find.byKey(const Key('bots.routine.idea.seoCheck')));
      await tester.pumpAndSettle();
      final day = tester.getSemantics(
        find.byKey(const Key('bots.routine.day.1')),
      );
      expect(day.getSemanticsData().hasAction(SemanticsAction.tap), isTrue);
      semantics.dispose();
    });

    testWidgets('an idea asks before replacing what was typed', (tester) async {
      await mountSheet(tester);
      await openForm(tester);
      final field = find.byKey(const Key('bots.routine.instruction'));
      await tester.enterText(field, 'My own words');
      await tester.pump();
      await tester.tap(find.byKey(const Key('bots.routine.idea.seoCheck')));
      await tester.pumpAndSettle();
      expect(find.text('Replace what you wrote?'), findsOneWidget);
      await tester.tap(find.text('Cancel').last);
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(field).controller!.text, 'My own words');
      await tester.tap(find.byKey(const Key('bots.routine.idea.seoCheck')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Replace'));
      await tester.pumpAndSettle();
      expect(tester.widget<TextField>(field).controller!.text, contains('SEO'));
      // One idea after another needs no question: nothing typed is lost.
      await tester.tap(find.byKey(const Key('bots.routine.idea.followUps')));
      await tester.pumpAndSettle();
      expect(find.text('Replace what you wrote?'), findsNothing);
    });

    testWidgets('the sales idea runs every morning at 8', (tester) async {
      final link = await mountSheet(tester);
      await openForm(tester);
      await tester.ensureVisible(
        find.byKey(const Key('bots.routine.idea.salesDigest')),
      );
      await tester.tap(find.byKey(const Key('bots.routine.idea.salesDigest')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/routines/create').single['when'], {
        'kind': 'daily',
        'time': '08:00',
      });
    });

    testWidgets('a daily routine is created and listed', (tester) async {
      final link = await mountSheet(tester);
      await openForm(tester);
      final create = find.byKey(const Key('bots.routine.create'));
      expect(tester.widget<FilledButton>(create).onPressed, isNull);
      await tester.enterText(
        find.byKey(const Key('bots.routine.instruction')),
        'Sum up the news',
      );
      await tester.pump();
      await tester.tap(create);
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/routines/create'), [
        {
          'botId': 'w',
          'instruction': 'Sum up the news',
          'when': {'kind': 'daily', 'time': '09:00'},
          'confirmFullAccess': false,
        },
      ]);
      expect(find.byKey(const Key('bots.routineForm')), findsNothing);
      expect(find.byKey(const Key('bots.routine.routine-1')), findsOneWidget);
      expect(find.text('Daily at 9:00 AM'), findsOneWidget);
      expect(find.text('Scheduled'), findsOneWidget);
    });

    testWidgets('weekly and every-few-hours', (tester) async {
      final link = await mountSheet(tester);
      await openForm(tester);
      await tester.enterText(
        find.byKey(const Key('bots.routine.instruction')),
        'Plan the week',
      );
      await chooseKind(tester, 'Weekly');
      await tester.tap(find.byKey(const Key('bots.routine.day.5')));
      await tester.pump();
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      await openForm(tester);
      await tester.enterText(
        find.byKey(const Key('bots.routine.instruction')),
        'Check mail',
      );
      await chooseKind(tester, 'Every few hours');
      expect(find.byKey(const Key('bots.routine.time')), findsNothing);
      await tester.tap(find.byKey(const Key('bots.routine.hours.more')));
      await tester.tap(find.byKey(const Key('bots.routine.hours.more')));
      await tester.pump();
      expect(find.text('5'), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      expect(
        link.calls('djl/bots/routines/create').map((call) => call['when']),
        [
          {'kind': 'weekly', 'day': 5, 'time': '09:00'},
          {'kind': 'every', 'hours': 5},
        ],
      );
    });

    testWidgets('once sends a future time', (tester) async {
      final link = await mountSheet(tester);
      await openForm(tester);
      await tester.enterText(
        find.byKey(const Key('bots.routine.instruction')),
        'Remind me',
      );
      await chooseKind(tester, 'Once');
      expect(find.byKey(const Key('bots.routine.date')), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      final when =
          link.calls('djl/bots/routines/create').single['when'] as RemoteJson;
      // Tomorrow at 9:00 on the computer's clock: a wall time, no zone.
      final tomorrow = DateTime.now().add(const Duration(days: 1));
      expect(when, {
        'kind': 'once',
        'date':
            '${tomorrow.year}-${tomorrow.month.toString().padLeft(2, '0')}-'
            '${tomorrow.day.toString().padLeft(2, '0')}',
        'time': '09:00',
      });
    });

    testWidgets("a once routine shows the computer's wall time", (
      tester,
    ) async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      link.detailsOf('w')['routines'] = [
        {
          'id': 'r1',
          'name': 'Call mum',
          'prompt': 'Call mum',
          'schedule': {'type': 'once', 'runAt': '2026-12-02T17:30:00.000Z'},
          'enabled': true,
          'nextRunAt': '2026-12-02T17:30:00.000Z',
          'localRunAt': '2026-12-02T12:30',
        },
      ];
      await mountList(tester, link, height: 3200);
      await openSheet(tester, 'w');
      expect(find.text('Dec 2 at 12:30 PM'), findsOneWidget);
    });

    testWidgets('a refused full-access routine asks for the second tap', (
      tester,
    ) async {
      // The sheet still thinks the bot asks; the computer knows it does not.
      final link = await mountSheet(tester);
      (link.detailsOf('w')['bot'] as RemoteJson)['permission'] = 'auto';
      await openForm(tester);
      await tester.enterText(
        find.byKey(const Key('bots.routine.instruction')),
        'Clean up',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.routine.fullAccess')), findsOneWidget);
      expect(find.text('Create anyway'), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      expect(
        link
            .calls('djl/bots/routines/create')
            .map((call) => call['confirmFullAccess']),
        [false, true],
      );
      expect(find.byKey(const Key('bots.routineForm')), findsNothing);
      // The sheet now shows the bot's real setting.
      final asks = tester.widget<BotSwitchRow>(
        find.byKey(const Key('bots.sheet.asks')),
      );
      expect(asks.value, isFalse);
    });

    testWidgets('a bot that acts alone needs a second tap', (tester) async {
      final link = await mountSheet(tester, permission: 'auto');
      await openForm(tester);
      expect(find.byKey(const Key('bots.routine.fullAccess')), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('bots.routine.instruction')),
        'Clean up',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/routines/create'), isEmpty);
      expect(find.text('Create anyway'), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      expect(
        link.calls('djl/bots/routines/create').single['confirmFullAccess'],
        isTrue,
      );
    });

    testWidgets('the computer\'s reason keeps the form open', (tester) async {
      final link = await mountSheet(tester);
      link.failures['djl/bots/routines/create'] = const RemoteRpcException(
        -32000,
        'A bot can have 20 routines. Delete one to add another.',
        null,
      );
      await openForm(tester);
      await tester.enterText(
        find.byKey(const Key('bots.routine.instruction')),
        'One more',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('bots.routine.create')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bots.routineForm')), findsOneWidget);
      expect(
        find.text('A bot can have 20 routines. Delete one to add another.'),
        findsOneWidget,
      );
    });

    testWidgets('a routine shows its latest result and how numbers moved', (
      tester,
    ) async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      link.detailsOf('w')['routines'] = [
        {
          'id': 'r1',
          'name': 'Sales',
          'prompt': 'Check sales',
          'schedule': {'type': 'daily', 'timeOfDay': '09:00'},
          'enabled': true,
          'nextRunAt': null,
          'lastResults': [
            {
              'headline': '12 leads, 2 refunds',
              'summary': 'Two customers asked for refunds.',
              'severity': 'error',
              'metrics': [
                {'label': 'Leads', 'value': 12},
                {'label': 'Revenue', 'value': 900, 'unit': 'USD'},
                {'label': 'Refunds', 'value': 2},
              ],
              'at': '2026-12-03T09:00:00.000Z',
            },
            {
              'headline': '10 leads',
              'summary': null,
              'severity': 'info',
              'metrics': [
                {'label': 'Leads', 'value': 10},
                {'label': 'Refunds', 'value': 0},
              ],
              'at': '2026-12-02T09:00:00.000Z',
            },
          ],
        },
        {
          'id': 'r2',
          'name': 'Quiet',
          'prompt': 'Do nothing',
          'schedule': {'type': 'daily', 'timeOfDay': '10:00'},
          'enabled': true,
          'nextRunAt': null,
        },
      ];
      await mountList(tester, link, height: 3200);
      await openSheet(tester, 'w');

      final result = find.byKey(const Key('bots.routine.r1.result'));
      expect(result, findsOneWidget);
      Finder inResult(String text) =>
          find.descendant(of: result, matching: find.text(text));
      expect(inResult('Latest result'), findsOneWidget);
      expect(inResult('12 leads, 2 refunds'), findsOneWidget);
      expect(inResult('Two customers asked for refunds.'), findsOneWidget);
      expect(inResult('Alert'), findsOneWidget);
      // Leads went from 10 to 12; Refunds from 0 has no percent; Revenue is new.
      expect(inResult('▲ 20%'), findsOneWidget);
      expect(inResult('▲'), findsOneWidget);
      expect(inResult('900 USD'), findsOneWidget);
      expect(
        find.bySemanticsLabel(RegExp('Leads 12, up 20% since the last run')),
        findsOneWidget,
      );
      expect(find.byKey(const Key('bots.routine.r2.result')), findsNothing);
    });

    testWidgets('pause, run now and delete', (tester) async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      link.detailsOf('w')['routines'] = [
        {
          'id': 'r1',
          'name': 'News',
          'prompt': 'Read the news',
          'schedule': {'type': 'weekly', 'dayOfWeek': 1, 'timeOfDay': '09:30'},
          'enabled': true,
          'nextRunAt': null,
        },
      ];
      await mountList(tester, link, height: 3200);
      await openSheet(tester, 'w');
      expect(find.text('Monday at 9:30 AM'), findsOneWidget);
      await tester.tap(find.byKey(const Key('bots.routine.r1.switch')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/routines/update'), [
        {'routineId': 'r1', 'enabled': false},
      ]);
      expect(find.text('Paused'), findsOneWidget);

      await tester.tap(find.byKey(const Key('bots.routine.r1.more')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Run now'));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/routines/runNow'), [
        {'routineId': 'r1'},
      ]);

      await tester.tap(find.byKey(const Key('bots.routine.r1.more')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Delete'));
      await tester.pumpAndSettle();
      expect(find.text('Delete this routine?'), findsOneWidget);
      // A destructive confirm is drawn in ink, not the green of a safe action.
      final confirm = tester.widget<FilledButton>(
        find.byKey(const Key('bots.routine.deleteConfirm')),
      );
      expect(
        confirm.style?.backgroundColor?.resolve({}),
        DjlColors.light.danger,
      );
      await tester.tap(find.byKey(const Key('bots.routine.deleteConfirm')));
      await tester.pumpAndSettle();
      expect(link.calls('djl/bots/routines/delete'), [
        {'routineId': 'r1'},
      ]);
      expect(find.byKey(const Key('bots.routine.r1')), findsNothing);
    });
  });

  group('Bots tab ⋯ menu', () {
    testWidgets('shows bot items and connection items only', (tester) async {
      final remote = BotsTransport(PairingRepository(TestCredentials()))
        ..bots.addAll([
          fakeBot('writer', 'Writer', mascot: 'otter'),
          fakeBot('old', 'Old bot', hidden: true),
        ]);
      final desktop = await draftDesktop(remote)
        ..supportsBots = true;
      await showOverview(tester, desktop);
      await tester.tap(botsTab());
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('More actions'));
      await tester.pumpAndSettle();
      expect(find.text('New chat with…'), findsOneWidget);
      expect(find.text('Show hidden bots'), findsOneWidget);
      expect(find.text('Refresh'), findsOneWidget);
      expect(find.text('Connections'), findsOneWidget);
      expect(find.text('New Project'), findsNothing);
      expect(find.text('Quick Chat'), findsNothing);
      expect(find.text('Archived chats'), findsNothing);

      await tester.tap(find.text('Show hidden bots'));
      await tester.pumpAndSettle();
      expect(find.text('Old bot'), findsOneWidget);

      await tester.tap(find.byTooltip('More actions'));
      await tester.pumpAndSettle();
      expect(find.text('Hide hidden bots'), findsOneWidget);
      await tester.tap(find.text('New chat with…'));
      await tester.pumpAndSettle();
      // Each bot wears its own face in the picker.
      expect(
        find.descendant(
          of: find.byKey(const Key('bots.pick.writer')),
          matching: find.byType(BotMascot),
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byKey(const Key('bots.pick.old')),
          matching: find.text('🤖'),
        ),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('bots.pick.writer')));
      await tester.pumpAndSettle();
      expect(requests(remote, 'djl/bots/newChat').single['params'], {
        'botId': 'writer',
      });
      expect(find.byType(DesktopChatPage), findsOneWidget);
      await finishDraft(tester, desktop);
    });

    testWidgets('the Chats tab keeps its own items', (tester) async {
      final remote = BotsTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote)
        ..supportsBots = true;
      await showOverview(tester, desktop);
      await tester.tap(find.byTooltip('More actions'));
      await tester.pumpAndSettle();
      expect(find.text('New Project'), findsOneWidget);
      expect(find.text('New chat with…'), findsNothing);
      await tester.tapAt(Offset.zero);
      await tester.pumpAndSettle();
      await finishDraft(tester, desktop);
    });
  });
}
