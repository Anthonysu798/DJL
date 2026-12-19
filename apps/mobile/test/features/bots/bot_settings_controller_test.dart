import 'dart:async';

import 'package:djl_mobile/features/bots/data/bots_repository.dart';
import 'package:djl_mobile/features/bots/presentation/bot_settings_controller.dart';
import 'package:djl_mobile/features/bots/presentation/bots_controller.dart';
import 'package:djl_mobile/features/desktop/data/remote_transport.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart'
    show RemoteJson;
import 'package:flutter_test/flutter_test.dart';
import 'fake_bots_link.dart';

/// A link whose requests wait until the test lets them through.
class GatedBotsLink extends FakeBotsLink {
  final gates = <String, Completer<void>>{};

  @override
  Future<RemoteJson> request(String method, RemoteJson params) async {
    await gates[method]?.future;
    return super.request(method, params);
  }
}

Future<(BotSettingsController, BotsController)> open(FakeBotsLink link) async {
  final bots = BotsController(link);
  await pumpEventQueue();
  final settings = BotSettingsController(bots, bots.bots.first);
  await settings.load();
  return (settings, bots);
}

void main() {
  group('BotsRepository', () {
    test('get reads every setting', () async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      link.detailsOf('w')
        ..['tidy'] = true
        ..['routines'] = [
          {
            'id': 'r1',
            'name': 'News',
            'prompt': 'Read the news',
            'schedule': {
              'type': 'weekly',
              'dayOfWeek': 1,
              'timeOfDay': '09:30',
            },
            'enabled': false,
            'nextRunAt': '2026-12-07T09:30:00.000Z',
          },
        ];
      (link.detailsOf('w')['bot'] as RemoteJson)
        ..['permission'] = 'auto'
        ..['computerUse'] = true
        ..['voice'] = {'autoRead': true, 'rate': 9};
      final details = await BotsRepository(link).get('w');
      expect(link.calls('djl/bots/get'), [
        {'botId': 'w'},
      ]);
      expect(details.bot.name, 'Writer');
      expect(details.asks, isFalse);
      expect(details.computerUse, isTrue);
      expect(details.autoRead, isTrue);
      // Out-of-range speeds are kept within 0.5 to 2.
      expect(details.rate, 2);
      expect(
        details.model,
        const BotModel(provider: 'claude', model: 'claude-opus', effort: 'low'),
      );
      expect(details.soul, startsWith('You are calm.'));
      expect(details.memory, 'Likes tea.');
      expect(details.tidy, isTrue);
      final routine = details.routines.single;
      expect(routine.enabled, isFalse);
      expect(routine.schedule['dayOfWeek'], 1);
      expect(routine.nextRunAt, isNotNull);
    });

    test('routine methods send the gateway shapes', () async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      final repository = BotsRepository(link);
      await repository.createRoutine(
        'w',
        instruction: 'Sum up the news',
        when: const RoutineWeekly(day: 1, time: '09:00'),
        confirmFullAccess: true,
      );
      await repository.setRoutineEnabled('r1', false);
      await repository.runRoutineNow('r1');
      await repository.deleteRoutine('r1');
      await repository.setTidy('w', enabled: true, confirmFullAccess: false);
      await repository.writeMemory('w', 'New memory');
      expect(link.calls('djl/bots/routines/create').single, {
        'botId': 'w',
        'instruction': 'Sum up the news',
        'when': {'kind': 'weekly', 'day': 1, 'time': '09:00'},
        'confirmFullAccess': true,
      });
      expect(link.calls('djl/bots/routines/update').single, {
        'routineId': 'r1',
        'enabled': false,
      });
      expect(link.calls('djl/bots/routines/runNow').single, {
        'routineId': 'r1',
      });
      expect(link.calls('djl/bots/routines/delete').single, {
        'routineId': 'r1',
      });
      expect(link.calls('djl/bots/tidy').single, {
        'botId': 'w',
        'enabled': true,
        'confirmFullAccess': false,
      });
      expect(link.calls('djl/bots/memory/write').single, {
        'botId': 'w',
        'memory': 'New memory',
      });
    });

    test('every kind of when', () {
      expect(const RoutineAtTime(time: '08:15').toJson(), {
        'kind': 'daily',
        'time': '08:15',
      });
      expect(const RoutineAtTime(time: '08:15', weekdays: true).toJson(), {
        'kind': 'weekdays',
        'time': '08:15',
      });
      expect(const RoutineEvery(3).toJson(), {'kind': 'every', 'hours': 3});
      // A wall time on the computer's clock: no zone.
      expect(RoutineOnce(DateTime(2026, 12, 4, 9, 5)).toJson(), {
        'kind': 'once',
        'date': '2026-12-04',
        'time': '09:05',
      });
    });
  });

  group('Bot mascot', () {
    test('a known mascot is read from the row', () {
      expect(
        Bot.fromJson(fakeBot('w', 'Writer', mascot: 'otter')).mascot,
        'otter',
      );
      expect(
        BotDetails.fromJson({
          'bot': fakeBot('w', 'W', mascot: 'fox'),
        }).bot.mascot,
        'fox',
      );
    });

    test('no mascot, or one this phone lacks, shows the emoji', () {
      final none = Bot.fromJson(fakeBot('w', 'Writer', emoji: '🦊'));
      expect(none.mascot, isNull);
      final missing = Bot.fromJson({...fakeBot('w', 'W')}..remove('mascot'));
      expect(missing.mascot, isNull);
      final unknown = Bot.fromJson(
        fakeBot('w', 'Writer', emoji: '🦊', mascot: 'griffin'),
      );
      expect(unknown.mascot, isNull);
      expect(unknown.emoji, '🦊');
      expect(Bot.fromJson({...fakeBot('w', 'W'), 'mascot': 7}).mascot, isNull);
    });

    test('copyWith keeps, sets and clears it', () {
      final bot = Bot.fromJson(fakeBot('w', 'Writer', mascot: 'owl'));
      expect(bot.copyWith(color: '#000000').mascot, 'owl');
      expect(bot.copyWith(mascot: () => 'bee').mascot, 'bee');
      expect(bot.copyWith(mascot: () => null).mascot, isNull);
    });
  });

  group('BotSettingsController', () {
    test('a new buddy is sent and shown in its own colour', () async {
      final link = GatedBotsLink()
        ..bots.add(fakeBot('w', 'Writer', color: '#059669'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      final gate = link.gates['djl/bots/update'] = Completer();
      final saved = settings.setMascot('panda');
      expect(settings.details!.bot.mascot, 'panda');
      expect(bots.bots.single.mascot, 'panda');
      gate.complete();
      expect(await saved, isTrue);
      // The panda is Clover, which comes in its own colour, as on the
      // desktop; the swatches recolour it afterwards.
      expect(link.calls('djl/bots/update').single, {
        'botId': 'w',
        'mascot': 'panda',
        'color': '#5ad9b6',
      });
      expect(settings.details!.bot.mascot, 'panda');
      expect(settings.details!.bot.color, '#5ad9b6');
      expect(settings.details!.bot.emoji, '🤖');
    });

    test('an emoji clears the mascot at once', () async {
      final link = GatedBotsLink()
        ..bots.add(fakeBot('w', 'Writer', mascot: 'fox'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      expect(settings.details!.bot.mascot, 'fox');
      final gate = link.gates['djl/bots/update'] = Completer();
      final saved = settings.setEmoji('🐙');
      expect(settings.details!.bot.mascot, isNull);
      expect(bots.bots.single.mascot, isNull);
      expect(settings.details!.bot.emoji, '🐙');
      gate.complete();
      expect(await saved, isTrue);
      expect(link.calls('djl/bots/update').single, {
        'botId': 'w',
        'emoji': '🐙',
        'mascot': null,
      });
      expect(settings.details!.bot.mascot, isNull);
    });

    test('the emoji the bot already has still clears the mascot', () async {
      final link = FakeBotsLink()
        ..bots.add(fakeBot('w', 'Writer', emoji: '🦊', mascot: 'fox'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      expect(await settings.setEmoji('🦊'), isTrue);
      expect(link.calls('djl/bots/update').single, {
        'botId': 'w',
        'emoji': '🦊',
        'mascot': null,
      });
      // As the computer saved it, not only as the phone guessed.
      expect((link.detailsOf('w')['bot'] as Map)['mascot'], isNull);
      expect(settings.details!.bot.mascot, isNull);
    });

    test('mascot support is read from the rows', () async {
      expect(Bot.fromJson(fakeBot('w', 'W')).mascotsSupported, isTrue);
      final older = {...fakeBot('w', 'W')}..remove('mascot');
      expect(Bot.fromJson(older).mascotsSupported, isFalse);
      expect(Bot.fromJson(older).copyWith(name: 'X').mascotsSupported, isFalse);
    });

    test('a refused mascot is taken back', () async {
      final link = FakeBotsLink()
        ..bots.add(fakeBot('w', 'Writer', mascot: 'cat'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      link.failures['djl/bots/update'] = Exception('no');
      expect(await settings.setMascot('frog'), isFalse);
      expect(settings.details!.bot.mascot, 'cat');
      expect(bots.bots.single.mascot, 'cat');
    });

    test('a change shows at once and in the list', () async {
      final link = GatedBotsLink()..bots.add(fakeBot('w', 'Writer'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      final gate = link.gates['djl/bots/update'] = Completer();
      final saved = settings.setPinned(true);
      expect(settings.details!.bot.pinned, isTrue);
      expect(bots.bots.single.pinned, isTrue);
      gate.complete();
      expect(await saved, isTrue);
      expect(link.calls('djl/bots/update').single, {
        'botId': 'w',
        'pinned': true,
      });
      expect(settings.details!.bot.pinned, isTrue);
    });

    test('a refused change is taken back and said', () async {
      final link = GatedBotsLink()..bots.add(fakeBot('w', 'Writer'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      final failures = <String>[];
      var saves = 0;
      settings
        ..onFailed = failures.add
        ..onSaved = () => saves++;
      final gate = link.gates['djl/bots/update'] = Completer();
      link.failures['djl/bots/update'] = const RemoteRpcException(
        -32000,
        'Name is too long.',
        null,
      );
      final refused = settings.setName('A very long name');
      // A second change waits behind the first and still lands.
      final kept = settings.setAsks(false);
      expect(settings.details!.bot.name, 'A very long name');
      expect(settings.details!.asks, isFalse);
      gate.complete();
      expect(await refused, isFalse);
      expect(await kept, isTrue);
      expect(settings.details!.bot.name, 'Writer');
      expect(bots.bots.single.name, 'Writer');
      expect(settings.details!.asks, isFalse);
      expect(failures, ['Name is too long.']);
      expect(saves, 1);
    });

    test('each setting reaches the computer', () async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      await settings.setName(' Scribe ');
      await settings.setDescription('Writes posts');
      await settings.setEmoji('🦊');
      await settings.setColor('#ff9500');
      await settings.setHidden(true);
      await settings.setComputerUse(true);
      await settings.setAutoRead(true);
      await settings.setRate(1.24);
      await settings.setModel(
        const BotModel(provider: 'codex', model: 'gpt-5.5', effort: 'xhigh'),
      );
      await settings.setSoul('Be kind.');
      expect(link.calls('djl/bots/update').map((c) => c..remove('botId')), [
        {'name': 'Scribe'},
        {'description': 'Writes posts'},
        {'emoji': '🦊'},
        {'color': '#ff9500'},
        {'hidden': true},
        {'computerUse': true},
        {'autoRead': true},
        {'rate': 1.2},
        {
          'model': {'provider': 'codex', 'model': 'gpt-5.5', 'effort': 'xhigh'},
        },
        {'soul': 'Be kind.'},
      ]);
      final details = settings.details!;
      expect(details.bot.name, 'Scribe');
      expect(details.bot.emoji, '🦊');
      expect(details.bot.hidden, isTrue);
      expect(details.rate, 1.2);
      expect(details.model?.effort, 'xhigh');
      expect(details.soul, 'Be kind.');
      // An unchanged name is not sent again.
      await settings.setName('Scribe');
      expect(link.calls('djl/bots/update'), hasLength(10));
    });

    test('memory, tidy and routines', () async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      await settings.setMemory('Likes coffee.');
      expect(settings.details!.memory, 'Likes coffee.');
      await settings.setTidy(true);
      expect(settings.details!.tidy, isTrue);
      await settings.createRoutine(
        instruction: 'Check mail',
        when: const RoutineEvery(2),
        confirmFullAccess: false,
      );
      final routine = settings.details!.routines.single;
      expect(routine.name, 'Check mail');
      await settings.setRoutineEnabled(routine, false);
      expect(settings.details!.routines.single.enabled, isFalse);
      await settings.runRoutineNow(routine);
      expect(link.calls('djl/bots/routines/runNow'), hasLength(1));
      link.failures['djl/bots/routines/delete'] = const RemoteRpcException(
        -32000,
        'Busy.',
        null,
      );
      expect(await settings.deleteRoutine(routine), isFalse);
      expect(settings.details!.routines, hasLength(1));
      expect(await settings.deleteRoutine(routine), isTrue);
      expect(settings.details!.routines, isEmpty);
    });

    test('a routine waits for a change still on its way', () async {
      final link = GatedBotsLink()..bots.add(fakeBot('w', 'Writer'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      final gate = link.gates['djl/bots/update'] = Completer();
      final asked = settings.setAsks(false);
      final created = settings.createRoutine(
        instruction: 'Check mail',
        when: const RoutineEvery(2),
        confirmFullAccess: true,
      );
      final tidied = settings.setTidy(true, confirmFullAccess: true);
      await pumpEventQueue();
      expect(link.calls('djl/bots/routines/create'), isEmpty);
      expect(link.calls('djl/bots/tidy'), isEmpty);
      gate.complete();
      await asked;
      await created;
      await tidied;
      final order = [
        for (final (method, _) in link.requests)
          if (!const {
            'djl/bots/list',
            'djl/bots/get',
            'djl/bots/approvals/list',
          }.contains(method))
            method,
      ];
      expect(order, [
        'djl/bots/update',
        'djl/bots/routines/create',
        'djl/bots/tidy',
      ]);
    });

    test(
      'a first routine or tidy-up refreshes the list for its new chat',
      () async {
        final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
        final (settings, bots) = await open(link);
        addTearDown(settings.dispose);
        addTearDown(bots.dispose);
        expect(bots.bots.single.latestThreadId, isNull);
        await settings.createRoutine(
          instruction: 'Check mail',
          when: const RoutineEvery(2),
          confirmFullAccess: false,
        );
        await pumpEventQueue();
        expect(bots.bots.single.latestThreadId, 'routine-chat-w');

        final other = FakeBotsLink()..bots.add(fakeBot('t', 'Tidy'));
        final (tidy, tidyBots) = await open(other);
        addTearDown(tidy.dispose);
        addTearDown(tidyBots.dispose);
        await tidy.setTidy(true);
        await pumpEventQueue();
        expect(tidyBots.bots.single.latestThreadId, 'routine-chat-t');
      },
    );

    test("memory is read again from the computer", () async {
      final link = FakeBotsLink()..bots.add(fakeBot('w', 'Writer'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      link.detailsOf('w')['memory'] = 'Likes tea.\nMoved to Lyon.';
      expect(await settings.readMemory(), 'Likes tea.\nMoved to Lyon.');
      expect(settings.details!.memory, 'Likes tea.\nMoved to Lyon.');
    });

    test('a once routine shows the computer\'s wall time', () {
      final routine = BotRoutine.fromJson({
        'id': 'r',
        'schedule': {'type': 'once', 'runAt': '2026-12-02T17:30:00.000Z'},
        'localRunAt': '2026-12-02T12:30',
      });
      expect(routine.localRunAt, DateTime(2026, 12, 2, 12, 30));
    });

    test('nothing loads without djlBotSettings', () async {
      final link = FakeBotsLink(settingsSupported: false)
        ..bots.add(fakeBot('w', 'Writer'));
      final (settings, bots) = await open(link);
      addTearDown(settings.dispose);
      addTearDown(bots.dispose);
      expect(link.calls('djl/bots/get'), isEmpty);
      expect(settings.editable, isFalse);
      expect(settings.bot.name, 'Writer');
      expect(await settings.setPinned(true), isFalse);
      expect(link.calls('djl/bots/update'), isEmpty);
    });
  });
}
