// A streaming answer re-reads only the part still being written: the
// finished part above it keeps its layout while words arrive, finished blocks
// are parsed in fixed groups, and nothing moves when the answer completes.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_conversation_view.dart';

const _finished = '''
## Plan

First, the part that is already written, with **bold** words.

1. One step.
2. Another step.

A paragraph after the list.''';

Widget _message(String text, {required bool streaming}) => MaterialApp(
  theme: djlTheme(Brightness.light),
  home: Scaffold(
    body: SingleChildScrollView(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: DesktopConversationMessage(
          item: {
            'id': 'answer',
            'type': 'agentMessage',
            if (streaming) 'isStreaming': true,
          },
          text: text,
          user: false,
          onTapLink: (_, _, _) {},
        ),
      ),
    ),
  ),
);

/// The span a paragraph is drawn from; a new one means it was parsed again.
InlineSpan _spanOf(WidgetTester tester, String words) => tester
    .widgetList<RichText>(find.byType(RichText))
    .firstWhere((text) => text.text.toPlainText().contains(words))
    .text;

void main() {
  testWidgets('new words leave the finished part alone', (tester) async {
    await tester.pumpWidget(
      _message('$_finished\n\nThe tail is', streaming: true),
    );
    final heading = _spanOf(tester, 'Plan');
    final step = _spanOf(tester, 'Another step');
    await tester.pumpWidget(
      _message('$_finished\n\nThe tail is still growing', streaming: true),
    );
    expect(find.textContaining('still growing', findRichText: true), findsOne);
    // The same spans: the finished part was not parsed or laid out again.
    expect(identical(_spanOf(tester, 'Plan'), heading), isTrue);
    expect(identical(_spanOf(tester, 'Another step'), step), isTrue);
  });

  testWidgets('a new block re-reads at most one group of finished blocks', (
    tester,
  ) async {
    final blocks = [for (var i = 0; i < 20; i++) 'Block number $i.'];
    await tester.pumpWidget(
      _message('${blocks.join('\n\n')}\n\nTail', streaming: true),
    );
    final first = _spanOf(tester, 'Block number 0.');
    final eighth = _spanOf(tester, 'Block number 7.');
    final last = _spanOf(tester, 'Block number 19.');
    await tester.pumpWidget(
      _message(
        '${blocks.join('\n\n')}\n\nTail done.\n\nNew tail',
        streaming: true,
      ),
    );
    // Groups of eight that are already full keep their parse.
    expect(identical(_spanOf(tester, 'Block number 0.'), first), isTrue);
    expect(identical(_spanOf(tester, 'Block number 7.'), eighth), isTrue);
    // The newest, still open group is the one read again.
    expect(identical(_spanOf(tester, 'Block number 19.'), last), isFalse);
    expect(desktopStreamingSplits('A.\n\nB.\n\nC'), [4, 8]);
  });

  testWidgets('nothing moves when the answer completes', (tester) async {
    const text = '$_finished\n\nThe last paragraph.';
    await tester.pumpWidget(_message(text, streaming: true));
    double top(String words) => tester
        .getTopLeft(find.textContaining(words, findRichText: true).first)
        .dy;
    final streamed = {
      for (final words in ['Plan', 'Another step', 'after the list', 'last'])
        words: top(words),
    };
    await tester.pumpWidget(_message(text, streaming: false));
    for (final entry in streamed.entries) {
      expect(top(entry.key), moreOrLessEquals(entry.value, epsilon: .5));
    }
  });

  testWidgets('an open code block is never split', (tester) async {
    await tester.pumpWidget(
      _message(
        'Intro.\n\n```dart\nvoid main() {\n\n  print(1);',
        streaming: true,
      ),
    );
    expect(find.textContaining('print(1);', findRichText: true), findsOne);
    expect(tester.takeException(), isNull);
  });
}
