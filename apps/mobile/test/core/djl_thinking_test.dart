import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/core/presentation/djl_thinking.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Widget host({required bool reduceMotion}) => MaterialApp(
    theme: djlTheme(Brightness.light),
    home: MediaQuery(
      data: MediaQueryData(disableAnimations: reduceMotion),
      child: const Scaffold(body: DjlThinking(label: 'Thinking…')),
    ),
  );

  testWidgets('sweeps light across the label', (tester) async {
    DjlThinking.loop = true;
    addTearDown(() => DjlThinking.loop = false);
    await tester.pumpWidget(host(reduceMotion: false));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Thinking…'), findsOneWidget);
    expect(find.byType(ShaderMask), findsOneWidget);
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('holds still under Reduce Motion', (tester) async {
    await tester.pumpWidget(host(reduceMotion: true));
    expect(find.text('Thinking…'), findsOneWidget);
    expect(find.byType(ShaderMask), findsNothing);
    expect(tester.hasRunningAnimations, isFalse);
  });
}
