import 'package:flutter/gestures.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_focus_timeline.dart';
import 'package:flutter/material.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart'
    show DraftTransport, draftDesktop, finishDraft;
import 'package:flutter_test/flutter_test.dart';

void main() {
  for (final prefix in [0, 1]) {
    testWidgets(
      'a tall early reply cannot scroll into a blank leading viewport prefix=$prefix',
      (tester) async {
        tester.view.physicalSize = const Size(360, 480);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(platform: TargetPlatform.iOS),
            home: Scaffold(
              body: DesktopFocusTimeline(
                count: 2 + prefix,
                tailAnchor: prefix,
                itemBuilder: (_, i) => SizedBox(
                  height: i == 1 + prefix ? 1000 : 80,
                  child: Text(
                    i == 0 ? 'Earliest readable prompt' : 'Tall reply $i',
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        for (var i = 0; i < 6; i++) {
          await tester.dragFrom(const Offset(180, 150), const Offset(0, 250));
          await tester.pumpAndSettle();
        }
        expect(find.text('Earliest readable prompt'), findsOneWidget);
        expect(
          tester
              .getRect(find.text('Earliest readable prompt'))
              .overlaps(const Rect.fromLTWH(0, 0, 360, 480)),
          isTrue,
        );
        expect(
          tester.getTopLeft(find.text('Earliest readable prompt')).dy,
          lessThanOrEqualTo(16),
        );
        expect(tester.takeException(), isNull);
      },
    );
  }
  for (final short in [false, true]) {
    testWidgets('rows follow the finger frame by frame while dragging back '
        'through ${short ? 'a short' : 'an uneven'} history (no flicker)', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      // Uneven heights make the list's estimate of the unbuilt history change
      // as rows are built, which used to move the anchor mid-drag.
      // Short: the oldest row is off screen (so only estimated) at the latest
      // and real once it scrolls in, which used to flip the anchor mid-drag.
      double height(int i) =>
          short ? [300.0, 60.0, 900.0][i] : 40 + (i * 97 % 420).toDouble();
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(platform: TargetPlatform.iOS),
          home: Scaffold(
            body: DesktopFocusTimeline(
              count: short ? 3 : 40,
              itemBuilder: (_, i) =>
                  SizedBox(height: height(i), child: Text('Row $i')),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      Map<String, double> rows() => {
        for (final element in find.byType(Text).evaluate())
          if ((element.widget as Text).data case final String text)
            text: tester.getTopLeft(find.byWidget(element.widget)).dy,
      };
      final gesture = await tester.startGesture(const Offset(180, 120));
      // Past the touch slop first, so every later step moves the content.
      await gesture.moveBy(const Offset(0, 40));
      await tester.pump(const Duration(milliseconds: 16));
      var before = rows();
      final jumps = <String>[];
      for (var step = 0; step < (short ? 30 : 120); step++) {
        await gesture.moveBy(const Offset(0, 10));
        await tester.pump(const Duration(milliseconds: 16));
        // A second frame lets any post-frame correction land, as on a device.
        await tester.pump(const Duration(milliseconds: 16));
        final after = rows();
        for (final row in after.keys.where(before.containsKey)) {
          final moved = after[row]! - before[row]!;
          if ((moved - 10).abs() > 1) jumps.add('step $step $row moved $moved');
        }
        before = after;
      }
      await gesture.up();
      await tester.pumpAndSettle();
      expect(jumps, isEmpty);
      expect(tester.takeException(), isNull);
    });
  }

  for (final rows in [3, 40]) {
    testWidgets('mouse-wheel and trackpad scrolling back through $rows rows '
        'stays where it is put (no snapping back to the latest)', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(360, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      double height(int i) =>
          rows == 3 ? [260.0, 60.0, 700.0][i] : 40.0 + (i * 97 % 420);
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(platform: TargetPlatform.iOS),
          home: Scaffold(
            body: DesktopFocusTimeline(
              count: rows,
              itemBuilder: (_, i) =>
                  SizedBox(height: height(i), child: Text('Row $i')),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      ScrollPosition position() =>
          tester.state<ScrollableState>(find.byType(Scrollable)).position;
      var pixels = position().pixels;
      final pointer = TestPointer(1, PointerDeviceKind.mouse);
      pointer.hover(const Offset(180, 300));
      final moves = <double>[];
      for (var i = 0; i < 12; i++) {
        await tester.sendEventToBinding(pointer.scroll(const Offset(0, -20)));
        await tester.pump(const Duration(milliseconds: 16));
        await tester.pump(const Duration(milliseconds: 16));
        final now = position().pixels;
        moves.add(now - pixels);
        pixels = now;
      }
      await tester.pumpAndSettle();
      // Every tick moves back towards older rows (or, at the very top, not
      // at all); never forward to the latest.
      expect(moves.where((move) => move > 0.5), isEmpty, reason: '$moves');
      expect(moves.fold<double>(0, (a, b) => a + b), lessThan(0));
      final settled = position().pixels;
      await tester.pump(const Duration(seconds: 1));
      expect(position().pixels, settled);
    });
  }

  testWidgets('the scroll-to-latest button comes and goes without rebuilding '
      'the conversation, and does not flap at the bottom', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final builds = <int, int>{};
    const heights = [300.0, 60.0, 900.0];
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(platform: TargetPlatform.iOS),
        home: Scaffold(
          body: DesktopFocusTimeline(
            count: 3,
            itemBuilder: (_, i) {
              builds[i] = (builds[i] ?? 0) + 1;
              return SizedBox(height: heights[i], child: Text('Row $i'));
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    final latest = find.byTooltip('Scroll to latest message');
    Finder shown() => latest;
    expect(shown(), findsNothing);
    final before = Map.of(builds);
    // A small step back (under 96 points) does not show it yet.
    await tester.dragFrom(const Offset(180, 300), const Offset(0, 60));
    await tester.pumpAndSettle();
    expect(shown(), findsNothing);
    // Further back it shows.
    await tester.dragFrom(const Offset(180, 300), const Offset(0, 120));
    await tester.pumpAndSettle();
    expect(shown(), findsOneWidget);
    // Showing it rebuilt no row that was already on screen (the oldest row
    // may be built once as it scrolls in).
    expect(builds[1], before[1]);
    expect(builds[2], before[2]);
    // Back at the latest it goes again.
    await tester.tap(latest);
    await tester.pumpAndSettle();
    expect(shown(), findsNothing);
    expect(tester.takeException(), isNull);
  });

  Future<void> viewport(WidgetTester tester) async {
    tester.view.physicalSize = const Size(360, 480);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
  }

  for (final brightness in Brightness.values) {
    testWidgets(
      'ordinary $brightness history opens at latest lazily with uneven large rows',
      (tester) async {
        await viewport(tester);
        var built = 0;
        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(brightness: brightness),
            home: MediaQuery(
              data: const MediaQueryData(textScaler: TextScaler.linear(2)),
              child: Scaffold(
                body: DesktopFocusTimeline(
                  count: 2000,
                  itemBuilder: (context, index) {
                    built++;
                    return SizedBox(
                      height: index.isEven ? 125 : 900,
                      child: Align(
                        alignment: Alignment.bottomLeft,
                        child: Text('End row $index', key: ValueKey(index)),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(find.text('End row 1999'), findsOneWidget);
        expect(
          tester
              .getRect(find.text('End row 1999'))
              .overlaps(const Rect.fromLTWH(0, 0, 360, 480)),
          isTrue,
        );
        expect(find.text('End row 0'), findsNothing);
        expect(built, lessThan(30));
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets('following latest keeps appended and growing text visible', (
    tester,
  ) async {
    await viewport(tester);
    var count = 30;
    var height = 80.0;
    late StateSetter update;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return DesktopFocusTimeline(
                count: count,
                itemBuilder: (context, index) => SizedBox(
                  height: index == count - 1 ? height : 100,
                  child: Align(
                    alignment: Alignment.bottomLeft,
                    child: Text('End row $index', key: ValueKey(index)),
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('End row 29').hitTestable(), findsOneWidget);
    update(() {
      count++;
      height = 800;
    });
    await tester.pumpAndSettle();
    expect(find.text('End row 30').hitTestable(), findsOneWidget);
    update(() => height = 1200);
    await tester.pumpAndSettle();
    expect(find.text('End row 30').hitTestable(), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
    'after sending, a long reply stops scrolling once the prompt reaches the top',
    (tester) async {
      await viewport(tester);
      var count = 11, height = 60.0, revision = 0;
      late StateSetter update;
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(platform: TargetPlatform.iOS),
          home: Scaffold(
            body: StatefulBuilder(
              builder: (context, setState) {
                update = setState;
                return DesktopFocusTimeline(
                  count: count,
                  tailAnchor: count == 12 ? 10 : 9,
                  followRevision: revision,
                  itemBuilder: (context, index) => SizedBox(
                    height: index == 11 ? height : 100,
                    child: Align(
                      alignment: Alignment.topLeft,
                      child: Text(index == 10 ? 'Sent prompt' : 'Row $index'),
                    ),
                  ),
                );
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      // Send: the prompt arrives, then the reply streams in and grows past the screen.
      update(() {
        revision++;
        count = 12;
      });
      await tester.pump();
      for (final next in [200.0, 500.0, 900.0, 1400.0, 2200.0]) {
        update(() => height = next);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 16));
      }
      await tester.pumpAndSettle();
      // The prompt stays at the top, the reply reads from its start, nothing kept moving.
      final prompt = find.text('Sent prompt');
      expect(prompt.hitTestable(), findsOneWidget);
      expect(tester.getTopLeft(prompt).dy, inInclusiveRange(0, 40));
      final latest = find.byTooltip('Scroll to latest message');
      expect(latest, findsOneWidget);
      // Back to the latest: it follows the end again as the reply grows.
      await tester.tap(latest);
      await tester.pumpAndSettle();
      update(() => height = 2600);
      await tester.pumpAndSettle();
      expect(latest, findsNothing);
      expect(prompt, findsNothing);
      expect(tester.takeException(), isNull);
    },
  );
  testWidgets(
    'a new chat\'s first reply also stops at its prompt (timeline built after the send)',
    (tester) async {
      await viewport(tester);
      var height = 60.0;
      late StateSetter update;
      await tester.pumpWidget(
        MaterialApp(
          theme: ThemeData(platform: TargetPlatform.iOS),
          home: Scaffold(
            body: StatefulBuilder(
              builder: (context, setState) {
                update = setState;
                return DesktopFocusTimeline(
                  count: 2,
                  tailAnchor: 0,
                  followRevision: 1,
                  itemBuilder: (context, index) => SizedBox(
                    height: index == 1 ? height : 100,
                    child: Align(
                      alignment: Alignment.topLeft,
                      child: Text(index == 0 ? 'First prompt' : 'Reply'),
                    ),
                  ),
                );
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      for (final next in [300.0, 700.0, 1500.0, 2400.0]) {
        update(() => height = next);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 16));
      }
      await tester.pumpAndSettle();
      expect(find.text('First prompt').hitTestable(), findsOneWidget);
      expect(find.byTooltip('Scroll to latest message'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );
  testWidgets('late ordinary history opens directly at its newest row', (
    tester,
  ) async {
    await viewport(tester);
    var count = 0;
    late StateSetter update;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StatefulBuilder(
            builder: (context, setState) {
              update = setState;
              return DesktopFocusTimeline(
                count: count,
                itemBuilder: (_, index) =>
                    SizedBox(height: 140, child: Text('Late row $index')),
              );
            },
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    update(() => count = 1000);
    await tester.pumpAndSettle();
    expect(find.text('Late row 999').hitTestable(), findsOneWidget);
    expect(find.text('Late row 0'), findsNothing);
  });
  testWidgets(
    'reading older rows stays anchored through new output until explicit latest',
    (tester) async {
      await viewport(tester);
      var count = 40;
      late StateSetter update;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: StatefulBuilder(
              builder: (context, setState) {
                update = setState;
                return DesktopFocusTimeline(
                  count: count,
                  itemBuilder: (_, index) => SizedBox(
                    height: index == count - 1 ? 700 : 100,
                    child: Align(
                      alignment: Alignment.bottomLeft,
                      child: Text('Reader row $index', key: ValueKey(index)),
                    ),
                  ),
                );
              },
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Reader row 39').hitTestable(), findsOneWidget);
      await tester.drag(
        find.byType(DesktopFocusTimeline),
        const Offset(0, 550),
      );
      await tester.pumpAndSettle();
      final candidates = find
          .textContaining('Reader row ')
          .evaluate()
          .map((e) => e.widget as Text)
          .where((w) {
            final rect = tester.getRect(find.text(w.data!));
            return rect.center.dy > 100 && rect.center.dy < 350;
          })
          .toList();
      expect(candidates, isNotEmpty);
      final label = candidates.first.data!;
      final before = tester.getTopLeft(find.text(label)).dy;
      update(() => count++);
      await tester.pumpAndSettle();
      expect(tester.getTopLeft(find.text(label)).dy, closeTo(before, 1));
      expect(find.byTooltip('Scroll to latest message'), findsOneWidget);
      await tester.tap(find.byTooltip('Scroll to latest message'));
      await tester.pumpAndSettle();
      expect(find.text('Reader row 40').hitTestable(), findsOneWidget);
      expect(find.byTooltip('Scroll to latest message'), findsNothing);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets(
    'following tail remains visible when the keyboard shrinks its viewport',
    (tester) async {
      await viewport(tester);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: DesktopFocusTimeline(
              count: 100,
              itemBuilder: (_, i) => SizedBox(
                height: 120,
                child: Align(
                  alignment: Alignment.bottomLeft,
                  child: Text('Resize row $i'),
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('Resize row 99').hitTestable(), findsOneWidget);
      tester.view.physicalSize = const Size(360, 300);
      await tester.pumpAndSettle();
      expect(find.text('Resize row 99').hitTestable(), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );
  testWidgets(
    'real conversation switch opens the new tail without inheriting reader offset',
    (tester) async {
      await viewport(tester);
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote);
      desktop.thread = {'id': 'first-scroll-chat'};
      desktop.timeline = List.generate(
        60,
        (i) => <String, dynamic>{
          'id': 'first-$i',
          'type': 'userMessage',
          'text': 'First history $i',
        },
      );
      await tester.pumpWidget(
        MaterialApp(home: DesktopChatPage(controller: desktop)),
      );
      await tester.pumpAndSettle();
      expect(find.text('First history 59').hitTestable(), findsOneWidget);
      await tester.drag(
        find.byType(DesktopFocusTimeline),
        const Offset(0, 500),
      );
      await tester.pumpAndSettle();
      desktop.thread = {'id': 'second-scroll-chat'};
      desktop.timeline = List.generate(
        100,
        (i) => <String, dynamic>{
          'id': 'second-$i',
          'type': 'userMessage',
          'text': 'Second history $i',
        },
      );
      desktop.notifyListeners();
      await tester.pumpAndSettle();
      expect(find.text('Second history 99').hitTestable(), findsOneWidget);
      expect(remote.calls.where((c) => c['method'] == 'turn/start'), isEmpty);
      await finishDraft(tester, desktop);
    },
  );

  testWidgets(
    'real local Send follows its new message after the user reads older history',
    (tester) async {
      await viewport(tester);
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote);
      desktop.thread = {'id': 'send-scroll-chat'};
      desktop.model = 'qa';
      desktop.timeline = List.generate(
        60,
        (i) => <String, dynamic>{
          'id': 'old-$i',
          'type': 'userMessage',
          'text': 'Older history $i',
        },
      );
      await tester.pumpWidget(
        MaterialApp(home: DesktopChatPage(controller: desktop)),
      );
      await tester.pumpAndSettle();
      expect(find.text('Older history 59').hitTestable(), findsOneWidget);
      await tester.drag(
        find.byType(DesktopFocusTimeline),
        const Offset(0, 500),
      );
      await tester.pumpAndSettle();
      expect(find.byTooltip('Scroll to latest message'), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('desktop_composer')),
        'New public scroll QA message',
      );
      await tester.pump();
      await tester.tap(find.byTooltip('Send to desktop'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      await tester.pump();
      expect(
        remote.calls.where((c) => c['method'] == 'turn/start'),
        hasLength(1),
      );
      expect(
        find.text('New public scroll QA message').hitTestable(),
        findsOneWidget,
      );
      expect(find.byTooltip('Scroll to latest message'), findsNothing);
      await finishDraft(tester, desktop);
    },
  );
  testWidgets(
    'reading older history stays anchored when transient response rows collapse',
    (tester) async {
      await viewport(tester);
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote);
      desktop.thread = {'id': 'collapse-scroll-chat'};
      final stable = List.generate(
        60,
        (i) => <String, dynamic>{
          'id': 'stable-$i',
          'type': 'userMessage',
          'text': 'Stable history $i',
        },
      );
      desktop.timeline = [
        ...stable,
        ...List.generate(
          10,
          (i) => <String, dynamic>{
            'id': 'live-$i',
            'type': 'agentMessage',
            'text': 'Live output $i',
          },
        ),
      ];
      await tester.pumpWidget(
        MaterialApp(home: DesktopChatPage(controller: desktop)),
      );
      await tester.pumpAndSettle();
      expect(find.text('Live output 9').hitTestable(), findsOneWidget);
      await tester.drag(
        find.byType(DesktopFocusTimeline),
        const Offset(0, 1000),
      );
      await tester.pumpAndSettle();
      final candidates =
          [
            for (var i = 0; i < 60; i++)
              if (find.text('Stable history $i').evaluate().length == 1)
                'Stable history $i',
          ].where((label) {
            final rect = tester.getRect(find.text(label));
            return rect.center.dy > 100 && rect.center.dy < 300;
          }).toList();
      expect(candidates, isNotEmpty);
      final label = candidates.first;
      final y = tester.getTopLeft(find.text(label)).dy;
      desktop.timeline = [
        ...stable,
        {
          'id': 'final',
          'type': 'agentMessage',
          'text': 'Final canonical reply',
        },
      ];
      desktop.notifyListeners();
      await tester.pumpAndSettle();
      expect(find.text(label), findsOneWidget);
      expect(tester.getTopLeft(find.text(label)).dy, closeTo(y, 1));
      expect(find.byTooltip('Scroll to latest message'), findsOneWidget);
      expect(remote.calls.where((c) => c['method'] == 'turn/start'), isEmpty);
      await finishDraft(tester, desktop);
    },
  );
  testWidgets('same-chat folder metadata keeps the reader position', (
    tester,
  ) async {
    await viewport(tester);
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    desktop.thread = {'id': 'same-chat', 'cwd': '/original'};
    desktop.timeline = List.generate(
      60,
      (i) => <String, dynamic>{
        'id': 'same-$i',
        'type': 'userMessage',
        'text': 'Same chat row $i',
      },
    );
    await tester.pumpWidget(
      MaterialApp(home: DesktopChatPage(controller: desktop)),
    );
    await tester.pumpAndSettle();
    await tester.drag(find.byType(DesktopFocusTimeline), const Offset(0, 500));
    await tester.pumpAndSettle();
    final labels = [
      for (var i = 0; i < 60; i++)
        if (find.text('Same chat row $i').evaluate().length == 1)
          'Same chat row $i',
    ];
    final label = labels.firstWhere((v) {
      final y = tester.getRect(find.text(v)).center.dy;
      return y > 100 && y < 300;
    });
    final before = tester.getTopLeft(find.text(label)).dy;
    desktop.thread = {...desktop.thread!, 'cwd': '/updated/folder'};
    desktop.notifyListeners();
    await tester.pumpAndSettle();
    expect(find.text(label), findsOneWidget);
    expect(tester.getTopLeft(find.text(label)).dy, closeTo(before, 1));
    expect(remote.calls.where((c) => c['method'] == 'turn/start'), isEmpty);
    await finishDraft(tester, desktop);
  });
  testWidgets('reader keeps the same line when keyboard viewport changes', (
    tester,
  ) async {
    await viewport(tester);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DesktopFocusTimeline(
            count: 40,
            itemBuilder: (_, i) =>
                SizedBox(height: 100, child: Text('Reader resize $i')),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.drag(find.byType(DesktopFocusTimeline), const Offset(0, 500));
    await tester.pumpAndSettle();
    final labels = [
      for (var i = 0; i < 40; i++)
        if (find.text('Reader resize $i').evaluate().length == 1)
          'Reader resize $i',
    ];
    final label = labels.firstWhere((v) {
      final y = tester.getRect(find.text(v)).center.dy;
      return y > 100 && y < 250;
    });
    final before = tester.getTopLeft(find.text(label)).dy;
    tester.view.physicalSize = const Size(360, 360);
    await tester.pumpAndSettle();
    expect(find.text(label), findsOneWidget);
    expect(tester.getTopLeft(find.text(label)).dy, closeTo(before, 1));
    expect(find.byTooltip('Scroll to latest message'), findsOneWidget);
    tester.view.physicalSize = const Size(360, 480);
    await tester.pumpAndSettle();
    expect(tester.getTopLeft(find.text(label)).dy, closeTo(before, 1));
    expect(tester.takeException(), isNull);
  });

  // Lifting the finger after reading back through a long reply (no fling)
  // lets the deferred anchor change land: no row may move when it does.
  for (final platform in [TargetPlatform.iOS, TargetPlatform.android]) {
    for (final short in [true, false]) {
      for (final distance in [150.0, 600.0]) {
        testWidgets('rows stay still after letting go: $platform short=$short '
            'back $distance', (tester) async {
          tester.view.physicalSize = const Size(360, 640);
          tester.view.devicePixelRatio = 1;
          addTearDown(tester.view.resetPhysicalSize);
          double height(int i) =>
              short ? [300.0, 60.0, 900.0][i] : 40 + (i * 97 % 420).toDouble();
          await tester.pumpWidget(
            MaterialApp(
              theme: ThemeData(platform: platform),
              home: Scaffold(
                body: DesktopFocusTimeline(
                  count: short ? 3 : 40,
                  itemBuilder: (_, i) =>
                      SizedBox(height: height(i), child: Text('Row $i')),
                ),
              ),
            ),
          );
          await tester.pumpAndSettle();
          Map<String, double> rows() => {
            for (final e in find.byType(Text).evaluate())
              (e.widget as Text).data!: tester
                  .getTopLeft(find.byWidget(e.widget))
                  .dy,
          };
          final gesture = await tester.startGesture(const Offset(180, 100));
          await gesture.moveBy(const Offset(0, 30));
          await tester.pump(const Duration(milliseconds: 16));
          for (var moved = 0.0; moved < distance; moved += 10) {
            await gesture.moveBy(const Offset(0, 10));
            await tester.pump(const Duration(milliseconds: 16));
          }
          // Hold still, so letting go has no fling.
          for (var i = 0; i < 10; i++) {
            await tester.pump(const Duration(milliseconds: 16));
          }
          final held = rows();
          await gesture.up();
          for (var frame = 0; frame < 40; frame++) {
            await tester.pump(const Duration(milliseconds: 16));
            final now = rows();
            for (final row in now.keys.where(held.containsKey)) {
              expect(
                now[row]! - held[row]!,
                moreOrLessEquals(0, epsilon: 1),
                reason: '$row moved in frame $frame after letting go',
              );
            }
          }
        });
      }
    }
  }

  testWidgets('the keyboard going away under a still finger moves no row', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 380);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(platform: TargetPlatform.iOS),
        home: Scaffold(
          body: DesktopFocusTimeline(
            count: 40,
            itemBuilder: (_, i) => SizedBox(height: 100, child: Text('R $i')),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    await tester.drag(find.byType(DesktopFocusTimeline), const Offset(0, 400));
    await tester.pumpAndSettle();
    final gesture = await tester.startGesture(const Offset(180, 150));
    await gesture.moveBy(const Offset(0, 40));
    await tester.pump(const Duration(milliseconds: 16));
    final row = find.text('R 33').evaluate().isNotEmpty ? 'R 33' : 'R 30';
    final before = tester.getTopLeft(find.text(row)).dy;
    // The keyboard is dismissed by the drag: the page grows under the finger.
    tester.view.physicalSize = const Size(360, 680);
    await tester.pump(const Duration(milliseconds: 16));
    await tester.pump(const Duration(milliseconds: 16));
    expect(
      tester.getTopLeft(find.text(row)).dy,
      moreOrLessEquals(before, epsilon: 1),
    );
    await gesture.up();
    await tester.pumpAndSettle();
  });

  // Tapping the composer at the latest message: as the keyboard rises the
  // page shrinks a little every frame, and the newest line must stay just
  // above the composer on every one of those frames, not catch up later.
  for (final rows in [40, 3]) {
    testWidgets(
      'the latest row stays in place as the keyboard rises ($rows rows)',
      (tester) async {
        tester.view.physicalSize = const Size(360, 700);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: DesktopFocusTimeline(
                count: rows,
                itemBuilder: (_, i) => SizedBox(
                  height: rows == 3 ? [200.0, 60.0, 900.0][i] : 100,
                  child: Align(
                    alignment: Alignment.bottomLeft,
                    child: Text('K $i'),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
        final latest = find.text('K ${rows - 1}');
        final settled = 700 - tester.getBottomLeft(latest).dy;
        for (var height = 670.0; height >= 400; height -= 30) {
          tester.view.physicalSize = Size(360, height);
          await tester.pump(const Duration(milliseconds: 16));
          expect(
            height - tester.getBottomLeft(latest).dy,
            moreOrLessEquals(settled, epsilon: 1),
            reason: 'at a $height pt page',
          );
        }
        await tester.pumpAndSettle();
      },
    );
  }
}
