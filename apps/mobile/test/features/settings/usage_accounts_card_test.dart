import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_controller.dart';
import 'package:djl_mobile/features/settings/domain/appearance.dart';
import 'package:djl_mobile/features/settings/presentation/local_settings_page.dart';
import 'package:djl_mobile/features/settings/presentation/paired_usage_card.dart';
import 'package:djl_mobile/features/settings/presentation/settings_controller.dart';
import 'package:djl_mobile/features/settings/presentation/usage_accounts_card.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../desktop_reasoning_controller_test.dart' show reasoningDesktop;
import 'settings_controller_test.dart' show MemorySettingsStore;
import 'usage_accounts_wiring_test.dart' show UsageTransport;

Map<String, dynamic> snapshot(
  String provider,
  int weeklyUsed, [
  Map<String, dynamic> extra = const {},
]) => {
  'provider': provider,
  'status': 'ok',
  'updatedAt': '2026-11-27T00:00:00Z',
  'source': 'oauth',
  'limits': [
    {
      'window': 'Weekly',
      'usedPercent': weeklyUsed,
      'resetsAt': '2099-01-01T00:00:00Z',
    },
  ],
  'usageLines': <Object>[],
  ...extra,
};

Map<String, dynamic> payload() => {
  'providerUsage': [
    snapshot('codex', 60, {
      'planName': 'Max',
      'usageLines': [
        {'label': '24h', 'value': '12K tokens'},
      ],
    }),
    snapshot('claudeAgent', 10),
  ],
  'providerStatuses': [
    {
      'provider': 'claudeAgent',
      'available': true,
      'authStatus': 'authenticated',
    },
    {'provider': 'codex', 'available': true, 'authStatus': 'authenticated'},
  ],
  'cliAccountSettings': {
    'accounts': [
      {'id': 'work', 'provider': 'claudeAgent', 'name': 'Work'},
    ],
    'active': {'claudeAgent': 'default'},
    'autoSwitch': true,
  },
  'cliAccountUsage': [
    {
      'accountId': 'work',
      'provider': 'claudeAgent',
      'snapshot': snapshot('claudeAgent', 80),
    },
  ],
  'harnessAccounts': [
    {'id': 'cursor', 'installed': true, 'enabled': true, 'status': 'required'},
  ],
  'cloud': {
    'signedIn': true,
    'checkedAt': '2026-11-27T00:00:00Z',
    'credits': {
      'display': {'total': '1,200'},
    },
  },
  'errors': <String, Object>{},
};

Future<({DesktopController desktop, UsageTransport transport})> showCard(
  WidgetTester tester, {
  Brightness brightness = Brightness.light,
  double scale = 1,
}) async {
  final t = UsageTransport()..usagePayload = payload();
  final d = await reasoningDesktop(t);
  addTearDown(() async {
    await tester.pumpWidget(const SizedBox());
    d.dispose();
  });
  tester.view.physicalSize = const Size(402, 1400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(brightness),
      builder: (context, child) => MediaQuery(
        data: MediaQuery.of(
          context,
        ).copyWith(textScaler: TextScaler.linear(scale)),
        child: child!,
      ),
      home: Scaffold(
        body: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: UsageAccountsCard(desktop: d),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return (desktop: d, transport: t);
}

Future<void> openSheetFor(WidgetTester tester, String name) async {
  await tester.ensureVisible(find.text(name));
  await tester.tap(find.text(name));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('one card per account, each with its own Weekly row', (
    tester,
  ) async {
    await showCard(tester);
    expect(find.text('Claude · Main account'), findsOneWidget);
    expect(find.text('Claude · Work'), findsOneWidget);
    expect(find.text('Codex'), findsOneWidget);
    expect(find.text(appStrings.settingsUsageWeekly), findsNWidgets(3));
  });

  testWidgets('shows in use, plan, credits, token totals and source', (
    tester,
  ) async {
    await showCard(tester);
    expect(find.text(appStrings.usageInUse), findsOneWidget);
    expect(find.text('Max'), findsOneWidget);
    expect(find.text(appStrings.usageCredits('1,200')), findsOneWidget);
    expect(find.text('24h'), findsOneWidget);
    expect(find.text('12K tokens'), findsOneWidget);
    expect(find.text(appStrings.usageSource('oauth')), findsWidgets);
  });

  testWidgets('signed-out accounts are a single row', (tester) async {
    await showCard(tester);
    final row = find.ancestor(
      of: find.text('Cursor'),
      matching: find.byKey(const ValueKey('usage.signedOut.cursor')),
    );
    expect(row, findsOneWidget);
    expect(
      find.descendant(
        of: row,
        matching: find.text(appStrings.usageStatusNotSignedIn),
      ),
      findsOneWidget,
    );
    expect(
      find.descendant(of: row, matching: find.byType(LinearProgressIndicator)),
      findsNothing,
    );
  });

  testWidgets('make active calls the desktop for a spare account only', (
    tester,
  ) async {
    final shown = await showCard(tester);
    await openSheetFor(tester, 'Claude · Work');
    expect(find.text(appStrings.usageMakeActive), findsOneWidget);
    await tester.tap(find.text(appStrings.usageMakeActive));
    await tester.pumpAndSettle();
    expect(
      shown.transport.calls.any(
        (c) =>
            c['method'] == 'djl/accounts/setActive' &&
            (c['params'] as Map)['id'] == 'work' &&
            (c['params'] as Map)['provider'] == 'claudeAgent',
      ),
      isTrue,
    );
    await openSheetFor(tester, 'Claude · Main account');
    expect(find.text(appStrings.usageMakeActive), findsNothing);
    expect(find.text(appStrings.usageSignInOnComputer), findsOneWidget);
  });

  testWidgets('sign in on computer shows the finish notice', (tester) async {
    await showCard(tester);
    await openSheetFor(tester, 'Cursor');
    await tester.tap(find.text(appStrings.usageSignInOnComputer));
    await tester.pumpAndSettle();
    expect(find.text(appStrings.usageFinishSignIn), findsOneWidget);
  });

  testWidgets(
    'sign in on computer reports when the computer could not open it',
    (tester) async {
      final shown = await showCard(tester);
      shown.transport.openScreenResult = {'opened': false};
      await openSheetFor(tester, 'Cursor');
      await tester.tap(find.text(appStrings.usageSignInOnComputer));
      await tester.pumpAndSettle();
      expect(find.text(appStrings.usageOpenOnComputerFailed), findsOneWidget);
      expect(find.text(appStrings.usageFinishSignIn), findsNothing);
    },
  );

  testWidgets('uses the UI font, never monospace', (tester) async {
    await showCard(tester);
    final context = tester.element(find.byType(UsageAccountsCard));
    final code = DjlAppearance.of(context).font.codeFamily;
    for (final text in tester.widgetList<Text>(
      find.descendant(
        of: find.byType(UsageAccountsCard),
        matching: find.byType(Text),
      ),
    )) {
      expect(text.style?.fontFamily, isNot(code), reason: text.data);
    }
  });

  for (final brightness in Brightness.values) {
    testWidgets('renders in $brightness without overflow at 1.3x text', (
      tester,
    ) async {
      await showCard(tester, brightness: brightness, scale: 1.3);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('pull to refresh forces a read', (tester) async {
    final t = UsageTransport()..usagePayload = payload();
    final d = await reasoningDesktop(t);
    final settings = SettingsController(MemorySettingsStore());
    await settings.load();
    addTearDown(() async {
      await tester.pumpWidget(const SizedBox());
      d.dispose();
      settings.dispose();
    });
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        home: LocalSettingsPage(
          controller: settings,
          desktop: d,
          signedIn: false,
          onCloud: null,
          onMyMacs: () {},
          taskStatus: const Text('task'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    t.calls.clear();
    await tester.drag(
      find.byType(CustomScrollView).first,
      const Offset(0, 400),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    final reads = t.calls
        .where((c) => c['method'] == 'djl/usage/read')
        .toList();
    expect(reads, isNotEmpty);
    expect(reads.first['params'], {'forceRefresh': true});
  });

  testWidgets('old desktops keep the old card', (tester) async {
    final t = UsageTransport(djlUsage: false);
    final d = await reasoningDesktop(t);
    final settings = SettingsController(MemorySettingsStore());
    await settings.load();
    addTearDown(() async {
      await tester.pumpWidget(const SizedBox());
      d.dispose();
      settings.dispose();
    });
    await tester.pumpWidget(
      MaterialApp(
        theme: djlTheme(Brightness.light),
        home: LocalSettingsPage(
          controller: settings,
          desktop: d,
          signedIn: false,
          onCloud: null,
          onMyMacs: () {},
          taskStatus: const Text('task'),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.byType(PairedUsageCard), findsOneWidget);
    expect(find.byType(UsageAccountsCard), findsNothing);
  });
}
