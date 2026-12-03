// A task one bot handed to another reads "From <bot>" above the task in the
// receiving bot's chat, instead of looking like the person's own message.
import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/desktop/domain/desktop_bot_handoff.dart';
import 'package:djl_mobile/features/desktop/presentation/desktop_conversation_view.dart';
import 'package:djl_mobile/l10n/l10n.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

const _handoffText =
    'From SEO coach (another of your bots):\n\nWrite a post about mugs.';

Widget _message(String id, String text) => MaterialApp(
  theme: djlTheme(Brightness.light),
  localizationsDelegates: AppLocalizations.localizationsDelegates,
  supportedLocales: AppLocalizations.supportedLocales,
  home: Scaffold(
    body: DesktopConversationMessage(
      item: {'id': id, 'type': 'userMessage'},
      text: text,
      user: true,
      onTapLink: (_, _, _) {},
    ),
  ),
);

void main() {
  test('reads the sender and the task only from a handed-off message', () {
    final handoff = desktopBotHandoff({
      'id': 'bot-handoff-h1-b0b-n0nce',
    }, _handoffText);
    expect(handoff?.fromBotName, 'SEO coach');
    expect(handoff?.task, 'Write a post about mugs.');
    // The person's own message in the same words is still theirs.
    expect(desktopBotHandoff({'id': 'message-1'}, _handoffText), isNull);
    expect(
      desktopBotHandoff({'id': 'bot-handoff-h1-b0b-n0nce'}, 'Write it.'),
      isNull,
    );
  });

  testWidgets('a handed-off task shows who it is from, above the task', (
    tester,
  ) async {
    await tester.pumpWidget(_message('bot-handoff-h1-b0b-n0nce', _handoffText));
    expect(find.text('From SEO coach'), findsOne);
    expect(
      find.textContaining('Write a post about mugs.', findRichText: true),
      findsOne,
    );
    expect(
      find.textContaining('another of your bots', findRichText: true),
      findsNothing,
    );
  });

  testWidgets('the person\'s own message has no label', (tester) async {
    await tester.pumpWidget(_message('message-1', 'Write a post about mugs.'));
    expect(find.textContaining('From ', findRichText: true), findsNothing);
  });
}
