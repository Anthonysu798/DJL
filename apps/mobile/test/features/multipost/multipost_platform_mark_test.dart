import 'package:djl_mobile/app/djl_theme.dart';
import 'package:djl_mobile/features/multipost/presentation/multipost_platform_mark.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets(
    'every platform asset the map names is bundled, and an unknown platform gets a letter',
    (tester) async {
      for (final asset in multiPostPlatformAssets.values.toSet()) {
        expect(
          await rootBundle.loadString(asset),
          contains('<svg'),
          reason: asset,
        );
      }
      Future<void> show(Widget child) => tester.pumpWidget(
        MaterialApp(
          theme: djlTheme(Brightness.light),
          home: Scaffold(body: Center(child: child)),
        ),
      );
      await show(const MultiPostPlatformMark(platformKey: 'x', name: 'X'));
      expect(find.byType(SvgPicture), findsOneWidget);
      await show(
        const MultiPostPlatformMark(
          platformKey: 'somewhere-new',
          name: 'Kaidiwang',
        ),
      );
      expect(find.text('K'), findsOneWidget);
    },
  );
}
