import 'package:djl_mobile/features/desktop/domain/composer_trigger.dart';
import 'package:flutter_test/flutter_test.dart';

ComposerTrigger t(ComposerTriggerKind kind, String query, int start, int end) =>
    ComposerTrigger(kind: kind, query: query, rangeStart: start, rangeEnd: end);

const m = ComposerTriggerKind.mention,
    c = ComposerTriggerKind.slashCommand,
    sm = ComposerTriggerKind.slashModel,
    sk = ComposerTriggerKind.skill;

void main() {
  group('detectComposerTrigger (ported from composer-logic.test.ts)', () {
    final cases = <String, (String, int?, ComposerTrigger?)>{
      'detects @mention trigger at cursor': (
        'Please check @src/com',
        null,
        t(m, 'src/com', 'Please check '.length, 21),
      ),
      'detects slash command token while typing command name': (
        '/mo',
        null,
        t(c, 'mo', 0, 3),
      ),
      'detects slash model query after /model': (
        '/model spark',
        null,
        t(sm, 'spark', 0, 12),
      ),
      'detects non-model slash commands while typing': (
        '/pl',
        null,
        t(c, 'pl', 0, 3),
      ),
      'detects a slash command mid-line after an existing chip token': (
        '/refactor-code /ui',
        null,
        t(c, 'ui', '/refactor-code '.length, 18),
      ),
      'anchors a mid-line /model trigger to the slash token, not the line start':
          (
            '/refactor-code /model',
            null,
            t(sm, '', '/refactor-code '.length, 21),
          ),
      'does not treat an in-word slash like and/or as a slash command': (
        'decide and/or',
        null,
        null,
      ),
      'does not treat a path token like src/foo as a slash command': (
        'open src/foo.ts',
        null,
        null,
      ),
      'does not treat a slash token containing a second slash as a slash command':
          ('decide /and/or', null, null),
      'closes the slash picker once the command is followed by a space and more words':
          ('intro /fast and then', null, null),
      'detects a skill trigger while typing a \$skill token': (
        'Use \$che',
        null,
        t(sk, 'che', 4, 8),
      ),
      'detects @mention trigger in the middle of existing text': (
        'Please inspect @in this sentence',
        'Please inspect @'.length,
        t(m, '', 'Please inspect '.length, 'Please inspect @'.length),
      ),
      'detects @mention trigger with query typed mid-text': (
        'Please inspect @srin this sentence',
        'Please inspect @sr'.length,
        t(m, 'sr', 'Please inspect '.length, 'Please inspect @sr'.length),
      ),
      'detects an unclosed quoted @"..." mention so paths with spaces stay editable':
          (
            'Look at @"/Users/John Smith/Docs',
            null,
            t(
              m,
              '/Users/John Smith/Docs',
              'Look at '.length,
              'Look at @"/Users/John Smith/Docs'.length,
            ),
          ),
      'keeps the trigger active while cursor is inside an unclosed quoted mention mid-word':
          (
            'Look at @"/Users/John Smith/Do and more',
            'Look at @"/Users/John Smith/Do'.length,
            t(
              m,
              '/Users/John Smith/Do',
              'Look at '.length,
              'Look at @"/Users/John Smith/Do'.length,
            ),
          ),
      'does not treat a closed @"..." mention as still active': (
        'Look at @"/Users/John Smith/Docs" and more',
        null,
        null,
      ),
      'prefers a later unquoted mention over an earlier closed quoted mention':
          (
            'Look at @"/Users/John Smith/Docs" @sr',
            null,
            t(
              m,
              'sr',
              'Look at @"/Users/John Smith/Docs" @sr'.length - 3,
              'Look at @"/Users/John Smith/Docs" @sr'.length,
            ),
          ),
      'anchors the trigger to the last @ so adjacent mentions do not clobber each other':
          ('@foo@bar', null, t(m, 'bar', 4, 8)),
      'still opens the picker with an empty query when a lone @ follows an existing chip':
          ('@foo@', null, t(m, '', 4, 5)),
      'does not treat an email like user@host as a mention trigger': (
        'email me at user@host.com',
        null,
        null,
      ),
      'opens on a bare @': ('@', null, t(m, '', 0, 1)),
      'detects /model with no query': ('/model', null, t(sm, '', 0, 6)),
    };
    for (final MapEntry(key: name, value: (text, cursor, expected))
        in cases.entries) {
      test(name, () {
        expect(detectComposerTrigger(text, cursor ?? text.length), expected);
      });
    }
  });

  group('replaceTextRange', () {
    test('replaces a text range and returns new cursor', () {
      final replaced = replaceTextRange('hello @src', 6, 10, '');
      expect(replaced.text, 'hello ');
      expect(replaced.cursor, 6);
    });
    test('clamps the range to the text', () {
      final replaced = replaceTextRange('abc', 5, 9, 'x');
      expect(replaced.text, 'abcx');
      expect(replaced.cursor, 4);
    });
  });

  test(
    'applyComposerTriggerReplacement adds a leading space after a non-space and eats one trailing space',
    () {
      const text = '@foo@ba rest';
      final trigger = detectComposerTrigger(text, 7)!;
      final result = applyComposerTriggerReplacement(text, trigger, '@bar ');
      expect(result.text, '@foo @bar rest');
      expect(result.cursor, 10);
    },
  );

  test('agent insertion puts the cursor inside the parentheses', () {
    const text = '@re';
    final trigger = detectComposerTrigger(text, 3)!;
    final result = applyComposerTriggerReplacement(
      text,
      trigger,
      '@review()',
      cursorOffset: -1,
    );
    expect(result.text, '@review()');
    expect(result.cursor, 8);
  });

  test('formatComposerMentionToken quotes whitespace', () {
    expect(formatComposerMentionToken('My Docs/a.md'), '@"My Docs/a.md"');
    expect(formatComposerMentionToken('@src/a.dart'), '@src/a.dart');
  });

  test('Pi skills use /skill:', () {
    expect(skillMentionPrefix('pi'), '/skill:');
    expect(skillMentionPrefix('codex'), '/');
  });
}
