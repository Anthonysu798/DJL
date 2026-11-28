import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/domain/composer_catalog.dart';
import 'package:djl_mobile/features/desktop/domain/composer_menu.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_composer_popup.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_composer_popup_controller.dart';
import 'package:djl_mobile/l10n/app_localizations.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const env = ComposerMenuEnvironment(provider: 'claudeAgent', models: []);

ComposerCatalog catalog([int extra = 0, bool long = false]) =>
    ComposerCatalog.fromJson({
      'provider': 'claudeAgent',
      'skills': [
        {
          'name': 'deploy',
          'path': '/s/deploy',
          'enabled': true,
          'scope': 'claude',
          'plugin': 'superpowers',
          'description': 'Ship the app',
        },
        for (var i = 0; i < extra; i++)
          {
            'name': 'skill-$i',
            'path': '/s/$i',
            'enabled': true,
            'scope': 'codex',
          },
        if (long)
          {
            'name': 'figma-create-design-system-rules-for-every-team',
            'path': '/s/long',
            'enabled': true,
            'scope': 'claude',
            'plugin': 'superpowers',
            'description': 'Generates design system rules',
          },
      ],
    });

Future<
  ({
    DesktopComposerPopupController controller,
    FocusNode focus,
    List<ComposerMenuItem> picked,
  })
>
show(
  WidgetTester tester, {
  Brightness brightness = Brightness.light,
  Locale? locale,
  int extra = 0,
  bool long = false,
}) async {
  final controller = DesktopComposerPopupController(
    loadCatalog: () async => catalog(extra, long),
    searchFiles: (q, t) async => [],
  );
  final focus = FocusNode();
  final picked = <ComposerMenuItem>[];
  addTearDown(controller.dispose);
  addTearDown(focus.dispose);
  await tester.pumpWidget(
    MaterialApp(
      theme: djlTheme(brightness),
      locale: locale,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: Column(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            const SizedBox(
              height: 20,
              child: Text('outside', key: Key('outside')),
            ),
            DesktopComposerPopup(
              controller: controller,
              onSelected: picked.add,
            ),
            TextField(focusNode: focus),
          ],
        ),
      ),
    ),
  );
  await tester.tap(find.byType(TextField));
  await tester.pump();
  controller.update(
    const TextEditingValue(
      text: r'$',
      selection: TextSelection.collapsed(offset: 1),
    ),
    env: env,
    supported: true,
  );
  await tester.pumpAndSettle();
  return (controller: controller, focus: focus, picked: picked);
}

void main() {
  for (final brightness in Brightness.values) {
    testWidgets(
      'tapping a row keeps the keyboard up and reports the item in $brightness',
      (tester) async {
        final shown = await show(tester, brightness: brightness);
        await tester.tap(
          find.byKey(const Key('composer_popup_row:skill:/s/deploy')),
        );
        await tester.pump();
        expect(shown.picked.single.id, 'skill:/s/deploy');
        expect(shown.focus.hasFocus, isTrue);
        expect(tester.testTextInput.isVisible, isTrue);
      },
    );
  }

  testWidgets('tapping outside closes the pop-up', (tester) async {
    final shown = await show(tester);
    expect(shown.controller.visible, isTrue);
    await tester.tapAt(tester.getCenter(find.byKey(const Key('outside'))));
    await tester.pump();
    expect(shown.controller.visible, isFalse);
  });

  testWidgets('the list scrolls within 45% of the screen', (tester) async {
    tester.view.physicalSize = const Size(400, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await show(tester, extra: 40);
    expect(
      tester.getSize(find.byKey(const Key('composer_popup'))).height,
      lessThanOrEqualTo(360),
    );
  });

  testWidgets('rows show name, description and right-aligned source', (
    tester,
  ) async {
    await show(tester);
    expect(find.text('deploy'), findsOneWidget);
    expect(find.text('Ship the app'), findsOneWidget);
    expect(find.text('Claude · superpowers'), findsOneWidget);
  });

  testWidgets('headers are localized', (tester) async {
    await show(tester, locale: const Locale('zh'), extra: 1);
    expect(find.text('适用于 Claude'), findsOneWidget);
  });

  testWidgets('a long skill name fits a small phone instead of overflowing', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(375, 667);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await show(tester, long: true);
    expect(
      find.byKey(const Key('composer_popup_row:skill:/s/long')),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });
}
