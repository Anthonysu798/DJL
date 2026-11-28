import 'package:djl_mobile/features/desktop/domain/desktop_composer.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_composer_controller.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_composer_widgets.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const _skill = DesktopComposerContext(
  kind: DesktopContextKind.skill,
  id: 'imagegen',
  name: 'imagegen',
  path: '/skills/imagegen/SKILL.md',
  skillPrefix: r'$',
);

void main() {
  testWidgets('a picked skill shows once, as text, not also as a chip', (
    tester,
  ) async {
    final c = DesktopComposerController()
      ..setText(r'$imagegen ')
      ..addContext(_skill);
    addTearDown(c.dispose);
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: DesktopComposerAttachments(controller: c)),
      ),
    );
    expect(find.byType(InputChip), findsNothing);
    expect(c.draft.contexts.single.kind, DesktopContextKind.skill);
  });

  test('deleting the skill from the text drops it from the message', () {
    final c = DesktopComposerController()
      ..setText(r'draw a cat $imagegen ')
      ..addContext(_skill);
    addTearDown(c.dispose);
    c.setText('draw a cat ');
    expect(c.contexts, isEmpty);
  });

  testWidgets(
    'a skill restored without its text keeps its chip and survives typing',
    (tester) async {
      final c = DesktopComposerController()..addContext(_skill);
      addTearDown(c.dispose);
      c.setText('draw a cat');
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(body: DesktopComposerAttachments(controller: c)),
        ),
      );
      expect(c.contexts.single.name, 'imagegen');
      expect(find.byType(InputChip), findsOneWidget);
    },
  );

  test('editing elsewhere keeps the skill', () {
    final c = DesktopComposerController()
      ..setText(r'$imagegen draw')
      ..addContext(_skill);
    addTearDown(c.dispose);
    c.setText(r'$imagegen draw a cat');
    expect(c.contexts.single.name, 'imagegen');
  });
}
