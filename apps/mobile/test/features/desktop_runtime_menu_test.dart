import 'dart:ui' show Tristate;
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/design/djl_tokens.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_chat_page.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_effort_slider.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_composer.dart';
import 'package:djl_mobile/features/pairing/data/pairing_repository.dart';
import '../core/cloud_client_test.dart' show TestCredentials;
import 'desktop_new_chat_draft_test.dart'
    show DraftTransport, draftDesktop, finishDraft;
import 'desktop_model_catalog_refresh_test.dart' show CatalogRefreshTransport;

class Runtime125RestoreTransport extends DraftTransport {
  Runtime125RestoreTransport(super.pairings);
  @override
  Future<RemoteJson> request(
    String method,
    RemoteJson params, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    if (method == 'thread/read' || method == 'thread/resume') {
      calls.add({'method': method, 'params': params});
      return {
        'thread': {'id': params['threadId'], 'model': 'qa-b', 'turns': []},
      };
    }
    return super.request(method, params, timeout: timeout);
  }
}

List<RemoteJson> runtime125Models() => [
  {
    'id': 'gpt-5.5',
    'model': 'gpt-5.5',
    'displayName': 'GPT-5.5',
    'supportsFastMode': true,
    'supportedReasoningEfforts': ['low', 'medium', 'high', 'xhigh'],
    'defaultReasoningEffort': 'medium',
  },
  {
    'id': 'gpt-5.4',
    'model': 'gpt-5.4',
    'displayName': 'GPT-5.4',
    'supportedReasoningEfforts': ['low', 'high'],
    'defaultReasoningEffort': 'high',
  },
  {
    'id': 'opaque::other',
    'model': 'qa-other',
    'displayName': 'QA Other Model',
    'supportedReasoningEfforts': ['low', 'high'],
    'defaultReasoningEffort': 'low',
  },
];

List<RemoteJson> providerModels() => [
  for (final (provider, label, slug) in [
    ('codex', 'Codex', 'gpt-5.2'),
    ('codex', 'Codex', 'gpt-5.5'),
    ('codex', 'Codex', 'gpt-5.4-mini'),
    ('cursor', 'Cursor', 'composer-1'),
    ('cursor', 'Cursor', 'composer-2'),
    ('ollama', 'Ollama', 'llama3.1'),
  ])
    {
      'id': '$provider::$slug',
      'model': slug,
      'displayName': slug,
      'djlProvider': provider,
      'providerDisplayName': label,
      'supportedReasoningEfforts': ['low', 'high'],
      'defaultReasoningEffort': 'low',
    },
];

Future<DesktopController> runtime125Page(
  WidgetTester tester,
  DraftTransport remote, {
  List<RemoteJson>? models,
  bool running = false,
  String draft = 'Unsent runtime125',
  String effort = 'high',
  GlobalKey<NavigatorState>? navigator,
  double textScale = 1,
  ThemeData? theme,
  bool reduceMotion = false,
}) async {
  final desktop = await draftDesktop(remote);
  desktop.models = models ?? runtime125Models();
  desktop.model = desktop.models.first['id'] as String?;
  desktop.effort = effort;
  desktop.thread = {'id': 'runtime125-widget'};
  desktop.turnId = running ? 'active125' : null;
  await tester.pumpWidget(
    MaterialApp(
      navigatorKey: navigator,
      theme: theme,
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(context).copyWith(
          textScaler: TextScaler.linear(textScale),
          disableAnimations: reduceMotion,
        ),
        child: child!,
      ),
      home: DesktopChatPage(controller: desktop),
    ),
  );
  await tester.pumpAndSettle();
  if (draft.isEmpty) {
    await tester.tap(find.byKey(const Key('desktop_composer')));
  } else {
    await tester.enterText(find.byKey(const Key('desktop_composer')), draft);
  }
  await tester.pumpAndSettle();
  remote.calls.clear();
  return desktop;
}

Future<void> runtime125Open(WidgetTester tester) async {
  await tester.tap(find.byTooltip('Chat controls'));
  await tester.pumpAndSettle();
  expect(find.byKey(const Key('runtime.catalog.search')), findsOneWidget);
}

Future<void> runtime125Close(WidgetTester tester) async {
  Navigator.of(
    tester.element(find.byKey(const Key('composer.runtime.popover'))),
  ).pop();
  await tester.pumpAndSettle();
}

/// Taps the effort track at the notch for [index] of [levels].
Future<void> runtime125Notch(WidgetTester tester, int index, int levels) async {
  final track = tester.getRect(find.byKey(const Key('runtime.effort.track')));
  await tester.tapAt(
    Offset(
      track.left + 8 + (track.width - 16) * index / (levels - 1),
      track.center.dy,
    ),
  );
  // One frame starts the level name's roll, the next finishes it.
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 400));
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets(
    'chat controls open the desktop model panel with the effort slider',
    (tester) async {
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote);
      desktop.models = runtime125Models().take(2).toList();
      desktop.model = 'gpt-5.5';
      desktop.effort = 'high';
      desktop.thread = {'id': 'runtime125'};
      await tester.pumpWidget(
        MaterialApp(home: DesktopChatPage(controller: desktop)),
      );
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('desktop_composer')),
        'Keep this runtime draft',
      );
      await tester.pumpAndSettle();
      final editable = tester.state<EditableTextState>(
        find.byType(EditableText),
      );
      final selection = editable.widget.controller.selection;
      remote.calls.clear();
      await tester.tap(find.byTooltip('Chat controls'));
      await tester.pumpAndSettle();
      final panel = find.byKey(const Key('composer.runtime.popover'));
      expect(tester.getSize(panel).width, 312);
      expect(find.byType(BottomSheet), findsNothing);
      for (final text in [
        'Effort',
        'Faster',
        'Smarter',
        'Recommended',
        'GPT-5.5',
        'GPT-5.4',
      ]) {
        expect(
          find.descendant(of: panel, matching: find.text(text)),
          findsOneWidget,
        );
      }
      expect(
        tester.widget<Text>(find.byKey(const Key('runtime.effort.level'))).data,
        'High',
      );
      // GPT-5.5 offers fast mode: the bolt sits in the effort header.
      expect(find.byKey(const Key('runtime.speed')), findsOneWidget);
      expect(find.byTooltip('Fast mode'), findsOneWidget);
      expect(find.text('Plan mode'), findsNothing);
      // An untagged catalog has no provider tabs.
      expect(find.byKey(const Key('runtime.provider.Models')), findsNothing);
      await runtime125Close(tester);
      expect(editable.widget.controller.text, 'Keep this runtime draft');
      expect(editable.widget.controller.selection, selection);
      expect(editable.widget.focusNode.hasFocus, isTrue);
      expect(remote.calls, isEmpty);
      await finishDraft(tester, desktop);
    },
  );

  testWidgets('the selected model row is filled in ink', (tester) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(
      tester,
      remote,
      theme: djlTheme(Brightness.light),
    );
    await runtime125Open(tester);
    final ink = DjlColors.light.ink;
    final style = tester
        .widget<TextButton>(find.byKey(const Key('runtime.model.gpt-5.5')))
        .style!;
    expect(style.backgroundColor!.resolve({}), ink.withValues(alpha: .08));
    expect(
      tester
          .widget<TextButton>(find.byKey(const Key('runtime.model.gpt-5.4')))
          .style!
          .backgroundColor
          ?.resolve({}),
      isNull,
    );
    await finishDraft(tester, desktop);
  });

  testWidgets('model and provider selection belong to the actionable node', (
    tester,
  ) async {
    final handle = tester.ensureSemantics();
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(
      tester,
      remote,
      models: providerModels(),
      effort: 'low',
    );
    await runtime125Open(tester);
    bool selected(String key) =>
        tester
            .getSemantics(find.byKey(Key(key)))
            .getSemanticsData()
            .flagsCollection
            .isSelected ==
        Tristate.isTrue;
    expect(selected('runtime.model.codex::gpt-5.2'), isTrue);
    expect(selected('runtime.model.codex::gpt-5.5'), isFalse);
    expect(selected('runtime.provider.Codex'), isTrue);
    expect(selected('runtime.provider.Cursor'), isFalse);
    handle.dispose();
    await finishDraft(tester, desktop);
  });

  testWidgets('the fast-mode bolt carries its toggled state', (tester) async {
    final handle = tester.ensureSemantics();
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(tester, remote);
    await runtime125Open(tester);
    final bolt = find.byKey(const Key('runtime.speed'));
    expect(
      tester.getSemantics(bolt),
      containsSemantics(
        tooltip: 'Fast mode',
        isButton: true,
        hasToggledState: true,
        isToggled: false,
      ),
    );
    await tester.tap(bolt);
    await tester.pumpAndSettle();
    expect(desktop.serviceTier, 'fast');
    expect(
      tester.getSemantics(bolt),
      containsSemantics(
        tooltip: 'Fast mode',
        isButton: true,
        hasToggledState: true,
        isToggled: true,
      ),
    );
    handle.dispose();
    await runtime125Close(tester);
    await finishDraft(tester, desktop);
  });

  testWidgets('the top effort frames the composer while it stays on', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(tester, remote);
    CustomPaint frame() => tester.widget<CustomPaint>(
      find.byKey(const Key('desktop_composer_top_effort')),
    );
    expect(frame().painter, isNull);
    expect(frame().foregroundPainter, isNull);
    // Extra High tops GPT-5.5's ladder: the ring and glow stay on after
    // the panel closes, and keep sweeping.
    desktop.setEffort('xhigh');
    await tester.pump();
    expect(frame().painter, isNotNull);
    expect(frame().foregroundPainter, isNotNull);
    await tester.pump(const Duration(seconds: 1));
    expect(tester.binding.hasScheduledFrame, isTrue);
    final editable = tester.widget<TextField>(
      find.byKey(const Key('desktop_composer')),
    );
    expect(editable.focusNode!.hasFocus, isTrue);
    desktop.setEffort('high');
    await tester.pumpAndSettle();
    expect(frame().painter, isNull);
    expect(editable.focusNode!.hasFocus, isTrue);
    await finishDraft(tester, desktop);
  });

  testWidgets('reduce motion holds the top-effort frame still', (tester) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(
      tester,
      remote,
      effort: 'xhigh',
      reduceMotion: true,
    );
    final frame = tester.widget<CustomPaint>(
      find.byKey(const Key('desktop_composer_top_effort')),
    );
    expect(frame.painter, isNotNull);
    expect(frame.foregroundPainter, isNotNull);
    expect(tester.binding.hasScheduledFrame, isFalse);
    await finishDraft(tester, desktop);
  });

  testWidgets('empty catalog recovers through the panel refresh', (
    tester,
  ) async {
    final remote = CatalogRefreshTransport(
      PairingRepository(TestCredentials()),
    );
    final desktop = await runtime125Page(tester, remote);
    desktop.models = [];
    desktop.threadList.filter(search: '');
    await tester.pumpAndSettle();
    await runtime125Open(tester);
    expect(find.text('No models available'), findsOneWidget);
    await tester.tap(find.byTooltip('Refresh models'));
    await tester.pump();
    expect(desktop.isLoadingModels, isTrue);
    expect(find.bySemanticsLabel('Loading models'), findsOneWidget);
    remote.pending.complete({
      'data': [
        {
          'id': 'recovered::opaque',
          'model': 'recovered',
          'displayName': 'Recovered Model',
          'supportedReasoningEfforts': ['medium'],
          'defaultReasoningEffort': 'medium',
        },
      ],
    });
    await tester.pumpAndSettle();
    final model = find.byKey(const Key('runtime.model.recovered::opaque'));
    await tester.ensureVisible(model);
    await tester.tap(model);
    await tester.pumpAndSettle();
    expect(desktop.model, 'recovered::opaque');
    expect(desktop.effort, 'medium');
    expect(remote.calls, [
      {'method': 'model/list', 'params': <String, Object?>{}},
    ]);
    await finishDraft(tester, desktop);
  });

  testWidgets(
    'refresh failure is visible locally while retaining models and chat error',
    (tester) async {
      final remote = CatalogRefreshTransport(
        PairingRepository(TestCredentials()),
      );
      final desktop = await runtime125Page(tester, remote);
      desktop.error = 'Original stream error';
      final original = desktop.models;
      await runtime125Open(tester);
      await tester.tap(find.byTooltip('Refresh models'));
      await tester.pump();
      remote.pending.completeError(StateError('Catalog unavailable125'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Catalog unavailable125'), findsOneWidget);
      expect(desktop.models, same(original));
      expect(desktop.error, 'Original stream error');
      await tester.enterText(
        find.byKey(const Key('runtime.catalog.search')),
        'no such model125',
      );
      await tester.pumpAndSettle();
      expect(find.text('No matching models'), findsOneWidget);
      await runtime125Close(tester);
      expect(
        tester
            .widget<TextField>(find.byKey(const Key('desktop_composer')))
            .controller!
            .text,
        'Unsent runtime125',
      );
      await finishDraft(tester, desktop);
    },
  );

  testWidgets(
    'large runtime panel scrolls within live keyboard and rotation bounds',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(360, 800);
      tester.view.padding = const FakeViewPadding(top: 24);
      tester.view.viewPadding = const FakeViewPadding(top: 24, bottom: 24);
      tester.view.viewInsets = const FakeViewPadding(bottom: 300);
      addTearDown(tester.view.reset);
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      // Lands on the top stop of a two-stop ladder, whose composer frame
      // loops; reduce motion holds it still so the page can settle.
      final desktop = await runtime125Page(
        tester,
        remote,
        textScale: 3,
        reduceMotion: true,
      );
      await runtime125Open(tester);
      final track = find.byKey(const Key('runtime.effort.track'));
      for (final configuration in [
        (const Size(360, 800), 300.0),
        (const Size(640, 480), 120.0),
        (const Size(411, 923), 0.0),
      ]) {
        tester.view.physicalSize = configuration.$1;
        tester.view.viewInsets = FakeViewPadding(bottom: configuration.$2);
        await tester.pumpAndSettle();
        await tester.ensureVisible(track);
        await tester.pumpAndSettle();
        final rect = tester.getRect(
          find.byKey(const Key('composer.runtime.popover')),
        );
        expect(rect.top, greaterThanOrEqualTo(32));
        expect(
          rect.bottom,
          lessThanOrEqualTo(configuration.$1.height - configuration.$2 - 8),
        );
        expect(rect.left, greaterThanOrEqualTo(8));
        expect(rect.right, lessThanOrEqualTo(configuration.$1.width - 8));
        expect(track.hitTestable(), findsOneWidget);
        expect(tester.takeException(), isNull);
      }
      await finishDraft(tester, desktop);
    },
  );

  testWidgets(
    'large searchable panel keeps search and choices usable above IME',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(360, 800);
      tester.view.padding = const FakeViewPadding(top: 24, bottom: 24);
      tester.view.viewPadding = const FakeViewPadding(top: 24, bottom: 24);
      addTearDown(tester.view.reset);
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      // Lands on the top stop of a two-stop ladder, whose composer frame
      // loops; reduce motion holds it still so the page can settle.
      final desktop = await runtime125Page(
        tester,
        remote,
        textScale: 3,
        reduceMotion: true,
      );
      await runtime125Open(tester);
      final search = find.byKey(const Key('runtime.catalog.search'));
      await tester.ensureVisible(search);
      await tester.enterText(search, 'Other');
      tester.view.viewInsets = const FakeViewPadding(bottom: 300);
      await tester.pumpAndSettle();
      await tester.ensureVisible(search);
      await tester.pumpAndSettle();
      expect(tester.getRect(search).bottom, lessThanOrEqualTo(500));
      expect(search.hitTestable(), findsOneWidget);
      final title = find.text('QA Other Model');
      await tester.scrollUntilVisible(
        title,
        80,
        scrollable: find
            .descendant(
              of: find.byKey(const Key('runtime.catalog.list')),
              matching: find.byType(Scrollable),
            )
            .first,
      );
      await tester.ensureVisible(title);
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      await tester.tapAt(tester.getTopLeft(title) + const Offset(16, 16));
      await tester.pumpAndSettle();
      expect(desktop.model, 'opaque::other');
      await finishDraft(tester, desktop);
    },
  );

  testWidgets('a removed model cannot be chosen through a captured row', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(tester, remote);
    await runtime125Open(tester);
    final oldChoice = tester
        .widget<TextButton>(
          find.byKey(const Key('runtime.model.opaque::other')),
        )
        .onPressed!;
    desktop.models = desktop.models
        .where((m) => m['id'] != 'opaque::other')
        .toList();
    desktop.threadList.filter(search: '');
    await tester.pumpAndSettle();
    oldChoice();
    await tester.pumpAndSettle();
    expect(desktop.model, 'gpt-5.5');
    expect(find.byKey(const Key('runtime.catalog.search')), findsOneWidget);
    await finishDraft(tester, desktop);
  });

  testWidgets('a speed callback rechecks refreshed model capability', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(tester, remote);
    await runtime125Open(tester);
    final fast = tester
        .widget<IconButton>(find.byKey(const Key('runtime.speed')))
        .onPressed!;
    desktop.models = [
      for (final model in desktop.models) {...model, 'supportsFastMode': false},
    ];
    desktop.threadList.filter(search: '');
    await tester.pumpAndSettle();
    fast();
    await tester.pumpAndSettle();
    expect(desktop.serviceTier, 'default');
    expect(find.byKey(const Key('runtime.speed')), findsNothing);
    await finishDraft(tester, desktop);
  });

  testWidgets(
    'restoring another thread does not inherit the prior thread reasoning choice',
    (tester) async {
      final remote = Runtime125RestoreTransport(
        PairingRepository(TestCredentials()),
      );
      // Lands on the top stop of a two-stop ladder, whose composer frame
      // loops; reduce motion holds it still so the page can settle.
      final desktop = await runtime125Page(
        tester,
        remote,
        reduceMotion: true,
        models: [
          for (final id in ['qa-a', 'qa-b'])
            {
              'id': id,
              'model': id,
              'supportedReasoningEfforts': ['low', 'high'],
              'defaultReasoningEffort': 'high',
            },
        ],
      );
      desktop.setEffort('low');
      await desktop.openThread({'id': 'fresh-runtime125', 'model': 'qa-b'});
      await tester.pumpAndSettle();
      expect(desktop.model, 'qa-b');
      expect(desktop.effort, 'high');
      await finishDraft(tester, desktop);
    },
  );

  testWidgets(
    'running effort and speed changes preserve active turn and queued draft Plan',
    (tester) async {
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final desktop = await runtime125Page(tester, remote, running: true);
      desktop.plan = true;
      final queued = DesktopComposerDraft(text: '  queued runtime125\n');
      expect(await desktop.submitComposerDraft(queued), isTrue);
      desktop.plan = false;
      remote.calls.clear();
      await runtime125Open(tester);
      // Low, Medium, High, Extra High: the first notch is Low.
      await runtime125Notch(tester, 0, 4);
      expect(desktop.effort, 'low');
      expect(
        tester
            .widget<Text>(find.byKey(const Key('runtime.effort.level')).last)
            .data,
        'Low',
      );
      // Effort applies in place, so the panel stays open for speed.
      await tester.tap(find.byKey(const Key('runtime.speed')));
      await tester.pumpAndSettle();
      expect(desktop.serviceTier, 'fast');
      await tester.tap(find.byKey(const Key('runtime.speed')));
      await tester.pumpAndSettle();
      expect(desktop.serviceTier, 'default');
      expect(desktop.turnId, 'active125');
      expect(desktop.queuedDrafts.single.draft.toJson(), queued.toJson());
      expect(desktop.queuedDrafts.single.plan, isTrue);
      expect(remote.calls, isEmpty);
      await finishDraft(tester, desktop);
    },
  );

  testWidgets('the slider maps notches to each provider ladder in order', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(
      tester,
      remote,
      effort: 'low',
      models: [
        {
          'id': 'claudeAgent::claude-opus',
          'model': 'claude-opus',
          'displayName': 'Claude Opus',
          'djlProvider': 'claudeAgent',
          'providerDisplayName': 'Claude',
          // Out of order on purpose: the slider ranks them.
          'supportedReasoningEfforts': [
            'max',
            'low',
            'xhigh',
            'medium',
            'high',
          ],
          'defaultReasoningEffort': 'high',
        },
        {
          'id': 'grok::grok-4',
          'model': 'grok-4',
          'displayName': 'Grok 4',
          'djlProvider': 'grok',
          'providerDisplayName': 'Grok',
          'supportedReasoningEfforts': ['none', 'low', 'medium', 'high'],
          'defaultReasoningEffort': 'low',
        },
      ],
    );
    await runtime125Open(tester);
    const claude = ['low', 'medium', 'high', 'xhigh'];
    for (final (index, level) in claude.indexed) {
      await runtime125Notch(tester, index, 5);
      expect(desktop.effort, level);
    }
    // Back off before the top stop, which animates without settling.
    await runtime125Notch(tester, 0, 5);
    expect(desktop.effort, 'low');
    // Recommended sits under the model's default level.
    final recommended = tester.getCenter(find.text('Recommended')).dx;
    final track = tester.getRect(find.byKey(const Key('runtime.effort.track')));
    expect(
      recommended,
      closeTo(track.left + 8 + (track.width - 16) * 2 / 4, 1),
    );
    await tester.tap(find.byKey(const Key('runtime.provider.Grok')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('runtime.model.grok::grok-4')));
    await tester.pumpAndSettle();
    expect(desktop.model, 'grok::grok-4');
    expect(desktop.effort, 'low');
    await runtime125Open(tester);
    const grok = ['none', 'low', 'medium'];
    for (final (index, level) in grok.indexed) {
      await runtime125Notch(tester, index, 4);
      expect(desktop.effort, level);
    }
    expect(remote.calls, isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('the top stop lights the slider for the selected model', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(tester, remote, effort: 'medium');
    await runtime125Open(tester);
    expect(find.byKey(const Key('runtime.effort.ultra')), findsNothing);
    await runtime125Notch(tester, 3, 4);
    expect(desktop.effort, 'xhigh');
    expect(find.byKey(const Key('runtime.effort.ultra')), findsOneWidget);
    // The trail keeps animating while the panel shows the top stop.
    expect(tester.binding.hasScheduledFrame, isTrue);
    await runtime125Notch(tester, 1, 4);
    expect(desktop.effort, 'medium');
    expect(find.byKey(const Key('runtime.effort.ultra')), findsNothing);
    await runtime125Close(tester);
    await finishDraft(tester, desktop);
  });

  testWidgets('the model list runs newest first and selects while running', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    // Lands on the top stop of a two-stop ladder, whose composer frame
    // loops; reduce motion holds it still so the page can settle.
    final desktop = await runtime125Page(
      tester,
      remote,
      running: true,
      reduceMotion: true,
    );
    await runtime125Open(tester);
    expect(
      tester.getTopLeft(find.byKey(const Key('runtime.model.gpt-5.5'))).dy,
      lessThan(
        tester.getTopLeft(find.byKey(const Key('runtime.model.gpt-5.4'))).dy,
      ),
    );
    await tester.tap(find.byKey(const Key('runtime.model.gpt-5.4')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('composer.runtime.popover')), findsNothing);
    expect(desktop.model, 'gpt-5.4');
    expect(desktop.effort, 'high');
    expect(desktop.turnId, 'active125');
    expect(remote.calls, isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('search filters untagged models and keeps the draft', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    // Lands on the top stop of a two-stop ladder, whose composer frame
    // loops; reduce motion holds it still so the page can settle.
    final desktop = await runtime125Page(tester, remote, reduceMotion: true);
    await runtime125Open(tester);
    expect(find.byKey(const Key('runtime.model.gpt-5.5')), findsOneWidget);
    await tester.enterText(
      find.byKey(const Key('runtime.catalog.search')),
      'Other',
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('runtime.model.gpt-5.5')), findsNothing);
    final other = find.byKey(const Key('runtime.model.opaque::other'));
    await tester.ensureVisible(other);
    await tester.pumpAndSettle();
    await tester.tap(other);
    await tester.pumpAndSettle();
    expect(desktop.model, 'opaque::other');
    expect(desktop.effort, 'high');
    expect(
      tester
          .widget<TextField>(find.byKey(const Key('desktop_composer')))
          .controller!
          .text,
      'Unsent runtime125',
    );
    expect(remote.calls, isEmpty);
    await finishDraft(tester, desktop);
  });

  testWidgets('search and picking work after the empty composer collapses', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(
      tester,
      remote,
      draft: '',
      reduceMotion: true,
    );
    await runtime125Open(tester);
    // Focusing search takes focus from the empty composer, which folds
    // away and unmounts the chip that opened the panel.
    await tester.tap(find.byKey(const Key('runtime.catalog.search')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('composer.runtime')), findsNothing);
    await tester.enterText(
      find.byKey(const Key('runtime.catalog.search')),
      'Other',
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('runtime.model.gpt-5.5')), findsNothing);
    final other = find.byKey(const Key('runtime.model.opaque::other'));
    await tester.ensureVisible(other);
    await tester.pumpAndSettle();
    await tester.tap(other);
    await tester.pumpAndSettle();
    expect(desktop.model, 'opaque::other');
    await finishDraft(tester, desktop);
  });

  testWidgets(
    'provider tabs distinguish duplicate labels and keep opaque model identity',
    (tester) async {
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final models = [
        for (final provider in ['First', 'Second'])
          {
            'id': '$provider::opaque125',
            'model': '$provider-raw125',
            'displayName': 'Shared model',
            'djlProvider': provider,
            'providerDisplayName': provider,
            'supportedReasoningEfforts': ['low', 'high'],
            'defaultReasoningEffort': 'low',
          },
      ];
      final desktop = await runtime125Page(
        tester,
        remote,
        models: models,
        effort: 'low',
      );
      await runtime125Open(tester);
      await tester.tap(find.byKey(const Key('runtime.provider.Second')));
      await tester.pumpAndSettle();
      expect(
        find.byKey(const Key('runtime.model.First::opaque125')),
        findsNothing,
      );
      final choice = find.byKey(const Key('runtime.model.Second::opaque125'));
      await tester.ensureVisible(choice);
      await tester.tap(choice);
      await tester.pumpAndSettle();
      expect(desktop.model, 'Second::opaque125');
      expect(desktop.effort, 'low');
      expect(remote.calls, isEmpty);
      await finishDraft(tester, desktop);
    },
  );

  double rowTop(WidgetTester tester, String id) =>
      tester.getTopLeft(find.byKey(Key('runtime.model.$id'))).dy;

  testWidgets('each provider tab lists newest first with its real mark', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(
      tester,
      remote,
      models: providerModels(),
      effort: 'low',
    );
    await runtime125Open(tester);
    expect(
      rowTop(tester, 'codex::gpt-5.5'),
      lessThan(rowTop(tester, 'codex::gpt-5.4-mini')),
    );
    expect(
      rowTop(tester, 'codex::gpt-5.4-mini'),
      lessThan(rowTop(tester, 'codex::gpt-5.2')),
    );
    expect(
      find.byKey(const Key('runtime.model.cursor::composer-2')),
      findsNothing,
    );
    await tester.tap(find.byKey(const Key('runtime.provider.Cursor')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('runtime.model.codex::gpt-5.5')), findsNothing);
    expect(
      rowTop(tester, 'cursor::composer-2'),
      lessThan(rowTop(tester, 'cursor::composer-1')),
    );
    for (final tab in ['Codex', 'Cursor']) {
      expect(
        find.descendant(
          of: find.byKey(Key('runtime.provider.$tab')),
          matching: find.byType(SvgPicture),
        ),
        findsOneWidget,
      );
    }
    // A provider without a shipped mark gets a monogram, not a made-up logo.
    expect(
      find.descendant(
        of: find.byKey(const Key('runtime.provider.Ollama')),
        matching: find.text('O'),
      ),
      findsOneWidget,
    );
    await finishDraft(tester, desktop);
  });

  testWidgets('search looks through every provider by provider and model', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await runtime125Page(
      tester,
      remote,
      models: providerModels(),
      effort: 'low',
    );
    await runtime125Open(tester);
    final search = find.byKey(const Key('runtime.catalog.search'));
    await tester.enterText(search, 'cursor');
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('runtime.model.cursor::composer-2')), findsOne);
    expect(find.byKey(const Key('runtime.model.cursor::composer-1')), findsOne);
    expect(find.byKey(const Key('runtime.model.codex::gpt-5.5')), findsNothing);
    await tester.enterText(search, 'gpt-5.4');
    await tester.pumpAndSettle();
    expect(
      find.byKey(const Key('runtime.model.codex::gpt-5.4-mini')),
      findsOne,
    );
    expect(find.byKey(const Key('runtime.model.codex::gpt-5.5')), findsNothing);
    expect(
      find.byKey(const Key('runtime.model.cursor::composer-2')),
      findsNothing,
    );
    await tester.enterText(search, 'nothing like this');
    await tester.pumpAndSettle();
    expect(find.text('No matching models'), findsOneWidget);
    await tester.tap(find.byTooltip('Clear model search'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('runtime.model.codex::gpt-5.5')), findsOne);
    // Choosing a tab clears a search, as on the desktop.
    await tester.enterText(search, 'gpt');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('runtime.provider.Cursor')));
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(search).controller!.text, isEmpty);
    final choice = find.byKey(const Key('runtime.model.cursor::composer-1'));
    await tester.ensureVisible(choice);
    await tester.tap(choice);
    await tester.pumpAndSettle();
    expect(desktop.model, 'cursor::composer-1');
    await finishDraft(tester, desktop);
  });

  for (final stale in ['covered', 'dismissed', 'pin', 'thread', 'model']) {
    testWidgets('captured effort callback ignores $stale menu', (tester) async {
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final navigator = GlobalKey<NavigatorState>();
      final desktop = await runtime125Page(
        tester,
        remote,
        navigator: navigator,
        draft: 'Unsent',
      );
      await runtime125Open(tester);
      final choose = tester
          .widget<DesktopEffortSlider>(
            find.byKey(const Key('runtime.effort.slider')),
          )
          .onCommit;
      if (stale == 'covered') {
        navigator.currentState!.push(
          MaterialPageRoute<void>(
            builder: (_) => const Scaffold(body: Text('Cover125')),
          ),
        );
      } else if (stale == 'dismissed') {
        navigator.currentState!.pop();
      } else if (stale == 'pin') {
        desktop.active = Pairing({
          ...desktop.active!.data,
          'macIdentityPublicKey': 'new-pin125',
        });
        desktop.threadList.filter(search: '');
      } else if (stale == 'thread') {
        desktop.thread = {'id': 'replacement125'};
        desktop.threadList.filter(search: '');
      } else {
        desktop.setModel('gpt-5.4');
      }
      // A fixed pump: a top stop left lit never settles.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      final previous = desktop.effort;
      remote.calls.clear();
      choose('low');
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      expect(desktop.effort, previous);
      if (stale == 'covered') expect(find.text('Cover125'), findsOneWidget);
      expect(remote.calls, isEmpty);
      expect(tester.takeException(), isNull);
      await finishDraft(tester, desktop);
    });
  }

  testWidgets(
    'model switching retains supported reasoning and fast selection',
    (tester) async {
      final remote = DraftTransport(PairingRepository(TestCredentials()));
      final desktop = await draftDesktop(remote);
      desktop.models = [
        for (final id in ['qa-a', 'qa-b'])
          {
            'id': id,
            'model': id,
            'supportsFastMode': true,
            'supportedReasoningEfforts': ['low', 'medium', 'high'],
            'defaultReasoningEffort': 'high',
          },
      ];
      desktop.model = 'qa-a';
      desktop.effort = 'low';
      desktop.serviceTier = 'fast';
      desktop.thread = {'id': 'runtime125-switch'};
      await tester.pumpWidget(
        MaterialApp(home: DesktopChatPage(controller: desktop)),
      );
      await tester.pumpAndSettle();
      remote.calls.clear();
      desktop.setModel('qa-b');
      await tester.pumpAndSettle();
      expect(desktop.model, 'qa-b');
      expect(desktop.effort, 'low');
      expect(desktop.serviceTier, 'fast');
      expect(remote.calls, isEmpty);
      await finishDraft(tester, desktop);
    },
  );

  testWidgets('model switching normalizes only unsupported choices', (
    tester,
  ) async {
    final remote = DraftTransport(PairingRepository(TestCredentials()));
    final desktop = await draftDesktop(remote);
    desktop.models = [
      {
        'id': 'qa-old',
        'model': 'qa-old',
        'supportsFastMode': true,
        'supportedReasoningEfforts': ['high'],
        'defaultReasoningEffort': 'high',
      },
      {
        'id': 'qa-next',
        'model': 'qa-next',
        'supportedReasoningEfforts': ['low', 'medium'],
        'defaultReasoningEffort': 'unsupported',
      },
    ];
    desktop.model = 'qa-old';
    desktop.effort = 'high';
    desktop.serviceTier = 'fast';
    desktop.thread = {'id': 'runtime125-capabilities'};
    // Both ladders end where this test lands, so the composer frame loops;
    // reduce motion holds it still so the page can settle.
    await tester.pumpWidget(
      MaterialApp(
        builder: (context, child) => MediaQuery(
          data: MediaQuery.of(context).copyWith(disableAnimations: true),
          child: child!,
        ),
        home: DesktopChatPage(controller: desktop),
      ),
    );
    await tester.pumpAndSettle();
    remote.calls.clear();
    desktop.setModel('qa-next');
    await tester.pumpAndSettle();
    expect(desktop.effort, 'medium');
    expect(desktop.serviceTier, 'default');
    expect(remote.calls, isEmpty);
    await finishDraft(tester, desktop);
  });
}
