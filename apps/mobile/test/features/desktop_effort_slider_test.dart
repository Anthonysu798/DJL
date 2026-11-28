import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_effort_ladder.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_effort_slider.dart';

/// Ladders as each provider reports them, in the provider's own order.
const ladders = {
  'codex': ['low', 'medium', 'high', 'xhigh'],
  'claude': ['low', 'medium', 'high', 'xhigh', 'max', 'ultracode'],
  'grok': ['none', 'low', 'medium', 'high'],
  'droid deepseek': ['off', 'low', 'high', 'max'],
  'gemini': ['high', 'low'],
};

class SliderProbe {
  SliderProbe(this.levels, this.value);
  final List<String> levels;
  String value;
  final commits = <String>[];
}

Future<SliderProbe> pumpSlider(
  WidgetTester tester,
  List<String> levels, {
  required String value,
  String? recommended,
  bool reduceMotion = false,
}) async {
  final ordered = orderDesktopEfforts(levels);
  final slider = SliderProbe(ordered, value);
  await tester.pumpWidget(
    MaterialApp(
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(disableAnimations: reduceMotion),
        child: child!,
      ),
      home: Scaffold(
        body: Center(
          child: SizedBox(
            width: 300,
            child: StatefulBuilder(
              builder: (context, setState) => DesktopEffortSlider(
                key: const Key('runtime.effort.slider'),
                levels: ordered,
                value: slider.value,
                recommended: recommended ?? ordered.first,
                top: desktopTopEffort(ordered),
                onCommit: (level) {
                  slider.commits.add(level);
                  setState(() => slider.value = level);
                },
              ),
            ),
          ),
        ),
      ),
    ),
  );
  // The top stop's ambient trail never settles, so pump a fixed time.
  await tester.pump(const Duration(milliseconds: 500));
  return slider;
}

Offset stop(WidgetTester tester, int index, int levels) {
  final track = tester.getRect(find.byKey(const Key('runtime.effort.track')));
  return Offset(
    track.left + 8 + (track.width - 16) * index / (levels - 1),
    track.center.dy,
  );
}

String shownLevel(WidgetTester tester) => tester
    .widgetList<Text>(find.byKey(const Key('runtime.effort.level')))
    .last
    .data!;

List<String> recordHaptics(WidgetTester tester) {
  final log = <String>[];
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
    SystemChannels.platform,
    (call) async {
      if (call.method == 'HapticFeedback.vibrate') {
        log.add('${call.arguments}');
      }
      return null;
    },
  );
  addTearDown(
    () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      null,
    ),
  );
  return log;
}

void main() {
  group('effort ladder', () {
    test('ranks levels weakest to strongest like the desktop', () {
      expect(orderDesktopEfforts(['xhigh', 'low', 'max', 'high', 'medium']), [
        'low',
        'medium',
        'high',
        'xhigh',
        'max',
      ]);
      expect(orderDesktopEfforts(['high', 'low']), ['low', 'high']);
      expect(orderDesktopEfforts(['ultracode', 'max', 'ultra', 'none']), [
        'none',
        'max',
        'ultra',
        'ultracode',
      ]);
      expect(orderDesktopEfforts(['-1', '8000', '1024']), [
        '1024',
        '8000',
        '-1',
      ]);
      // An unknown level keeps the provider's order.
      expect(orderDesktopEfforts(['fast', 'low', 'deep']), [
        'fast',
        'low',
        'deep',
      ]);
    });

    test('the top stop is Ultracode, else the strongest level', () {
      expect(desktopTopEffort(ladders['claude']!), 'ultracode');
      expect(desktopTopEffort(['ultracode', 'max']), 'ultracode');
      expect(desktopTopEffort(ladders['codex']!), 'xhigh');
      expect(desktopTopEffort(ladders['droid deepseek']!), 'max');
      expect(desktopTopEffort(const []), isNull);
    });

    test('labels are the provider words the desktop shows', () {
      expect(
        [for (final level in ladders['claude']!) desktopEffortLabel(level)],
        ['Low', 'Medium', 'High', 'Extra High', 'Max', 'Ultracode'],
      );
      expect(desktopEffortLabel('none'), 'None');
      expect(desktopEffortLabel('ultra'), 'Ultra');
      // Thinking budgets read as the desktop's contract labels them.
      expect(desktopEffortLabel('8000'), '8000 Tokens');
      expect(desktopEffortLabel('-1'), 'Dynamic');
    });

    test('Ultrathink is a prompt word, never a stop', () {
      expect(desktopEffortLadder(['high', 'ultrathink', 'low', 'ultracode']), [
        'low',
        'high',
        'ultracode',
      ]);
    });

    test('the top effort is the strongest stop of a ladder of two or more', () {
      // The desktop's isTopEffortSelected cases.
      const claude = ['low', 'medium', 'high', 'xhigh', 'max', 'ultracode'];
      expect(desktopIsTopEffort(claude, 'ultracode'), isTrue);
      expect(desktopIsTopEffort(claude, 'max'), isFalse);
      expect(
        desktopIsTopEffort(['low', 'medium', 'high', 'max'], 'max'),
        isTrue,
      );
      expect(desktopIsTopEffort(['HIGH', 'LOW'], 'HIGH'), isTrue);
      expect(desktopIsTopEffort(['-1', '512', '8192'], '-1'), isTrue);
      expect(desktopIsTopEffort(['-1', '512', '8192'], '8192'), isFalse);
      expect(desktopIsTopEffort(['high'], 'high'), isFalse);
      expect(desktopIsTopEffort(['low', 'high'], null), isFalse);
      expect(desktopIsTopEffort(['low', 'ultrathink'], 'ultrathink'), isFalse);
    });
  });

  for (final MapEntry(key: provider, value: levels) in ladders.entries) {
    testWidgets('$provider: each notch maps to its own level', (tester) async {
      final ordered = orderDesktopEfforts(levels);
      final slider = await pumpSlider(tester, levels, value: ordered.first);
      for (var i = ordered.length - 1; i >= 0; i--) {
        await tester.tapAt(stop(tester, i, ordered.length));
        await tester.pump(const Duration(milliseconds: 400));
        expect(slider.value, ordered[i]);
        expect(shownLevel(tester), desktopEffortLabel(ordered[i]));
      }
      expect(slider.commits, [
        for (var i = ordered.length - 1; i > 0; i--) ordered[i],
        ordered.first,
      ]);
    });
  }

  testWidgets('dragging snaps to notches with a light haptic on each', (
    tester,
  ) async {
    final haptics = recordHaptics(tester);
    final levels = ladders['claude']!;
    final slider = await pumpSlider(tester, levels, value: 'low');
    final start = stop(tester, 0, 6), end = stop(tester, 5, 6);
    final gesture = await tester.startGesture(start);
    for (var x = start.dx; x < end.dx + 20; x += 8) {
      await gesture.moveBy(const Offset(8, 0));
      await tester.pump(const Duration(milliseconds: 16));
    }
    await tester.pump(const Duration(milliseconds: 16));
    // Committed only on release.
    expect(slider.commits, isEmpty);
    await gesture.up();
    await tester.pump(const Duration(milliseconds: 600));
    expect(slider.commits, ['ultracode']);
    expect(
      haptics.where((h) => h == 'HapticFeedbackType.selectionClick'),
      hasLength(5),
    );
    // Landing on the top stop plays the burst with an impact.
    expect(haptics.where((h) => h == 'HapticFeedbackType.mediumImpact'), [
      'HapticFeedbackType.mediumImpact',
    ]);
  });

  for (final (provider, top) in [
    ('codex', 'xhigh'),
    ('claude', 'ultracode'),
    ('droid deepseek', 'max'),
  ]) {
    testWidgets('$provider: the accent effect lights only on $top', (
      tester,
    ) async {
      final haptics = recordHaptics(tester);
      final levels = orderDesktopEfforts(ladders[provider]!);
      await pumpSlider(tester, levels, value: levels.first);
      for (var i = 0; i < levels.length - 1; i++) {
        await tester.tapAt(stop(tester, i, levels.length));
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.byKey(const Key('runtime.effort.ultra')), findsNothing);
      }
      expect(haptics, isNot(contains('HapticFeedbackType.mediumImpact')));
      await tester.tapAt(stop(tester, levels.length - 1, levels.length));
      for (var i = 0; i < 40; i++) {
        await tester.pump(const Duration(milliseconds: 16));
      }
      expect(find.byKey(const Key('runtime.effort.ultra')), findsOneWidget);
      expect(shownLevel(tester), desktopEffortLabel(top));
      expect(haptics.last, 'HapticFeedbackType.mediumImpact');
      // The trail stays animated while the top stop is lit.
      expect(tester.binding.hasScheduledFrame, isTrue);
      await tester.tapAt(stop(tester, 0, levels.length));
      await tester.pump(const Duration(milliseconds: 400));
      expect(find.byKey(const Key('runtime.effort.ultra')), findsNothing);
    });
  }

  testWidgets('Max is a plain stop when Ultracode is above it', (tester) async {
    await pumpSlider(tester, ladders['claude']!, value: 'max');
    expect(shownLevel(tester), 'Max');
    expect(find.byKey(const Key('runtime.effort.ultra')), findsNothing);
  });

  testWidgets('reduce motion shows the top stop static and settled', (
    tester,
  ) async {
    final haptics = recordHaptics(tester);
    final levels = ladders['claude']!;
    final slider = await pumpSlider(
      tester,
      levels,
      value: 'ultracode',
      reduceMotion: true,
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('runtime.effort.ultra')), findsOneWidget);
    expect(tester.binding.hasScheduledFrame, isFalse);
    await tester.tapAt(stop(tester, 0, 6));
    await tester.pumpAndSettle();
    expect(slider.value, 'low');
    expect(find.byKey(const Key('runtime.effort.ultra')), findsNothing);
    await tester.tapAt(stop(tester, 5, 6));
    // No burst, shimmer or trail animation: it settles at once.
    await tester.pumpAndSettle();
    expect(slider.value, 'ultracode');
    expect(find.byKey(const Key('runtime.effort.ultra')), findsOneWidget);
    expect(tester.binding.hasScheduledFrame, isFalse);
    // The landing still says so by touch.
    expect(haptics, contains('HapticFeedbackType.mediumImpact'));
  });

  testWidgets('the slider reads and steps as an accessible slider', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    final slider = await pumpSlider(
      tester,
      ladders['codex']!,
      value: 'medium',
      recommended: 'medium',
    );
    final node = find.semantics.byLabel('Effort');
    expect(
      tester.getSemantics(find.byKey(const Key('runtime.effort.track'))),
      matchesSemantics(
        label: 'Effort',
        value: 'Medium',
        increasedValue: 'High',
        decreasedValue: 'Low',
        isSlider: true,
        hasEnabledState: true,
        isEnabled: true,
        hasIncreaseAction: true,
        hasDecreaseAction: true,
      ),
    );
    expect(node, findsOne);
    tester.semantics.increase(node);
    await tester.pump(const Duration(milliseconds: 400));
    expect(slider.value, 'high');
    tester.semantics.decrease(node);
    await tester.pump(const Duration(milliseconds: 400));
    tester.semantics.decrease(node);
    await tester.pump(const Duration(milliseconds: 400));
    expect(slider.commits, ['high', 'medium', 'low']);
    // Desktop strings around the track.
    for (final text in ['Effort', 'Faster', 'Smarter', 'Recommended']) {
      expect(find.text(text), findsOneWidget);
    }
    handle.dispose();
  });

  testWidgets('help explains effort with the Ultracode note only for Claude', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    await pumpSlider(tester, ladders['claude']!, value: 'high');
    final help = find.byKey(const Key('runtime.effort.help'));
    // The expanded state belongs to the button's own node.
    expect(
      tester.getSemantics(help),
      containsSemantics(
        tooltip: 'About effort',
        isButton: true,
        hasExpandedState: true,
        isExpanded: false,
      ),
    );
    await tester.tap(find.byTooltip('About effort'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(
      tester.getSemantics(help),
      containsSemantics(
        tooltip: 'About effort',
        isButton: true,
        hasExpandedState: true,
        isExpanded: true,
      ),
    );
    handle.dispose();
    expect(
      tester.widget<Text>(find.byKey(const Key('runtime.effort.note'))).data,
      contains('Ultracode'),
    );
    await tester.pumpWidget(const SizedBox());
    await pumpSlider(tester, ladders['codex']!, value: 'high');
    await tester.tap(find.byTooltip('About effort'));
    await tester.pump(const Duration(milliseconds: 400));
    expect(
      tester.widget<Text>(find.byKey(const Key('runtime.effort.note'))).data,
      'Higher effort thinks longer before answering.',
    );
  });
}
