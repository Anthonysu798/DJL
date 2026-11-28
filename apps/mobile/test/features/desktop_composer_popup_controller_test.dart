import 'dart:async';

import 'package:djl_mobile/features/desktop/domain/composer_catalog.dart';
import 'package:djl_mobile/features/desktop/domain/composer_menu.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_composer_popup_controller.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

const env = ComposerMenuEnvironment(provider: 'claudeAgent', models: []);

final catalog = ComposerCatalog.fromJson({
  'provider': 'claudeAgent',
  'cwd': '/repo',
  'skills': [
    {'name': 'deploy', 'path': '/s/deploy', 'enabled': true, 'scope': 'claude'},
  ],
});

TextEditingValue typed(String text) => TextEditingValue(
  text: text,
  selection: TextSelection.collapsed(offset: text.length),
);

void main() {
  test(r'typing $ loads the catalog once and shows skill groups', () async {
    var loads = 0;
    final c = DesktopComposerPopupController(
      loadCatalog: () async {
        loads++;
        return catalog;
      },
      searchFiles: (q, token) async => [],
    );
    c.update(typed(r'$'), env: env, supported: true);
    await Future<void>.delayed(Duration.zero);
    c.update(typed(r'$de'), env: env, supported: true);
    await Future<void>.delayed(Duration.zero);
    expect(loads, 1);
    expect(c.visible, isTrue);
    expect(c.groups.single.items.single.id, 'skill:/s/deploy');
    c.dispose();
  });

  test('a ranged selection shows no pop-up', () {
    final c = DesktopComposerPopupController(
      loadCatalog: () async => catalog,
      searchFiles: (q, token) async => [],
    );
    c.update(
      const TextEditingValue(
        text: '@sr',
        selection: TextSelection(baseOffset: 0, extentOffset: 3),
      ),
      env: env,
      supported: true,
    );
    expect(c.visible, isFalse);
    c.dispose();
  });

  test(
    'file search waits for the debounce and ignores stale answers',
    () async {
      final searches = <String>[];
      final pending = <String, Completer<List<Map<String, dynamic>>>>{};
      final c = DesktopComposerPopupController(
        loadCatalog: () async => catalog,
        searchFiles: (q, token) {
          searches.add(q);
          return (pending[q] = Completer()).future;
        },
        fileDebounce: const Duration(milliseconds: 40),
      );
      Future<void> wait(int ms) =>
          Future<void>.delayed(Duration(milliseconds: ms));
      c.update(typed('@a'), env: env, supported: true);
      await wait(10);
      c.update(typed('@ab'), env: env, supported: true);
      await wait(80);
      expect(searches, ['ab']);
      c.update(typed('@abc'), env: env, supported: true);
      await wait(80);
      pending['ab']!.complete([
        {'path': 'old.txt', 'kind': 'file'},
      ]);
      await wait(0);
      expect(
        c.groups.expand((g) => g.items).whereType<ComposerPathItem>(),
        isEmpty,
      );
      pending['abc']!.complete([
        {'path': 'abc.txt', 'kind': 'file'},
      ]);
      await wait(0);
      expect(
        c.groups
            .expand((g) => g.items)
            .whereType<ComposerPathItem>()
            .map((i) => i.path),
        ['abc.txt'],
      );
      c.dispose();
    },
  );

  test('reset drops late catalog and file results', () async {
    final gate = Completer<ComposerCatalog>();
    final c = DesktopComposerPopupController(
      loadCatalog: () => gate.future,
      searchFiles: (q, token) async => [],
    );
    c.update(typed(r'$'), env: env, supported: true);
    c.reset();
    gate.complete(catalog);
    await Future<void>.delayed(Duration.zero);
    expect(c.groups, isEmpty);
    expect(c.visible, isFalse);
    c.dispose();
  });

  test('dismiss hides until the trigger changes', () async {
    final c = DesktopComposerPopupController(
      loadCatalog: () async => catalog,
      searchFiles: (q, token) async => [],
    );
    c.update(typed('@sr'), env: env, supported: true);
    await Future<void>.delayed(Duration.zero);
    expect(c.visible, isTrue);
    c.dismiss();
    expect(c.visible, isFalse);
    c.update(typed('@srx'), env: env, supported: true);
    expect(c.visible, isFalse);
    c.update(typed('@sr @x'), env: env, supported: true);
    expect(c.visible, isTrue);
    c.dispose();
  });

  test(
    'an older desktop shows the update notice and makes no requests',
    () async {
      var calls = 0;
      final c = DesktopComposerPopupController(
        loadCatalog: () async {
          calls++;
          return catalog;
        },
        searchFiles: (q, token) async {
          calls++;
          return [];
        },
      );
      c.update(typed('@src'), env: env, supported: false);
      await Future<void>.delayed(const Duration(milliseconds: 300));
      expect(c.visible, isTrue);
      expect(c.unsupported, isTrue);
      expect(calls, 0);
      c.dispose();
    },
  );

  test('a catalog error offers retry', () async {
    var attempts = 0;
    final c = DesktopComposerPopupController(
      loadCatalog: () async {
        if (attempts++ == 0) throw StateError('offline');
        return catalog;
      },
      searchFiles: (q, token) async => [],
    );
    c.update(typed(r'$'), env: env, supported: true);
    await Future<void>.delayed(Duration.zero);
    expect(c.error, isNotNull);
    c.retry();
    await Future<void>.delayed(Duration.zero);
    expect(c.error, isNull);
    expect(attempts, 2);
    expect(c.groups, isNotEmpty);
    c.dispose();
  });
}
